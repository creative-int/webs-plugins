/**
 * Runs the README's own commands in the real clients, and checks what they did.
 *
 *   pnpm prove:clients                        every client
 *   pnpm prove:clients --only claude,pi       some of them
 *   pnpm prove:clients --latest               the newest client versions, not the ones listed below; pi-old stays old
 *   pnpm prove:clients --from <revision>      installs that revision first, then updates to this one
 *
 * Each client gets an empty home folder, a local copy of this repository in
 * place of GitHub, and a local practice server in place of Webu. So this
 * proves the package and the clients' steps. It does not prove the live
 * service, and it needs the network only to download the clients.
 *
 * Needs git, python3 (for a terminal) and npm, on Linux or macOS.
 */
import { execFileSync, spawn } from "node:child_process";
import { appendFileSync, chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir, hostname, tmpdir, userInfo } from "node:os";
import { delimiter, dirname, join, relative } from "node:path";
import { parseArgs } from "node:util";
import { type PracticeModel, startPracticeModel } from "../test/support/practice-model.ts";
import { type PracticeServer, startPracticeServer } from "../test/support/practice-server.ts";
import { type InstallPath, type Stage, webs } from "../webs.config.ts";
import { PAYLOAD } from "./generate.ts";
import { isText, openRepo } from "./repo.ts";

const USAGE = `Usage: pnpm prove:clients [--only <names>] [--latest] [--from <revision>] [--keep] [--show]

  --only <names>      claude, claude-direct, codex, codex-direct, copilot, pi, pi-old, skills, curl
  --latest            use the newest version of each client except pi-old
  --from <revision>   install that revision first, then update to this checkout
  --keep              keep the working folder and print its path
  --show              print what every command printed, also when all is well
`;

const ROOT = join(import.meta.dirname, "..");
const GITHUB = "https://github.com/creative-int/webs-plugins";
const SKILLS = webs.skills.map((skill) => skill.name);
const MARK = "This line was added by the update.";
const PI = "@earendil-works/pi-coding-agent";

/** Where each client keeps what we look for. */
type Client = {
	/** npm packages and tested versions; the client itself comes first. */
	packages?: Array<[name: string, version: string]>;
	/** True when the proof is about this version, so that `--latest` leaves it alone. */
	fixed?: true;
	/** Which section of the README it follows. */
	path: string;
	prove(lab: Lab): Promise<void>;
};

const CLAUDE: [string, string] = ["@anthropic-ai/claude-code", "2.1.358"];
const CODEX: [string, string] = ["@openai/codex", "0.180.0"];
const INSTALLER: [string, string] = ["skills", "1.12.2"];

export const CLIENTS: Record<string, Client> = {
	claude: { packages: [CLAUDE, INSTALLER], path: "claude-code", prove: proveClaude },
	"claude-direct": { packages: [CLAUDE], path: "claude-code-connection", prove: proveClaudeDirect },
	codex: { packages: [CODEX], path: "codex", prove: proveCodex },
	"codex-direct": { packages: [CODEX], path: "codex-connection", prove: proveCodexDirect },
	copilot: { packages: [["@github/copilot", "1.0.129"]], path: "copilot-cli", prove: proveCopilot },
	pi: { packages: [[PI, "1.11.0"]], path: "pi", prove: provePi },
	"pi-old": { packages: [[PI, "0.80.10"]], fixed: true, path: "pi", prove: proveOldPi },
	skills: { packages: [INSTALLER], path: "skills", prove: proveSkills },
	curl: { path: "any-client", prove: proveCurl },
};

/** One client's isolated world. */
type Lab = {
	home: string;
	origin: string;
	server: PracticeServer;
	path: InstallPath;
	/** True when the first install is an earlier revision. */
	fromEarlier: boolean;
	/** Runs a command, and stops the proof when it fails, or when it should fail and does not. */
	run(command: string, options?: { fails?: boolean; env?: Record<string, string> }): Promise<string>;
	/** What the last command printed. */
	printed(): string;
	/** Runs every command the README gives for this stage and returns what they printed. */
	stage(name: Stage): Promise<string>;
	/** Starts a command in a terminal and approves every sign-in page it opens. */
	terminal(command: string): Screen;
	/** Publishes this checkout, or the marked copy, as the newest commit. */
	publishUpdate(): void;
	/** Records something seen, or stops the proof. */
	see(what: string, seen: unknown): void;
	note(what: string): void;
	files(folder: string): string[];
	/** True when a file under the home folder holds a sign-in the practice server gave out. */
	holdsSignIn(folder: string): boolean;
};

type Screen = {
	text(): string;
	waitFor(pattern: RegExp, what: string): Promise<string>;
	type(line: string): Promise<void>;
	exit(): Promise<number | null>;
	stop(): void;
};

