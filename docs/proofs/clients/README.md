# Do the install steps work?

`pnpm prove:clients` runs the README's commands in Claude Code, Codex, GitHub Copilot CLI, Pi, the skills installer and curl, against a local practice server. It needs no account and prints what it saw. The versions it uses are in `tooling/prove-clients.ts`.

It cannot show two things: that the live service answers, and that desktop apps work. A person with a Webu account and those apps does that with the sheet below.

## Run sheet

Follow the README's section for each client, word for word. Write down any step that did not match.

For each line: install, sign in, ask "Is Webu ready?", save one public page, find it again, sign out, remove. After removal, look for a leftover `webs` entry in the client's settings. In GitHub Copilot CLI, also run `/mcp show webs`: it must show the seven tools. The proof reads Copilot's files, not that screen.

| Client | Date and version | Signed in | Ready | Saved and found | Signed out and removed |
| --- | --- | --- | --- | --- | --- |
| Claude Code | | | | | |
| Codex | | | | | |
| GitHub Copilot CLI | | | | | |
| Pi | | | | | |
| Cursor | | | | | |
| VS Code | | | | | |
| Windsurf | | | | | |
| Claude, as a custom connector | | | | | |

Then run `pnpm check:live` with a `WEBS_API_TOKEN` and write down its lines.
