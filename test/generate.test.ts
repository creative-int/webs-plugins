import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { STAGES, webs } from "../webs.config.ts";
import { differences, renderFiles } from "../tooling/generate.ts";
import { type Copy, ROOT, withCopy } from "./support/copy.ts";

const generated = Object.keys(renderFiles());

const DAMAGE: Array<[string, (copy: Copy) => void, RegExp]> = [
	...generated.map((path): [string, (copy: Copy) => void, RegExp] => [`an edit of ${path}`, (copy) => copy.append(path, "\n"), new RegExp(`^${path}: differs`)]),
	["a deleted file", (copy) => copy.remove("server.json"), /^server\.json: missing/],
	["a file in a generated folder", (copy) => copy.write("clients/zed/settings.json", "{}"), /^clients\/zed\/settings\.json: no source/],
	["a hook beside a manifest", (copy) => copy.write(".claude-plugin/hooks.json", "{}"), /^\.claude-plugin\/hooks\.json: no source/],
	["a deleted README", (copy) => copy.remove("README.md"), /^README\.md: missing/],
	["an edited README block", (copy) => copy.change("README.md", "### VS Code", "### VS Codium"), /^README\.md: a generated block differs/],
	["a tool dropped from the README", (copy) => copy.change("README.md", /^\| `readiness` .*\n/m, ""), /^README\.md: a generated block differs/],
	["a missing README marker", (copy) => copy.change("README.md", "<!-- AUTO-GENERATED:TOOLS END -->", ""), /one TOOLS block/],
	["a second README block", (copy) => copy.append("README.md", "<!-- AUTO-GENERATED:TOOLS START -->\nold\n<!-- AUTO-GENERATED:TOOLS END -->\n"), /one TOOLS block/],
];

test("the generated files match their sources", () => {
	assert.deepEqual(differences(ROOT), []);
});

for (const [what, damage, message] of DAMAGE) {
	test(`the generated-file check notices ${what}`, () =>
		withCopy((copy) => {
			damage(copy);
			const found = differences(copy.root);
			assert.ok(found.some((problem) => message.test(problem)), found.join("\n") || "(nothing)");
		}));
}

/** Runs a tool of the copy, so that a wrong flag cannot touch this checkout. */
function runTool(copy: Copy, tool: string, ...args: string[]) {
	symlinkSync(join(ROOT, "node_modules"), join(copy.root, "node_modules"));
	return spawnSync(process.execPath, [join(copy.root, "tooling", tool), ...args], { encoding: "utf8" });
}

test("a hand edit of the snapshot fails the check, even after generating", () =>
	withCopy((copy) => {
		copy.change("webs-connect.generated.ts", '"maxItems": 8', '"maxItems": 80');
		const result = runTool(copy, "generate.ts");
		assert.equal(result.status, 1);
		assert.match(result.stderr, /digest does not match/);
	}));

for (const tool of ["generate.ts", "sync-webs-connect.ts", "check-version.ts", "check-live.ts", "prove-clients.ts"]) {
	test(`${tool} refuses an unknown flag and changes nothing`, () =>
		withCopy((copy) => {
			copy.append("server.json", "\n");
			const before = copy.read("server.json");
			const result = runTool(copy, tool, "--chekc");
			assert.equal(result.status, 2, result.stderr);
			assert.equal(copy.read("server.json"), before);
		}));
}

test("each client section installs, signs in, checks, updates, signs out and removes, in that order", () => {
	const readme = renderReadmeSections();
	for (const path of webs.installPaths) {
		if (path.variantOf || path.signsIn === false) continue;
		for (const stage of STAGES) assert.ok(path[stage].length > 0, `${path.label} has no ${stage}`);
		const section = readme.get(path.label) ?? assert.fail(`${path.label} is not in the README`);
		const order = ["**Install", "**Sign in", "**Check", "**Update", "**Sign out", "**Remove"].map((title) => section.indexOf(title));
		assert.deepEqual(order, [...order].sort((a, b) => a - b), path.label);
		assert.ok(!order.includes(-1), path.label);
	}
});

function renderReadmeSections(): Map<string, string> {
	return new Map(
		readFileSync(join(ROOT, "README.md"), "utf8")
			.split(/^### /m)
			.slice(1)
			.map((part) => [part.split("\n", 1)[0] ?? "", part]),
	);
}