async function proveClaude(lab: Lab) {
	const first = await lab.stage("install");
	if (!lab.fromEarlier) lab.see("the install prints no warning", !/warn|not installed|failed/i.test(first));
	const before = claudeCopy(lab);
	lab.see("asks for a sign-in", /plugin:webs:webs: \S+ .*Needs authentication/.test(await lab.stage("check")));
	await signIn(lab, /Authenticated with/);
	lab.see("connected", /plugin:webs:webs: \S+ .*Connected/.test(await lab.stage("check")));

	lab.publishUpdate();
	await lab.stage("update");
	const after = claudeCopy(lab);
	lab.see(`updated from ${before.version} to ${after.version}`, before.version !== after.version);
	lab.see("holds the new skill text", isUpdated(after.folder));
	lab.see("the installed copy holds only the plugin", sameFiles(lab.files(after.folder), payloadFiles()));
	const size = lab.files(after.folder).reduce((sum, file) => sum + statSync(join(after.folder, file)).size, 0);
	lab.see(`${lab.files(after.folder).length} files, ${Math.round(size / 1000)} KB`, size < 150_000);
	lab.see("still signed in", /plugin:webs:webs: \S+ .*Connected/.test(await lab.stage("check")));

	const model = await startPracticeModel({ tool: "recall", input: { query: "queues" } });
	try {
		const ask = claudeAsk(lab, model);
		const rules = webs.unattended.claude.plugin;
		await proveUnattended(
			lab,
			model,
			{ without: () => ask(), with: () => ask(rules), save: () => ask(rules, "save"), allowed: () => ask(`${rules},${forSave(rules)}`, "save") },
			/haven't granted it/,
		);

		await lab.run(webs.installPaths.flatMap((path) => (path.id === "skills" ? path.install : [])).map((step) => ("run" in step ? step.run : "")).join(""));
		await ask(rules);
		lab.see("plugin and installer together show every skill twice", SKILLS.every((name) => shows(model, `webs:${name}`) && shows(model, name)));
		await lab.run(separateSkillsRemoval());
		await ask(rules);
		lab.see("the README's line removes the second set", SKILLS.every((name) => shows(model, `webs:${name}`) && !shows(model, name)));

		await proveReturning(lab, model, {
			ask: () => ask(rules),
			signInAgain: () => signIn(lab, /Authenticated with/),
			asksForSignIn: async () => /plugin:webs:webs: \S+ .*Needs authentication/.test(await lab.stage("check")),
		});
	} finally {
		model.close();
	}

	await lab.stage("signOut");
	lab.see("signed out", !lab.holdsSignIn(".claude"));
	await lab.stage("remove");
	lab.see("removed", !/webs/.test(await lab.stage("check")) && !/webs/.test(await lab.run("claude plugin list")));
}

/** Runs one unattended question in Claude Code; the practice model answers it with one tool call. */
const claudeAsk = (lab: Lab, model: PracticeModel) => async (rules?: string, tool = "recall") => {
	model.call = tool === "save" ? SAVE : RECALL;
	// Tool search would hide the tools from the practice model, which does not search.
	const env = { ANTHROPIC_BASE_URL: model.origin, ANTHROPIC_API_KEY: "practice", ENABLE_TOOL_SEARCH: "false" };
	await lab.run(`claude -p "Have we seen anything on this before?"${rules ? ` --allowedTools ${rules}` : ""}`, { env });
	return model.requests.at(-1) ?? "";
};

const RECALL = { tool: "recall", input: { query: "queues" } };
const SAVE = { tool: "save", input: { urls: ["https://example.com/"], task: "practice", why: "practice" } };

/** A skill's name as clients list it, not as part of a longer name. */
const shows = (model: PracticeModel, name: string) => new RegExp(`(?<![\\w:/-])${name}(?![\\w/-])`).test(model.requests.at(-1) ?? "");

/** The removal command, from the README's troubleshooting line. */
function separateSkillsRemoval(): string {
	const line = /Remove the separate ones: `([^`]+)`/.exec(readFileSync(join(ROOT, "README.md"), "utf8"))?.[1];
	if (!line) throw new Error("README.md does not say how to remove the separate skills");
	return line;
}

async function signIn(lab: Lab, done: RegExp) {
	const screen = lab.terminal(command(lab.path, "signIn"));
	await screen.waitFor(done, "the sign-in");
	await screen.exit();
}

/**
 * On a busy machine a client may put the question before its connection is up. A question without Webu's tools shows
 * nothing about them, so it is put again, at most twice, and the result says so.
 */
async function withTools(lab: Lab, model: PracticeModel, what: string, ask: () => Promise<string>): Promise<string> {
	for (let left = 2; ; left--) {
		const sent = await ask();
		if (webuTools(model).length > 0 || left === 0) return sent;
		lab.note(`${what}: asked again, because the client began before Webu's tools were there`);
	}
}

/**
 * With nobody to approve, a tool is refused until the README's setting allows it, and `save` stays refused. At the end
 * `save` is allowed too and must arrive: a save that slipped through before would have been seen.
 */
async function proveUnattended(
	lab: Lab,
	model: PracticeModel,
	ask: Record<"without" | "with" | "save" | "allowed", () => Promise<string>>,
	refused: RegExp,
) {
	const isRefused = async (what: string, question: () => Promise<string>, tool: string) => {
		const answer = toolAnswer(await withTools(lab, model, what, question));
		lab.see(`${what}${refused.test(answer) ? "" : ` (the model was told: ${answer.slice(0, 300)})`}`, refused.test(answer) && !called(lab, tool));
	};
	await isRefused("unattended, a tool is refused without the README's setting", ask.without, "recall");
	const setting = "with the setting, one completed call";
	await withTools(lab, model, setting, ask.with);
	lab.see(setting, calledTool(lab) === "recall");
	seeFirstContact(lab);
	await isRefused("and `save` is still refused", ask.save, "save");
	const allowed = "a `save` that a person allows arrives, so one that slipped through would have been seen";
	await withTools(lab, model, allowed, ask.allowed);
	lab.see(allowed, called(lab, "save"));
}

/** The last answer of a tool in what a client sent to the model, without the client's own standing text. */
function toolAnswer(sent: string): string {
	type Part = { type?: string; output?: unknown; content?: unknown };
	const body = JSON.parse(sent || "{}") as { input?: Part[]; messages?: Part[] };
	const parts = body.input ?? (body.messages ?? []).flatMap((message) => (Array.isArray(message.content) ? (message.content as Part[]) : []));
	const last = parts.filter((part) => part.type === "tool_result" || part.type?.endsWith("_output")).at(-1);
	return JSON.stringify(last?.output ?? last?.content ?? "");
}

