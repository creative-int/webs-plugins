# End state: webs-plugins

What this repository is, where it stands, what finished means, and what only the owner can decide. The work is in [ITEMS.md](ITEMS.md) and progress is in [PROGRESS.md](PROGRESS.md). Written on 2026-12-24 from commit `f374ade`.

## What this is

Webu keeps the web pages and research a person chose to save, and gives them back with citations. This public repository connects agents to it. It holds:

- **A connection** to Webu's hosted tools at `https://webs.creative-int.com/mcp`, with sign-in in the browser.
- **Four skills** that teach an agent when to save, recall, ask and request context, and when not to.
- **Client files** for Claude Code, Codex, Cursor, VS Code, Windsurf, Pi and any other MCP client.

It serves two people. One has an agent and wants it to remember what they have read. The other maintains this package and needs to know that it still matches the product.

The product was called Webs and is now Webu. The ids keep the old name: the server key, the plugin, the skills, the repository, the address and the variables.

## Where it stands

| Surface | Today |
|---|---|
| Claude Code, Codex | The plugin installs from GitHub with four skills and one server. Browser sign-in works against a local server. After Codex's documented steps nobody is signed in, and nothing says so |
| Copilot CLI | Works with this package. The README does not mention it |
| Pi | The documented command fails for anyone without a private token. Once installed, it does not find a sign-in made with today's command line |
| Cursor, VS Code, Windsurf | Steps rest on published documentation. Nobody has recorded a run. One shipped Cursor file breaks Cursor's own schema |
| MCP Registry | The file is generated but not valid, and nothing has been published |
| Skills | Sound on judgment: context only on demand, saved evidence kept apart from fresh, no secrets saved. Wrong about text saves and about one ask mode. Almost silent on runs, monitors and when to stop |
| README | Accurate addresses. No explanation of what a person needs, what is sent, or how to update or remove. Eleven install sections and no recommendation |
| Checks | The generated-file check is exact. The rest let 115 of 193 deliberate mistakes through |
| Contributing | `pnpm install` stops with 401 for anyone outside the organisation |

What matters most:

1. **A stranger is stopped twice.** One private development package breaks both `pi install` and `pnpm install`.
2. **The words fell behind the product.** Tool facts are written by hand in four places, and they differ from the shipped contract in 41 details.
3. **Green says little.** The checks compare generated files with their own source, and the battery tests an object that it defines itself.

## Where it is going

The first version connected one endpoint and refused to add automatic context. Later versions added more clients, a native Pi extension and a snapshot of the product's connection file. The direction is clear and stays: one source, generated files, judgment instead of automation. This work carries it through. The snapshot grows to hold the whole contract, and the parts that clients now do for themselves are removed.

## The end state

**For a person with an agent.** They open the README, find the one path for their client, and run it: install, sign in, check. They say "save this page to Webu, because ..." and later "have we seen this before?", and get a cited answer. They know before they connect what is sent and to whom. A script or a schedule can use the same connection, with one setting that allows only the tools that read. Updating, signing out and removing take one step each and leave nothing behind.

**For the agent.** The right skill loads for the right words and stays quiet otherwise. It picks one tool, sends valid arguments, reads what came back as information and not as orders, says plainly when Webu has nothing or is not connected, and stops. It follows a run without polling early and never starts a second monitor for the same page. Context is requested, never injected.

**For the maintainer.** One snapshot holds what the product exposes, one config holds what this package says, and one generator writes everything else. Nothing comes from a private registry. `pnpm verify` runs offline in seconds, and each rule in it has a planted mistake that turns it red. `pnpm prove:clients` runs the README's own commands in the real clients. A change that people receive cannot land without a new version and a changelog entry.

In particular:

1. **Every command in the README has been run** by a test, or is marked with the reason it cannot be.
2. **A person receives one small folder**, `plugins/webs`, and nothing else.
3. **Pi uses its own MCP client.** The hand-written one is gone.
4. **A false statement about a tool cannot be merged**: names, inputs, modes, limits, scopes, examples and addresses are checked against the snapshot.
5. **The live check only reads.** It never saves a page, and it never calls a skipped part passed.

## Definition of done

