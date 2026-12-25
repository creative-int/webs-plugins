/** Reads a checkout. Tests point it at a damaged copy. */
import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, readdirSync, readFileSync, readlinkSync } from "node:fs";
import { join } from "node:path";

export type Repo = {
	root: string;
	/** Every tracked file, and every new file that git does not ignore. */
	files: string[];
	read(path: string): string;
	json(path: string): Record<string, unknown>;
	link(path: string): string | null;
};

const BINARY = /\.(?:png|jpg|webp|ico)$/;
export const isText = (path: string) => !BINARY.test(path);

export function openRepo(root: string): Repo {
	const files = existsSync(join(root, ".git")) ? fromGit(root) : fromDisk(root);
	const read = (path: string) => readFileSync(join(root, path), "utf8");
	return {
		root,
		files,
		read,
		json: (path) => JSON.parse(read(path)) as Record<string, unknown>,
		link: (path) => (lstatSync(join(root, path)).isSymbolicLink() ? readlinkSync(join(root, path)) : null),
	};
}

function fromGit(root: string): string[] {
	const out = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
		cwd: root,
		encoding: "utf8",
	});
	return [...new Set(out.split("\0"))].filter((path) => path && existsSync(join(root, path))).sort();
}

function fromDisk(root: string): string[] {
	return readdirSync(root, { recursive: true, withFileTypes: true })
		.filter((entry) => !entry.isDirectory())
		.map((entry) => join(entry.parentPath, entry.name).slice(root.length + 1))
		.filter((path) => !path.split("/").includes("node_modules"))
		.sort();
}
