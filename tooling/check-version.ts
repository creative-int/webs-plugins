/**
 * A change that people receive needs a new version, or installed copies stay old.
 *
 *   pnpm check:version --base origin/main
 *
 * Compares the shipped files with the point where this branch left the base.
 * Also reads the new commit messages, because they are published too.
 */
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { findSecrets } from "./smoke.ts";

const USAGE = "Usage: pnpm check:version --base <branch or commit>\n";

/** What a person receives, in this layout and in the one before 0.2.0. */
const SHIPPED = [
	/^plugins\//,
	/^extensions\//,
	/^webs-connect\.generated\.ts$/,
	/^(?:\.claude-plugin|\.codex-plugin|\.cursor-plugin|\.agents)\//,
	/^\.mcp\.json$/,
	/^skills\//,
	/^assets\//,
];
export const isShipped = (path: string) => SHIPPED.some((pattern) => pattern.test(path));

export function checkVersion(root: string, base: string, head = "HEAD"): string[] {
	const git = (...args: string[]) => execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
	const from = git("merge-base", base, head);
	const version = (commit: string) => (JSON.parse(git("show", `${commit}:package.json`)) as { version: string }).version;
	const changed = git("diff", "--name-only", "--no-renames", from, head).split("\n").filter(isShipped);
	const [before, after] = [version(from), version(head)];
	const messages = git("log", "--format=%B", `${from}..${head}`).split("\n");
	return [
		...(changed.length > 0 && !isNewer(after, before)
			? [
					`People would not receive this change: ${changed.length} shipped files changed, and the version is still ${after}.`,
					...changed.slice(0, 5).map((path) => `  ${path}`),
					"Raise `version` in package.json, add a CHANGELOG.md entry, and run `pnpm generate`.",
				]
			: []),
		...messages.flatMap(findSecrets).map((kind) => `A commit message holds ${kind}. Rewrite it before you push.`),
	];
}

function isNewer(after: string, before: string): boolean {
	const [a, b] = [after, before].map((version) => version.split(".").map(Number));
	for (let index = 0; index < 3; index++) {
		const difference = (a?.[index] ?? 0) - (b?.[index] ?? 0);
		if (difference !== 0) return difference > 0;
	}
	return false;
}

if (import.meta.main) {
	try {
		const { values } = parseArgs({
			args: process.argv.slice(2).filter((argument) => argument !== "--"),
			options: { base: { type: "string" }, help: { type: "boolean", short: "h", default: false } },
		});
		if (values.help) console.log(USAGE);
		else if (!values.base) {
			console.error(USAGE);
			process.exitCode = 2;
		} else {
			const problems = checkVersion(join(import.meta.dirname, ".."), values.base);
			if (problems.length > 0) {
				console.error(problems.join("\n"));
				process.exitCode = 1;
			} else console.log("The version covers every shipped change.");
		}
	} catch (error) {
		console.error((error as Error).message);
		process.exitCode = (error as { code?: string }).code?.startsWith("ERR_PARSE_ARGS") ? 2 : 1;
	}
}