/** The README's setting for one tool, turned into the same setting for `save`. */
const forSave = (setting: string) =>
	setting.startsWith("[")
		? setting.replace(/\n\n[\s\S]*/, "\n").replace(/\.tools\.\w+\]/, ".tools.save]")
		: setting.replace(/,.*/, "").replace(/[^_]+$/, "save");

/** What a person meets after the first day: an expired sign-in, a limit, a narrower sign-in, a revoked one. */
async function proveReturning(
	lab: Lab,
	model: PracticeModel,
	client: { ask(): Promise<string>; signInAgain(): Promise<void>; asksForSignIn(): Promise<boolean> },
) {
	const calls = () => lab.server.log.filter((entry) => entry.signedIn && entry.tool).length;
	const before = calls();
	lab.server.expire();
	const renews = "an expired sign-in renews by itself";
	await withTools(lab, model, renews, client.ask);
	lab.see(renews, calls() === before + 1);

	const message = "You have reached the limit for now. Try again in 42 minutes.";
	lab.server.behaviour.refusal = { message, code: "RATE_LIMITED" };
	const words = "a refusal reaches the model in the service's words";
	lab.see(words, toolAnswer(await withTools(lab, model, words, client.ask)).includes(message));
	delete lab.server.behaviour.refusal;

	lab.server.revoke();
	await client.ask();
	lab.see("a revoked sign-in leaves no Webu tools", webuTools(model).length === 0);
	lab.see("and the client asks for a sign-in", await client.asksForSignIn());

	const scopes = ["read", "recall"];
	lab.server.behaviour.scopes = scopes;
	await client.signInAgain();
	const narrower = "a narrower sign-in shows only its tools";
	await withTools(lab, model, narrower, client.ask);
	const allowed = webs.contract.tools.filter((tool) => tool.scopes.some((scope) => scopes.includes(scope))).map((tool) => tool.name);
	lab.see(narrower, sameFiles(webuTools(model), allowed));
}

const webuTools = (model: PracticeModel) =>
	model.tools().flatMap((name) => /^mcp__(?:plugin_webs_)?webs(?:__|\/)+(\w+)$/.exec(name)?.[1] ?? []);

function claudeCopy(lab: Lab): { version: string; folder: string } {
	const installed = JSON.parse(readFileSync(join(lab.home, ".claude/plugins/installed_plugins.json"), "utf8")) as {
		plugins: Record<string, Array<{ version: string; installPath: string }>>;
	};
	const copy = installed.plugins["webs@webs"]?.[0];
	if (!copy) throw new Error("Claude Code does not list webs@webs");
	const skills = skillsIn(join(copy.installPath, "skills"));
	lab.see(`4 skills (${copy.version})`, sameFiles(skills, SKILLS));
	return { version: copy.version, folder: copy.installPath };
}

