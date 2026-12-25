/**
 * Write every manifest, client file and generated README block.
 *
 *   pnpm generate          write the files
 *   pnpm check:generated   compare only; exit 1 and name each difference
 *
 * Sources: webs.config.ts and webs-connect.generated.ts.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { STAGES, type InstallPath, type Stage, type Step, webs } from "../webs.config.ts";
import { digestOf } from "./contract.ts";

const ROOT = join(import.meta.dirname, "..");
const USAGE = `Usage: pnpm generate [--check]

  --check   compare only; exit 1 and name each file that differs
`;

/** The folder a person receives. Every catalog points at it. */
export const PAYLOAD = "plugins/webs";

/** Folders where every file is generated, so an unknown file there is a mistake. */
const OWNED_FOLDERS = [
	"clients",
	".agents",
	".claude-plugin",
	".cursor-plugin",
	`${PAYLOAD}/.claude-plugin`,
	`${PAYLOAD}/.codex-plugin`,
	`${PAYLOAD}/.cursor-plugin`,
];

const json = (value: unknown) => `${JSON.stringify(value, null, "\t")}\n`;
const author = { name: webs.owner.name, email: webs.owner.email };
const { privacy, support } = webs.links;
const { light: logo, dark: logoDark } = webs.logo;

const manifest = {
	name: webs.id,
	version: webs.version,
	description: webs.description,
	author,
	homepage: webs.homepage,
	repository: webs.repository,
	license: webs.license,
	keywords: webs.keywords,
};

/** Every generated file except the README, whose blocks sit between hand-written text. */
export function renderFiles(): Record<string, string> {
	return {
		".claude-plugin/marketplace.json": json({
			name: webs.id,
			description: webs.description,
			owner: author,
			plugins: [
				{
					name: webs.id,
					displayName: webs.displayName,
					source: `./${PAYLOAD}`,
					description: webs.description,
				},
			],
		}),
		".cursor-plugin/marketplace.json": json({
			name: webs.id,
			owner: author,
			metadata: { description: webs.description },
			plugins: [{ name: webs.id, source: `./${PAYLOAD}`, description: webs.description }],
		}),
		".agents/plugins/marketplace.json": json({
			name: webs.id,
			interface: { displayName: webs.displayName },
			plugins: [
				{
					name: webs.id,
					source: { source: "local", path: `./${PAYLOAD}` },
					policy: { installation: "AVAILABLE", authentication: "ON_INSTALL" },
					category: webs.category,
				},
			],
		}),
		[`${PAYLOAD}/.claude-plugin/plugin.json`]: json({
			...manifest,
			displayName: webs.displayName,
			...(privacy && { privacyPolicyUrl: privacy }),
			...(support && { supportUrl: support }),
			skills: "./skills",
			mcpServers: "./.mcp.json",
		}),
		[`${PAYLOAD}/.codex-plugin/plugin.json`]: json({
			...manifest,
			skills: "./skills",
			mcpServers: "./.mcp.json",
			interface: {
				displayName: webs.displayName,
				shortDescription: webs.description,
				longDescription: webs.longDescription,
				developerName: webs.owner.name,
				category: webs.category,
				capabilities: ["Remote MCP", "Memory", "Research"],
				websiteURL: webs.homepage,
				...(privacy && { privacyPolicyURL: privacy }),
				defaultPrompt: webs.prompts,
				logo: `./${logo}`,
				...(logoDark && { logoDark: `./${logoDark}` }),
			},
		}),
		[`${PAYLOAD}/.cursor-plugin/plugin.json`]: json({
			...manifest,
			displayName: webs.displayName,
			logo,
			skills: "./skills",
			mcpServers: "./.mcp.json",
		}),
		[`${PAYLOAD}/.mcp.json`]: json({
			mcpServers: { [webs.server.name]: { type: "http", url: webs.server.url } },
		}),
		"server.json": json({
			$schema: "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json",
			name: webs.registryName,
			title: webs.displayName,
			description: webs.description,
			version: webs.version,
			websiteUrl: webs.homepage,
			repository: { url: webs.repository, source: "github" },
			icons: [
				{
					src: `${webs.repository.replace("github.com", "raw.githubusercontent.com")}/main/${PAYLOAD}/${logo}`,
					mimeType: "image/png",
					sizes: ["1024x1024"],
				},
			],
			remotes: [{ type: webs.server.transport, url: webs.server.url }],
		}),
		"clients/codex/config.toml": webs.connection.codex,
		"clients/claude/add.sh": `${webs.connection.claude}\n`,
		"clients/cursor/mcp.json": webs.connection.cursor,
		"clients/windsurf/mcp_config.json": webs.connection.windsurf,
		"clients/vscode/mcp.json": webs.connection.vscode,
		"clients/generic/check.sh": `#!/bin/sh\nset -e\n${webs.connection.curl}`,
		[`${PAYLOAD}/LICENSE`]: readFileSync(join(ROOT, "LICENSE"), "utf8"),
	};
}

