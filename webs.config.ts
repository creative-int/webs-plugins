/**
 * What this package says and how each client installs it.
 *
 * Facts about the tools come from webs-connect.generated.ts. Everything a
 * person or a client reads is generated from these two files: run
 * `pnpm generate` after any change here.
 *
 * Naming: people read "Webu". Ids stay `webs` (server key, plugin, skills,
 * repository, address), because renaming them breaks installed copies.
 */
import packageJson from "./package.json" with { type: "json" };
import { websConnect } from "./webs-connect.generated.ts";

const { server } = websConnect;
const REPOSITORY = "creative-int/webs-plugins";

/** Something a person does. Commands and files are shown and run exactly as written. */
export type Step =
	| { run: string }
	| { file: string; language: "json" | "toml"; content: string }
	| { do: string };

export const STAGES = ["install", "signIn", "check", "update", "signOut", "remove"] as const;
export type Stage = (typeof STAGES)[number];

export type InstallPath = {
	id: string;
	label: string;
	intro: string;
	/** The adapter in tooling/prove-clients.ts that runs these steps, or why none can. */
	proof: "claude" | "claude-direct" | "codex" | "codex-direct" | "copilot" | "pi" | "skills" | "curl" | { notRun: string };
	note?: string;
	/** Another way to install the same client, shown folded under it. */
	variantOf?: string;
	/** Set for a path that has no sign-in of its own. */
	signsIn?: false;
} & Record<Stage, Step[]>;

const needsDesktop = { notRun: "This is a desktop app. A person runs these steps before a release." };
const askReadiness: Step = { do: "Start a session and ask: “Is Webu ready?”" };
const jsonServer = (entry: object) => `${JSON.stringify({ mcpServers: { [server.name]: entry } }, null, 2)}\n`;

/** A connection exactly as Webu's own Connect page shows it. */
function fromWebu(id: string): string {
	const client = websConnect.clients.find((candidate) => candidate.id === id);
	if (!client) throw new Error(`The snapshot holds no client named ${id}`);
	return client.value;
}

const connection = {
	codex: `${fromWebu("codex")}\n`,
	// Webu's page puts quotes around the address. The Windows command prompt would keep them as part of it.
	claude: fromWebu("claude").replaceAll("'", ""),
	cursor: `${fromWebu("cursor")}\n`,
	windsurf: `${fromWebu("windsurf")}\n`,
	// VS Code moved to the portable `mcpServers` file; Webu's page still shows `servers`.
	vscode: jsonServer({ type: "http", url: server.url }),
	// Webu's page shows the first request only. This one also calls a tool.
	curl: `webu_request() {
  curl --fail-with-body --silent --show-error '${server.url}' \\
    --header 'Accept: application/json, text/event-stream' \\
    --header 'Content-Type: application/json' \\
    --header "Authorization: Bearer \${WEBS_API_TOKEN:?is not set. Create a token in Webu under Connect}" \\
    --data "$1" && echo
}
webu_request '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"${websConnect.protocolVersion}","capabilities":{},"clientInfo":{"name":"curl","version":"1.0.0"}}}'
webu_request '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"readiness","arguments":{}}}'
`,
};

/**
 * What each tool is for, in the README. Names, scopes and inputs come from the snapshot.
 * `reads` marks a tool that saves nothing and starts nothing, so a script may be allowed to use it.
 */
const tools: Record<string, { purpose: string; reads?: true }> = {
	readiness: { purpose: "Checks the account, its access and how complete its saved pages are.", reads: true },
	save: { purpose: "Saves up to eight web addresses, or text you supply, with the task and the reason." },
	recall: { purpose: "Finds saved pages by meaning and by words, with excerpts, scores and citations.", reads: true },
	context: { purpose: "Returns a small cited packet for one task, only when the agent asks.", reads: true },
	ask: { purpose: "Answers a question from saved pages, with citations.", reads: true },
	watch: { purpose: "Lists monitors, or creates one that checks a page again and again." },
	run: { purpose: "Writes a cited brief, or starts and follows longer research." },
};
const reading = Object.keys(tools).filter((name) => tools[name]?.reads);
const codexApproval = (heading: string) => reading.map((tool) => `[${heading}.tools.${tool}]\napproval_mode = "approve"\n`).join("\n");
const claudeRules = (prefix: string) => reading.map((tool) => `${prefix}__${tool}`).join(",");

/** What lets a script or a schedule use Webu, when nobody is there to approve a tool. */
const unattended = {
	codex: { plugin: codexApproval(`plugins."webs@webs".mcp_servers.${server.name}`), connection: codexApproval(`mcp_servers.${server.name}`) },
	claude: { plugin: claudeRules("mcp__plugin_webs_webs"), connection: claudeRules(`mcp__${server.name}`) },
};

const addSkills: Step = { run: `npx skills add ${REPOSITORY} --global --yes` };
const updateSkills: Step = { run: "npx skills update --global --yes" };
const removeSkills: Step = {
	run: "npx skills remove webs-memory webs-save webs-recall-ask webs-context --global --yes",
};

