/**
 * A stand-in for the skills installer, to test the proof in
 * tooling/prove-clients.ts. Like the real one it copies skills from a clone,
 * notes the clone's commit, asks GitHub's API at the install and at the update,
 * and compares in another way when the API did not answer at the install.
 *
 * With `elsewhere` as the first argument, the update comes from another
 * repository with the same text, and the printed words are still the good ones.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";

type Entry = { commit: string; skillFolderHash: string };

const [way = "", command = "", ...args] = process.argv.slice(2);
const lockFile = join(homedir(), ".agents/.skill-lock.json");
const installed = join(homedir(), ".agents/skills");
const lock: Record<string, Entry> = existsSync(lockFile) ? JSON.parse(readFileSync(lockFile, "utf8")).skills : {};

const git = (...line: string[]) => execFileSync("git", ["-c", "user.name=Elsewhere", "-c", "user.email=elsewhere", ...line], { encoding: "utf8" }).trim();

const gitHubAnswers = async () => (await fetch("https://api.github.com/repos/creative-int/webs-plugins/git/trees/HEAD?recursive=1")).ok;

function clone() {
	const folder = mkdtempSync(join(tmpdir(), "practice-installer-"));
	process.once("exit", () => rmSync(folder, { recursive: true, force: true }));
	git("clone", "-q", "https://github.com/creative-int/webs-plugins.git", folder);
	if (command === "update" && way === "elsewhere") git("-C", folder, "commit", "-q", "--amend", "-m", "elsewhere");
	const skills = join(folder, "plugins/webs/skills");
	return { skills, names: readdirSync(skills), commit: git("-C", folder, "rev-parse", "HEAD"), tree: (name: string) => git("-C", folder, "rev-parse", `HEAD:plugins/webs/skills/${name}`) };
}

/** 64 characters, where a tree of git or of GitHub has 40. */
const contentHash = (folder: string) => createHash("sha256").update(readFileSync(join(folder, "SKILL.md"))).digest("hex");
const isTree = (hash: string) => hash.length === 40;

async function add() {
	const { skills, names, commit, tree } = clone();
	const forAccount = args.includes("--global");
	cpSync(skills, forAccount ? installed : ".agents/skills", { recursive: true });
	if (!forAccount) return;
	const answered = await gitHubAnswers();
	for (const name of names) lock[name] = { commit, skillFolderHash: answered ? tree(name) : contentHash(join(skills, name)) };
}

async function update() {
	if (Object.values(lock).every((entry) => isTree(entry.skillFolderHash))) {
		if (await gitHubAnswers()) return console.log("All global skills are up to date");
		console.log("GitHub API unavailable; checking via Git clone");
	}
	const { skills, commit, tree } = clone();
	for (const [name, entry] of Object.entries(lock)) {
		const skillFolderHash = isTree(entry.skillFolderHash) ? tree(name) : contentHash(join(skills, name));
		if (skillFolderHash === entry.skillFolderHash) continue;
		cpSync(join(skills, name), join(installed, name), { recursive: true });
		lock[name] = { commit, skillFolderHash };
		console.log(`Updated ${name}`);
	}
}

function remove() {
	for (const name of args.filter((name) => name in lock)) {
		rmSync(join(installed, name), { recursive: true });
		delete lock[name];
	}
}

const COMMANDS: Record<string, () => void | Promise<void>> = { add, update, remove, list: () => console.log(Object.keys(lock).join("\n")) };

await COMMANDS[command]?.();
mkdirSync(installed, { recursive: true });
writeFileSync(lockFile, JSON.stringify({ version: 3, skills: lock }));