const STAGE_TITLES: Record<Stage, string> = {
	install: "Install",
	signIn: "Sign in",
	check: "Check",
	update: "Update",
	signOut: "Sign out",
	remove: "Remove",
};

/** One line per kind of step, so that commands can be copied without the prose around them. */
function renderSteps(steps: Step[]): string {
	const parts: string[] = [];
	let commands: string[] = [];
	const flush = () => {
		if (commands.length > 0) parts.push(fence("sh", commands.join("\n")));
		commands = [];
	};
	for (const step of steps) {
		if ("run" in step) {
			commands.push(step.run);
			continue;
		}
		flush();
		if ("do" in step) parts.push(step.do);
		else parts.push(`Put this in ${fileName(step.file)}:\n\n${fence(step.language, step.content.trimEnd())}`);
	}
	flush();
	return parts.join("\n\n");
}

const fileName = (file: string) => (file.includes("/") ? `\`${file}\`` : file);
const fence = (language: string, body: string) => `\`\`\`${language}\n${body}\n\`\`\``;

function renderStage(path: InstallPath, stage: Stage): string {
	const steps = path[stage];
	const [only] = steps;
	if (steps.length === 1 && only && "do" in only) return `**${STAGE_TITLES[stage]}.** ${only.do}`;
	return `**${STAGE_TITLES[stage]}**\n\n${renderSteps(steps)}`;
}

function renderStages(path: InstallPath, stages: Stage[]): string {
	return stages
		.filter((stage) => path[stage].length > 0)
		.map((stage) => renderStage(path, stage))
		.join("\n\n");
}

const folded = (summary: string, body: string) =>
	`<details>\n<summary>${summary}</summary>\n\n${body}\n\n</details>`;

function renderClient(path: InstallPath): string {
	const variants = webs.installPaths.filter((candidate) => candidate.variantOf === path.id);
	return [
		`### ${path.label}`,
		path.intro,
		renderStages(path, ["install", "signIn", "check"]),
		...(path.note ? [path.note] : []),
		folded(
			path.signsIn === false ? "Update or remove" : "Update, sign out or remove",
			renderStages(path, ["update", "signOut", "remove"]),
		),
		...variants.map((variant) =>
			folded(variant.label, [variant.intro, renderStages(variant, [...STAGES])].join("\n\n")),
		),
	].join("\n\n");
}

function renderInstall(): string {
	const clients = webs.installPaths.filter((path) => !path.variantOf);
	const anchor = (label: string) => label.toLowerCase().replace(/[^a-z0-9 -]/g, "").replaceAll(" ", "-");
	const index = clients.map((path) => `[${path.label}](#${anchor(path.label)})`).join(" · ");
	return [index, ...clients.map(renderClient)].join("\n\n");
}

function renderTools(): string {
	const rows = webs.contract.tools.map((tool) => {
		const purpose = webs.tools[tool.name]?.purpose;
		if (!purpose) throw new Error(`webs.config.ts has no purpose for the tool ${tool.name}`);
		const scopes = tool.scopes.map((scope) => `\`${scope}\``).join(" or ");
		return `| \`${tool.name}\` | ${purpose} | ${scopes} |`;
	});
	return ["| Tool | What it does | Needs access to |", "| --- | --- | --- |", ...rows].join("\n");
}

function renderSkills(): string {
	const rows = webs.skills.map((skill) => `| \`${skill.name}\` | ${skill.purpose} |`);
	return ["| Skill | What it teaches |", "| --- | --- |", ...rows].join("\n");
}

