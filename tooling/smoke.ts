/**
 * Every rule that the generated-file check cannot see.
 *
 *   pnpm smoke
 *
 * A rule reads a checkout and returns what is wrong with it. Each one has a
 * planted mistake in test/smoke.test.ts that must make it speak.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse as parseYaml } from "yaml";
import { webs } from "../webs.config.ts";
import { PAYLOAD } from "./generate.ts";
import { isText, openRepo, type Repo } from "./repo.ts";
import { checkSkills } from "./skills.ts";

export type Rule = (repo: Repo) => string[];

const ENDPOINT = "https://webs.creative-int.com/mcp";
const MCP_FILE = `${PAYLOAD}/.mcp.json`;

/** Text that people or clients read. History, proofs, tests and the product's own words are left out. */
const isShippedText = (path: string) =>
	isText(path) &&
	!path.startsWith("docs/") &&
	!path.startsWith("test/") &&
	!["CHANGELOG.md", "pnpm-lock.yaml", "webs-connect.generated.ts"].includes(path);

export const RULES: Record<string, Rule> = {
	/** A person receives these files and no others. */
	payload(repo) {
		const expected = [
			".claude-plugin/plugin.json",
			".codex-plugin/plugin.json",
			".cursor-plugin/plugin.json",
			".mcp.json",
			"LICENSE",
			webs.logo.light,
			...(webs.logo.dark ? [webs.logo.dark] : []),
			...webs.skills.map((skill) => `skills/${skill.name}/SKILL.md`),
		].map((path) => `${PAYLOAD}/${path}`);
		const found = repo.files.filter((path) => path.startsWith("plugins/"));
		return [
			...found.filter((path) => !expected.includes(path)).map((path) => `${path}: people would receive this file, and it is not on the list`),
			...expected.filter((path) => !found.includes(path)).map((path) => `${path}: missing`),
		];
	},

	/** Manifests hold these fields only, so a hook, a command or an agent cannot slip in. */
	"manifest-fields"(repo) {
		const common = ["name", "version", "description", "author", "homepage", "repository", "license", "keywords", "skills", "mcpServers"];
		const allowed: Record<string, string[]> = {
			[`${PAYLOAD}/.claude-plugin/plugin.json`]: [...common, "displayName", "privacyPolicyUrl", "supportUrl"],
			[`${PAYLOAD}/.codex-plugin/plugin.json`]: [...common, "interface"],
			[`${PAYLOAD}/.cursor-plugin/plugin.json`]: [...common, "displayName", "logo"],
			".claude-plugin/marketplace.json": ["name", "description", "owner", "plugins"],
			".cursor-plugin/marketplace.json": ["name", "owner", "metadata", "plugins"],
			".agents/plugins/marketplace.json": ["name", "interface", "plugins"],
		};
		const entry = ["name", "displayName", "source", "description", "policy", "category"];
		return Object.entries(allowed).flatMap(([path, fields]) => {
			const manifest = repo.json(path);
			const entries = (manifest.plugins ?? []) as Array<Record<string, unknown>>;
			return [
				...extra(manifest, fields).map((field) => `${path}: field ${field} is not allowed`),
				...entries.flatMap((item) => extra(item, entry)).map((field) => `${path}: plugin field ${field} is not allowed`),
				...(path.endsWith("marketplace.json") && entries.length !== 1 ? [`${path}: must list one plugin`] : []),
			];
		});
	},

	/** The logo is a PNG of the stated size, and light enough to ship with every copy. */
	logo(repo) {
		return [webs.logo.light, webs.logo.dark].filter((path) => path !== undefined).flatMap((name) => {
			const path = `${PAYLOAD}/${name}`;
			const image = readFileSync(join(repo.root, path));
			const [width, height] = [image.readUInt32BE(16), image.readUInt32BE(20)];
			return [
				...(image.subarray(1, 4).toString() === "PNG" && width === 1024 && height === 1024 ? [] : [`${path}: must be a PNG of 1024 x 1024`]),
				...(image.length <= 60_000 ? [] : [`${path}: ${image.length} bytes; 60,000 is the limit`]),
			];
		});
	},

	/** `pnpm verify` runs every check, and installing this package runs nothing. */
	scripts(repo) {
		const { scripts, pi } = repo.json("package.json") as { scripts: Record<string, string>; pi: unknown };
		const steps = ["check:generated", "typecheck", "smoke", "test"].map((name) => `pnpm run ${name}`).join(" && ");
		return [
			...(scripts.verify === steps ? [] : [`package.json: verify must be "${steps}"`]),
			...Object.keys(scripts)
				.filter((name) => /^(?:pre|post)|^(?:install|prepare)/.test(name))
				.map((name) => `package.json: ${name} would run on someone's computer without being asked`),
			...(JSON.stringify(pi) === JSON.stringify({ extensions: ["./extensions/index.ts"], skills: [`./${PAYLOAD}/skills`] })
				? []
				: ["package.json: pi must load one extension and the four skills"]),
			...repo.files.filter((path) => path.startsWith("extensions/") && path !== "extensions/index.ts").map((path) => `${path}: Pi gets one extension file`),
		];
	},

	/** One server, with an address and nothing else. */
	server(repo) {
		const { mcpServers } = repo.json(MCP_FILE) as { mcpServers: Record<string, unknown> };
		const expected = JSON.stringify({ webs: { type: "http", url: ENDPOINT } });
		return JSON.stringify(mcpServers) === expected ? [] : [`${MCP_FILE}: must hold ${expected}`];
	},

	/** The address receives everyone's sign-in, so no other host may appear unnoticed. The last three are for tests only. */
	addresses(repo) {
		const hosts = new Set([
			new URL(ENDPOINT).host,
			"github.com",
			"raw.githubusercontent.com",
			"static.modelcontextprotocol.io",
			"registry.modelcontextprotocol.io",
			"registry.npmjs.org",
			"json-schema.org",
			"pnpm.io",
			"example.com",
			// The skills installer asks it, and the proof keeps it away.
			"api.github.com",
			"127.0.0.1",
			"localhost",
		]);
		return eachLine(repo, (path) => isText(path) && !path.startsWith("test/schemas/") && path !== "pnpm-lock.yaml", (line, path) =>
			[...line.matchAll(/\b[a-z][a-z0-9+.-]*:\/\/([^/\s"'`\\)>:?#]+)/gi)]
				.map((match) => match[1] ?? "")
				.filter((host) => (!hosts.has(host) && !host.startsWith("${")) || (RECEIVED.test(path) && /^(?:api\.github\.com|127\.0\.0\.1|localhost)$/.test(host)))
				.map((host) => `host ${host} is not on the list`),
		);
	},

	/** Nothing that looks like a credential, a person's computer or a private address. */
	leaks(repo) {
		return eachLine(repo, isText, (line, path) =>
			findSecrets(line)
				.map((kind) => `holds ${kind}`)
				.concat(INNER_BRANCH.test(line) ? ["holds the name of an inner branch"] : [])
				.concat(
					path === "pnpm-lock.yaml"
						? []
						: [...line.matchAll(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g)]
								.map(([address]) => address)
								.filter((address) => !/@v?\d/.test(address) && !PUBLIC_EMAILS.has(address))
								.map(() => "holds an email address that is not on the list"),
				),
		);
	},

	/** Public packages only, and none that a person who installs this would need. */
	dependencies(repo) {
		const manifest = repo.json("package.json");
		const lock = parseYaml(repo.read("pnpm-lock.yaml")) as {
			packages: Record<string, { resolution: Record<string, unknown> }>;
		};
		const packages = Object.entries(lock.packages);
		return [
			...["dependencies", "peerDependencies", "optionalDependencies", "pnpm", "bundledDependencies"]
				.filter((field) => field in manifest)
				.map((field) => `package.json: ${field} is not allowed; people install this package without its tools`),
			...Object.entries((manifest.devDependencies ?? {}) as Record<string, string>)
				.filter(([name, range]) => name.startsWith("@creative-int/") || !/^[\^~]?\d/.test(range))
				.map(([name]) => `package.json: ${name} must be a version from the public registry`),
			...repo.files
				.filter((path) => /(?:^|\/)\.(?:npmrc|yarnrc|yarnrc\.yml)$|(?:^|\/)(?:pnpm-workspace\.yaml|\.pnpmfile\.cjs)$/.test(path))
				.map((path) => `${path}: this repository needs no registry settings`),
			...packages
				.filter(([, { resolution }]) => Object.keys(resolution).join() !== "integrity")
				.map(([name]) => `pnpm-lock.yaml: ${name} does not come from the public registry`),
			...(packages.length > 40 ? [`pnpm-lock.yaml: ${packages.length} packages; 40 is the limit`] : []),
		];
	},

	/** One version everywhere, with an entry that says what changed. */
	version(repo) {
		const { version } = repo.json("package.json");
		const top = /^## \[(\d+\.\d+\.\d+)\]/m.exec(repo.read("CHANGELOG.md"))?.[1];
		return [
			...["server.json", ...["claude", "codex", "cursor"].map((client) => `${PAYLOAD}/.${client}-plugin/plugin.json`)]
				.filter((path) => repo.json(path).version !== version)
				.map((path) => `${path}: version differs from package.json (${version})`),
			...(top === version ? [] : [`CHANGELOG.md: the newest entry is ${top ?? "missing"}, not ${version}`]),
		];
	},

	/** People read Webu. Ids keep `webs`, because changing them breaks installed copies. */
	names(repo) {
		const ids: Array<[string, unknown, string]> = [
			["plugin id", repo.json(`${PAYLOAD}/.claude-plugin/plugin.json`).name, "webs"],
			["marketplace id", repo.json(".claude-plugin/marketplace.json").name, "webs"],
			["registry name", repo.json("server.json").name, "io.github.creative-int/webs"],
			["package name", repo.json("package.json").name, "@creative-int/webs-plugins"],
			["skills", webs.skills.map((skill) => skill.name).join(), "webs-memory,webs-save,webs-recall-ask,webs-context"],
		];
		return [
			...ids.filter(([, found, expected]) => found !== expected).map(([what, found, expected]) => `${what}: ${String(found)} must stay ${expected}`),
			...eachLine(repo, isShippedText, (line) =>
				OLD_NAME.test(line.replace(OLD_NAME_EXPLAINED, "")) ? ["uses the product's old name; people should read Webu"] : [],
			),
		];
	},

	/** Claims that were once written here and are not true, and wording that would break the promise. */
	claims(repo) {
		return eachLine(repo, (path) => isShippedText(path) && !path.startsWith("tooling/"), (line) =>
			FALSE_CLAIMS.filter(([pattern]) => pattern.test(line)).map(([, truth]) => truth),
		);
	},

	/** Tool facts come from the snapshot, not from a list typed by hand. */
	"tool-lists"(repo) {
		const known = [...webs.contract.tools.map((tool) => tool.name), ...webs.contract.scopes].join("|");
		const typed = new RegExp(`(["'\`])(?:${known})\\1(?:\\s*(?:,|\\||and|or)\\s*(["'\`])(?:${known})\\2){2}`);
		const readme = repo.read("README.md").replace(/<!-- AUTO-GENERATED:(\w+) START -->[\s\S]*?<!-- AUTO-GENERATED:\1 END -->/g, "");
		const purposes = Object.keys(webs.tools);
		return [
			...["webs.config.ts", "extensions/index.ts", "AGENTS.md", ...repo.files.filter((path) => path.startsWith("tooling/"))]
				.filter((path) => typed.test(repo.read(path)))
				.map((path) => `${path}: lists tools or scopes by hand`),
			...(typed.test(readme) || new RegExp(`^\\|\\s*\`(?:${known})\``, "m").test(readme)
				? ["README.md: lists tools or scopes by hand, outside the generated blocks"]
				: []),
			...purposes
				.filter((name) => !webs.contract.tools.some((tool) => tool.name === name))
				.map((name) => `webs.config.ts: describes ${name}, which is not a tool`),
		];
	},

	/** The four skills, against the contract. See skills.ts. */
	skills: checkSkills,

	/** The agent guide describes this tree. */
	guide(repo) {
		const guide = repo.read("AGENTS.md");
		const named = [...guide.matchAll(/`([\w.@/*-]+\/[\w.@/*-]*|[\w-]+\.(?:ts|json|md|yaml|yml))`/g)].map((match) => match[1] ?? "");
		const exists = (path: string) =>
			path.includes("*")
				? repo.files.some((file) => new RegExp(`^${path.replaceAll(".", "\\.").replaceAll("*", ".*")}$`).test(file))
				: repo.files.some((file) => file === path || file.startsWith(path.endsWith("/") ? path : `${path}/`));
		const { scripts } = repo.json("package.json") as { scripts: Record<string, string> };
		const commands = [...guide.matchAll(/`pnpm ([\w:-]+)/g)].map((match) => match[1] ?? "");
		return [
			...commands.filter((name) => !(name in scripts)).map((name) => `AGENTS.md: names pnpm ${name}, which does not exist`),
			...(commands.includes("verify") ? [] : ["AGENTS.md: must tell people to run `pnpm verify`"]),
			...named.filter((path) => !path.startsWith("@") && !path.startsWith("creative-int/") && !exists(path)).map((path) => `AGENTS.md: names ${path}, which does not exist`),
			...(repo.link("CLAUDE.md") === "AGENTS.md" ? [] : ["CLAUDE.md: must be a link to AGENTS.md"]),
			...(guide.replace(/\*\*/g, "").replace(/\s+/g, " ").includes(ON_DEMAND) ? [] : [`AGENTS.md: must say "${ON_DEMAND}"`]),
			...(guide.split("\n").length > 100 ? ["AGENTS.md: longer than 100 lines"] : []),
		];
	},

	/** Workflows run on GitHub's machines, read only, with pinned actions and no secret. */
	workflows(repo) {
		return repo.files
			.filter((path) => path.startsWith(".github/workflows/"))
			.flatMap((path) => checkWorkflow(parseYaml(repo.read(path)) as Workflow, repo.read(path)).map((problem) => `${path}: ${problem}`))
			.concat(repo.read(".github/workflows/verify.yml").includes('run: pnpm check:version --base "$BASE"') ? [] : [".github/workflows/verify.yml: must check the version of a shipped change"])
			.concat(
				["pnpm verify", "pnpm prove:clients"]
					.filter((command) => !runs(parseYaml(repo.read(".github/workflows/verify.yml")) as Workflow).includes(command))
					.map((command) => `.github/workflows/verify.yml: must run "${command}"`),
			);
	},
};

const ON_DEMAND =
	"The context verb is on demand only. Do not add automatic context injection, session hooks, or hidden prompt wrappers.";

const OLD_NAME = /\bW[e]bs\b/;
const OLD_NAME_EXPLAINED = /\bcalled W[e]bs\b/g;

/** What a person or a client reads or runs. */
const RECEIVED = /^(?:plugins|extensions|clients|\.claude-plugin|\.cursor-plugin|\.agents)\/|^(?:README\.md|server\.json|webs\.config\.ts|webs-connect\.generated\.ts)$/;

const INNER_BRANCH = /\b(?:feat|fix|chore|preserve)\/[\w./-]*-20\d{6}\b/;

const PUBLIC_EMAILS = new Set(["support@creative-int.com"]);

/** Written in pieces, so that this file does not match itself. */
const SECRET_SHAPES: Array<[string, RegExp]> = [
	["a Webu token", /\b(?:webs|webu)_(?:mcp|live|test|pat|sk)_[A-Za-z0-9]{12,}/],
	["a GitHub token", /\b(?:gh[opsur]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/],
	["an npm token", /\bnpm_[A-Za-z0-9]{30,}/],
	["an API key", /\b(?:sk|pk|rk)[-_](?:live|test|ant|proj)[-_][A-Za-z0-9_-]{12,}/],
	["a cloud key", /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b|\bAIza[A-Za-z0-9_-]{30,}/],
	["a chat token", /\bxox[abeoprs]-[A-Za-z0-9-]{10,}/],
	["a signed token", /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\./],
	["a private key", /-{5}BEGIN (?:[A-Z]+ )*PRIVATE KEY-{5}/],
	["a bearer token", /\bBearer\s+(?!\$|\\|resource_metadata=)[A-Za-z0-9._~+/-]{16,}/],
	["a path on someone's computer", /(?:^|[\s"'`(=:])(?:\/Users\/|\/home\/|\/private\/|\/root\/|[A-Z]:\\Users\\)[\w.-]/],
	["a private network address", /\b(?:10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+|[\w-]+\.(?:internal|ts\.net|local))\b(?!\.\w)/],
	["a source path of another repository", /\b(?:apps|packages)\/[\w-]+\/(?:src|lib)\//],
];

/** The kinds of secret in a line. The value itself is never returned. */
export function findSecrets(line: string): string[] {
	return SECRET_SHAPES.filter(([, pattern]) => pattern.test(line)).map(([kind]) => kind);
}

const FALSE_CLAIMS: Array<[RegExp, string]> = [
	[/URLs? only|URL-only|only (?:source )?URLs|(?:content|text|selection)[^.]*\bnot supported/i, "saving also accepts text"],
	[/reconcile[sd]? (?:it |them |fresh )?(?:evidence )?with saved/i, "fresh_then_saved does not compare fresh and saved evidence"],
	[/nothing is sent (?:until|before)/i, "connecting already sends the client's name and version"],
	[/automatically (?:adds?|injects?|loads?|recalls?|calls?)|(?:every|each) session, (?:call|run|load)|at (?:the )?(?:session|task) start,? (?:always )?call|always call `?context/i, "context is on demand only"],
	[/\blimit\b.*\bdo not (?:retry|try again)/i, "a limit passes: a person can wait, or continue without saving"],
	[/names what is missing|why a call was refused/i, "readiness shows the plan and the access, not why a call was refused"],
	[/webs login|webu login/i, "no client here uses the command line's sign-in"],
	[/npx webu\b|npm (?:i|install) (?:-g )?webu\b/i, "the npm package webu belongs to someone else"],
];

type Workflow = {
	on?: Record<string, unknown> | string | string[];
	permissions?: unknown;
	concurrency?: unknown;
	jobs?: Record<
		string,
		{
			"runs-on"?: unknown;
			"timeout-minutes"?: unknown;
			permissions?: unknown;
			container?: unknown;
			uses?: unknown;
			steps?: Array<{ uses?: string; run?: string; if?: unknown; with?: Record<string, unknown> }>;
		}
	>;
};

/** Commands that run in every case. */
const runs = (workflow: Workflow) =>
	Object.values(workflow.jobs ?? {}).flatMap((job) => (job.steps ?? []).filter((step) => step.if === undefined).map((step) => step.run ?? ""));

function checkWorkflow(workflow: Workflow, text: string): string[] {
	const triggers = typeof workflow.on === "string" ? [workflow.on] : Array.isArray(workflow.on) ? workflow.on : Object.keys(workflow.on ?? {});
	const readOnly = JSON.stringify({ contents: "read" });
	return [
		...triggers.filter((name) => !["push", "pull_request", "workflow_dispatch", "schedule"].includes(name)).map((name) => `trigger ${name} is not allowed`),
		...(/\bsecrets\b|github\.token/i.test(text) ? ["uses a secret or a token"] : []),
		...(/continue-on-error|\|\| *(?:true|:)/.test(text) ? ["lets a failed step pass"] : []),
		...(JSON.stringify(workflow.permissions) === readOnly ? [] : ["permissions must be contents: read"]),
		...(workflow.concurrency ? [] : ["has no concurrency group"]),
		...Object.entries(workflow.jobs ?? {}).flatMap(([name, job]) => [
			...(typeof job["runs-on"] === "string" && /^ubuntu-(?:latest|\d\d\.\d\d)$/.test(job["runs-on"]) ? [] : [`job ${name} must run on GitHub's Ubuntu machines`]),
			...(typeof job["timeout-minutes"] === "number" && job["timeout-minutes"] <= 20 ? [] : [`job ${name} needs a time limit of 20 minutes or less`]),
			...(job.permissions || job.container || job.uses ? [`job ${name} may not set permissions, a container or another workflow`] : []),
			...(job.steps ?? []).flatMap((step) => [
				...(step.uses && !/^[\w./-]+@[0-9a-f]{40}$/.test(step.uses) ? [`${step.uses} must be pinned by commit`] : []),
				...(step.uses?.startsWith("actions/checkout@") && step.with?.["persist-credentials"] !== false ? ["checkout must set persist-credentials: false"] : []),
			]),
		]),
	];
}

function extra(value: Record<string, unknown>, allowed: string[]): string[] {
	return Object.keys(value).filter((field) => !allowed.includes(field));
}

function eachLine(repo: Repo, include: (path: string) => boolean, check: (line: string, path: string) => string[]): string[] {
	return repo.files.filter(include).flatMap((path) =>
		repo
			.read(path)
			.split("\n")
			.flatMap((line, index) => check(line, path).map((problem) => `${path}:${index + 1}: ${problem}`)),
	);
}

/** Every problem in a checkout, as `rule: file: what is wrong`. A rule that cannot read a file says so. */
export function problems(root: string): string[] {
	const repo = openRepo(root);
	return Object.entries(RULES).flatMap(([name, rule]) => {
		try {
			return rule(repo).map((problem) => `${name}: ${problem}`);
		} catch (error) {
			return [`${name}: ${(error as Error).message.split("\n")[0]}`];
		}
	});
}

if (import.meta.main) {
	const found = problems(join(import.meta.dirname, ".."));
	if (found.length > 0) {
		console.error(found.join("\n"));
		process.exitCode = 1;
	} else console.log(`Smoke passed: ${Object.keys(RULES).length} rules.`);
}
