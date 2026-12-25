/**
 * Refresh webs-connect.generated.ts from the product's connection manifest.
 *
 *   pnpm sync:webs-connect --source <file or https address>
 *   pnpm sync:webs-connect --source <file or https address> --check
 *
 * Only reviewed fields are copied. A tool, scope or input that this repository
 * has not published before is listed and refused until `--accept-new` is given,
 * because everything in the snapshot becomes public.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import {
	additions,
	ContractError,
	type Contract,
	differences,
	digestOf,
	readManifest,
	renderSnapshot,
	type Snapshot,
} from "./contract.ts";

const ROOT = join(import.meta.dirname, "..");
const SNAPSHOT = "webs-connect.generated.ts";
const USAGE = `Usage: pnpm sync:webs-connect --source <file or https address> [--check] [--accept-new]

  --source       the product's connection manifest, schemaVersion 2
  --check        compare only; exit 1 and list the changes when they differ
  --accept-new   publish tools, scopes or inputs that the snapshot does not hold yet
`;

export type SyncOptions = { root: string; source: string; check: boolean; acceptNew: boolean };
export type SyncResult = { code: 0 | 1; lines: string[] };

export async function sync(options: SyncOptions): Promise<SyncResult> {
	const next = readManifest(JSON.parse(await load(options.source)));
	const path = join(options.root, SNAPSHOT);
	const current = await readSnapshot(path);
	const changes = current ? differences(contractOf(current), next) : ["no snapshot yet"];

	if (options.check) {
		return changes.length === 0
			? { code: 0, lines: ["up to date: the snapshot equals the product's public contract"] }
			: { code: 1, lines: ["the snapshot differs from the product's public contract:", ...changes] };
	}

	const added = current ? additions(current, next) : [];
	if (added.length > 0 && !options.acceptNew) {
		return {
			code: 1,
			lines: [
				"new in the public contract:",
				...added,
				"Publish these only if every ordinary connection sees them. Then run again with --accept-new.",
			],
		};
	}
	writeFileSync(path, renderSnapshot(next));
	return { code: 0, lines: [`wrote ${SNAPSHOT} (${digestOf(next).slice(0, 12)})`, ...changes] };
}

async function load(source: string): Promise<string> {
	if (!/^https?:/.test(source)) return readFileSync(source, "utf8");
	const response = await fetch(source, {
		redirect: "error",
		signal: AbortSignal.timeout(15_000),
	});
	if (!response.ok) throw new ContractError(`source: HTTP ${response.status}`);
	return await response.text();
}

async function readSnapshot(path: string): Promise<Snapshot | null> {
	if (!existsSync(path)) return null;
	const module = (await import(`${pathToFileURL(path).href}?at=${Date.now()}`)) as {
		websConnect: Snapshot;
	};
	return module.websConnect;
}

function contractOf({ digest: _digest, ...contract }: Snapshot): Contract {
	return contract;
}

if (import.meta.main) {
	try {
		const { values } = parseArgs({
			args: process.argv.slice(2).filter((argument) => argument !== "--"),
			options: {
				source: { type: "string" },
				check: { type: "boolean", default: false },
				"accept-new": { type: "boolean", default: false },
				help: { type: "boolean", short: "h", default: false },
			},
		});
		if (values.help) {
			console.log(USAGE);
		} else if (!values.source) {
			console.error(USAGE);
			process.exitCode = 2;
		} else {
			const result = await sync({
				root: ROOT,
				source: values.source,
				check: values.check,
				acceptNew: values["accept-new"],
			});
			console.log(result.lines.join("\n"));
			process.exitCode = result.code;
		}
	} catch (error) {
		console.error((error as Error).message);
		process.exitCode = (error as { code?: string }).code?.startsWith("ERR_PARSE_ARGS") ? 2 : 1;
	}
}