async function proveClaudeDirect(lab: Lab) {
	// The Windows command prompt does not remove quotes, so the command must work when split at its spaces.
	lab.see("the command holds no quotes", !/['"]/.test(command(lab.path, "install")));
	await lab.stage("install");
	await signIn(lab, /Authenticated with/);
	lab.see("connected", /^webs: \S+ .*Connected/m.test(await lab.stage("check")));
	const model = await startPracticeModel(RECALL);
	try {
		const ask = claudeAsk(lab, model);
		const rules = webs.unattended.claude.connection;
		await proveUnattended(
			lab,
			model,
			{ without: () => ask(), with: () => ask(rules), save: () => ask(rules, "save"), allowed: () => ask(`${rules},${forSave(rules)}`, "save") },
			/haven't granted it/,
		);
	} finally {
		model.close();
	}
	await lab.stage("signOut");
	lab.see("signed out", !lab.holdsSignIn(".claude"));
	await lab.stage("remove");
	lab.see("removed", !/^webs:/m.test(await lab.stage("check")));
}

async function proveCodex(lab: Lab) {
	await lab.stage("install");
	const copy = codexCopy(lab);
	lab.see("4 skills", sameFiles(skillsIn(join(copy, "skills")), SKILLS));
	lab.see("asks for a sign-in", /^webs .*Not logged in/m.test(await lab.stage("check")));

	await signIn(lab, /Successfully logged in/);
	lab.see("signed in", /^webs .*OAuth/m.test(await lab.stage("check")));

	lab.publishUpdate();
	await lab.stage("update");
	lab.see("holds the new skill text", isUpdated(codexCopy(lab)));

	const model = await startPracticeModel(RECALL);
	try {
		const ask = codexAsk(lab, model);
		await proveUnattended(
			lab,
			model,
			codexAsks(lab, webs.unattended.codex.plugin, ask),
			CODEX_REFUSES,
		);
		lab.see("the model gets the skills' names", SKILLS.every((name) => model.requests.at(-1)?.includes(`webs:${name}`)));
		const says = (text: string) => text.includes("Not for secrets, preferences, chat history");
		lab.see("without what they are for", !says(await ask()));
		lab.see("and with it, when Codex starts as the README says", says(await ask("recall", codexFlag(lab.path))));

		await proveReturning(lab, model, {
			ask: () => ask(),
			signInAgain: () => signIn(lab, /Successfully logged in/),
			asksForSignIn: async () => /"webs".*authentication required; sign in/.test(lab.printed()),
		});
	} finally {
		model.close();
	}

	await lab.stage("signOut");
	lab.see("signed out", !lab.holdsSignIn(".codex"));
	await lab.stage("remove");
	lab.see("removed", !/^webs /m.test(await lab.stage("check")) && !existsSync(join(lab.home, ".codex/plugins/cache/webs/webs")));
}

/** Runs one unattended question in Codex; the practice model answers it with one tool call. */
const codexAsk = (lab: Lab, model: PracticeModel) => async (tool = "recall", flags = "") => {
	model.call = tool === "save" ? SAVE : RECALL;
	const provider = `model_providers.practice={name="practice",base_url="${model.origin}/v1",wire_api="responses"}`;
	await lab.run(`codex exec --skip-git-repo-check ${flags} -c model=practice -c model_provider=practice -c '${provider}' "Have we seen anything on this before?"`);
	return model.requests.at(-1) ?? "";
};

const CODEX_REFUSES = /approval|cancell?ed/i;

const codexAsks = (lab: Lab, block: string, ask: (tool?: string) => Promise<string>) => ({
	without: () => ask(),
	with: () => (allowInCodex(lab, block), ask()),
	save: () => ask("save"),
	allowed: () => (allowInCodex(lab, forSave(block)), ask("save")),
});

/** Adds the README's setting once, also when the question after it is put again. */
function allowInCodex(lab: Lab, block: string) {
	const config = join(lab.home, ".codex/config.toml");
	if (!readIfThere(config).includes(block)) appendFileSync(config, `\n${block}`);
}

/** The flag that the README's Codex section names. */
function codexFlag(path: InstallPath): string {
	const flag = /start Codex with `([^`]+)`/.exec(path.note ?? "")?.[1];
	if (!flag) throw new Error("the README names no flag for skill descriptions");
	return flag;
}

function codexCopy(lab: Lab): string {
	const folder = join(lab.home, ".codex/plugins/cache/webs/webs");
	const copies = existsSync(folder) ? readdirSync(folder) : [];
	if (copies.length !== 1 || !copies[0]) throw new Error(`Codex holds ${copies.length} copies of the plugin`);
	return join(folder, copies[0]);
}

async function proveCodexDirect(lab: Lab) {
	const install = lab.terminal(command(lab.path, "install"));
	await install.waitFor(/Successfully logged in/, "the sign-in that this command starts by itself");
	await install.exit();
	lab.see("signed in", /^webs .*OAuth/m.test(await lab.stage("check")));
	const model = await startPracticeModel(RECALL);
	try {
		const ask = codexAsk(lab, model);
		await proveUnattended(
			lab,
			model,
			codexAsks(lab, webs.unattended.codex.connection, ask),
			CODEX_REFUSES,
		);
	} finally {
		model.close();
	}
	await lab.stage("signOut");
	lab.see("signed out", !lab.holdsSignIn(".codex"));
	await lab.stage("remove");
	lab.see("removed", !/^webs /m.test(await lab.stage("check")));
}

async function proveCopilot(lab: Lab) {
	await lab.stage("install");
	copilotCopy(lab);
	await lab.stage("check");

	const screen = lab.terminal("copilot");
	await waitUntil(() => lab.server.log.some((entry) => entry.signedIn && entry.rpc === "tools/list"), "the sign-in that Copilot starts by itself");
	screen.stop();
	lab.see("signs in when it starts, and asks for the tools", true);

	lab.publishUpdate();
	await lab.stage("update");
	const copy = copilotCopy(lab);
	lab.see("holds the new skill text", isUpdated(copy));
	const changed = changes(lab, copy, join(lab.origin, PAYLOAD));
	lab.see(changed.join(", ") || "the installed copy is the published plugin, file for file", changed.length === 0);
	await lab.stage("remove");
	const listed = await lab.stage("check");
	lab.see("removed", !existsSync(copy) && !/webs/.test(listed));
	lab.note("the stored sign-in stays until it is revoked in Webu, as the README says");
}

/** Read from the files that Copilot loads. The words it prints change between versions, so they decide nothing here. */
function copilotCopy(lab: Lab): string {
	const copy = join(lab.home, ".copilot/installed-plugins/webs/webs");
	lab.see("4 skills", sameFiles(skillsIn(join(copy, "skills")), SKILLS));
	const { mcpServers } = JSON.parse(readFileSync(join(copy, ".mcp.json"), "utf8")) as { mcpServers: Record<string, { url?: string }> };
	lab.see("1 server", Object.keys(mcpServers).join() === "webs" && mcpServers.webs?.url === lab.server.url);
	return copy;
}

/** What differs between an installed copy and the published plugin. */
function changes(lab: Lab, copy: string, published: string): string[] {
	const [found, expected] = [lab.files(copy), lab.files(published)];
	return [
		...expected.filter((file) => !found.includes(file)).map((file) => `${file}: missing`),
		...found.filter((file) => !expected.includes(file)).map((file) => `${file}: was never published`),
		...expected
			.filter((file) => found.includes(file) && !readFileSync(join(copy, file)).equals(readFileSync(join(published, file))))
			.map((file) => `${file}: differs from the published file`),
	];
}

async function provePi(lab: Lab) {
	await lab.stage("install");
	const model = await startPracticeModel({ tool: "codemode", input: { code: "return await tools.mcp__webs__readiness({})" } });
	const pi = startPi(lab, model.origin);
	try {
		lab.see("asks for a sign-in", await pi.waitFor(/webs: needs sign-in/, "the warning"));
		pi.say("/mcp login webs");
		await pi.waitFor(/Signed in to MCP server \\"webs\\" \(7 tools\)/, "the sign-in");
		lab.see("signed in, 7 tools", true);
		pi.say("Is Webu ready?");
		await pi.waitFor(/"agent_settled"/, "the answer");
		lab.see("one completed call", calledTool(lab) === "readiness" && /\\"tool\\":\\"readiness\\"/.test(pi.text()));

		const skills = await pi.commands();
		lab.see("4 skills", sameFiles(skills.filter((name) => name.startsWith("skill:")).map((name) => name.slice(6)), SKILLS));

		pi.say("/mcp logout webs");
		await waitUntil(() => !lab.holdsSignIn(".pi"), "the sign-out");
		lab.see("signed out", true);
	} finally {
		pi.stop();
		model.close();
	}
	lab.publishUpdate();
	await lab.stage("update");
	lab.see("holds the new skill text", isUpdated(join(lab.home, ".pi/agent/git/github.com/creative-int/webs-plugins", PAYLOAD)));
	await lab.stage("remove");
	lab.see("removed", !/webs-plugins/.test(await lab.run("pi list")));
}

async function proveOldPi(lab: Lab) {
	await lab.stage("install");
	const model = await startPracticeModel({ tool: "none" });
	const pi = startPi(lab, model.origin);
	try {
		const skills = await pi.commands();
		lab.see("starts with 4 skills", sameFiles(skills.filter((name) => name.startsWith("skill:")).map((name) => name.slice(6)), SKILLS));
		lab.see("says which version it needs", /Pi 0\.99\.0 or later/.test(pi.text()));
	} finally {
		pi.stop();
		model.close();
	}
}

/** Drives Pi over its own command channel, with the practice model. */
function startPi(lab: Lab, modelOrigin: string) {
	const cost = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
	writeFileSync(
		join(lab.home, ".pi/agent/models.json"),
		JSON.stringify({
			providers: {
				practice: {
					baseUrl: modelOrigin,
					api: "anthropic-messages",
					apiKey: "practice",
					models: [{ id: "practice", name: "practice", reasoning: false, input: ["text"], contextWindow: 200000, maxTokens: 4096, cost }],
				},
			},
		}),
	);
	const screen = lab.terminal("exec pi --mode rpc --provider practice --model practice 2>&1");
	const send = (message: object) => screen.type(JSON.stringify(message));
	return {
		text: screen.text,
		waitFor: screen.waitFor,
		stop: screen.stop,
		say: (message: string) => void send({ type: "prompt", message }),
		async commands(): Promise<string[]> {
			await send({ type: "get_commands" });
			const answer = await screen.waitFor(/^\{[^\n]*"command":"get_commands"[^\n]*"commands":\[[^\n]*\n/m, "the command list");
			return (JSON.parse(answer) as { data: { commands: Array<{ name: string }> } }).data.commands.map((item) => item.name);
		},
	};
}

/**
 * The installer asks GitHub's API about the published repository, and works in another way when no answer comes. So the
 * whole trial leaves the API out: from the install on, the installer compares with a clone, here of the practice one.
 */
const noGitHubApi = `const go = fetch;
globalThis.fetch = (to, options) =>
	new URL(to.url ?? to).hostname === "api.github.com" ? Promise.resolve(new Response("", { status: 503 })) : go(to, options);`;

async function proveSkills(lab: Lab) {
	const run = (text: string) => lab.run(text, { env: { NODE_OPTIONS: `--import=data:text/javascript,${encodeURIComponent(noGitHubApi)}` } });
	await run(command(lab.path, "install"));
	const folder = join(lab.home, ".agents/skills");
	lab.see("4 skills for the account", sameFiles(skillsIn(folder), SKILLS));
	const listed = await run(command(lab.path, "check"));
	lab.see("listed", SKILLS.every((name) => listed.includes(name)));

	lab.publishUpdate();
	// Without a changed skill, an update that does nothing would pass the next two lines.
	const newest = lastChange(lab, ".");
	if (!SKILLS.some((name) => lastChange(lab, skillPath(name)) === newest)) throw new Error("that revision has the same skills, so an update would show nothing");
	await run(command(lab.path, "update"));
	lab.see("holds the new skill text", isUpdated(dirname(folder)));
	const strays = straySkills(lab);
	lab.see(["which came from the practice repository", ...strays].join("; "), strays.length === 0);
	await run(command(lab.path, "remove"));
	lab.see("removed", skillsIn(folder).length === 0);

	await run(command(lab.path, "install").replace(" --global", ""));
	lab.see("4 skills for one project", sameFiles(skillsIn(join(lab.home, "work/.agents/skills")), SKILLS));
}

/**
 * The installer notes for each skill the commit of the clone that it copied the skill from. In the practice repository
 * that is the last commit that changed the skill. No other repository has that commit, whatever its text says.
 */
function straySkills(lab: Lab): string[] {
	const { skills } = JSON.parse(readFileSync(join(lab.home, ".agents/.skill-lock.json"), "utf8")) as { skills: Record<string, { commit?: string }> };
	return SKILLS.flatMap((name) => {
		const from = skills[name]?.commit;
		const published = lastChange(lab, skillPath(name));
		return from === published ? [] : [`${name} is from commit ${from}, not ${published}`];
	});
}

const skillPath = (name: string) => `${PAYLOAD}/skills/${name}`;

/** The newest commit of the practice repository that changed this path. */
const lastChange = (lab: Lab, path: string) => execFileSync("git", ["log", "-1", "--format=%H", "--", path], { cwd: lab.origin, encoding: "utf8" }).trim();

async function proveCurl(lab: Lab) {
	const without = await lab.run(command(lab.path, "check"), { fails: true });
	lab.see("stops with one sentence without a token", /WEBS_API_TOKEN/.test(without) && lab.server.log.length === 0);
	const answer = await lab.run(command(lab.path, "check"), { env: { WEBS_API_TOKEN: lab.server.token } });
	lab.see("returns readiness with a token", calledTool(lab) === "readiness" && answer.includes('\\"status\\":\\"ready\\"'));
}

/** What a client sends before its first tool call. The README tells people that it is no more than this. */
function seeFirstContact(lab: Lab) {
	const sent = lab.server.log.slice(0, lab.server.log.findIndex((entry) => entry.tool)).filter((entry) => entry.path === "/mcp");
	const about = sent.map((entry) => entry.clientInfo).find(Boolean) as Record<string, unknown> | undefined;
	const known = ["name", "title", "version", "description", "websiteUrl", "icons"];
	lab.see(`on connecting it names itself: ${about?.name} ${about?.version}`, about && Object.keys(about).every((key) => known.includes(key)));
	const personal = new RegExp(`${lab.home}|\\b${userInfo().username}\\b|\\b${hostname()}\\b|Have we seen`);
	lab.see("and sends nothing about the person or their work", !sent.some((entry) => personal.test(entry.body ?? "")));
	lab.note(`requests: ${[...new Set(sent.map((entry) => entry.rpc ?? `${entry.method} without a body`))].join(", ")}`);
	const plumbing = ["host", "connection", "content-length"];
	lab.note(`header names: ${[...new Set(sent.flatMap((entry) => entry.headers))].filter((name) => !plumbing.includes(name)).sort().join(", ")}`);
}

const calledTool = (lab: Lab) => lab.server.log.find((entry) => entry.signedIn && entry.tool)?.tool;
const called = (lab: Lab, tool: string) => lab.server.log.some((entry) => entry.signedIn && entry.tool === tool);

const command = (path: InstallPath, stage: Stage) => {
	const commands = path[stage].flatMap((step) => ("run" in step ? [step.run] : []));
	if (commands.length === 0) throw new Error(`the README has no command to ${stage} for ${path.label}`);
	return commands.join(" && ");
};

const skillsIn = (folder: string) =>
	existsSync(folder) ? readdirSync(folder).filter((name) => existsSync(join(folder, name, "SKILL.md"))) : [];
const sameFiles = (found: string[], expected: string[]) => [...found].sort().join() === [...expected].sort().join();
const payloadFiles = () => openRepo(ROOT).files.filter((path) => path.startsWith(`${PAYLOAD}/`)).map((path) => path.slice(PAYLOAD.length + 1));

let updateMark = MARK;
const isUpdated = (folder: string) => readFileSync(join(folder, "skills/webs-save/SKILL.md"), "utf8").includes(updateMark);

async function waitUntil(check: () => boolean, what: string, seconds = 40) {
	const end = Date.now() + seconds * 1000;
	while (!check()) {
		if (Date.now() > end) throw new Error(`waited ${seconds} seconds for ${what}`);
		await new Promise((resolve) => setTimeout(resolve, 150));
	}
}

/** Writes this checkout, or an earlier revision, into `target`, with the practice address in place of the live one. */
function writeTree(target: string, address: string, revision?: string) {
	for (const name of existsSync(target) ? readdirSync(target) : []) if (name !== ".git") rmSync(join(target, name), { recursive: true });
	mkdirSync(target, { recursive: true });
	if (revision) {
		const archive = execFileSync("git", ["archive", "--format=tar", revision], { cwd: ROOT, maxBuffer: 1 << 28 });
		execFileSync("tar", ["-xf", "-"], { cwd: target, input: archive });
	} else {
		for (const path of openRepo(ROOT).files) {
			mkdirSync(dirname(join(target, path)), { recursive: true });
			cpSync(join(ROOT, path), join(target, path), { verbatimSymlinks: true });
		}
	}
	const files = readdirSync(target, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile());
	for (const entry of files) {
		const path = join(entry.parentPath, entry.name);
		if (relative(target, path).startsWith(".git/") || !isText(path)) continue;
		const text = readFileSync(path, "utf8");
		if (text.includes(webs.server.url)) writeFileSync(path, text.replaceAll(webs.server.url, address));
	}
}

function commit(folder: string, message: string) {
	const git = (...args: string[]) =>
		execFileSync("git", ["-c", "user.name=Proof", "-c", "user.email=proof", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null", ...args], {
			cwd: folder,
			stdio: "pipe",
		});
	if (!existsSync(join(folder, ".git"))) git("init", "-q", "-b", "main");
	git("add", "-A");
	git("commit", "-q", "-m", message);
}

/** The next version of the same package, with one more line in one skill. */
function markUpdate(folder: string) {
	const next = webs.version.replace(/\d+$/, (patch) => String(Number(patch) + 1));
	const files = readdirSync(folder, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile() && entry.name.endsWith(".json"));
	for (const entry of files) {
		const path = join(entry.parentPath, entry.name);
		if (relative(folder, path).startsWith(".git/")) continue;
		writeFileSync(path, readFileSync(path, "utf8").replaceAll(`"version": "${webs.version}"`, `"version": "${next}"`));
	}
	const skill = join(folder, PAYLOAD, "skills/webs-save/SKILL.md");
	writeFileSync(skill, `${readFileSync(skill, "utf8")}\n${MARK}\n`);
}

/** One download for each client, also when two proofs that run at the same time need it. */
const downloads = new Map<string, Promise<void>>();

async function installClient(cache: string, [name, tested]: [string, string], latest: boolean): Promise<{ bin: string; version: string }> {
	const wanted = latest ? "latest" : tested;
	const folder = join(cache, `${name.replaceAll(/[^a-z0-9-]/g, "_")}@${wanted}`);
	const complete = join(folder, "complete");
	if (!downloads.has(folder)) downloads.set(folder, latest || !existsSync(complete) ? download() : Promise.resolve());
	await downloads.get(folder);
	const manifest = join(folder, "node_modules", name, "package.json");
	return { bin: join(folder, "node_modules/.bin"), version: (JSON.parse(readFileSync(manifest, "utf8")) as { version: string }).version };

	async function download() {
		mkdirSync(folder, { recursive: true });
		await exec("npm", ["install", "--prefix", folder, "--no-audit", "--no-fund", "--loglevel=error", `${name}@${wanted}`]);
		writeFileSync(complete, "");
	}
}

function exec(file: string, args: string[]): Promise<void> {
	return new Promise((resolve, reject) => {
		const child = spawn(file, args, { stdio: ["ignore", "ignore", "pipe"] });
		let errors = "";
		child.stderr.on("data", (data) => (errors += data));
		child.once("error", reject).once("exit", (code) => (code === 0 ? resolve() : reject(new Error(`${file} ${args.join(" ")}: ${errors}`))));
	});
}

type Report = { name: string; client: string; ok: boolean; lines: string[]; transcript: string };

async function proveOne(name: string, client: Client, options: { work: string; cache: string; latest: boolean; from?: string }): Promise<Report> {
	const path = webs.installPaths.find((item) => item.id === client.path);
	if (!path) throw new Error(`${name}: the README has no section ${client.path}`);
	const lines: string[] = [];
	let transcript = "";
	let printed = "";
	let label = path.label;
	const children = new Set<ReturnType<typeof spawn>>();
	const screens = new Set<() => void>();
	const server = await startPracticeServer();
	const base = join(options.work, name);
	const home = join(base, "home");
	const work = join(home, "work");
	const origin = join(base, "github", "creative-int", "webs-plugins");
	const stubs = join(base, "stubs");
	try {
		const packages = client.packages ?? [];
		const tools = await Promise.all(packages.map((item) => installClient(options.cache, item, options.latest && !client.fixed)));
		const installer = tools[packages.indexOf(INSTALLER)];
		if (tools[0]) label += ` ${tools[0].version}`;

		for (const folder of [work, stubs, join(home, ".codex"), join(home, ".copilot"), join(home, ".pi/agent")]) mkdirSync(folder, { recursive: true });
		writeFileSync(
			join(home, ".gitconfig"),
			`[url "file://${origin}"]\n${[`${GITHUB}.git`, GITHUB].map((url) => `\tinsteadOf = ${url}\n`).join("")}`,
		);
		writeFileSync(join(home, ".codex/config.toml"), 'mcp_oauth_credentials_store = "file"\n');
		writeFileSync(join(home, ".copilot/config.json"), JSON.stringify({ trustedFolders: [work], trusted_folders: [work] }));
		const opened = join(base, "opened.txt");
		writeFileSync(opened, "");
		for (const stub of ["xdg-open", "open"]) {
			writeFileSync(join(stubs, stub), `#!/bin/sh\nfor url in "$@"; do :; done\nprintf '%s\\n' "$url" >> '${opened}'\n`);
			chmodSync(join(stubs, stub), 0o755);
		}
		writeTree(origin, server.url, options.from);
		commit(origin, "first");

		const keep = ["HTTPS_PROXY", "https_proxy", "HTTP_PROXY", "http_proxy", "NODE_EXTRA_CA_CERTS", "SSL_CERT_FILE", "GIT_SSL_CAINFO", "CODEX_CA_CERTIFICATE", "LANG"];
		const env = {
			...Object.fromEntries(keep.flatMap((key) => (process.env[key] ? [[key, process.env[key]]] : []))),
			HOME: home,
			PATH: [stubs, ...tools.map((tool) => tool.bin), dirname(process.execPath), process.env.PATH].filter(Boolean).join(delimiter),
			TERM: "xterm-256color",
			BROWSER: join(stubs, "xdg-open"),
			DISPLAY: ":0",
			NO_PROXY: "localhost,127.0.0.1",
			no_proxy: "localhost,127.0.0.1",
			DISABLE_TELEMETRY: "1",
			DO_NOT_TRACK: "1",
			PI_TELEMETRY: "0",
			// Copilot otherwise downloads the newest version and runs that in place of the tested one.
			COPILOT_AUTO_UPDATE: "false",
			// `npx skills` otherwise downloads the newest version and runs that in place of the tested one.
			...(installer && { npm_config_package: `${INSTALLER[0]}@${installer.version}` }),
		};
		const start = (file: string, args: string[], extra: Record<string, string> = {}) => {
			const child = spawn(file, args, { cwd: work, env: { ...env, ...extra }, stdio: ["pipe", "pipe", "pipe"], detached: true });
			children.add(child);
			child.once("exit", () => children.delete(child));
			return child;
		};
		const stop = (child: ReturnType<typeof spawn>) => {
			try {
				if (child.pid) process.kill(-child.pid, "SIGKILL");
			} catch {
				// It has already ended.
			}
		};

		const practice = (text: string) => text.replaceAll(webs.server.url, server.url);
		const lab: Lab = {
			home,
			origin,
			server,
			path,
			fromEarlier: options.from !== undefined,
			run(text, { fails = false, env: extra } = {}) {
				return new Promise((resolve, reject) => {
					const child = start("sh", ["-c", practice(text)], extra);
					child.stdin?.end();
					let out = "";
					const collect = (data: Buffer) => (out += data);
					child.stdout?.on("data", collect);
					child.stderr?.on("data", collect);
					const timer = setTimeout(() => stop(child), 120_000);
					child.once("exit", (code) => {
						clearTimeout(timer);
						printed = plain(out);
						transcript += `\n$ ${text}\n${plain(out)}\n(exit ${code})\n`;
						if ((code !== 0) === fails) resolve(plain(out));
						else reject(new Error(`\`${text}\` ended with ${code}`));
					});
				});
			},
			printed: () => printed,
			stage: (stage) => lab.run(command(path, stage)),
			terminal(text) {
				const child = start("python3", [join(ROOT, "test/support/terminal.py"), "sh", "-c", practice(text)]);
				let out = "";
				let visited = 0;
				const collect = (data: Buffer) => (out += data);
				child.stdout?.on("data", collect);
				child.stderr?.on("data", collect);
				// Approves each sign-in page the client opens, as a person in a browser would.
				const browser = setInterval(() => {
					const pages = readFileSync(opened, "utf8").split("\n").filter((url) => url.startsWith(server.origin));
					for (const url of pages.slice(visited)) {
						visited += 1;
						fetch(url).catch(() => undefined);
					}
				}, 200);
				screens.add(() => {
					clearInterval(browser);
					transcript += `\n$ ${text}   (in a terminal)\n${plain(out).slice(-6000)}\n`;
				});
				const ended = new Promise<number | null>((resolve) => child.once("exit", resolve));
				return {
					text: () => plain(out),
					async waitFor(pattern, what) {
						await waitUntil(() => pattern.test(plain(out)), what);
						return pattern.exec(plain(out))?.[0] ?? "";
					},
					async type(line) {
						child.stdin?.write(line);
						await new Promise((resolve) => setTimeout(resolve, 400));
						child.stdin?.write("\r");
						await new Promise((resolve) => setTimeout(resolve, 400));
					},
					exit: () => ended,
					stop: () => stop(child),
				};
			},
			publishUpdate() {
				writeTree(origin, server.url);
				if (!options.from) markUpdate(origin);
				commit(origin, "second");
			},
			see(what, seen) {
				if (!seen) throw new Error(`not seen: ${what}`);
				lines.push(what);
			},
			note: (what) => void lines.push(`(${what})`),
			files: (folder) =>
				readdirSync(folder, { recursive: true, withFileTypes: true })
					.filter((entry) => entry.isFile())
					.map((entry) => relative(folder, join(entry.parentPath, entry.name)))
					.filter((file) => !/^\.(?:orphaned_at|in_use)|^\.git\//.test(file)),
			holdsSignIn: (folder) =>
				readdirSync(join(home, folder), { recursive: true, withFileTypes: true })
					.filter((entry) => entry.isFile() && !entry.parentPath.includes("/.git"))
					.some((entry) => /practice-[0-9a-f]{8}-|again-[0-9a-f]{8}-/.test(readIfThere(join(entry.parentPath, entry.name)))),
		};
		await client.prove(lab);
		if (reachesLive(home)) throw new Error("the client was pointed at the live address");
		return { name, client: label, ok: true, lines, transcript };
	} catch (error) {
		for (const close of screens) close();
		return { name, client: label, ok: false, lines: [...lines, (error as Error).message], transcript };
	} finally {
		for (const close of screens) close();
		for (const child of children) {
			try {
				if (child.pid) process.kill(-child.pid, "SIGKILL");
			} catch {
				// It has already ended.
			}
		}
		await server.close();
	}
}

