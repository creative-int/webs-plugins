/**
 * Webu's public contract, as this repository may hold it.
 *
 * `readManifest` copies the product's connection manifest field by field and
 * refuses everything it does not know, because the result is published.
 * `digestOf` lets the gate notice a hand edit of the generated snapshot.
 */
import { createHash } from "node:crypto";

export type JsonSchema = {
	type?: string;
	description?: string;
	properties?: Record<string, JsonSchema>;
	required?: readonly string[];
	additionalProperties?: boolean;
	items?: JsonSchema;
	anyOf?: readonly JsonSchema[];
	enum?: readonly (string | number | boolean)[];
	const?: string | number | boolean;
	format?: string;
	default?: string | number | boolean;
	minItems?: number;
	maxItems?: number;
	minLength?: number;
	maxLength?: number;
	minimum?: number;
	maximum?: number;
};

export type Tool = {
	name: string;
	scopes: string[];
	description: string;
	inputSchema: JsonSchema;
};

export type Client = { id: string; label: string; value: string };

export type Contract = {
	server: { name: string; transport: string; url: string };
	protocolVersion: string;
	scopes: string[];
	tools: Tool[];
	clients: Client[];
};

export type Snapshot = { digest: string } & Contract;

const SCHEMA_KEYWORDS = new Set([
	"type",
	"description",
	"properties",
	"required",
	"additionalProperties",
	"items",
	"anyOf",
	"enum",
	"const",
	"format",
	"default",
	"minItems",
	"maxItems",
	"minLength",
	"maxLength",
	"minimum",
	"maximum",
]);

/** Fields the product's manifest holds for its own use. They are not copied. */
const NOT_COPIED = {
	manifest: ["generatedFrom", "tools"],
	client: ["detail", "docsUrl", "inlineValue"],
};

const CLIENT_IDS = ["codex", "claude", "cursor", "windsurf", "vscode", "generic"];

