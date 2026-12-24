# Progress

Newest first. The plan is in [END-STATE.md](END-STATE.md) and the items are in [ITEMS.md](ITEMS.md).

## 2026-12-24: definition

- Every tracked file was read from commit `f374ade`, by six readers with different questions. Each finding was then checked by a second reader, who tried to disprove it.
- Real clients were run in empty home folders: Claude Code 2.1.358, Codex 0.180.0, Copilot CLI 1.0.129, Pi 1.11.0 and 0.80.10, and the skills installer 1.12.2.
- State at the start: `check:generated` passes. `pnpm install` fails with 401 in a clean clone, so the tests cannot run as documented. With the private package removed in a copy, the 12 existing tests pass.
- Not reached from here: the live service, a signed-in account, and the Cursor, VS Code and Windsurf apps. No key was used.
- Next: a clean install, the contract snapshot, the one-folder layout, and Pi's own MCP client. Then the words, the proofs and the checks.
