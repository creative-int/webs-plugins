import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { chmodSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";
import { CLIENTS } from "../tooling/prove-clients.ts";
import { ROOT, withCopy } from "./support/copy.ts";

type Outcome = { passed: boolean; out: string };

/**
 * Runs `pnpm prove:clients --only copilot` on a throwaway copy, where the
 * stand-in takes the place of the downloaded client.
 */
function proveCopilot(way: string): Promise<Outcome> {
	return withCopy(async (copy) => {
		const [name, version] = CLIENTS.copilot?.packages?.[0] ?? assert.fail("there is no Copilot proof");
		const download = join("node_modules/.cache/webu-clients", `${name.replaceAll(/[^a-z0-9-]/g, "_")}@${version}`);
		const command = join(download, "node_modules/.bin/copilot");
		copy.write(join(download, "complete"), "");
		copy.write(join(download, "node_modules", name, "package.json"), JSON.stringify({ version }));
		copy.write(command, `#!/bin/sh\nexec node '${join(ROOT, "test/support/practice-copilot.ts")}' '${way}' "$@"\n`);
		chmodSync(join(copy.root, command), 0o755);
		const home = join(copy.root, "node_modules/home");
		mkdirSync(home);
		// An empty home, because the proof compares the person's own settings; and npm may not fetch anything.
		const options = { env: { ...process.env, HOME: home, npm_config_offline: "true" }, encoding: "utf8" } as const;
		return new Promise<Outcome>((resolve) => {
			execFile(process.execPath, [join(copy.root, "tooling/prove-clients.ts"), "--only", "copilot", "--show"], options, (error, out, errors) => resolve({ passed: error === null, out: out + errors }));
		});
	});
}

const GOES_WRONG: Array<[string, string, RegExp]> = [
	["a skill that did not arrive", "missing-skill", /not seen: 4 skills/],
	["a skill that was changed on the way", "changed-skill", /skills\/webs-memory\/SKILL\.md: differs/],
	["a file that did not arrive", "missing-file", /LICENSE: missing/],
	["a file that was never published", "extra-file", /hooks\.json: was never published/],
	["another address", "other-address", /not seen: 1 server/],
	["a copy that stays after removal", "leftover", /not seen: removed/],
	["a server that is still listed after removal", "still-listed", /not seen: removed/],
];

describe("the Copilot proof", { concurrency: true }, () => {
	test("passes when the client does its work and prints other words", async () => {
		const { passed, out } = await proveCopilot("other-words");
		assert.ok(passed, out);
	});

	test("keeps the tested version from replacing itself", async () => {
		const { out } = await proveCopilot("");
		assert.match(out, /may replace itself: no/);
		assert.doesNotMatch(out, /may replace itself: yes/);
	});

	for (const [what, way, message] of GOES_WRONG) {
		test(`notices ${what}, though the client reports success`, async () => {
			const { passed, out } = await proveCopilot(way);
			assert.match(out, message);
			assert.equal(passed, false);
		});
	}
});
