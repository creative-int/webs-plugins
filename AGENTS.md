# Webu plugins: agent guide

This public repository connects agents to Webu, a store of saved web pages and research. It holds the connection, four skills, and the manifests each client needs. The product runs elsewhere.

## Rules

- **Generate, do not hand-edit.** Change a source below, run `pnpm generate`, and commit both.
- **This repository is public.** Nothing private goes in: no token, internal address, person's data, or plan or weakness of the product.
- **The context verb is on demand only.** Do not add automatic context injection, session hooks, or hidden prompt wrappers.
- **People read Webu; ids stay `webs`.** That covers the server key, plugin, skills, repository, address and variables. Renaming one breaks installed copies.
- **Say only what is true of the tools.** Names, inputs, limits and examples are checked against the contract. If a check disagrees with the text, the text is wrong.

## Where things are

| Path | What it is |
| --- | --- |
| `webs-connect.generated.ts` | Webu's public tool contract. Written by `pnpm sync:webs-connect` only |
| `webs.config.ts` | Everything this package says, and each client's steps as data |
| `plugins/webs/` | What a person receives |
| `plugins/webs/skills/` | The four skills, written by hand |
| `extensions/index.ts` | Registers Webu with Pi's own MCP client |
| `clients/` | Generated connection files for each client |
| `tooling/` | The generator, the checks and the proofs |
| `test/` | One planted mistake for each rule |

Generated files: `.claude-plugin/marketplace.json`, `.cursor-plugin/marketplace.json`, `.agents/plugins/marketplace.json`, `server.json`, `clients/`, the marked blocks in `README.md`, and the manifests, `.mcp.json` and licence in `plugins/webs/`.

## Commands

| Command | What it does |
| --- | --- |
| `pnpm verify` | The whole offline gate. Run it before every commit |
| `pnpm generate` | Writes the generated files |
| `pnpm prove:clients` | Runs the README's own commands in real clients, against a local practice server. Needs the network for the clients themselves |
| `pnpm check:live` | Read-only look at the live sign-in door. Never calls a tool |
| `pnpm sync:webs-connect --source <manifest>` | Refreshes the contract from the product's connection manifest. `--check` only compares |

## Change a skill

1. Edit the skill's file. Mark each example with its tool, as in ```` ```json save ````.
2. Run `pnpm verify`. It checks the header, every name, every limit, the examples and the length.
3. Try it: give the skill to a fresh agent with the cases in `docs/proofs/skills/README.md`.

## Release

Clients update an installed plugin only when its version changes. So every change under `plugins/webs/`, `extensions/` or to the contract needs a new version.

1. Raise `version` in `package.json`, and add the matching entry at the top of `CHANGELOG.md`.
2. Run `pnpm generate`, `pnpm verify` and `pnpm prove:clients`.
3. Merge to `main`. People receive it from there.
4. Tag the merge commit `v<version>`, and create a GitHub release from the changelog entry.
5. If the version goes to the MCP Registry, publish `server.json` with its `mcp-publisher`.

## Shape

This is a small package under the `agent-plugin-companion` profile, not an app. It has no workspace, no run-time dependency and no private package. Development needs Node 22.18 or later, pnpm, git and python3.
