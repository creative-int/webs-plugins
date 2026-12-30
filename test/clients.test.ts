import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { chmodSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";
import { CLIENTS } from "../tooling/prove-clients.ts";
import { webs } from "../webs.config.ts";
import { type Copy, ROOT, withCopy } from "./support/copy.ts";

type Outcome = { passed: boolean; out: string };

/**
 * Runs `pnpm prove:clients --only <client>` on a throwaway copy, where a
 * stand-in takes the place of the downloaded client's command.
 */
function prove(client: string, command: string, script: string, flags: string[] = [], prepare?: (copy: Copy) => void): Promise<Outcome> {
	return withCopy(async (copy) => {
		const [name, version] = CLIENTS[client]?.packages?.[0] ?? assert.fail(`there is no proof of ${client}`);
		const download = join("node_modules/.cache/webu-clients", `${name.replaceAll(/[^a-z0-9-]/g, "_")}@${version}`);
		const standIn = join(download, "node_modules/.bin", command);
		copy.write(join(download, "complete"), "");
		copy.write(join(download, "node_modules", name, "package.json"), JSON.stringify({ version }));
		copy.write(standIn, `#!/bin/sh\n${script}\n`);
		chmodSync(join(copy.root, standIn), 0o755);
		prepare?.(copy);
		const home = join(copy.root, "node_modules/home");
		mkdirSync(home);
		// An empty home, because the proof compares the person's own settings; and npm may not fetch anything.
		const options = { env: { ...process.env, HOME: home, npm_config_offline: "true" }, encoding: "utf8" } as const;
		return new Promise<Outcome>((resolve) => {
			execFile(process.execPath, [join(copy.root, "tooling/prove-clients.ts"), "--only", client, "--show", ...flags], options, (error, out, errors) => resolve({ passed: error === null, out: out + errors }));
		});
	});
}

const proveCopilot = (way: string, flags?: string[]) => prove("copilot", "copilot", `exec node '${join(ROOT, "test/support/practice-copilot.ts")}' '${way}' "$@"`, flags);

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

/** What GitHub's API says to a question that the trial lets through. The trial's own `fetch` comes on top of this one. */
const GITHUB = { answers: 200, refuses: 403 };

/** The stand-in takes the place of `npx skills`, so that nothing is downloaded. */
const proveSkills = (gitHub: keyof typeof GITHUB, way = "", flags?: string[], prepare?: (copy: Copy) => void) => {
	const api = `globalThis.fetch = async () => (console.log("GitHub's API was asked"), new Response("", { status: ${GITHUB[gitHub]} }));`;
	const script = `echo "npx runs: $npm_config_package"
shift
NODE_OPTIONS="--import=data:text/javascript,${encodeURIComponent(api)} $NODE_OPTIONS" exec node '${join(ROOT, "test/support/practice-installer.ts")}' '${way}' "$@"`;
	return prove("skills", "npx", script, flags, prepare);
};

/** Makes the copy a repository with one commit, in which this file still has an earlier text. */
const commitEarlier = (path: string) => (copy: Copy) => {
	const text = copy.read(path);
	const git = (...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t", "-c", "commit.gpgsign=false", ...args], { cwd: copy.root, stdio: "pipe" });
	copy.change(path, /\n[^\n]+\n*$/, "\n");
	git("init", "-q");
	git("add", "-A");
	git("commit", "-q", "-m", "earlier");
	copy.write(path, text);
};
const commitEarlierSkill = commitEarlier("plugins/webs/skills/webs-save/SKILL.md");

describe("the proof of the skills installer", { concurrency: true }, () => {
	for (const gitHub of ["answers", "refuses"] as const) {
		test(`passes and asks GitHub's API nothing, when that API ${gitHub}`, async () => {
			const { passed, out } = await proveSkills(gitHub);
			assert.ok(passed, out);
			assert.doesNotMatch(out, /GitHub's API was asked/);
		});
	}

	test("passes from an earlier revision, where only one skill changes", async () => {
		const { passed, out } = await proveSkills("refuses", "", ["--from", "HEAD"], commitEarlierSkill);
		assert.ok(passed, out);
	});

	test("notices an update from another repository, though its text and the printed words are right", async () => {
		const { passed, out } = await proveSkills("answers", "elsewhere");
		assert.equal(passed, false, out);
		assert.match(out, /holds the new skill text\n\s+not seen: which came from the practice repository; webs-save is from commit/);
	});

	test("notices another repository from an earlier revision too", async () => {
		const { passed, out } = await proveSkills("answers", "elsewhere", ["--from", "HEAD"], commitEarlierSkill);
		assert.equal(passed, false, out);
		assert.match(out, /holds the new skill text\n\s+not seen: which came from the practice repository; webs-save is from commit/);
	});

	test("stops when the earlier revision has the same skills", async () => {
		const { passed, out } = await proveSkills("answers", "", ["--from", "HEAD"], commitEarlier("README.md"));
		assert.equal(passed, false, out);
		assert.match(out, /listed\n\s+that revision has the same skills, so an update would show nothing\n/);
	});

	test("runs the version that it names", async () => {
		const { out } = await proveSkills("answers");
		const version = CLIENTS.skills?.packages?.[0]?.[1] ?? assert.fail("there is no tested version");
		assert.ok(out.includes(`npx runs: skills@${version}\n`), out);
	});
});

describe("with --latest", { concurrency: true }, () => {
	test("the old Pi stays old", async () => {
		const commands = webs.skills.map((skill) => ({ name: `skill:${skill.name}` }));
		const answer = JSON.stringify({ type: "response", command: "get_commands", success: true, data: { commands } });
		const { passed, out } = await prove("pi-old", "pi", `[ "$1" = install ] && exit\necho 'It needs Pi 0.99.0 or later.'\nread -r question\necho '${answer}'`, ["--latest"]);
		assert.ok(passed, out);
		assert.match(out, /ok {5}pi-old: Pi 0\.80\.10\n/);
	});

	test("the others are the newest", async () => {
		const { out } = await proveCopilot("", ["--latest"]);
		assert.match(out, /@github\/copilot@latest/);
	});
});