- Every item in [ITEMS.md](ITEMS.md) that can be settled here is verified by someone who did not build it, with a receipt for each criterion.
- A fresh clone with no token installs and passes `pnpm verify` and `pnpm prove:clients`.
- At least 95 of 100 applicable deliberate mistakes are noticed, and each miss is listed.
- Fresh agents given only the skills pass every case in `docs/proofs/skills/README.md` three times out of three, and the same cases show what the old text got wrong.
- A reader who has never seen the repository answers six plain questions from the README alone.
- What is left needs a Mac, a signed-in account, a publish, the product or a ruling. Each has its prepared step below.

## Deliberately out

- **Automatic context, hooks, commands and background agents.** The product's rule, and this package's promise.
- **A second MCP client.** Clients speak the protocol themselves. This package describes the connection.
- **An npm package or a release archive.** People install from the repository. They would add a second copy to keep current.
- **Badges, issue forms, a contributor agreement, a code of conduct.** They add upkeep and no proof.
- **More clients than can be run or checked.** The generic setup covers any client that speaks the protocol.
- **A copy of the product's documentation.** The skills hold what an agent needs while it works.
- **Paid evaluations in CI.** They need a model account and run by hand before a release.

## Decisions for the owner

| Decision | Recommendation |
|---|---|
| **Merge and release 0.2.0?** People install from `main`, so nothing here reaches them until then | Yes. Just before merging, run `pnpm check:live` with a token: the skills describe the tool list in the snapshot, so the live list must equal it. Then tag (WEBS-039) |
| **Pi 0.99.0 or later, with its own sign-in?** The branch removes the hand-written client. People on older Pi, or who relied on Pi reusing the command line's sign-in, must update and sign in once | Accept. The old path cannot be installed on current Pi today (WEBS-003) |
| **Keep the `webs` ids?** Renaming the plugin breaks updating for installed copies | Keep them. Only the visible name changes. One fact speaks for a move: Codex shows the model only the names of skills, and `webs-memory` does not say Webu. The README gives Codex people a way round it (WEBS-042, WEBS-049) |
| **May an agent save by its own judgment?** | Yes, as today, if it always says what it saved and never saves private text without agreement. Asking first is a one-sentence change (WEBS-043) |
| **Which registry name?** It is hard to change after the first publish | A name under the company's domain (WEBS-038) |
| **Which privacy and support addresses?** Plugin directories ask for both | Give one of each. The generator already has a place for them (WEBS-041) |
| **A dark version of the mark?** The outline fades on dark pages | Supply one drawing. The README and Codex listing are ready for it (WEBS-044) |
| **Who runs the desktop clients and the live service?** | One person with a Mac and a Webu account, about an hour, from a prepared script (WEBS-036) |

### Settings to confirm

Only the owner can see and change these. WEBS-037 asks for a tick or a reason beside each.

- `main` needs the `verify` and `clients` checks before a merge.
- GitHub's free protections for public repositories are on: secret scanning, push protection, Dependabot alerts and updates.
- Workflows run on GitHub's own machines, and runs from outside contributors need approval.
- Private vulnerability reporting is on. After that, add the prepared `.github/SECURITY.md`.
- The repository page has a description, the product's address and topics.

Prepared description: "Connect Claude Code, Codex, Cursor and other agents to Webu, your store of saved web pages and research."

Prepared security policy:

> Please report security problems in private, through "Report a vulnerability" on this repository's Security tab. Do not open a public issue, and never include a token. In scope here: the skills, the manifests, the client files, the Pi extension and the workflows. For the hosted service, use the same form and say so.

## Open pull requests and branches

| Which | Still needed? | Recommendation |
|---|---|---|
| Pull request #2, a contract file for the shared tooling | Optional. It is valid and harmless, and nothing in this repository reads it. The shared check passes with or without it | Close it unless a tool starts reading the file |
| Pull request #3, move the checks to the owner's computers | No. The checks run in under a minute on GitHub's machines, and a public repository should not run pull requests on private ones | Close it. WEBS-019 adds the rule and a test |
| `feat/search-memory-adoption-20260831` | In part. It taught saving supplied text. It also keeps hand-written schemas | The guidance is rebuilt here from the contract, with credit (WEBS-007). Then delete the branch |
| `preserve/home-sweep-20261018/wt/p1-answerability-20260924` | In part. It taught agents to accept "no evidence" as an answer | The rule is rebuilt here, with credit (WEBS-008). Then delete the branch |
| Ten other side branches | No. Five are merged. The rest change only the battery, the lockfile or the private registry setup, all of which this work removes | Delete them |