const installPaths: InstallPath[] = [
	{
		id: "claude-code",
		label: "Claude Code",
		intro: "The plugin adds the connection and the four skills.",
		proof: "claude",
		install: [
			{ run: `claude plugin marketplace add ${REPOSITORY}` },
			{ run: "claude plugin install webs@webs" },
		],
		signIn: [{ run: "claude mcp login plugin:webs:webs" }],
		check: [{ run: "claude mcp list" }],
		update: [
			{ run: "claude plugin marketplace update webs" },
			{ run: "claude plugin update webs@webs" },
		],
		signOut: [{ run: "claude mcp logout plugin:webs:webs" }],
		remove: [
			{ run: "claude plugin uninstall webs@webs" },
			{ run: "claude plugin marketplace remove webs" },
		],
		note: "`claude mcp list` shows `plugin:webs:webs` as connected. Inside a session, `/mcp` does the same and can sign you in.",
	},
	{
		id: "claude-code-connection",
		variantOf: "claude-code",
		label: "Connection only, without the skills",
		intro: "This adds the same tools.",
		proof: "claude-direct",
		install: [{ run: connection.claude }],
		signIn: [{ run: "claude mcp login webs" }],
		check: [{ run: "claude mcp list" }],
		update: [],
		signOut: [{ run: "claude mcp logout webs" }],
		remove: [{ run: "claude mcp remove webs --scope user" }],
	},
	{
		id: "codex",
		label: "Codex",
		intro: "The plugin adds the connection and the four skills.",
		proof: "codex",
		install: [
			{ run: `codex plugin marketplace add ${REPOSITORY}` },
			{ run: "codex plugin add webs@webs" },
		],
		signIn: [{ run: "codex mcp login webs" }],
		check: [{ run: "codex mcp list" }],
		update: [{ run: "codex plugin marketplace upgrade webs" }],
		signOut: [{ run: "codex mcp logout webs" }],
		remove: [
			{ run: "codex plugin remove webs@webs" },
			{ run: "codex plugin marketplace remove webs" },
		],
		note: "Sign in before you ask for a Webu tool. Until then Codex shows none of them and does not say why.\n\nCodex tells the model only the names of the skills. Call one by name, as in `$webs:webs-save`, or start Codex with `-c features.omit_skill_descriptions=false` to include what each one is for.",
	},
	{
		id: "codex-connection",
		variantOf: "codex",
		label: "Connection only, without the skills",
		intro: "This adds the same tools, and the command also signs you in.",
		proof: "codex-direct",
		install: [{ run: `codex mcp add webs --url ${server.url}` }],
		signIn: [{ do: "Approve the page that the command opens in your browser." }],
		check: [{ run: "codex mcp list" }],
		update: [],
		signOut: [{ run: "codex mcp logout webs" }],
		remove: [{ run: "codex mcp remove webs" }],
	},
	{
		id: "cursor",
		label: "Cursor",
		intro: "One file adds the connection, and one command adds the four skills.",
		proof: needsDesktop,
		install: [
			{ file: "~/.cursor/mcp.json", language: "json", content: connection.cursor },
			addSkills,
		],
		signIn: [{ do: "Open Cursor's settings, find `webs` under MCP servers, and choose to connect or sign in." }],
		check: [askReadiness],
		update: [updateSkills],
		signOut: [{ do: "Sign out of `webs` in the same settings page." }],
		remove: [{ do: "Delete the `webs` entry from `~/.cursor/mcp.json`." }, removeSkills],
		note: `For a team, an administrator can add \`${REPOSITORY}\` as a team marketplace in Cursor's dashboard. Members then get the connection and the skills as one plugin.`,
	},
	{
		id: "vscode",
		label: "VS Code",
		intro: "One file adds the connection, and one command adds the four skills.",
		proof: needsDesktop,
		install: [
			{ file: "~/.copilot/mcp-config.json", language: "json", content: connection.vscode },
			addSkills,
		],
		signIn: [
			{ do: "Send a first message in Chat and approve the page that opens. If none opens, run **Chat: Open Customizations** from the Command Palette, open **MCP Servers**, and choose **Authenticate** for `webs`." },
		],
		check: [askReadiness],
		update: [updateSkills],
		signOut: [{ do: "Open the Accounts menu and sign out of the Webu account." }],
		remove: [{ do: "Delete the `webs` entry from `~/.copilot/mcp-config.json`." }, removeSkills],
		note: "For one project, put the same content in `.mcp.json` at its root. An existing `.vscode/mcp.json` still works, but its top-level key is `servers`.",
	},
	{
		id: "copilot-cli",
		label: "GitHub Copilot CLI",
		intro: "The plugin adds the connection and the four skills. VS Code finds plugins installed this way too.",
		proof: "copilot",
		install: [
			{ run: `copilot plugin marketplace add ${REPOSITORY}` },
			{ run: "copilot plugin install webs@webs" },
		],
		signIn: [{ do: "Start `copilot` in a folder that it trusts, and approve the page that opens. If none opens, run `/mcp auth webs`." }],
		check: [{ run: "copilot mcp list" }, { do: "Inside `copilot`, `/mcp show webs` shows it as connected with its tools." }],
		update: [
			{ run: "copilot plugin marketplace update webs" },
			{ run: "copilot plugin update webs@webs" },
		],
		signOut: [{ do: "In Webu, open **Connect** and choose **Revoke** next to Copilot. Copilot has no sign-out for one server." }],
		remove: [
			{ run: "copilot plugin uninstall webs@webs" },
			{ run: "copilot plugin marketplace remove webs" },
		],
	},
	{
		id: "windsurf",
		label: "Windsurf",
		intro: "One file adds the connection, and one command adds the four skills.",
		proof: needsDesktop,
		install: [
			{ do: "In Cascade's MCP settings, choose **Open MCP config file**, and add this:" },
			{ file: "the file that opens", language: "json", content: connection.windsurf },
			addSkills,
		],
		signIn: [{ do: "Refresh the MCP list and approve the page that opens in your browser." }],
		check: [askReadiness],
		update: [updateSkills],
		signOut: [{ do: "Sign out of `webs` in the same MCP settings." }],
		remove: [{ do: "Delete the `webs` entry from the same file." }, removeSkills],
	},
	{
		id: "pi",
		label: "Pi",
		intro: "The package adds the connection and the four skills. It needs Pi 0.99.0 or later.",
		proof: "pi",
		install: [{ run: `pi install git:github.com/${REPOSITORY}` }],
		signIn: [{ do: "Start `pi` and run `/mcp login webs`." }],
		check: [{ do: "Run `/mcp`. It shows `webs` as connected with its tools." }],
		update: [{ run: `pi update git:github.com/${REPOSITORY}` }],
		signOut: [{ do: "Run `/mcp logout webs`." }],
		remove: [{ run: `pi remove git:github.com/${REPOSITORY}` }],
	},
	{
		id: "any-client",
		label: "Any other app",
		intro: "This includes chat apps. If the app can add a remote MCP server or a custom connector, give it the address and sign in in your browser.",
		proof: "curl",
		signsIn: false,
		install: [
			{ do: `Name it \`webs\` and use the address \`${server.url}\`. If the app asks for a transport, choose Streamable HTTP.` },
			{ do: "In Claude, open the connectors page and choose **Add**, then **Add custom connector**." },
		],
		signIn: [{ do: "Approve the page that the app opens in your browser." }],
		check: [
			askReadiness,
			{ do: "Developers can test the address without an app, on macOS or Linux. Create a token in Webu under **Connect**, set it as `WEBS_API_TOKEN`, and run:" },
			{ run: connection.curl.trimEnd() },
		],
		update: [],
		signOut: [{ do: "In Webu, open **Connect** and choose **Revoke** next to the app or the token." }],
		remove: [{ do: "Delete the server or connector in the app." }],
	},
	{
		id: "skills",
		label: "Skills only",
		intro: "For an agent that already has the connection and has no plugin above. The skills call nothing by themselves.",
		proof: "skills",
		signsIn: false,
		install: [addSkills],
		signIn: [],
		check: [{ run: "npx skills list --global" }],
		update: [updateSkills],
		signOut: [],
		remove: [removeSkills],
		note: "Leave out `--global` to install into the current project.",
	},
];

