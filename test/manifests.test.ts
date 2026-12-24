import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { Ajv } from "ajv";
import addFormats from "ajv-formats";
import { webs } from "../webs.config.ts";
import { ROOT } from "./support/copy.ts";

const json = (path: string) => JSON.parse(readFileSync(join(ROOT, path), "utf8")) as Record<string, unknown>;

test("the MCP Registry's own schema accepts server.json", () => {
	const ajv = new Ajv({ allErrors: true, strict: false });
	addFormats.default(ajv);
	const validate = ajv.compile<object>(json("test/schemas/server.schema.json"));
	const server = json("server.json");
	assert.ok(validate(server), ajv.errorsText(validate.errors));
	assert.equal(server.$schema, json("test/schemas/server.schema.json").$id);
	assert.equal(validate({ ...server, description: "x".repeat(101) }), false);
});

test("each client file parses and holds one server at one address", () => {
	const url = webs.server.url;
	assert.deepEqual(json("clients/cursor/mcp.json"), { mcpServers: { webs: { type: "http", url } } });
	assert.deepEqual(json("clients/vscode/mcp.json"), { mcpServers: { webs: { type: "http", url } } });
	assert.deepEqual(json("clients/windsurf/mcp_config.json"), { mcpServers: { webs: { serverUrl: url } } });
	assert.equal(readFileSync(join(ROOT, "clients/codex/config.toml"), "utf8"), `[mcp_servers.webs]\nurl = "${url}"\n`);
	// Without quotes: the Windows command prompt would make them part of the address.
	assert.equal(readFileSync(join(ROOT, "clients/claude/add.sh"), "utf8"), `claude mcp add --scope user --transport http webs ${url}\n`);
});

test("text for plugin lists fits where it is shown", () => {
	assert.ok(webs.description.length <= 100, "the MCP Registry allows 100 characters");
	assert.ok(webs.prompts.length <= 3 && webs.prompts.every((prompt) => prompt.length <= 128), "Codex shows three prompts of 128 characters");
});
