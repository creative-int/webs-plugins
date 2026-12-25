import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { checkVersion } from "../tooling/check-version.ts";
import { ROOT } from "./support/copy.ts";

/** A small repository with one commit per step; returns what the check says about the last one. */
function history(...steps: Array<{ files: Record<string, string>; message?: string }>): string[] {
	const root = mkdtempSync(join(tmpdir(), "webu-history-"));
	const git = (...args: string[]) =>
		execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t", "-c", "commit.gpgsign=false", ...args], { cwd: root, stdio: "pipe" });
	try {
		git("init", "-q");
		for (const { files, message } of steps) {
			for (const [path, text] of Object.entries(files)) {
				mkdirSync(dirname(join(root, path)), { recursive: true });
				writeFileSync(join(root, path), text);
			}
			git("add", "-A");
			git("commit", "-q", "-m", message ?? "change");
		}
		return checkVersion(root, "HEAD~1");
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
}

const version = (value: string) => JSON.stringify({ version: value });
const start = { files: { "package.json": version("0.2.0"), "plugins/webs/skills/a.md": "one", "README.md": "one" } };

test("a shipped change under the same version is refused", () => {
	assert.match(history(start, { files: { "plugins/webs/skills/a.md": "two" } }).join("\n"), /would not receive[\s\S]*plugins\/webs\/skills\/a\.md/);
	assert.match(history(start, { files: { "extensions/index.ts": "x" } }).join("\n"), /would not receive/);
	assert.match(history(start, { files: { "webs-connect.generated.ts": "x" } }).join("\n"), /would not receive/);
});

test("a shipped change with a higher version passes, and with a lower one does not", () => {
	assert.deepEqual(history(start, { files: { "plugins/webs/skills/a.md": "two", "package.json": version("0.2.1") } }), []);
	assert.deepEqual(history(start, { files: { "plugins/webs/skills/a.md": "two", "package.json": version("0.10.0") } }), []);
	assert.match(history(start, { files: { "plugins/webs/skills/a.md": "two", "package.json": version("0.1.9") } }).join("\n"), /would not receive/);
});

test("a change that nobody receives needs no version", () => {
	assert.deepEqual(history(start, { files: { "README.md": "two", "tooling/x.ts": "x" } }), []);
});

test("a secret in a commit message is reported without its value", () => {
	const secret = ["ghp", "A1b2C3d4E5f6G7h8I9j0K1l2M3n4"].join("_");
	const found = history(start, { files: { "README.md": "two" }, message: `use ${secret}` }).join("\n");
	assert.match(found, /commit message holds a GitHub token/);
	assert.doesNotMatch(found, /A1b2C3d4/);
});

test("the changelog holds every version that was released, newest first", () => {
	const changelog = readFileSync(join(ROOT, "CHANGELOG.md"), "utf8");
	const versions = [...changelog.matchAll(/^## \[(.+?)\] - (\d{4}-\d\d-\d\d)$/gm)].map((match) => [match[1], match[2]]);
	assert.deepEqual(versions.slice(-4), [
		["0.1.3", "2026-08-22"],
		["0.1.2", "2026-07-25"],
		["0.1.1", "2026-07-18"],
		["0.1.0", "2026-07-09"],
	]);
	const dates = versions.map(([, date]) => date ?? "");
	assert.deepEqual(dates, [...dates].sort().reverse());
});

function runFiles(files: Record<string, string>, expected = { files: 1, tests: 1 }) {
	const folder = realpathSync(mkdtempSync(join(tmpdir(), "webu-tests-")));
	try {
		const paths = Object.entries(files).map(([name, text]) => {
			writeFileSync(join(folder, name), text);
			return join(folder, name);
		});
		// A test runner refuses to start inside another one, so this runs in its own process.
		const script = join(folder, "run.mjs");
		const code = `import { runTests, verdict } from ${JSON.stringify(join(ROOT, "tooling", "run-tests.ts"))};
console.log(verdict(await runTests(${JSON.stringify(paths)}), ${JSON.stringify(expected)}).join("\\n"));`;
		const { NODE_TEST_CONTEXT: _context, ...env } = process.env;
		writeFileSync(script, code);
		return execFileSync(process.execPath, [script], { encoding: "utf8", env }).trim();
	} finally {
		rmSync(folder, { recursive: true, force: true });
	}
}

const good = 'import { test } from "node:test";\ntest("fine", () => {});\n';

test("the test runner accepts passing tests and refuses skipped, unfinished, empty, failing or missing ones", () => {
	assert.equal(runFiles({ "a.test.mjs": good }), "");
	assert.match(runFiles({ "a.test.mjs": `${good}test.skip("later", () => {});\n` }), /skipped: later/);
	assert.match(runFiles({ "a.test.mjs": `${good}test.todo("someday");\n` }), /skipped: someday/);
	assert.match(runFiles({ "a.test.mjs": good, "b.test.mjs": "export {};\n" }), /no test ran in .*b\.test\.mjs/);
	assert.match(runFiles({ "a.test.mjs": good.replace("() => {}", "() => { throw new Error() }") }), /1 failed/);
	assert.match(runFiles({ "a.test.mjs": good }, { files: 2, tests: 1 }), /1 test files; expected at least 2/);
	assert.match(runFiles({ "a.test.mjs": good }, { files: 1, tests: 5 }), /1 tests passed; expected at least 5/);
});