export const webs = {
	id: "webs",
	displayName: "Webu",
	version: packageJson.version,
	tagline: "The pages you saved, back when you need them.",
	/** Shown in plugin lists and the MCP Registry, which allows 100 characters. */
	description: "Save web pages and research to Webu, then recall them with citations from any agent.",
	longDescription:
		"Webu keeps the pages and research you choose to save and gives them back with citations. This plugin connects your agent to Webu's hosted tools and adds four skills that teach it when to save, recall, ask and request context. Context is fetched only when your agent asks for it. You need a Webu account; sign-in opens in your browser.",
	homepage: "https://webs.creative-int.com",
	repository: `https://github.com/${REPOSITORY}`,
	license: "MIT",
	owner: { name: "creative-int", email: "support@creative-int.com" },
	category: "Productivity",
	keywords: ["webu", "webs", "mcp", "memory", "recall", "research", "citations", "agent-context"],
	registryName: "io.github.creative-int/webs",
	/** Set these once the owner has chosen public pages. They are left out until then. */
	links: { privacy: undefined as string | undefined, support: undefined as string | undefined },
	/** Add `logoDark` once the owner has approved a drawing for dark pages. */
	logo: { light: "assets/logo.png", dark: undefined as string | undefined },
	prompts: [
		"Is Webu ready?",
		"Have we seen anything on this before?",
		"Save this page to Webu, because we will need it again.",
	],
	tools,
	skills: [
		{ name: "webs-memory", purpose: "Decides whether Webu is the right place, and which tool fits. Covers research runs and monitors." },
		{ name: "webs-save", purpose: "Saves a page or text with a reason, and reads the receipt." },
		{ name: "webs-recall-ask", purpose: "Chooses between finding sources and answering a question, and says when Webu has nothing." },
		{ name: "webs-context", purpose: "Requests a small packet for a task, on demand only." },
	],
	installPaths,
	unattended,
	connection,
	server,
	contract: websConnect,
};

export default webs;
