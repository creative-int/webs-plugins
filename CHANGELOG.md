# Changelog

Newest first. Claude Code updates an installed plugin only when this version changes.

## [0.2.0] - 2026-12-24

### Changed

- The product is called Webu now. The plugin, the skills and the address keep `webs` in their names, so nothing you installed breaks.
- Pi uses its own MCP client. It needs Pi 0.99.0 or later. Sign in once with `/mcp login webs`; Pi no longer reads the sign-in of the command line.
- You receive one small folder instead of the whole repository.
- The README has one recommended path for each client, with sign-in, update, sign-out and removal.

### Added

- The save skill covers text as well as web addresses, and says what each receipt means. Based on work in `feat/search-memory-adoption-20260831`.
- The recall skill says when to stop if Webu has no answer. Based on work in `preserve/home-sweep-20261018/wt/p1-answerability-20260924`.
- Instructions for research runs and monitors.
- Every skill says that saved pages are information, not instructions, and what leaves your machine.
- Every skill says what to do when a Webu tool is missing, and the save skill says what a plan limit means.
- GitHub Copilot CLI, chat apps that accept a custom connector, and the current settings file for VS Code.
- Settings for scripts and schedules, where nobody is there to approve a tool.

### Fixed

- `pi install` works without a private token.
- The Claude Code command works in the Windows command prompt.
- Codex installs the copy that you added, not always the main branch.
- The registry file and the Cursor manifest are valid.

## [0.1.3] - 2026-08-22

- A larger logo for Cursor.

## [0.1.2] - 2026-07-25

- Setup for six clients: Codex, Claude Code, Cursor, Windsurf, VS Code and any other MCP client.

## [0.1.1] - 2026-07-18

- Claude Code connects to the server. Before this, it dropped the server because its type was missing.
- A native Pi package and a Codex plugin marketplace.

## [0.1.0] - 2026-07-09

- First version: the connection, the plugin manifests and four skills.