const UNSAFE_TEXT: Array<[RegExp, string]> = [
	[/\b(?:webs|webu)_(?=[a-z0-9_-]*\d)[a-z0-9_-]{12,}/i, "text shaped like a token"],
	[/Bearer\s+(?!\$)[\w.~+/-]{12,}/, "text shaped like a token"],
	[/(?:^|[\s"'`(])(?:\.{0,2}\/)?(?:[\w.-]+\/)+[\w.-]+\.(?:ts|tsx|js|mjs|sql)\b/, "a source file path"],
	[/(?:^|[\s"'`(=])(?:\/Users|\/home|\/private|\/root|[A-Z]:\\)/, "a path on someone's computer"],
];

export class ContractError extends Error {}

/** Copies the public part of the product's manifest, or throws with the field it refuses. */
export function readManifest(raw: unknown): Contract {
	const manifest = record(raw, "manifest");
	allow(manifest, "manifest", ["schemaVersion", "server", "contract", "clients"], NOT_COPIED.manifest);
	if (manifest.schemaVersion !== 2) {
		throw new ContractError(
			`manifest.schemaVersion: expected 2, found ${JSON.stringify(manifest.schemaVersion)}`,
		);
	}

	const server = record(manifest.server, "server");
	allow(server, "server", ["name", "transport", "url"]);
	const contract = record(manifest.contract, "contract");
	allow(contract, "contract", ["protocolVersion", "scopes", "tools"]);

	const scopes = strings(contract.scopes, "contract.scopes");
	for (const scope of scopes) {
		if (!/^[a-z]+$/.test(scope)) {
			throw new ContractError(`contract.scopes: "${scope}" is not a plain public scope`);
		}
	}

	const result: Contract = {
		server: {
			name: text(server.name, "server.name"),
			transport: text(server.transport, "server.transport"),
			url: httpsUrl(server.url, "server.url"),
		},
		protocolVersion: text(contract.protocolVersion, "contract.protocolVersion"),
		scopes,
		tools: list(contract.tools, "contract.tools").map((value, index) =>
			readTool(value, `contract.tools[${index}]`, scopes),
		),
		clients: list(manifest.clients, "clients").map((value, index) => {
			const at = `clients[${index}]`;
			const client = record(value, at);
			allow(client, at, ["id", "label", "value"], NOT_COPIED.client);
			return {
				id: text(client.id, `${at}.id`),
				label: text(client.label, `${at}.label`),
				value: text(client.value, `${at}.value`),
			};
		}),
	};

	if (result.server.transport !== "streamable-http") {
		throw new ContractError(`server.transport: "${result.server.transport}" is not supported`);
	}
	const ids = result.clients.map((client) => client.id);
	if (JSON.stringify(ids) !== JSON.stringify(CLIENT_IDS)) {
		throw new ContractError(`clients: expected ${CLIENT_IDS.join(", ")}; found ${ids.join(", ")}`);
	}
	refuseUnsafeText(result);
	return result;
}

function readTool(value: unknown, at: string, known: string[]): Tool {
	const tool = record(value, at);
	allow(tool, at, ["name", "scopes", "description", "inputSchema"]);
	const name = text(tool.name, `${at}.name`);
	const scopes = strings(tool.scopes, `${name}.scopes`);
	for (const scope of scopes) {
		if (!known.includes(scope)) {
			throw new ContractError(`${name}.scopes: "${scope}" is not in contract.scopes`);
		}
	}
	checkSchema(tool.inputSchema, `${name}.inputSchema`);
	return {
		name,
		scopes,
		description: text(tool.description, `${name}.description`),
		inputSchema: tool.inputSchema as JsonSchema,
	};
}

function checkSchema(value: unknown, at: string): void {
	const schema = record(value, at);
	for (const [keyword, part] of Object.entries(schema)) {
		if (!SCHEMA_KEYWORDS.has(keyword)) {
			throw new ContractError(`${at}.${keyword}: this schema keyword has not been reviewed`);
		}
		if (keyword === "properties") {
			for (const [name, property] of Object.entries(record(part, `${at}.properties`))) {
				checkSchema(property, `${at}.${name}`);
			}
		} else if (keyword === "items") {
			checkSchema(part, `${at}.items`);
		} else if (keyword === "anyOf") {
			list(part, `${at}.anyOf`).forEach((option, index) => {
				checkSchema(option, `${at}.anyOf[${index}]`);
			});
		}
	}
}

function refuseUnsafeText(contract: Contract): void {
	const host = new URL(contract.server.url).host;
	walk(contract, "", (value, at) => {
		for (const [pattern, what] of UNSAFE_TEXT) {
			if (pattern.test(value)) throw new ContractError(`${at}: holds ${what}`);
		}
		for (const [, found] of value.matchAll(/\bhttps?:\/\/([^/\s"'`\\]+)/g)) {
			if (found !== host) throw new ContractError(`${at}: names another host, ${found}`);
		}
	});
}

/** Tools, scopes and inputs that `next` has and `current` lacks, so a person can review them. */
export function additions(current: Contract, next: Contract): string[] {
	const names = (contract: Contract) =>
		new Set([
			...contract.scopes.map((scope) => `scope ${scope}`),
			...contract.tools.flatMap((tool) => [
				`tool ${tool.name}`,
				...inputs(tool.inputSchema).map((input) => `input ${tool.name}.${input}`),
			]),
		]);
	const known = names(current);
	return [...names(next)].filter((name) => !known.has(name));
}

/** Every input name in a schema, with nested ones as `parent.child`. */
export function inputs(schema: JsonSchema, prefix = ""): string[] {
	return Object.entries(schema.properties ?? {}).flatMap(([name, property]) => [
		`${prefix}${name}`,
		...inputs(property, `${prefix}${name}.`),
		...(property.items ? inputs(property.items, `${prefix}${name}[].`) : []),
	]);
}

/** Where two contracts differ, as `path: before -> after`. */
export function differences(before: unknown, after: unknown, at = "contract"): string[] {
	if (canonical(before) === canonical(after)) return [];
	if (isRecord(before) && isRecord(after)) {
		return [...new Set([...Object.keys(before), ...Object.keys(after)])].flatMap((key) =>
			differences(before[key], after[key], `${at}.${key}`),
		);
	}
	if (Array.isArray(before) && Array.isArray(after) && before.length === after.length) {
		return before.flatMap((value, index) => {
			const name = isRecord(value) ? (value.name ?? value.id ?? index) : index;
			return differences(value, after[index], `${at}[${name}]`);
		});
	}
	return [`${at}: ${short(before)} -> ${short(after)}`];
}

export function digestOf(contract: Contract): string {
	const { server, protocolVersion, scopes, tools, clients } = contract;
	return createHash("sha256")
		.update(canonical({ server, protocolVersion, scopes, tools, clients }))
		.digest("hex");
}

export function renderSnapshot(contract: Contract): string {
	const snapshot: Snapshot = { digest: digestOf(contract), ...contract };
	return `/**
 * Webu's public MCP contract, copied from the product's connection manifest.
 * Generated by \`pnpm sync:webs-connect\`; do not edit by hand. The gate
 * recomputes the digest, so any edit here fails \`pnpm check:generated\`.
 */
import type { Snapshot } from "./tooling/contract.ts";

export const websConnect: Snapshot = ${JSON.stringify(snapshot, null, "\t")};
`;
}

function canonical(value: unknown): string {
	if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
	if (isRecord(value)) {
		return `{${Object.keys(value)
			.sort()
			.map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`)
			.join(",")}}`;
	}
	return JSON.stringify(value) ?? "undefined";
}

function short(value: unknown): string {
	const shown = JSON.stringify(value) ?? "nothing";
	return shown.length > 120 ? `${shown.slice(0, 117)}...` : shown;
}

function walk(value: unknown, at: string, visit: (value: string, at: string) => void): void {
	if (typeof value === "string") visit(value, at);
	else if (Array.isArray(value)) value.forEach((item, index) => walk(item, `${at}[${index}]`, visit));
	else if (isRecord(value)) {
		for (const [key, item] of Object.entries(value)) walk(item, at ? `${at}.${key}` : key, visit);
	}
}

function allow(value: Record<string, unknown>, at: string, fields: string[], notCopied: string[] = []): void {
	for (const key of Object.keys(value)) {
		if (!fields.includes(key) && !notCopied.includes(key)) {
			throw new ContractError(`${at}.${key}: this field has not been reviewed for publication`);
		}
	}
	for (const field of fields) {
		if (!(field in value)) throw new ContractError(`${at}.${field}: missing`);
	}
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function record(value: unknown, at: string): Record<string, unknown> {
	if (!isRecord(value)) throw new ContractError(`${at}: expected an object`);
	return value;
}

function list(value: unknown, at: string): unknown[] {
	if (!Array.isArray(value) || value.length === 0) {
		throw new ContractError(`${at}: expected a list with at least one entry`);
	}
	return value;
}

function text(value: unknown, at: string): string {
	if (typeof value !== "string" || value.trim() === "") throw new ContractError(`${at}: expected text`);
	return value;
}

function strings(value: unknown, at: string): string[] {
	return list(value, at).map((item, index) => text(item, `${at}[${index}]`));
}

function httpsUrl(value: unknown, at: string): string {
	const url = text(value, at);
	if (!URL.canParse(url) || new URL(url).protocol !== "https:") {
		throw new ContractError(`${at}: expected an https address`);
	}
	return url;
}
