import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { openRepo } from "../../tooling/repo.ts";

export const ROOT = join(import.meta.dirname, "..", "..");

export type Copy = {
	root: string;
	read(path: string): string;
	write(path: string, text: string): void;
	remove(path: string): void;
	/** Replaces text and fails when nothing changes, so that a stale mistake cannot pass for a caught one. */
	change(path: string, from: string | RegExp, to: string): void;
	append(path: string, text: string): void;
};

/** Runs `body` on a throwaway copy of every file in this checkout. */
export async function withCopy<T>(body: (copy: Copy) => T | Promise<T>): Promise<T> {
	const root = mkdtempSync(join(tmpdir(), "webu-plugins-"));
	try {
		for (const path of openRepo(ROOT).files) {
			mkdirSync(dirname(join(root, path)), { recursive: true });
			cpSync(join(ROOT, path), join(root, path), { verbatimSymlinks: true });
		}
		const read = (path: string) => readFileSync(join(root, path), "utf8");
		const write = (path: string, text: string) => {
			mkdirSync(dirname(join(root, path)), { recursive: true });
			writeFileSync(join(root, path), text);
		};
		return await body({
			root,
			read,
			write,
			remove: (path) => rmSync(join(root, path), { recursive: true }),
			change(path, from, to) {
				const before = read(path);
				const after = before.replace(from, () => to);
				if (after === before) throw new Error(`${path}: the planted mistake changes nothing`);
				write(path, after);
			},
			append: (path, text) => write(path, read(path) + text),
		});
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
}
