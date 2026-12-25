import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { type Contract, ContractError, digestOf, readManifest } from "../tooling/contract.ts";
import { sync } from "../tooling/sync-webs-connect.ts";
import { websConnect } from "../webs-connect.generated.ts";
import { withCopy } from "./support/copy.ts";

type Manifest = ReturnType<typeof manifest>;

/** The product's manifest for the contract in the snapshot, with the fields it keeps for itself. */
function manifest() {
	const { digest: _digest, server, protocolVersion, scopes, tools, clients } = structuredClone(websConnect);
	return {
		schemaVersion: 2,
		generatedFrom: "somewhere",
		tools: tools.map((tool) => tool.name),
		server,
		contract: { protocolVersion, scopes, tools },
		clients: clients.map((client) => ({ ...client, detail: "a file", docsUrl: "https://example.com", inlineValue: "x" })),
	};
}

const save = (raw: Manifest) => raw.contract.tools.find((tool) => tool.name === "save") ?? assert.fail();
const token = ["webs", "live", "abcdefghijkl0123456789"].join("_");

const REFUSED: Array<[string, (raw: Manifest) => void, RegExp]> = [
	["an unknown field at the top", (raw) => Object.assign(raw, { internalNotes: "x" }), /manifest\.internalNotes/],
	["an unknown field on a tool", (raw) => Object.assign(save(raw), { handler: "x" }), /contract\.tools\[\d\]\.handler/],
	["an unknown field on a client", (raw) => Object.assign(raw.clients[0] ?? {}, { owner: "x" }), /clients\[0\]\.owner/],
	["an unknown schema keyword", (raw) => Object.assign(save(raw).inputSchema, { "x-cost": 1 }), /save\.inputSchema\.x-cost/],
	["an unknown keyword deep in a schema", (raw) => Object.assign(save(raw).inputSchema.properties?.urls?.items ?? {}, { pattern: "x" }), /urls\.items\.pattern/],
	["a scope that is not plain", (raw) => raw.contract.scopes.push("admin:all"), /admin:all/],
	["a tool scope that is not listed", (raw) => save(raw).scopes.push("other"), /save\.scopes: "other"/],
	["a token in a client", (raw) => Object.assign(raw.clients[0] ?? {}, { value: `key ${token}` }), /clients\[0\]\.value: holds text shaped like a token/],
	["a token in a description", (raw) => Object.assign(save(raw), { description: `Use ${token}` }), /description: holds text shaped like a token/],
	["another host", (raw) => Object.assign(save(raw), { description: ["See https:", "//example.net/x"].join("") }), /another host, example\.net/],
	["an address without encryption", (raw) => Object.assign(raw.server, { url: "http://webs.creative-int.com/mcp" }), /https address/],
	["a source file path", (raw) => Object.assign(save(raw), { description: "From src/lib/save.ts" }), /source file path/],
	["a path on a computer", (raw) => Object.assign(save(raw), { description: ["Read ", "/home", "/someone"].join("") }), /path on someone's computer/],
	["a missing description", (raw) => Object.assign(save(raw), { description: "" }), /expected text/],
	["a missing client", (raw) => raw.clients.pop(), /clients: expected codex/],
	["the old format", (raw) => Object.assign(raw, { schemaVersion: 1 }), /schemaVersion: expected 2/],
];

for (const [what, damage, message] of REFUSED) {
	test(`the contract reader refuses ${what}`, () => {
		const raw = manifest();
		damage(raw);
		assert.throws(() => readManifest(raw), (error) => error instanceof ContractError && message.test(error.message));
	});
}

test("the contract reader copies reviewed fields only", () => {
	const { digest, ...contract } = websConnect;
	assert.deepEqual(readManifest(manifest()), contract);
	assert.equal(digestOf(contract), digest);
});

test("an ordinary connection's tools are all here, with their scopes", () => {
	const scopes = Object.fromEntries(websConnect.tools.map((tool) => [tool.name, tool.scopes.join()]));
	assert.deepEqual(scopes, {
		readiness: "read",
		save: "save",
		recall: "recall",
		context: "context,recall",
		ask: "ask",
		watch: "watch",
		run: "run",
	});
});

async function syncCopy(damage: (raw: Manifest) => void, options: { check?: boolean; acceptNew?: boolean } = {}) {
	return withCopy(async (copy) => {
		const raw = manifest();
		damage(raw);
		const source = join(copy.root, "manifest.json");
		writeFileSync(source, JSON.stringify(raw));
		const path = join(copy.root, "webs-connect.generated.ts");
		const before = readFileSync(path, "utf8");
		const result = await sync({ root: copy.root, source, check: options.check ?? false, acceptNew: options.acceptNew ?? false });
		return { ...result, wrote: readFileSync(path, "utf8") !== before, text: result.lines.join("\n") };
	});
}

test("--check passes when nothing changed", async () => {
	const result = await syncCopy(() => {}, { check: true });
	assert.equal(result.code, 0);
	assert.match(result.text, /up to date/);
});

test("--check names a changed limit and writes nothing", async () => {
	const result = await syncCopy((raw) => Object.assign(save(raw).inputSchema.properties?.urls ?? {}, { maxItems: 9 }), { check: true });
	assert.equal(result.code, 1);
	assert.match(result.text, /tools\[save\]\.inputSchema\.properties\.urls\.maxItems: 8 -> 9/);
	assert.equal(result.wrote, false);
});

test("a new input is listed and not written until a person accepts it", async () => {
	const add = (raw: Manifest) => Object.assign(save(raw).inputSchema.properties ?? {}, { audience: { type: "string" } });
	const refused = await syncCopy(add);
	assert.equal(refused.code, 1);
	assert.match(refused.text, /input save\.audience/);
	assert.equal(refused.wrote, false);
	const accepted = await syncCopy(add, { acceptNew: true });
	assert.equal(accepted.code, 0);
	assert.equal(accepted.wrote, true);
});

test("a changed description is written without asking", async () => {
	const result = await syncCopy((raw) => Object.assign(save(raw), { description: "Saves things." }));
	assert.equal(result.code, 0);
	assert.equal(result.wrote, true);
});

test("the digest changes with any part of the contract", () => {
	const { digest, ...contract } = structuredClone(websConnect);
	const edits: Array<(copy: Contract) => void> = [
		(copy) => (copy.server.url = "https://example.com"),
		(copy) => copy.scopes.pop(),
		(copy) => copy.tools.reverse(),
		(copy) => (copy.protocolVersion = "x"),
		(copy) => copy.clients.pop(),
	];
	for (const edit of edits) {
		const copy = structuredClone(contract);
		edit(copy);
		assert.notEqual(digestOf(copy), digest);
	}
});
