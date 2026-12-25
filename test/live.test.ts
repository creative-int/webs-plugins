import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { checkFormats, checkService, type Part } from "../tooling/check-live.ts";
import { ROOT, withCopy } from "./support/copy.ts";
import { startPracticeServer, type Tamper } from "./support/practice-server.ts";

async function check(tamper: Tamper = {}, signedIn = true) {
	const server = await startPracticeServer(tamper);
	try {
		const parts = await checkService(server.url, signedIn ? server.token : undefined);
		return { parts, log: server.log };
	} finally {
		await server.close();
	}
}

const failed = (parts: Part[]) => parts.filter((part) => part.result === "failed").map((part) => part.name);

test("a correct service passes every part", async () => {
	const { parts } = await check();
	assert.deepEqual(parts.map(({ name, result }) => [name, result]), [
		["challenge", "ok"],
		["resource", "ok"],
		["scopes", "ok"],
		["sign-in server", "ok"],
		["code protection", "ok"],
		["tool list", "ok"],
	]);
});

test("without a token, the tool list is reported as not checked", async () => {
	const { parts } = await check({}, false);
	assert.deepEqual(parts.at(-1), { name: "tool list", result: "not checked", detail: "no token" });
});

const BROKEN: Array<[string, Tamper, string]> = [
	["no challenge", { challenge: null }, "challenge"],
	["a challenge that points to another host", { challenge: 'Bearer resource_metadata="https://example.com/x"' }, "challenge"],
	["another resource", { resource: { resource: "https://example.com/mcp" } }, "resource"],
	["sign-in on another host", { resource: { authorization_servers: ["https://example.com"] } }, "resource"],
	["a missing scope", { resource: { scopes_supported: ["read"] } }, "scopes"],
	["another issuer", { authServer: { issuer: "https://example.com" } }, "sign-in server"],
	["a token endpoint on another host", { authServer: { token_endpoint: "https://example.com/token" } }, "sign-in server"],
	["no client registration", { authServer: { registration_endpoint: undefined } }, "sign-in server"],
	["weak code protection", { authServer: { code_challenge_methods_supported: ["plain", "S256"] } }, "code protection"],
	["a missing tool", { tools: (tools) => tools.slice(1) }, "tool list"],
	["a changed input", { tools: (tools) => tools.map((tool) => (tool.name === "save" ? { ...tool, inputSchema: { type: "object" } } : tool)) }, "tool list"],
	["a changed description", { tools: (tools) => tools.map((tool) => ({ ...tool, description: "x" })) }, "tool list"],
];

for (const [what, tamper, part] of BROKEN) {
	test(`the live check notices ${what}`, async () => {
		const { parts } = await check(tamper);
		assert.deepEqual(failed(parts), [part]);
	});
}

test("the live check never calls a tool and never follows a redirect with the token", async () => {
	const { log } = await check();
	assert.deepEqual([...new Set(log.map((entry) => entry.rpc).filter(Boolean))], ["initialize", "tools/list"]);
	const elsewhere = await startPracticeServer();
	try {
		const { parts } = await check({ redirectTo: elsewhere.url });
		assert.ok(failed(parts).includes("tool list"));
		assert.deepEqual(elsewhere.log, []);
	} finally {
		await elsewhere.close();
	}
});

test("the format check reads a published schema and names a field it refuses", async () => {
	const schema = { type: "object", properties: { name: {} }, additionalProperties: false };
	const server = createServer((_request, response) => response.end(JSON.stringify(schema)));
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	const address = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
	try {
		const parts = await checkFormats(ROOT, address);
		assert.equal(parts.length, 2);
		assert.match(parts[0]?.detail ?? "", /must NOT have additional properties/);
		await withCopy(async (copy) => {
			copy.write("plugins/webs/.cursor-plugin/plugin.json", '{"name": "webs"}');
			assert.equal((await checkFormats(copy.root, address))[0]?.result, "ok");
		});
	} finally {
		server.close();
	}
});
