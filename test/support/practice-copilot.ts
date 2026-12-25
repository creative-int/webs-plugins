/**
 * A stand-in for GitHub Copilot CLI, to test the proof in
 * tooling/prove-clients.ts. It does what the README's commands ask for, on
 * disk and with the practice server, and always reports success.
 *
 * The first argument is `other-words`, which prints other text than the real
 * client, or the name of one thing that goes wrong in the installed copy or
 * after its removal.
 */
import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { appendFileSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { webs } from "../../webs.config.ts";

const [way = "", ...args] = process.argv.slice(2);
const home = join(homedir(), ".copilot");
const catalog = join(home, "catalog");
const copy = join(home, "installed-plugins/webs/webs");

const GOES_WRONG: Record<string, () => void> = {
	"missing-skill": () => rmSync(join(copy, "skills/webs-context"), { recursive: true }),
	"changed-skill": () => appendFileSync(join(copy, "skills/webs-memory/SKILL.md"), "\nOne more line.\n"),
	"missing-file": () => rmSync(join(copy, "LICENSE")),
	"extra-file": () => writeFileSync(join(copy, "hooks.json"), "{}"),
	"other-address": () => writeFileSync(join(copy, ".mcp.json"), JSON.stringify({ mcpServers: { webs: { type: "http", url: "https://example.com/mcp" } } })),
};

const STEPS: Record<string, () => void | Promise<void>> = {
	"plugin marketplace add creative-int/webs-plugins": () => git("clone", "-q", "https://github.com/creative-int/webs-plugins", catalog),
	"plugin marketplace update webs": () => git("-C", catalog, "pull", "-q"),
	"plugin install webs@webs": install,
	"plugin update webs@webs": install,
	"mcp list": () => {
		if (existsSync(catalog) || way === "still-listed") say("  webs (http)");
	},
	"plugin uninstall webs@webs": () => {
		if (way !== "leftover") rmSync(copy, { recursive: true });
	},
	"plugin marketplace remove webs": () => rmSync(catalog, { recursive: true }),
	"": signIn,
};

function git(...command: string[]) {
	execFileSync("git", command);
}

function say(words: string) {
	console.log(way === "other-words" ? "Done." : words);
}

function install() {
	rmSync(copy, { recursive: true, force: true });
	cpSync(join(catalog, "plugins/webs"), copy, { recursive: true });
	GOES_WRONG[way]?.();
	say("Installed 4 skills.");
}

/** Signs in with a code, keeps the sign-in in a file, asks for the tools, and stays open. */
async function signIn() {
	const { mcpServers } = JSON.parse(readFileSync(join(catalog, "plugins/webs/.mcp.json"), "utf8")) as { mcpServers: { webs: { url: string } } };
	const { url } = mcpServers.webs;
	const verifier = randomUUID() + randomUUID();
	const page = new URL("/mcp/authorize", url);
	page.searchParams.set("redirect_uri", "http://127.0.0.1/back");
	page.searchParams.set("code_challenge", createHash("sha256").update(verifier).digest("base64url"));
	page.searchParams.set("code_challenge_method", "S256");
	const approved = await fetch(page, { redirect: "manual" });
	const code = new URL(approved.headers.get("location") ?? "").searchParams.get("code") ?? "";
	const answer = await fetch(new URL("/mcp/token", url), {
		method: "POST",
		body: new URLSearchParams({ grant_type: "authorization_code", code, code_verifier: verifier }),
	});
	const signedIn = (await answer.json()) as { access_token: string };
	mkdirSync(join(home, "sign-ins"), { recursive: true });
	writeFileSync(join(home, "sign-ins/webs.json"), JSON.stringify(signedIn));
	await fetch(url, {
		method: "POST",
		headers: { authorization: `Bearer ${signedIn.access_token}` },
		body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
	});
	say(['  "status": "connected"', ...webs.contract.tools.map((tool) => `  ${tool.name}: listed`)].join("\n"));
	setTimeout(() => {}, 60_000);
}

const step = STEPS[args.join(" ")];
if (step) {
	console.log(`may replace itself: ${process.env.COPILOT_AUTO_UPDATE === "false" ? "no" : "yes"}`);
	await step();
} else {
	console.error(`the stand-in does not know: copilot ${args.join(" ")}`);
	process.exitCode = 2;
}