/** Clients move their own files while we look. */
function readIfThere(path: string): string {
	try {
		return readFileSync(path, "utf8");
	} catch {
		return "";
	}
}

/** Text as a person would read it, without colours and cursor moves. */
const plain = (text: string) =>
	text
		// biome-ignore lint/suspicious/noControlCharactersInRegex: these are the control characters to remove
		.replaceAll(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, "")
		// biome-ignore lint/suspicious/noControlCharactersInRegex: as above
		.replaceAll(/\x1b\[[0-9;?<>=$]*[a-zA-Z]|\x1b[=>78]/g, "")
		.replaceAll("\r", "");

/** True when a client setting in this home folder names the live server. */
const reachesLive = (home: string) =>
	[".claude.json", ".claude/settings.json", ".codex/config.toml", ".copilot/mcp-config.json", ".pi/agent/mcp.json"].some(
		(path) => existsSync(join(home, path)) && readFileSync(join(home, path), "utf8").includes(webs.server.url),
	);

/** The person's own client folders, by file, size and time. */
function ownSettings(): string {
	const folders = [".claude/plugins", ".codex", ".copilot", ".pi", ".agents", ".cursor"].map((folder) => join(homedir(), folder)).filter(existsSync);
	return folders
		.flatMap((folder) => readdirSync(folder, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name)))
		.map((path) => `${path} ${statSync(path).size} ${statSync(path).mtimeMs}`)
		.join("\n");
}

