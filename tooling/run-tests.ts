/**
 * Runs test/*.test.ts and refuses a green result that proves nothing: a
 * skipped or unfinished test, an empty file, or fewer tests than recorded.
 *
 *   pnpm test
 */
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { run } from "node:test";
import { spec } from "node:test/reporters";

/** Raise this when you add tests. */
export const EXPECTED = { files: 7, tests: 229 };

export type Count = { passed: number; failed: number; skipped: string[]; byFile: Map<string, number> };

export async function runTests(files: string[], out: NodeJS.WritableStream | null = null): Promise<Count> {
	const count: Count = { passed: 0, failed: 0, skipped: [], byFile: new Map(files.map((file) => [file, 0])) };
	const stream = run({ files, concurrency: true });
	stream.on("test:pass", ({ name, skip, todo, file, details }) => {
		if (skip !== undefined || todo !== undefined) count.skipped.push(name);
		else if (details.type !== "suite" && file && name !== file && !files.includes(name)) {
			count.passed += 1;
			count.byFile.set(file, (count.byFile.get(file) ?? 0) + 1);
		}
	});
	stream.on("test:fail", () => {
		count.failed += 1;
	});
	if (out) stream.compose(spec).pipe(out);
	else stream.resume();
	await new Promise((resolve, reject) => stream.once("end", resolve).once("error", reject));
	return count;
}

export function verdict(count: Count, expected: { files: number; tests: number }): string[] {
	return [
		...(count.failed > 0 ? [`${count.failed} failed`] : []),
		...count.skipped.map((name) => `skipped: ${name}`),
		...[...count.byFile].filter(([, tests]) => tests === 0).map(([file]) => `no test ran in ${file}`),
		...(count.byFile.size < expected.files ? [`${count.byFile.size} test files; expected at least ${expected.files}`] : []),
		...(count.passed < expected.tests ? [`${count.passed} tests passed; expected at least ${expected.tests}`] : []),
	];
}

if (import.meta.main) {
	const folder = join(import.meta.dirname, "..", "test");
	const files = readdirSync(folder)
		.filter((name) => name.endsWith(".test.ts"))
		.map((name) => join(folder, name));
	const problems = verdict(await runTests(files, process.stdout), EXPECTED);
	if (problems.length > 0) {
		console.error(`\n${problems.join("\n")}`);
		process.exitCode = 1;
	}
}
