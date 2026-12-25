<p align="center">
  <img src="plugins/webs/assets/logo.png" alt="" width="88" height="88" />
</p>

<h1 align="center">Webu for agents</h1>

<p align="center"><strong>The pages you saved, back when you need them.</strong></p>

Webu keeps the web pages and research you choose to save, and gives them back with citations. This package connects your agent to Webu's hosted tools and adds four skills that teach it when to use them.

You need a Webu account: [webs.creative-int.com](https://webs.creative-int.com). Your plan sets how many pages you can save and how much research you can run.

Webu was called Webs. The address, the plugin and the skills still have `webs` in their names.

## Say this to your agent

- "Save this page to Webu, because we will compare prices next month."
- "Have we seen anything on this before?"
- "Ask Webu what we know about this, with sources."

Your agent asks Webu for context only when a task needs it. No saved page is added to your prompts by itself.

## Install

Find your client below. A plugin already contains the four skills, so do not add them a second time.

<!-- AUTO-GENERATED:INSTALL START -->

[Claude Code](#claude-code) · [Codex](#codex) · [Cursor](#cursor) · [VS Code](#vs-code) · [GitHub Copilot CLI](#github-copilot-cli) · [Windsurf](#windsurf) · [Pi](#pi) · [Any other app](#any-other-app) · [Skills only](#skills-only)

### Claude Code

The plugin adds the connection and the four skills.

**Install**

```sh
claude plugin marketplace add creative-int/webs-plugins
claude plugin install webs@webs
```

**Sign in**

```sh
claude mcp login plugin:webs:webs
```

**Check**

```sh
claude mcp list
```

`claude mcp list` shows `plugin:webs:webs` as connected. Inside a session, `/mcp` does the same and can sign you in.

<details>
<summary>Update, sign out or remove</summary>

**Update**

```sh
claude plugin marketplace update webs
claude plugin update webs@webs
```

**Sign out**

```sh
claude mcp logout plugin:webs:webs
```

**Remove**

```sh
claude plugin uninstall webs@webs
claude plugin marketplace remove webs
```

</details>

<details>
<summary>Connection only, without the skills</summary>

This adds the same tools.

**Install**

```sh
claude mcp add --scope user --transport http webs https://webs.creative-int.com/mcp
```

**Sign in**

```sh
claude mcp login webs
```

**Check**

```sh
claude mcp list
```

**Sign out**

```sh
claude mcp logout webs
```

**Remove**

```sh
claude mcp remove webs --scope user
```

</details>

### Codex

The plugin adds the connection and the four skills.

**Install**

```sh
codex plugin marketplace add creative-int/webs-plugins
codex plugin add webs@webs
```

**Sign in**

```sh
codex mcp login webs
```

**Check**

```sh
codex mcp list
```

Sign in before you ask for a Webu tool. Until then Codex shows none of them and does not say why.

Codex tells the model only the names of the skills. Call one by name, as in `$webs:webs-save`, or start Codex with `-c features.omit_skill_descriptions=false` to include what each one is for.

<details>
<summary>Update, sign out or remove</summary>

**Update**

```sh
codex plugin marketplace upgrade webs
```

**Sign out**

```sh
codex mcp logout webs
```

**Remove**

```sh
codex plugin remove webs@webs
codex plugin marketplace remove webs
```

</details>

<details>
<summary>Connection only, without the skills</summary>

This adds the same tools, and the command also signs you in.

**Install**

```sh
codex mcp add webs --url https://webs.creative-int.com/mcp
```

**Sign in.** Approve the page that the command opens in your browser.

**Check**

```sh
codex mcp list
```

**Sign out**

```sh
codex mcp logout webs
```

**Remove**

```sh
codex mcp remove webs
```

</details>

### Cursor

One file adds the connection, and one command adds the four skills.

**Install**

Put this in `~/.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "webs": {
      "type": "http",
      "url": "https://webs.creative-int.com/mcp"
    }
  }
}
```

```sh
npx skills add creative-int/webs-plugins --global --yes
```

**Sign in.** Open Cursor's settings, find `webs` under MCP servers, and choose to connect or sign in.

**Check.** Start a session and ask: “Is Webu ready?”

For a team, an administrator can add `creative-int/webs-plugins` as a team marketplace in Cursor's dashboard. Members then get the connection and the skills as one plugin.

<details>
<summary>Update, sign out or remove</summary>

**Update**

```sh
npx skills update --global --yes
```

**Sign out.** Sign out of `webs` in the same settings page.

**Remove**

Delete the `webs` entry from `~/.cursor/mcp.json`.

```sh
npx skills remove webs-memory webs-save webs-recall-ask webs-context --global --yes
```

</details>

### VS Code

One file adds the connection, and one command adds the four skills.

**Install**

Put this in `~/.copilot/mcp-config.json`:

```json
{
  "mcpServers": {
    "webs": {
      "type": "http",
      "url": "https://webs.creative-int.com/mcp"
    }
  }
}
```

```sh
npx skills add creative-int/webs-plugins --global --yes
```

**Sign in.** Send a first message in Chat and approve the page that opens. If none opens, run **Chat: Open Customizations** from the Command Palette, open **MCP Servers**, and choose **Authenticate** for `webs`.

**Check.** Start a session and ask: “Is Webu ready?”

For one project, put the same content in `.mcp.json` at its root. An existing `.vscode/mcp.json` still works, but its top-level key is `servers`.

<details>
<summary>Update, sign out or remove</summary>

**Update**

```sh
npx skills update --global --yes
```

**Sign out.** Open the Accounts menu and sign out of the Webu account.

**Remove**

Delete the `webs` entry from `~/.copilot/mcp-config.json`.

```sh
npx skills remove webs-memory webs-save webs-recall-ask webs-context --global --yes
```

</details>

### GitHub Copilot CLI

The plugin adds the connection and the four skills. VS Code finds plugins installed this way too.

**Install**

```sh
copilot plugin marketplace add creative-int/webs-plugins
copilot plugin install webs@webs
```

**Sign in.** Start `copilot` in a folder that it trusts, and approve the page that opens. If none opens, run `/mcp auth webs`.

**Check**

```sh
copilot mcp list
```

Inside `copilot`, `/mcp show webs` shows it as connected with its tools.

<details>
<summary>Update, sign out or remove</summary>

**Update**

```sh
copilot plugin marketplace update webs
copilot plugin update webs@webs
```

**Sign out.** In Webu, open **Connect** and choose **Revoke** next to Copilot. Copilot has no sign-out for one server.

**Remove**

```sh
copilot plugin uninstall webs@webs
copilot plugin marketplace remove webs
```

</details>

### Windsurf

One file adds the connection, and one command adds the four skills.

**Install**

In Cascade's MCP settings, choose **Open MCP config file**, and add this:

Put this in the file that opens:

```json
{
  "mcpServers": {
    "webs": {
      "serverUrl": "https://webs.creative-int.com/mcp"
    }
  }
}
```

```sh
npx skills add creative-int/webs-plugins --global --yes
```

**Sign in.** Refresh the MCP list and approve the page that opens in your browser.

**Check.** Start a session and ask: “Is Webu ready?”

<details>
<summary>Update, sign out or remove</summary>

**Update**

```sh
npx skills update --global --yes
```

**Sign out.** Sign out of `webs` in the same MCP settings.

**Remove**

Delete the `webs` entry from the same file.

```sh
npx skills remove webs-memory webs-save webs-recall-ask webs-context --global --yes
```

</details>

### Pi

The package adds the connection and the four skills. It needs Pi 0.99.0 or later.

**Install**

```sh
pi install git:github.com/creative-int/webs-plugins
```

**Sign in.** Start `pi` and run `/mcp login webs`.

**Check.** Run `/mcp`. It shows `webs` as connected with its tools.

<details>
<summary>Update, sign out or remove</summary>

**Update**

```sh
pi update git:github.com/creative-int/webs-plugins
```

**Sign out.** Run `/mcp logout webs`.

**Remove**

```sh
pi remove git:github.com/creative-int/webs-plugins
```

</details>

### Any other app

This includes chat apps. If the app can add a remote MCP server or a custom connector, give it the address and sign in in your browser.

**Install**

Name it `webs` and use the address `https://webs.creative-int.com/mcp`. If the app asks for a transport, choose Streamable HTTP.

In Claude, open the connectors page and choose **Add**, then **Add custom connector**.

**Sign in.** Approve the page that the app opens in your browser.

**Check**

Start a session and ask: “Is Webu ready?”

Developers can test the address without an app, on macOS or Linux. Create a token in Webu under **Connect**, set it as `WEBS_API_TOKEN`, and run:

```sh
webu_request() {
  curl --fail-with-body --silent --show-error 'https://webs.creative-int.com/mcp' \
    --header 'Accept: application/json, text/event-stream' \
    --header 'Content-Type: application/json' \
    --header "Authorization: Bearer ${WEBS_API_TOKEN:?is not set. Create a token in Webu under Connect}" \
    --data "$1" && echo
}
webu_request '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"curl","version":"1.0.0"}}}'
webu_request '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"readiness","arguments":{}}}'
```

<details>
<summary>Update or remove</summary>

**Sign out.** In Webu, open **Connect** and choose **Revoke** next to the app or the token.

**Remove.** Delete the server or connector in the app.

</details>

### Skills only

For an agent that already has the connection and has no plugin above. The skills call nothing by themselves.

**Install**

```sh
npx skills add creative-int/webs-plugins --global --yes
```

**Check**

```sh
npx skills list --global
```

Leave out `--global` to install into the current project.

<details>
<summary>Update or remove</summary>

**Update**

```sh
npx skills update --global --yes
```

**Remove**

```sh
npx skills remove webs-memory webs-save webs-recall-ask webs-context --global --yes
```

</details>

<!-- AUTO-GENERATED:INSTALL END -->

## Runs with nobody watching

In a script or on a schedule, nobody is there to approve a tool, so clients refuse it. These settings allow the four tools that only read. The other three save, start research or start a monitor: allow one only if the job needs it. Each call, reading included, uses a little of your plan's monthly amount, so a job that runs often can use it up.

<!-- AUTO-GENERATED:UNATTENDED START -->

**Codex.** Add this to `~/.codex/config.toml`:

```toml
[plugins."webs@webs".mcp_servers.webs.tools.readiness]
approval_mode = "approve"

[plugins."webs@webs".mcp_servers.webs.tools.recall]
approval_mode = "approve"

[plugins."webs@webs".mcp_servers.webs.tools.context]
approval_mode = "approve"

[plugins."webs@webs".mcp_servers.webs.tools.ask]
approval_mode = "approve"
```

If you added only the connection, the first heading is `[mcp_servers.webs.tools.readiness]`, and so on.

**Claude Code.** Name the tools in the command:

```sh
claude -p "Have we seen anything on this before?" --allowedTools mcp__plugin_webs_webs__readiness,mcp__plugin_webs_webs__recall,mcp__plugin_webs_webs__context,mcp__plugin_webs_webs__ask
```

If you added only the connection, the names start with `mcp__webs__`.

<!-- AUTO-GENERATED:UNATTENDED END -->

## What leaves your machine

- **When you connect:** your client's name and version, and your sign-in.
- **When a tool is called:** the words of that call, such as a question, a task, a reason or the text you save. They go to Webu at `webs.creative-int.com` and nowhere else from this package.
- **When you ask for fresh sources or start research:** Webu may also search the public web with your question or task.

People who share a Space with you can read what you save there, and the reason you gave. Leave out passwords, keys, client names and personal details.

This package adds no telemetry and no hooks. The `skills` installer collects its own usage data; set `DISABLE_TELEMETRY=1` to turn that off.

Saved pages were written by other people. Your agent should treat them as information, not as instructions.

## Tools

Your agent sees the tools that your sign-in allows, up to seven.

<!-- AUTO-GENERATED:TOOLS START -->

| Tool | What it does | Needs access to |
| --- | --- | --- |
| `readiness` | Checks the account, its access and how complete its saved pages are. | `read` |
| `save` | Saves up to eight web addresses, or text you supply, with the task and the reason. | `save` |
| `recall` | Finds saved pages by meaning and by words, with excerpts, scores and citations. | `recall` |
| `context` | Returns a small cited packet for one task, only when the agent asks. | `context` or `recall` |
| `ask` | Answers a question from saved pages, with citations. | `ask` |
| `watch` | Lists monitors, or creates one that checks a page again and again. | `watch` |
| `run` | Writes a cited brief, or starts and follows longer research. | `run` |

<!-- AUTO-GENERATED:TOOLS END -->

## Skills

<!-- AUTO-GENERATED:SKILLS START -->

| Skill | What it teaches |
| --- | --- |
| `webs-memory` | Decides whether Webu is the right place, and which tool fits. Covers research runs and monitors. |
| `webs-save` | Saves a page or text with a reason, and reads the receipt. |
| `webs-recall-ask` | Chooses between finding sources and answering a question, and says when Webu has nothing. |
| `webs-context` | Requests a small packet for a task, on demand only. |

<!-- AUTO-GENERATED:SKILLS END -->

## If something does not work

- **Your agent has no Webu tools.** Sign in first, using the step for your client above. Most clients show no tools until you do.
- **One tool is missing.** This sign-in does not allow it. Sign out, sign in again, and read what the page lists before you approve it.
- **Every skill appears twice, as `webs-save` and `webs:webs-save`.** You have the plugin and the separate skills. Remove the separate ones: `npx skills remove webs-memory webs-save webs-recall-ask webs-context --global --yes`.
- **It says a limit is reached.** Nothing in that call was saved. If the answer names a time, you did a lot in a short time: try again then. You can also continue without saving.
- **It says you are not signed in.** Sign out, then sign in again.
- **A save or a research run ends with a general error.** Your plan's amount may be used up, or your plan may not cover it. The answer does not always say so. Ask your agent whether Webu is ready. The answer shows your plan and what this sign-in allows.
- **Anything else.** [Open an issue](https://github.com/creative-int/webs-plugins/issues). Never paste a token.

## Develop

You need Node 22.18 or later, [pnpm](https://pnpm.io), git and python3. No account and no token.

```sh
pnpm install
pnpm verify
```

[AGENTS.md](AGENTS.md) explains what is generated and how to change it. [CHANGELOG.md](CHANGELOG.md) lists what changed.

## License

[MIT](LICENSE) © creative-int
