# Progress

Newest first. The plan is in [END-STATE.md](END-STATE.md) and the items are in [ITEMS.md](ITEMS.md).

## 2026-12-24: first build

- The package is rebuilt: one contract snapshot, one shipped folder, Pi's own MCP client, no private package, four rewritten skills, one README path for each client.
- `pnpm verify` passes on Node 22.18.0 and 24, here and on GitHub. A fresh clone with an empty home folder installs and passes.
- `pnpm prove:clients` passes for all nine paths here. Its first run on GitHub failed: two proofs downloaded the same client at the same time. It now downloads each client once, and passes here from an empty cache.
- A last reader looked for what the plan had missed. It found nine things, now WEBS-048 to WEBS-056. The largest: with nobody there to approve a tool, Codex and Claude Code refuse all of them, and the README did not say so.
- Three statements in the definition were wrong and are corrected: the README's deletion was noticed by the old checks, the old workflow breaks three of the rules and not four, and no copy of Cursor's schemas is kept because they carry no licence.
- Everything is built and nothing is verified yet: that needs people and agents who did not build it. The live service has not been contacted.

## 2026-12-24: definition

- Every tracked file was read from commit `f374ade`, by six readers with different questions. Each finding was then checked by a second reader, who tried to disprove it.
- Real clients were run in empty home folders: Claude Code 2.1.358, Codex 0.180.0, Copilot CLI 1.0.129, Pi 1.11.0 and 0.80.10, and the skills installer 1.12.2.
- State at the start: `check:generated` passes. `pnpm install` fails with 401 in a clean clone, so the tests cannot run as documented. With the private package removed in a copy, the 12 existing tests pass.
- Not reached from here: the live service, a signed-in account, and the Cursor, VS Code and Windsurf apps. No key was used.
- Next: a clean install, the contract snapshot, the one-folder layout, and Pi's own MCP client. Then the words, the proofs and the checks.