if (import.meta.main) {
	try {
		const { values } = parseArgs({
			options: {
				only: { type: "string" },
				latest: { type: "boolean", default: false },
				from: { type: "string" },
				keep: { type: "boolean", default: false },
				show: { type: "boolean", default: false },
				help: { type: "boolean", short: "h", default: false },
			},
		});
		if (values.help) console.log(USAGE);
		else {
			const names = values.only?.split(",") ?? Object.keys(CLIENTS);
			const unknown = names.filter((name) => !(name in CLIENTS));
			if (unknown.length > 0) throw Object.assign(new Error(`Unknown client: ${unknown.join(", ")}\n${USAGE}`), { code: "ERR_PARSE_ARGS" });
			const revision = values.from && execFileSync("git", ["rev-parse", "--verify", `${values.from}^{commit}`], { cwd: ROOT, encoding: "utf8" }).trim();
			if (revision) updateMark = readFileSync(join(ROOT, PAYLOAD, "skills/webs-save/SKILL.md"), "utf8");

			const work = realpathSync(mkdtempSync(join(tmpdir(), "webu-proof-")));
			const cache = join(ROOT, "node_modules/.cache/webu-clients");
			const own = ownSettings();
			let failed = false;
			await Promise.all(
				names.map(async (name) => {
					const report = await proveOne(name, CLIENTS[name] as Client, { work, cache, latest: values.latest, ...(revision && { from: revision }) });
					console.log(`${report.ok ? "ok    " : "FAILED"} ${report.name}: ${report.client}\n${report.lines.map((line) => `       ${line}`).join("\n")}`);
					if (!report.ok) failed = true;
					if (!report.ok || values.show) {
						console.log(report.transcript.replaceAll(/^/gm, "       | "));
					}
				}),
			);
			if (ownSettings() !== own) {
				failed = true;
				console.error("FAILED: your own client settings changed while this ran");
			}
			if (values.keep) console.log(work);
			else rmSync(work, { recursive: true, force: true });
			if (failed) process.exitCode = 1;
		}
	} catch (error) {
		console.error((error as Error).message);
		process.exitCode = (error as { code?: string }).code?.startsWith("ERR_PARSE_ARGS") ? 2 : 1;
	}
}