function renderUnattended(): string {
	const { codex, claude } = webs.unattended;
	return `**Codex.** Add this to \`~/.codex/config.toml\`:

\`\`\`toml
${codex.plugin}\`\`\`

If you added only the connection, the first heading is \`${codex.connection.split("\n", 1)[0]}\`, and so on.

**Claude Code.** Name the tools in the command:

\`\`\`sh
claude -p "Have we seen anything on this before?" --allowedTools ${claude.plugin}
\`\`\`

If you added only the connection, the names start with \`mcp__webs__\`.`;
}

export const README_BLOCKS: Record<string, () => string> = {
	INSTALL: renderInstall,
	UNATTENDED: renderUnattended,
	TOOLS: renderTools,
	SKILLS: renderSkills,
};

export function renderReadme(current: string): string {
	let next = current;
	for (const [name, render] of Object.entries(README_BLOCKS)) {
		const start = `<!-- AUTO-GENERATED:${name} START -->`;
		const end = `<!-- AUTO-GENERATED:${name} END -->`;
		const parts = next.split(start);
		const rest = parts[1]?.split(end);
		if (parts.length !== 2 || rest?.length !== 2) {
			throw new Error(`README.md must hold one ${name} block between its two markers`);
		}
		next = `${parts[0]}${start}\n\n${render()}\n\n${end}${rest[1]}`;
	}
	return next;
}

/** Names every generated file under `root` that is missing, different or unknown. */
export function differences(root: string): string[] {
	const problems: string[] = [];
	const files = renderFiles();
	for (const [path, expected] of Object.entries(files)) {
		const found = read(join(root, path));
		if (found === null) problems.push(`${path}: missing`);
		else if (found !== expected) problems.push(`${path}: differs from its source`);
	}
	for (const folder of OWNED_FOLDERS) {
		for (const path of list(root, folder)) {
			if (!(path in files)) problems.push(`${path}: no source generates this file`);
		}
	}
	const readme = read(join(root, "README.md"));
	if (readme === null) problems.push("README.md: missing");
	else {
		try {
			if (renderReadme(readme) !== readme) problems.push("README.md: a generated block differs from its source");
		} catch (error) {
			problems.push((error as Error).message);
		}
	}
	const { digest, ...contract } = webs.contract;
	if (digest !== digestOf(contract)) {
		problems.push("webs-connect.generated.ts: edited by hand; its digest does not match its content");
	}
	return problems;
}

function write(root: string): string[] {
	const files = renderFiles();
	const readme = readFileSync(join(root, "README.md"), "utf8");
	const written: string[] = [];
	for (const [path, content] of Object.entries({ ...files, "README.md": renderReadme(readme) })) {
		const target = join(root, path);
		if (read(target) === content) continue;
		mkdirSync(dirname(target), { recursive: true });
		writeFileSync(target, content);
		written.push(path);
	}
	return written;
}

function read(path: string): string | null {
	return existsSync(path) ? readFileSync(path, "utf8") : null;
}

function list(root: string, folder: string): string[] {
	const path = join(root, folder);
	if (!existsSync(path)) return [];
	return readdirSync(path, { recursive: true, withFileTypes: true })
		.filter((entry) => !entry.isDirectory())
		.map((entry) => join(entry.parentPath, entry.name).slice(root.length + 1));
}

if (import.meta.main) {
	try {
		const { values } = parseArgs({
			options: {
				check: { type: "boolean", default: false },
				help: { type: "boolean", short: "h", default: false },
			},
		});
		if (values.help) console.log(USAGE);
		else {
			if (!values.check) for (const path of write(ROOT)) console.log(`wrote ${path}`);
			const problems = differences(ROOT);
			if (problems.length > 0) {
				console.error(`${problems.join("\n")}\n\nRun \`pnpm generate\` and commit the result.`);
				process.exitCode = 1;
			} else console.log("Generated files are up to date.");
		}
	} catch (error) {
		console.error((error as Error).message);
		process.exitCode = (error as { code?: string }).code?.startsWith("ERR_PARSE_ARGS") ? 2 : 1;
	}
}
