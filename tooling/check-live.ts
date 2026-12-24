/**
 * A read-only look at the world outside this repository.
 *
 *   pnpm check:live                       the public sign-in door, and Cursor's published file format
 *   WEBS_API_TOKEN=... pnpm check:live    also compares the live tool list with the snapshot
 *
 * It never calls a tool, so it never saves, spends or changes anything.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { Ajv } from "ajv";
import addFormats from "ajv-formats";
import { websConnect } from "../webs-connect.generated.ts";
import { differences } from "./contract.ts";
import { PAYLOAD } from "./generate.ts";

const USAGE = `Usage: pnpm check:live

Reads the live sign-in door and Cursor's published file format. Set WEBS_API_TOKEN
to compare the live tool list as well. Never calls a tool.
`;
const CURSOR_SCHEMAS = "https://raw.githubusercontent.com/cursor/plugins/main/schemas";

export type Part = { name: string; result: "ok" | "not checked" | "failed"; detail: string };

export async function checkService(address: string, token?: string): Promise<Part[]> {
	const origin = new URL(address).origin;
	const parts: Part[] = [];
	const part = async (name: string, look: () => Promise<string[]>) => {
		let found: string[];
		try {
			found = await look();
		} catch (error) {
			found = [describe(error)];
		}
		parts.push({ name, result: found.length === 0 ? "ok" : "failed", detail: found.join("; ") });
	};
	const document = async (url: string) => {
		const response = await request(url);
		if (response.status !== 200) throw new Error(`${new URL(url).pathname} answered HTTP ${response.status}`);
		return (await response.json()) as Record<string, unknown>;
	};
	const rpc = (method: string, params: object, bearer?: string) =>
		request(address, {
			method: "POST",
			headers: {
				accept: "application/json, text/event-stream",
				"content-type": "application/json",
				...(bearer && { authorization: `Bearer ${bearer}` }),
			},
			body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
		});
	const hello = { protocolVersion: websConnect.protocolVersion, capabilities: {}, clientInfo: { name: "webu-plugins-check", version: "1.0.0" } };

	let resourceUrl = `${origin}/.well-known/oauth-protected-resource${new URL(address).pathname}`;
	await part("challenge", async () => {
		const response = await rpc("initialize", hello);
		const pointer = /^Bearer\b.*\bresource_metadata="([^"]+)"/.exec(response.headers.get("www-authenticate") ?? "")?.[1];
		if (pointer && sameOrigin(pointer, origin)) resourceUrl = pointer;
		return [
			...(response.status === 401 ? [] : [`a visitor without a sign-in got HTTP ${response.status}, not 401`]),
			...(pointer && sameOrigin(pointer, origin) ? [] : ["the answer does not point to the sign-in document on the same host"]),
		];
	});

	let resource: Record<string, unknown> = {};
	await part("resource", async () => {
		resource = await document(resourceUrl);
		return [
			...(resource.resource === address ? [] : [`it names ${String(resource.resource)}`]),
			...(list(resource.authorization_servers).join() === origin ? [] : [`it sends sign-ins to ${list(resource.authorization_servers).join() || "nowhere"}`]),
		];
	});
	await part("scopes", async () => sameSet(list(resource.scopes_supported), websConnect.scopes));

	let authServer: Record<string, unknown> = {};
	await part("sign-in server", async () => {
		authServer = await document(`${origin}/.well-known/oauth-authorization-server`);
		return [
			...(authServer.issuer === origin ? [] : [`its issuer is ${String(authServer.issuer)}`]),
			...["authorization_endpoint", "token_endpoint", "registration_endpoint"]
				.filter((name) => !sameOrigin(authServer[name], origin))
				.map((name) => `${name} is missing or on another host`),
		];
	});
	await part("code protection", async () =>
		list(authServer.code_challenge_methods_supported).join() === "S256" ? [] : ["it must offer S256 and nothing weaker"],
	);

	if (!token) parts.push({ name: "tool list", result: "not checked", detail: "no token" });
	else {
		await part("tool list", async () => {
			for (const method of ["initialize", "tools/list"]) {
				const response = await rpc(method, method === "initialize" ? hello : {}, token);
				if (response.status !== 200) return [`${method} answered HTTP ${response.status}`];
				if (method === "initialize") continue;
				const { result, error } = (await response.json()) as { result?: { tools: unknown[] }; error?: { message: string } };
				if (error || !result) return [`tools/list: ${error?.message ?? "no result"}`];
				const byName = (tools: unknown[]) =>
					Object.fromEntries((tools as Array<{ name: string; description: string; inputSchema: unknown }>).map(({ name, description, inputSchema }) => [name, { description, inputSchema }]));
				return differences(byName(websConnect.tools), byName(result.tools), "tools");
			}
			return [];
		});
	}
	return parts;
}

export async function checkFormats(root: string, schemas = CURSOR_SCHEMAS): Promise<Part[]> {
	const files = [
		["plugin", `${PAYLOAD}/.cursor-plugin/plugin.json`],
		["marketplace", ".cursor-plugin/marketplace.json"],
	] as const;
	return Promise.all(
		files.map(async ([name, path]): Promise<Part> => {
			try {
				const response = await request(`${schemas}/${name}.schema.json`);
				if (response.status !== 200) throw new Error(`HTTP ${response.status}`);
				const ajv = new Ajv({ allErrors: true, strict: false });
				addFormats.default(ajv);
				const validate = ajv.compile((await response.json()) as object);
				const valid = validate(JSON.parse(readFileSync(join(root, path), "utf8")));
				return { name: `Cursor ${name} format`, result: valid ? "ok" : "failed", detail: valid ? "" : ajv.errorsText(validate.errors) };
			} catch (error) {
				return { name: `Cursor ${name} format`, result: "failed", detail: describe(error) };
			}
		}),
	);
}

async function request(url: string, init: RequestInit = {}): Promise<Response> {
	const response = await fetch(url, { ...init, redirect: "manual", signal: AbortSignal.timeout(20_000) });
	if (response.status >= 300 && response.status < 400) throw new Error(`${new URL(url).pathname} redirects, which this check does not follow`);
	return response;
}

const describe = (error: unknown) => {
	const { message, cause } = error as Error & { cause?: { message?: string } };
	return cause?.message ? `${message}: ${cause.message}` : message;
};
const list = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : []);
const sameOrigin = (url: unknown, origin: string) => typeof url === "string" && URL.canParse(url) && new URL(url).origin === origin;

function sameSet(found: string[], expected: string[]): string[] {
	const missing = expected.filter((item) => !found.includes(item));
	const added = found.filter((item) => !expected.includes(item));
	return [...missing.map((item) => `${item} is missing`), ...added.map((item) => `${item} is new`)];
}

if (import.meta.main) {
	try {
		const { values } = parseArgs({ options: { help: { type: "boolean", short: "h", default: false } } });
		if (values.help) console.log(USAGE);
		else {
			const parts = [
				...(await checkService(websConnect.server.url, process.env.WEBS_API_TOKEN)),
				...(await checkFormats(join(import.meta.dirname, ".."))),
			];
			for (const { name, result, detail } of parts) console.log(`${name}: ${result}${detail ? ` (${detail})` : ""}`);
			if (parts.some((part) => part.result === "failed")) process.exitCode = 1;
		}
	} catch (error) {
		console.error((error as Error).message);
		process.exitCode = (error as { code?: string }).code?.startsWith("ERR_PARSE_ARGS") ? 2 : 1;
	}
}
