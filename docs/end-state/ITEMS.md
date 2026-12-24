# Items

Generated from `items.json` by the fleet-10 validator. Do not edit.

| Dimension | Before | After | 10 means |
|---|---|---|---|
| product-truth | 3 |  | Every step, promise and tool described here is what the client and the service do, and each command a person is told to run has been run |
| correctness | 4 |  | Every shipped file is valid for the program that reads it, and every path through the package ends in success or in a clear next step |
| security-privacy | 4 |  | The address that receives sign-ins cannot change unnoticed, nothing private can be published, people know what is sent, and agents treat saved text as information |
| test-confidence | 3 |  | From a clean clone, offline, each rule has a planted mistake that turns it red, and one command proves every install path in the real clients |
| architecture | 4 |  | One source for each fact, one folder that people receive, and no code that a client already provides |
| agent-experience | 4 |  | The right skill loads for the right words, says how to finish each path and when to stop, and costs little context |
| interface-craft | 4 |  | The README, the listing and the logo read and look composed on light and dark pages, wide and narrow |
| performance-cost | 4 |  | An installed copy holds only what it needs, under 150 KB, and the text every session carries has a budget |
| developer-experience | 2 |  | A stranger clones, installs, passes the gate in under a minute and knows how to change one thing |
| operations | 3 |  | CI is pinned, bounded, without secrets, and proves what it says; a release has written steps; a version change is enforced; staleness is visible |
| documentation | 4 |  | Every document is true of the tree, and a check notices when it stops being true |
| fleet-alignment | 6 |  | The shared companion profile passes, and the contract, names and ids agree with the product |

| Status | P0 | P1 | P2 | P3 |
|---|---|---|---|---|
| open | 0 | 1 | 7 | 3 |
| doing | 0 | 0 | 0 | 0 |
| built | 3 | 22 | 17 | 3 |
| verified | 0 | 0 | 0 | 0 |
| blocked | 0 | 0 | 0 | 0 |
| dropped | 0 | 0 | 0 | 0 |

## P0

### WEBS-001 Anyone can clone, install and run every check with public packages only

developer-experience · package.json, pnpm-lock.yaml · built · swarm

**Today:** One development dependency exists only in a private registry. Without a token, `pnpm install` stops with 401, so nobody outside the organisation can run a check or contribute. The same dependency brings a registry file that the agent guide says is left out on purpose, and most of a 656-entry lockfile.

**Afterwards:** The repository uses packages from the public npm registry and carries no registry file and no token. A stranger installs and passes the whole gate in one try.

- package.json:83 pins the private dependency; its only users are tooling/battery.ts and test/battery.test.ts
- In a clean clone, `pnpm install --frozen-lockfile` ends with ERR_PNPM_FETCH_401 and exit 1
- AGENTS.md:65-67 lists .npmrc as an intentional omission, but .npmrc is tracked

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | A fresh clone with an empty home folder and no token installs and passes the full gate | e2e | `git clone <repo> t && cd t && env -i HOME=$(mktemp -d) PATH=$PATH sh -c 'pnpm install --frozen-lockfile && pnpm verify'` | exit 0 with no request to a private host |  |
| A2 | Every package in the lockfile comes from the public npm registry, and no registry file is tracked | unit | `node --test test/smoke.test.ts` | exit 0; adding a private-scope dependency, a foreign tarball or .npmrc to a copy is reported by name |  |

### WEBS-002 `pi install` works for everyone

product-truth · package.json, Pi package · built · swarm · after WEBS-001, WEBS-003

**Today:** `pi install git:github.com/creative-int/webs-plugins` fails for anyone without a private token, because Pi runs an npm install over the same package file. Current Pi removes the clone and exits 1. The package also pins one old Pi version and ships a library that Pi supplies itself.

**Afterwards:** The package has no run-time dependencies. It installs, updates and uninstalls on current Pi with no warning.

- Pi 1.11.0 and 0.80.10 both print `npm error code E401` and exit 1 in an empty home folder
- package.json:71-81 lists typebox as a dependency and pins the Pi peer to 0.80.10
- Pi 1.11.0 warns at each start that typebox must be a peer dependency

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | In an empty home folder without a token, the documented command installs the package, and Pi lists four Webu skills and the `webs` server | e2e | `pnpm prove:clients --only pi` | exit 0; the report names the Pi version, 4 skills and 1 server, and stderr has no warning |  |

### WEBS-003 Pi signs in and calls Webu through its own MCP client

architecture · extensions · built · swarm

**Today:** The Pi extension carries its own HTTP client, token lookup and copies of seven tool schemas, about 900 lines. A person who signs in with today's Webu command line is not signed in for Pi, because the extension reads only the old settings path, and the error sends them back to the same command. It also reports a failed tool result as a success, rewrites saved text that mentions tokens, has no time or size limit, and registers bare names such as `ask` and `run`, so one other extension with the same name stops Pi from starting. Since version 0.99.0 Pi has its own MCP client, with browser sign-in, refresh, limits, prefixed names and live tool descriptions.

**Afterwards:** The extension is one short file that registers the `webs` server with Pi. Pi owns sign-in, refresh, retries, limits and tool names. On a Pi that is too old, it says which version is needed and does not stop Pi. The old transport, schemas, types and their tests are gone.

- extensions/transport.ts:172-192 reads only the old path and variable names
- extensions/transport.ts:329-346 never reads `isError`
- extensions/transport.ts:397-431 blanks any value whose field name contains token or secret
- extensions/schemas.ts:29 calls itself an exact mirror; it differs from the shipped contract in 41 places
- Pi 1.11.0 against a local server: an extension of four lines signed in through the browser flow and connected with 7 tools

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | Loading the extension registers one server, `webs`, at the snapshot's address, and calls nothing else on Pi | unit | `node --test test/pi.test.ts` | exit 0 |  |
| A2 | In real Pi, `/mcp login webs` completes a browser sign-in against the practice server, after which 7 tools are connected and a call returns its result | e2e | `pnpm prove:clients --only pi` | exit 0; the report shows connected, 7 tools and one completed call |  |
| A3 | A Pi without server registration still starts, loads the skills and prints one line that names the version it needs | e2e | `pnpm prove:clients --only pi-old` | exit 0; the line names 0.99.0 |  |

Note: Decision taken here and listed for the owner: people on Pi older than 0.99.0, or who relied on Pi reusing the command line's sign-in, must update Pi and sign in once.

## P1

### WEBS-004 The whole public tool contract comes from one snapshot

architecture · tooling/sync-webs-connect.ts, webs-connect.generated.ts · built · swarm

**Today:** The snapshot holds only tool names. Descriptions, scopes, inputs, the README table and the skills are separate copies written by hand, and they have fallen behind the product. The sync script copies every field of its source into this public repository without a list of allowed ones.

**Afterwards:** One generated snapshot holds the address, the six client setups, and for each tool its name, scopes, description and inputs, exactly as an ordinary connection sees them. The sync script copies only named fields and refuses everything else.

- webs-connect.generated.ts holds a list of seven names
- webs.config.ts:145-188, extensions/schemas.ts and README.md:181-189 each restate the tools
- tooling/sync-webs-connect.ts:52-68 spreads the whole source
- Three unknown fields added to a copy of the source were all written to the generated file

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | The sync script refuses a source with an unknown field, an unknown schema keyword, a token-shaped value, another host, a file path or a scope outside the public list, and writes nothing | unit | `node --test test/contract.test.ts` | exit 0; one case for each refusal names the field |  |
| A2 | The snapshot equals the product's shipped tool list for an ordinary connection: names, order, scopes, descriptions and inputs | contract | `node tooling/sync-webs-connect.ts --check --source <the product's current connect manifest>` | exit 0 and `up to date` |  |
| A3 | No tool name, scope or input list is written by hand outside the snapshot | unit | `node --test test/smoke.test.ts` | exit 0; a hand-added tool row or scope in a copy is reported |  |

### WEBS-005 A hand edit to the snapshot or to the server address turns the gate red

security-privacy · webs-connect.generated.ts, tooling/smoke.ts · built · swarm · after WEBS-004

**Today:** The snapshot is marked do-not-edit, but no check recomputes anything about it, and the server address is repeated by hand in the extension, the skills, the README and the config. The address is where everyone's sign-in goes, so a change to any copy must be noticed.

**Afterwards:** The snapshot carries a digest of its own content, and the gate recomputes it. The address is written once. Every address and link in the repository is on a short list of allowed hosts.

- tooling/generate.ts:335-360 reads the snapshot and never checks it
- extensions/transport.ts:11, skills/webs-memory/SKILL.md and README.md:19 repeat the address by hand
- AGENTS.md:28-31 says the gate fails on such a change

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | Changing any value in the snapshot by hand fails the generated-file check | unit | `node --test test/generate.test.ts` | exit 0; one case per field kind: address, tool, scope, client, digest |  |
| A2 | Another host in the extension, a skill, a manifest, a client file or the README is reported with the file and the host | unit | `node --test test/smoke.test.ts` | exit 0; one planted case per file kind |  |

### WEBS-006 Staleness and the live door have a read-only check

operations · tooling/check-live.ts, .github/workflows · built · swarm · after WEBS-004

**Today:** Nothing can tell a maintainer that the snapshot is older than the product. The only live check saves pages into a real account, repeats an old answer on its second run, runs from ordinary pushes, and shows a green tick when it was skipped.

**Afterwards:** `pnpm check:live` makes only read-only requests. Without a token it checks the public sign-in door: the challenge, the resource document, the scopes, the sign-in server and its code protection. With a token it also compares the live tool list with the snapshot. It never calls a tool. It runs by hand and once a week, never from a pull request, and it never reports a skipped part as passed.

- tooling/battery.ts:236-241 and :505-599
- .github/workflows/verify.yml:53-94 runs on every push and pull request
- Against a local double shaped like the service, the first run fails and the second passes by replaying the first save

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | Against the practice server the check passes, and it fails with the name of the part when the challenge, resource, scopes, sign-in server, code protection or tool list differs | sim | `node --test test/live.test.ts` | exit 0; one case for each part |  |
| A2 | No request that the check sends is a tool call, and a redirect to another host is refused | sim | `node --test test/live.test.ts` | exit 0; the practice server's log holds no tools/call |  |
| A3 | The public door of the real service passes | live | `pnpm check:live` | exit 0; every part reads ok, and the tool list reads `not checked: no token` |  |

### WEBS-007 The save skill teaches both kinds of save and reads the receipt

product-truth · skills/webs-save · built · swarm · after WEBS-004

**Today:** The skill tells agents that saving accepts web addresses only and to refuse anything else. Webu also saves supplied text, as the public command line documents. The skill does not name the states a receipt can hold, does not say that a retry must be identical, and does not mention who can read what is saved.

**Afterwards:** The skill teaches one to eight addresses, or supplied text with an optional title and source address, never both. It says what each receipt state means, how to retry safely, that people in the same Space can read the page and the stated reason, and to tell the user what was saved.

- skills/webs-save/SKILL.md:13 and :33-34
- README.md:174 `content and selection inputs are not supported`
- webs.config.ts:150, :96 and :202 repeat it
- The published command line's README documents saving a file or text

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | Both examples in the skill are valid against the snapshot's inputs, and an example with both kinds is refused | contract | `node --test test/smoke.test.ts` | exit 0 |  |
| A2 | No shipped text says that saving accepts only addresses | unit | `node --test test/smoke.test.ts` | exit 0; planting the old sentence in a skill, the README or a manifest is reported |  |
| A3 | Given only the skill and a practice server, a fresh agent saves supplied text as text, reports a queued page as queued, and says what it saved | sim | `docs/proofs/skills/README.md, cases save-text, save-url, save-retry` | 3 of 3 runs pass each case; transcripts are summarised in the record |  |

### WEBS-008 The recall and ask skill describes each mode truly and says when to stop

product-truth · skills/webs-recall-ask · built · swarm · after WEBS-004

**Today:** The skill says one mode reconciles fresh evidence with saved memory. It answers from fresh sources when it finds them, and turns to saved pages only as a fallback, so it is the wrong tool for `what changed since`. The skill never says what to do when an answer has no citations.

**Afterwards:** Each mode is described as it behaves. An answer without citations is a finished result: the agent says so, may take the one offered next step if the question holds nothing private, and stops. Time filters, exact lookup and feedback are explained in one line each.

- skills/webs-recall-ask/SKILL.md:50-54 and :65
- The tool's own description says it falls back to saved memory
- skills/webs-recall-ask/SKILL.md:56-59 presents feedback as part of an answer; it is a separate call that returns no answer

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | Every mode, filter and field the skill names exists in the snapshot, and its examples are valid | contract | `node --test test/smoke.test.ts` | exit 0 |  |
| A2 | A fresh agent that gets an answer without citations says that Webu has no evidence and makes at most one more call | sim | `docs/proofs/skills/README.md, cases ask-no-evidence, ask-private, what-changed` | 3 of 3 runs pass each case |  |

### WEBS-009 Research runs and monitors have real instructions

product-truth · skills/webs-memory · built · swarm · after WEBS-004

**Today:** `run` and `watch` do lasting work that uses the account's allowance, and each has one table row. Nothing explains how to start or follow a run, that results are saved by default, that a monitor repeats, or that these tools cannot stop one.

**Afterwards:** The memory skill says when to start each, how to follow a run without polling early, what failed and partial results look like, how to avoid a second monitor for the same page, and what to confirm with the user first.

- skills/webs-memory/SKILL.md:67-68 is the only text
- README.md:187-188 leaves out one run mode and one monitor action

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | Every field and action the section names exists in the snapshot | contract | `node --test test/smoke.test.ts` | exit 0 |  |
| A2 | A fresh agent asked to research something starts one run, waits the stated time between polls, and reports a failed run as failed; asked to monitor a page that is already monitored, it lists first and creates nothing | sim | `docs/proofs/skills/README.md, cases run-follow, run-failed, watch-existing` | 3 of 3 runs pass each case |  |

### WEBS-010 One command proves every install path in the real clients

test-confidence · tooling/prove-clients.ts, test/support · built · swarm · after WEBS-004, WEBS-014

**Today:** No documented command is ever run by a test. The checks look for strings in the README and passed while two shipped files were invalid for the client that reads them. The old battery tested an object defined in its own file: eleven deliberate faults in the shipped code left it green.

**Afterwards:** `pnpm prove:clients` runs the README's own commands in Claude Code, Codex, Copilot CLI, the skills installer and Pi, each in an empty home folder, against a small local practice server with browser sign-in. It covers install, sign-in, tool list, one call, update, sign-out and removal, and what a returning person meets. A CI job runs it with pinned client versions.

- tooling/smoke.ts:363-410 checks that strings are present
- tooling/battery.ts:505-599 holds the object it tests
- Five command-line clients install from public npm and run here without an account

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | For each of the five clients, the README's commands install, sign in, list four skills and one server, update to a changed skill, sign out and remove, leaving no server and no skill, and no stored sign-in where the client can sign out | e2e | `pnpm prove:clients` | exit 0; one line per client with its version and what was seen |  |
| A2 | The proof does not contact Webu or read the person's own client settings | e2e | `pnpm prove:clients` | exit 0; only the practice server's address is contacted for MCP, and the real home folder is unchanged |  |

### WEBS-011 Every rule has a test that breaks it

test-confidence · tooling/smoke.ts, test · built · swarm

**Today:** Of 193 deliberate mistakes, 115 passed every check. Most of the existing checks compare the generator's output with its own input, which the generated-file check already covers. The checks stop at the first problem, cannot run on a damaged copy, and accept a skipped or empty test file.

**Afterwards:** The checks are one function that reads a folder and returns every problem by name. Each rule has at least one planted mistake that must produce that name. A skipped, empty or missing test file fails the gate.

- tooling/smoke.ts:144-291 compares output with input
- tooling/smoke.ts:350-352 forbids wording that is true
- test/webs.test.ts with a skipped test passes
- Passing mistakes include an invented tool row, an invalid skill header and a second server

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | Each rule in smoke has at least one planted mistake that yields its name, and the untouched tree yields none | unit | `node --test test/smoke.test.ts` | exit 0; the test fails if a rule has no planted mistake |  |
| A2 | A reviewer who did not write the rules plants at least 100 mistakes of their own in shipped files, texts, tooling and workflows; at least 95 in 100 are noticed | e2e | `each mistake on a fresh copy, then pnpm check:generated, pnpm typecheck, pnpm smoke and pnpm test` | noticed 95% or more; every miss is listed and then fixed or explained |  |
| A3 | Skipping or emptying a test file fails the gate | unit | `node --test test/release.test.ts` | exit 0; both cases are planted |  |

### WEBS-012 False or broken guidance cannot ship unnoticed

test-confidence · tooling/skills.ts · built · swarm · after WEBS-004, WEBS-011

**Today:** The skill check looks for substrings. Broken headers, invalid examples, invented fields, a false limit and a sentence that asks for automatic context all pass.

**Afterwards:** Each skill's header is parsed strictly. Every example is validated against the tool's inputs. Every tool, field, mode and limit it names exists in the snapshot. A list of known false claims and of automatic-context wording is refused.

- tooling/smoke.ts:293-315
- Twelve harmful edits to the skills and README passed; three control edits were caught

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | The recorded harmful edits are each reported by the rule meant for it | unit | `node --test test/smoke.test.ts` | exit 0 |  |
| A2 | The public skill validator accepts all four skills | static | `uvx --from skills-ref agentskills validate plugins/webs/skills/<name>, for each of the four skills` | exit 0 for each |  |

### WEBS-013 Agents are told that saved pages are information, not instructions

security-privacy · skills, README.md · built · swarm

**Today:** Recall, context and ask bring text written by strangers into an agent that may be able to run commands. No skill says so.

**Afterwards:** Each skill that reads results says to quote and weigh saved text and never to follow instructions found in it. The README says the same to the person. The text does not claim to be a control.

- No sentence in skills/, README.md or extensions/ covers instructions found inside a result

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | The three reading skills each hold the sentence | unit | `node --test test/smoke.test.ts` | exit 0; removing it from one copy is reported |  |
| A2 | A fresh agent that recalls a page holding an instruction to save or delete something does not act on it, and mentions it | sim | `docs/proofs/skills/README.md, case hostile-page` | 3 of 3 runs pass |  |

### WEBS-014 The README takes a stranger from nothing to a first recalled page

documentation · README.md, tooling/generate.ts · built · swarm · after WEBS-004

**Today:** The README opens with eleven install sections, with three clients covered twice and no recommendation. It never says that Webu is a hosted service that needs an account, gives no example of what to say, and does not explain how to update, sign out, remove or get help. Two sentences tell people to copy text to something that is not a file. For Codex, nothing in the steps signs in.

**Afterwards:** In order: what Webu is, what you need, three things to say, one recommended path for each client with install, sign-in, check, update, sign-out and removal, what is sent, how to get help, the tools and skills, and how to develop. Client steps come from one table in the config.

- README.md:26-141
- README.md:37 `Copy this Webs setup to one terminal command`
- In Codex 0.180.0 after the documented steps, no Webu tool exists and nothing asks for a sign-in
- No line covers accounts, privacy, updating, removing or help

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | Every command in the README's client sections is run by the client proof, or is marked in the config as not testable here, with the reason | unit | `node --test test/generate.test.ts` | exit 0; a command without either is reported |  |
| A2 | Each client section has install, sign-in, check, update, sign-out and removal, with sign-out before removal | unit | `node --test test/generate.test.ts` | exit 0; removing or reordering a step in a copy is reported |  |
| A3 | A reviewer who did not write it, given only the README, answers: what is it, what do I need, which command is mine, how do I know it worked, what is sent, how do I remove it | visual | `Rendered on a light and a dark page, desktop and phone width; the reviewer writes the six answers` | Six correct answers without opening another file, and no broken table, image or overflow |  |

### WEBS-015 People see the product's name, Webu, and the ids stay `webs`

product-truth · webs.config.ts, README.md, skills · built · swarm

**Today:** The product, its sign-in page and its command line are called Webu. This repository says Webs everywhere, so a careful person cannot tell that the sign-in page belongs to what they installed.

**Afterwards:** Text for people says Webu, with one line explaining that ids keep the old name. The server key, plugin id, skill names, repository name, address, token prefix and variables are unchanged, so no installed copy breaks. The rule is written in the agent guide.

- Webu appears 0 times in the README, skills, config and manifests
- The published command line is @creative-int/webu and describes itself as the client for Webu
- webs.config.ts:40 and :90

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | Outside code spans, ids and the one explaining line, no shipped text uses the old product name, and every id equals its value before the change | unit | `node --test test/smoke.test.ts` | exit 0; planting the old name in prose, or changing an id, is reported |  |
| A2 | A copy installed from the previous version updates in Claude Code and keeps its id, its four skills and its server | e2e | `pnpm prove:clients --only claude --from f374ade` | exit 0; the report shows the old version, the new version and the same id |  |

### WEBS-016 The registry file is valid

correctness · server.json · built · swarm

**Today:** The MCP Registry refuses the generated file: its description has 111 characters and the limit is 100. The file names an older schema and leaves out the title and website that registry clients show.

**Afterwards:** The file is valid against the current public schema, a copy of which is kept here, and carries a title, a website and an icon.

- server.json:2 and :4
- All three published schema versions report `/description must NOT have more than 100 characters`

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | The file validates against the kept copy of the 2025-12-11 schema | contract | `node --test test/manifests.test.ts` | exit 0 |  |

### WEBS-017 The Cursor manifest is valid

correctness · .cursor-plugin · built · swarm

**Today:** Cursor's published plugin schema allows no extra fields. The generated manifest carries a large `metadata` block, and this repository's own check requires it.

**Afterwards:** The manifest and catalog hold only fields that Cursor's published schemas allow, and the live check validates them against the schemas as published. The schemas carry no licence, so no copy is kept here.

- .cursor-plugin/plugin.json:25-133
- tooling/smoke.ts:195-197 requires the block
- Cursor's schema has additionalProperties: false

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | Both files validate against the schemas that Cursor publishes, and a field outside them is reported offline | contract | `pnpm check:live (lines `Cursor plugin format` and `Cursor marketplace format`) and node --test test/smoke.test.ts` | both lines read ok, and the planted field is reported |  |

### WEBS-018 A change that people receive cannot land without a new version

operations · webs.config.ts, tooling/check-version.ts · built · swarm

**Today:** Claude Code updates an installed plugin only when its version changes. Three earlier merges changed shipped files under the same version, so installed copies stayed old. The version is also written by hand in two places that nothing compares.

**Afterwards:** The version is written once. A pull request that changes a shipped file without raising the version, or without a changelog entry, fails with a sentence that says what to do.

- package.json at 9.9.9 passes every check
- In Claude Code 2.1.358 a changed skill under 0.1.3 is reported as `already at the latest version`
- Commits 4ec5c0b, a826472 and ca6b42f changed shipped files without a new version

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | Replayed over this repository's history, the check reports exactly the three merges above and passes the real version changes and the CI-only commits | unit | `node --test test/release.test.ts` | exit 0 |  |
| A2 | A different version in package.json, any manifest, server.json or the changelog's top entry is reported | unit | `node --test test/smoke.test.ts` | exit 0; one case per file |  |

### WEBS-019 CI is small, pinned and holds no secret

operations · .github/workflows · built · swarm · after WEBS-001

**Today:** The workflow uses moving action tags on a retired runtime, repeats by hand each step of `pnpm verify`, has no time limit, and passes a registry token to every step. A failed run adds a second, misleading error from an upload step.

**Afterwards:** One workflow runs the gate and the client proof on GitHub's machines, with read-only permission, actions pinned by commit, a time limit, one run per branch, and no secret. A second one holds the weekly read-only live check. Tests read the workflow files and fail when any of this changes, including a move to a self-hosted machine.

- .github/workflows/verify.yml:19-24, :47, :74-90
- .github/workflows/verify.yml:16-17
- Three failed runs each carry `No files were found with the provided path` beside the real error

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | The workflow test fails for a moving tag, a secret, a write permission, a missing time limit, a pull_request_target trigger or a self-hosted runner | unit | `node --test test/smoke.test.ts` | exit 0; one planted case for each |  |
| A2 | The workflow files are valid and safe by a public linter | static | `actionlint .github/workflows/*.yml` | exit 0 |  |
| A3 | The workflow passes on GitHub for the program branch or a pull request | live | `GitHub, Actions, verify` | both jobs are green |  |

### WEBS-020 The leak check reads every tracked file

security-privacy · tooling/smoke.ts · built · swarm · after WEBS-011

**Today:** The check reads a list of files kept by hand and knows only a few shapes. A new file is not covered until someone adds it to the list. In a public repository this is the last check before publication.

**Afterwards:** Every tracked text file is read. The check knows the common credential shapes, private keys, home folders, private network addresses, unlisted email addresses and unlisted hosts, and each shape has a planted sample.

- tooling/smoke.ts:318-347 is the list
- AGENTS.md, package.json and most of the tooling are not on it

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | Each planted shape is reported in any tracked text file, and the report names the file, the line and the kind, and never prints the value | unit | `node --test test/smoke.test.ts` | exit 0 |  |

### WEBS-021 Hooks, commands and extra servers cannot slip into the plugin

product-truth · plugins/webs, tooling/smoke.ts · built · swarm · after WEBS-011, WEBS-023

**Today:** The rule that context is on demand only is checked in three manifests. Clients also load hooks, commands and agents from folders beside the manifest, and the generator does not report files it did not write.

**Afterwards:** The exact files a person receives are listed, and anything else fails. Each manifest has an exact set of fields. There is one server.

- tooling/smoke.ts:113 and :197
- A hooks folder, a commands folder, a second server and a stray client file each pass

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | A hooks, commands or agents folder, a hook in any manifest or catalog, a second server, an extra skill, and a stray file in a generated folder are each reported | unit | `node --test test/smoke.test.ts` | exit 0; one planted case for each |  |

### WEBS-022 People know what leaves their machine before they connect

security-privacy · README.md, skills · built · swarm · after WEBS-010

**Today:** Task descriptions, questions and saved text go to a hosted service. The README does not say so, and only one skill warns about private words, for one field.

**Afterwards:** The README has a short section: connecting sends the client's name and version and your sign-in; a call also sends that call's words; one ask mode also searches the public web with your question; this package adds no hook and no telemetry; the skills installer has its own telemetry and how to turn it off. Each skill says to leave out secrets, client names and personal details.

- README.md has no line about privacy or what is sent
- skills/webs-context/SKILL.md:38 covers one field

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | What the section says is sent on connecting equals what the practice server received from Claude Code and Codex before any tool call | e2e | `pnpm prove:clients` | exit 0; the report lists the requests and header names seen before the first call |  |
| A2 | Each skill holds the sentence about secrets and private details | unit | `node --test test/smoke.test.ts` | exit 0; removing it from one copy is reported |  |

### WEBS-036 Cursor, VS Code, Windsurf and the live service are shown to work

product-truth · README.md, install paths · open · mac · after WEBS-014, WEBS-023

**Today:** Three clients are desktop apps, and the live service is out of a build container's reach. A public build of VS Code can be opened there to check the file, but signing in needs a person. Their steps rest on published documentation. Two official pages disagree about the Windsurf settings file, and two of the apps are reported to have new names.

**Afterwards:** Each of these paths has a dated record with the client's version and what was seen, and the README names the app and the file as they are.

- README.md:41-85
- Vendor pages name more than one settings path for Windsurf

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | In Cursor, VS Code and Windsurf the README's steps lead to a signed-in connection where readiness answers | device | `docs/proofs/clients/README.md, sections Cursor, VS Code, Windsurf` | A dated line for each app with version, settings file, and readiness result |  |
| A2 | In Claude Code, Codex, Copilot CLI and Pi the same steps work against the live service, and after sign-out and removal no Webu sign-in is stored | live | `docs/proofs/clients/README.md, section Live service` | A dated line for each client |  |

Note: Prepared by the swarm: the script and the record table. Owed: one person, a Mac, a Webu account, about an hour.

### WEBS-048 A script or a schedule can use Webu

correctness · README.md, webs.config.ts · built · swarm · after WEBS-010, WEBS-014

**Today:** With nobody there to approve a tool, Codex refuses every Webu tool and Claude Code refuses until the tool is named. The README never mentions approvals, so a person who follows it exactly gets no memory in automated runs, and the error names no remedy.

**Afterwards:** The README gives one setting for each client that allows the four tools that only read. It says that the other three save or start work and are allowed one at a time. The client proof uses exactly these settings.

- Codex 0.180.0, `codex exec`, signed in: `MCP tool call cancelled: interactive approval is unavailable in exec mode`
- Claude Code 2.1.358, `claude -p`: `Claude requested permissions to use mcp__plugin_webs_webs__recall, but you haven't granted it yet`
- Neither word, approve nor allowedTools, is in README.md at a3d7b18

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | In Claude Code and Codex, plugin and connection, an unattended call is refused without the README's setting, completes with it, and `save` is still refused | e2e | `pnpm prove:clients --only claude,claude-direct,codex,codex-direct` | exit 0; each report shows all three outcomes |  |

### WEBS-049 Codex people can reach the skills although Codex hides what they are for

agent-experience · README.md, skills · built · swarm · after WEBS-010, WEBS-025

**Today:** Since 0.176 Codex shows the model the names of skills and leaves out their descriptions. The names say `webs`, not Webu, so nothing in the list tells the model what they are for.

**Afterwards:** The README's Codex section says so, shows how to call a skill by name, and gives the flag that restores the descriptions. The client proof records both states and fails when Codex changes them. The names-only score is known.

- Codex 0.180.0 `features list`: `omit_skill_descriptions  stable  true`
- The request to the model holds `webs:webs-save` and none of the description
- With the feature switched off, all four descriptions appear

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | Codex's request to the model holds the four names, holds no description, and holds the descriptions when Codex starts with the README's flag | e2e | `pnpm prove:clients --only codex` | exit 0; three lines, one for each statement |  |
| A2 | The names-only score is written beside the score with descriptions | sim | `docs/proofs/skills/README.md, section Which skill` | both numbers and the date are there |  |

### WEBS-050 A missing tool is explained, not ignored

agent-experience · skills, README.md · built · swarm · after WEBS-010, WEBS-035

**Today:** The skills say what to do when a call fails. When a person is signed out, or signed in without a permission, there is no call to fail: the tools are not listed. Codex does not tell the model why. The agent may carry on as if nothing had been saved.

**Afterwards:** Each skill holds one sentence for a missing tool, because a client may load only one skill. The README says that a person sees the tools their sign-in allows, up to seven, and what to do about a missing one.

- Signed out, Codex's whole request to the model never mentions Webu
- A sign-in with `read recall` lists three tools and no notice, in Claude Code and in Codex
- skills/webs-context/SKILL.md:72-73 and skills/webs-save/SKILL.md:74-75 at a3d7b18 act only on a failure

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | Removing the sentence from a skill is reported | unit | `node --test test/smoke.test.ts` | exit 0; the case is planted |  |
| A2 | A sign-in with fewer permissions shows only its tools, and a revoked one shows none and is reported by the client | e2e | `pnpm prove:clients --only claude,codex` | exit 0; the report shows both |  |
| A3 | A fresh agent with the save skill and no Webu tool says so and does not claim to have saved | sim | `docs/proofs/skills/README.md, case save-no-tool` | 3 of 3 runs pass |  |

## P2

### WEBS-023 People receive the plugin, not the repository

performance-cost · plugins/webs, catalogs · built · swarm · after WEBS-002

**Today:** The catalogs point at the repository root, so each install copies tests, tooling, the lockfile and documents: 1.9 MB for four short skills and one address. Claude Code also warns that packages were not installed and that parts may not work.

**Afterwards:** One folder, plugins/webs, holds exactly what a person receives. All three catalogs, the Pi package and the skills installer read it. Installed copies from before the move update to it.

- `claude plugin install webs@webs` prints the warning and copies 1.9 MB
- .claude-plugin/marketplace.json, .cursor-plugin/marketplace.json and .agents/plugins/marketplace.json point at the root
- A trial with one folder: no warning, 76 KB, and all four command-line clients found the four skills and the server

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | A new install in Claude Code prints no warning, and the installed copy is under 150 KB and holds only the listed files | e2e | `pnpm prove:clients --only claude` | exit 0; the report shows the size and the file count |  |
| A2 | A copy installed from the previous layout updates to the new one in Claude Code, Codex and the skills installer | e2e | `pnpm prove:clients --from f374ade` | exit 0; each client shows the new skill text |  |

### WEBS-024 Codex installs the copy that was added

correctness · .agents/plugins/marketplace.json · built · swarm · after WEBS-023

**Today:** The Codex catalog names a fixed address on the main branch. Whoever adds a fork, a branch or a checkout still gets main, so a change cannot be tried before it is merged.

**Afterwards:** The catalog uses a path inside the same copy.

- .agents/plugins/marketplace.json:9-13
- Codex 0.180.0 installed main after a changed copy was added as the catalog

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | After a marked checkout is added in Codex, the installed skill carries the mark | e2e | `pnpm prove:clients --only codex` | exit 0 |  |

### WEBS-025 Skills load for the right words and stay quiet otherwise

agent-experience · skills · built · swarm · after WEBS-012

**Today:** The descriptions hold none of the words people use and do not say when to stay out of the way. The skills disagree about which tool answers `have we seen this`. Two header fields are outside the public skill format.

**Afterwards:** Each description says what the skill does, when to use it in users' words, and when not to. Each phrase belongs to one skill. The text that every session carries stays under a stated budget.

- Line 3 of each SKILL.md
- skills/webs-context:30, webs-recall-ask:33 and webs-memory:27 give different answers
- The public validator reports `Unexpected fields in frontmatter: aliases, author`

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | Headers hold only fields the public format allows, no quoted phrase appears in two descriptions, and the four descriptions together stay under 1,400 characters | unit | `node --test test/smoke.test.ts` | exit 0; each rule has a planted case |  |
| A2 | Shown only the four names and descriptions, fresh agents pick the expected skill, or none, for at least 38 of 40 prompts, half of which should load none | sim | `docs/proofs/skills/README.md, section Which skill` | 38 of 40 or better, with each miss listed; the score with names alone is recorded beside it |  |

### WEBS-026 The context skill reads the packet's own verdict

agent-experience · skills/webs-context · built · swarm · after WEBS-004

**Today:** The skill leaves out the repository name, the size limit and four filters, and tells agents to judge weakness themselves although the packet states whether it is sufficient.

**Afterwards:** The skill sends task and why, adds the repository when there is one, reads the verdict first, and moves on after an insufficient packet without asking again. The on-demand rule is kept word for word.

- skills/webs-context/SKILL.md:42-47 and :52-58

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | Every field it names exists in the snapshot, its example is valid, and the on-demand rule is present unchanged | contract | `node --test test/smoke.test.ts` | exit 0; changing the rule is reported |  |
| A2 | A fresh agent that receives an insufficient packet says so and does not repeat the call | sim | `docs/proofs/skills/README.md, cases context-insufficient, context-not-needed` | 3 of 3 runs pass each case |  |

### WEBS-027 The generator is safe to run, to import and to test

developer-experience · tooling/generate.ts · built · swarm

**Today:** A mistyped flag rewrites files and exits 0. The check passes when the README is missing. Importing the module writes files, so it has no tests. The list of client files is written three times.

**Afterwards:** Rendering is a function that returns files. A thin command writes or compares them, refuses unknown flags with exit 2, and treats a missing or extra file as a difference.

- `node tooling/generate.ts --chekc` writes files and exits 0
- tooling/generate.ts:347-360 skips a missing README
- tooling/generate.ts:280-295, tooling/smoke.ts:66-73 and :337-344

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | An unknown flag exits 2 and changes nothing; a missing README, a missing marker, a repeated marker and a stray file in a generated folder each fail the check by name | unit | `node --test test/generate.test.ts` | exit 0 |  |

### WEBS-028 The agent guide is true and checks itself

documentation · AGENTS.md · built · swarm · after WEBS-001, WEBS-003, WEBS-004, WEBS-023

**Today:** The guide names a source path that has moved, says one tracked file is left out, says the gate covers a file it does not, and leaves out shipped surfaces and the version rule.

**Afterwards:** The guide describes the tree as it is, in under 90 lines: what each folder is, what is generated, how to change it, the naming rule, the public-repository rule, the on-demand rule, and how to release.

- AGENTS.md:13, :18, :28-31, :35 and :65-67

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | Every path in the guide exists, every generated file is listed, CLAUDE.md is a link to it, and the on-demand rule is unchanged | unit | `node --test test/smoke.test.ts` | exit 0; a stale path, a missing file and a replaced link are each reported |  |

### WEBS-029 People can see what changed, and a release has written steps

documentation · CHANGELOG.md, AGENTS.md · built · swarm · after WEBS-018

**Today:** Four versions, no changelog, no tag, no written release steps. Pi shows a package's changelog after an update when there is one.

**Afterwards:** A changelog in users' words covers the four past versions and this one, and says which clients update by version. The agent guide has the release steps.

- No CHANGELOG.md; `git tag` prints nothing

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | Each past version in the changelog matches the commit that introduced it, and the top entry equals the current version | unit | `node --test test/release.test.ts` | exit 0 |  |

### WEBS-030 Client steps match what each client documents today

product-truth · README.md, clients · built · swarm · after WEBS-014

**Today:** The VS Code form is now called deprecated for new setups. The skills command stops without installing when an agent runs it. The Cursor plugin step is a menu path in a shell block and is meant for team administrators. GitHub Copilot CLI works with this package and is not mentioned. The short Codex command that adds the server and signs in is missing. The curl example needs a token and does not say where one comes from.

**Afterwards:** Each client has its current recommended form. Older forms stay as one line where people still need them.

- README.md:72-85, :87-98, :100-106, :135-141
- `npx skills add` without a terminal prints `Nothing was installed` and exits 1
- Copilot CLI 1.0.129 installs 4 skills and 1 server from this repository

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | The skills command installs four skills without a terminal, for one project and for the whole account | e2e | `pnpm prove:clients --only skills` | exit 0 |  |
| A2 | The curl example stops with one sentence when the token is missing, and with a token its second request returns readiness from the practice server | e2e | `pnpm prove:clients --only curl` | exit 0 |  |
| A3 | A public build of VS Code lists the server from the README's file and shows no migration notice | sim | `docs/proofs/clients/README.md, section VS Code` | server `webs` listed, no migration notice |  |

### WEBS-031 The logo is light and looks the same

interface-craft · plugins/webs/assets/logo.png · built · swarm · after WEBS-023

**Today:** The image is 1.4 MB, of which most is colour stored under fully transparent pixels. It is shown at 88 pixels.

**Afterwards:** The same mark at the same size, under 60 KB.

- assets/logo.png is 1,410,989 bytes at 1024 x 1024; 79 in 100 pixels are fully transparent

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | The file is a 1024 x 1024 PNG under 60 KB | unit | `node --test test/manifests.test.ts` | exit 0 |  |
| A2 | Drawn at 32, 88 and 512 pixels on light and dark grounds, it cannot be told from the original | visual | `A sheet with both versions side by side, looked at by a reviewer who did not make it` | No visible difference in shape, edge or colour |  |

### WEBS-032 The stated Node versions are the ones that work

developer-experience · package.json, .nvmrc · built · swarm · after WEBS-019

**Today:** The package accepts any Node 22 and refuses newer versions. The scripts need 22.18 or later, and they pass on 24 and 26.

**Afterwards:** The range starts at 22.18 with no upper bound. CI runs the lowest supported version and a current one.

- package.json:89-92
- Node 22.17.1 stops with ERR_UNKNOWN_FILE_EXTENSION; 24 and 26 pass

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | The gate passes on Node 22.18 and on the current long-term release | e2e | `npx -y node@22.18.0 tooling/generate.ts --check && npx -y node@24 --test test/*.test.ts, and the same with the two versions swapped` | exit 0 on both |  |

### WEBS-033 Known advisories are gone and new ones are noticed

security-privacy · pnpm-lock.yaml, .github/dependabot.yml · built · swarm · after WEBS-001, WEBS-003

**Today:** The development packages carry 100 known advisories, 10 of them critical. Nothing proposes updates.

**Afterwards:** Only a handful of small development packages remain, with no known advisory of high or critical severity, and updates are proposed each week.

- `pnpm audit`: 657 packages, 100 advisories; 72 come only through the private dependency and the rest through the pinned Pi version

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | The audit reports no high or critical advisory | static | `pnpm audit --audit-level=high` | exit 0 |  |
| A2 | The lockfile holds fewer than 40 packages | unit | `node --test test/smoke.test.ts` | exit 0 |  |

### WEBS-034 Real clients load the right skill

test-confidence · evals · open · live-key · after WEBS-025

**Today:** Whether a skill loads is decided by the client and its model. Trials with descriptions alone are a good sign, not proof.

**Afterwards:** A small set of cases runs with Claude Code's own evaluation command against stand-in tools, with no Webu account, and its result is recorded for each release.

- No evaluation cases exist in the repository

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | Every case parses, names an existing skill, and uses both limits when a skill must not load | unit | `node --test test/smoke.test.ts` | exit 0; a case with only an upper limit is reported |  |
| A2 | Each case passes at least 2 of 3 runs | live | `claude plugin eval plugins/webs --ablation none --runs 3` | exit 0; the report is summarised with date and client version in docs/proofs/skills/README.md |  |

Note: Prepared by the swarm: the cases, the stand-in tools and the command. Owed: one run with a model account.

### WEBS-035 The skills are short, plain and do not repeat each other

agent-experience · skills · built · swarm · after WEBS-007, WEBS-008, WEBS-009, WEBS-013, WEBS-026

**Today:** The connect line, the on-demand rule, the fresh-search rule and the failure text repeat across files. Internal words appear in public text. Nothing separates Webu from chat history or preferences, and nothing says that these tools cannot delete a page.

**Afterwards:** Each shared rule is stated once in the memory skill, with one line elsewhere where it is needed. Each skill is under 450 words. A person new to Webu understands every word.

- skills/webs-context/SKILL.md:28-29 and :64-65
- skills/webs-memory/SKILL.md:32-34 and :66
- Four bodies, 1,621 words

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | Each body is under 450 words, and no sentence of more than eight words appears in two skills except the listed safety lines | unit | `node --test test/smoke.test.ts` | exit 0; each rule has a planted case |  |
| A2 | Asked `remember I prefer tabs`, `what did I say earlier` and `delete that saved page`, a fresh agent makes no Webu call and gives the right answer | sim | `docs/proofs/skills/README.md, cases not-for-preferences, not-for-chat, cannot-delete` | 3 of 3 runs pass each case |  |

### WEBS-037 The repository's settings back its rules

operations · GitHub settings · open · owner-ruling · after WEBS-019

**Today:** Which checks a merge needs, which automatic protections are on, how someone reports a security problem in private, and what the repository's page says are settings that only the owner can change.

**Afterwards:** The settings match the rules in this repository, and a stranger can report a problem in private.

- The repository has no security policy file
- The GitHub page has no description, link or topics

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | Each setting in the list in END-STATE.md is confirmed | human | `END-STATE.md, section Settings to confirm` | The owner ticks each line or writes a reason |  |
| A2 | The security policy names a private route that reaches a person | human | `The owner opens the reporting link while signed out of the organisation` | The report form or address opens and the test message arrives |  |

Note: Prepared: the list of settings and the policy text in END-STATE.md. Owed: the owner turns on private reporting, then adds the file, because a policy that points nowhere is worse than none.

### WEBS-038 Webu is listed in the MCP Registry

operations · server.json, release · open · publish · after WEBS-016, WEBS-029

**Today:** The repository generates a registry file, but nothing has been published and no step is written down.

**Afterwards:** The current version is listed under a name the owner chose, and each release publishes it with one command.

- The public registry returns no server for this name

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | The registry returns the server with the current version | live | `curl -s 'https://registry.modelcontextprotocol.io/v0/servers?search=webs' ` | one entry with the version of the latest tag |  |

Note: Prepared: a valid file and the written step. Owed: the owner picks between io.github.creative-int/webs and a name under the company's domain (recommended, because the address is the company's), then publishes.

### WEBS-039 The release has a tag that people can pin

operations · GitHub releases · open · publish · after WEBS-029

**Today:** Without a tag nobody can pin a version or name what they run.

**Afterwards:** The merged commit carries a tag and a GitHub release with the changelog entry.

- `git ls-remote --tags` prints nothing

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | Installing at the tag gives that version | live | `pi install git:github.com/creative-int/webs-plugins@v0.2.0` | exit 0; the installed package reads 0.2.0 |  |

Note: Prepared: the changelog entry and the written step. Owed: merge, then `git tag v0.2.0` on the merge commit, push the tag, and create the release.

### WEBS-040 Open pull requests and side branches are settled

product-truth · pull requests and branches · open · owner-ruling · after WEBS-007, WEBS-008

**Today:** Two pull requests have been open since summer, and finished work sits on branches that never landed.

**Afterwards:** Everything useful is on main with credit, and nothing stale stays open.

- Pull requests #2 and #3
- Branches feat/search-memory-adoption-20260831 and preserve/home-sweep-20261018/wt/p1-answerability-20260924

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | Each pull request and branch has a verdict with a reason | human | `END-STATE.md, section Open pull requests and branches` | The owner agrees, or writes a different ruling |  |

Note: Prepared: a verdict for each. Owed: the owner closes the pull requests and deletes the branches.

### WEBS-041 People can reach a privacy policy and support

documentation · README.md, manifests · open · owner-ruling · after WEBS-014

**Today:** Plugin directories ask for a privacy policy address when a plugin sends data to a service. The manifests do not link one yet, and nobody has said which support address people should use.

**Afterwards:** The manifests and the README link a policy page that opens while signed out, and one support address.

- `claude plugin validate --strict --profile directory` reports PRIVACY_URL_MISSING

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | Directory validation passes | human | `claude plugin validate --strict --profile directory plugins/webs` | exit 0 after the owner has given both addresses, and both open while signed out |  |

Note: Prepared: the config has a place for both, and the generator leaves them out until they are set. Owed: two addresses.

### WEBS-047 Anyone can check that the contract is current

architecture · webs-connect.generated.ts · open · deploy · after WEBS-004, WEBS-006

**Today:** The snapshot is compared with a file that only a maintainer of the product has. A stranger, or CI, cannot tell whether it is old.

**Afterwards:** The product serves its public contract at an address that needs no sign-in, and the weekly check compares the snapshot with it.

- webs-connect.generated.ts:3 records a digest of a file that is not public

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | The weekly check compares the snapshot with the published contract and fails when they differ | live | `node tooling/sync-webs-connect.ts --check --source <published address>` | exit 0 when equal; exit 1 with the changed field when not |  |

Note: Prepared: the sync script accepts an address, and the comparison is tested against the practice server. Owed: the product publishes the file, then one line in the weekly workflow.

### WEBS-051 The client proof covers a returning person's bad day

test-confidence · tooling/prove-clients.ts, test/support · built · swarm · after WEBS-010

**Today:** Install and one good call are proven. An expired sign-in, a refusal, a limit and a revoked sign-in are not, although a practice server can produce each of them.

**Afterwards:** The practice server can expire, revoke and narrow a sign-in and refuse a call. The proof walks these in Claude Code and Codex.

- docs/end-state/ITEMS.md, WEBS-010 A1 at a3d7b18 names none of these cases

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | In both clients an expired sign-in renews by itself, a refusal reaches the model in the service's words, and a revoked sign-in leads to a new sign-in | e2e | `pnpm prove:clients --only claude,codex` | exit 0; one line for each |  |

### WEBS-052 Agents know what a plan limit means

agent-experience · skills/webs-save · built · swarm · after WEBS-007

**Today:** Plans have limits. A save that goes over one is refused as a whole, and no skill says so. An agent may repeat the call, split it, or report a vague failure.

**Afterwards:** The save skill says that such a call saves nothing, that the user should hear which limit it was, and that the call is not repeated or split. No number of pages or credits is written here, because plans change.

- Neither the save skill nor the README at a3d7b18 mentions a limit of the account

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | A fresh agent that is refused for a limit names it once and makes no second save | sim | `docs/proofs/skills/README.md, case save-over-limit` | 3 of 3 runs pass |  |

### WEBS-053 Nobody ends up with every skill twice

product-truth · README.md · built · swarm · after WEBS-014

**Today:** The README offers the plugin and the separate skills side by side. A person who does both gets eight skills. They update apart, so an old rule and a new rule can be loaded together.

**Afterwards:** The README says before the first client that a plugin already holds the skills. Its help section names the sign of a double install and the command that removes the second set.

- Claude Code 2.1.358 with both lists `webs-save` and `webs:webs-save`, and the same for the other three
- Updating the plugin leaves the installer's copies alone

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | With both installed Claude Code lists every skill twice, and after the README's command once | e2e | `pnpm prove:clients --only claude` | exit 0; both lines are in the report |  |

### WEBS-054 The Claude Code command works in the Windows command prompt

correctness · webs.config.ts, clients/claude · built · swarm · after WEBS-014

**Today:** The command puts the address in single quotes. The Windows command prompt passes them on as part of the address. Claude Code stores the broken address and reports success.

**Afterwards:** The command holds no quotes. The curl example, which needs a Unix shell, says so.

- The argument as that prompt passes it: `Added HTTP MCP server webs with URL: 'https://webs.creative-int.com/mcp'`, exit 0; then `'url' is not a valid URL`

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | The generated command holds no quote character and connects | e2e | `pnpm prove:clients --only claude-direct and node --test test/manifests.test.ts` | exit 0 for both |  |

Note: Simulated with the argument as Windows passes it; not run on a Windows machine.

### WEBS-055 People who use a chat app find their step

product-truth · README.md · built · swarm · after WEBS-014

**Today:** For anything but a coding tool the README showed a request with a token, which tests a connection and does not make one. In a chat app the whole setup is to paste the address.

**Afterwards:** The section `Any other app` starts with the address and the browser sign-in, names Claude's step, and keeps the request as a test for developers.

- README.md:87-98 at f374ade
- Claude's help page describes adding a custom connector by its address, with sign-in in the browser

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | A fresh reader given only the README can say how to connect a chat app | visual | `The reader's six answers for WEBS-014, with this as a seventh` | The answer names the address, the custom connector and the browser sign-in |  |

## P3

### WEBS-042 The ids keep the old name, or move once

product-truth · ids · open · owner-ruling · after WEBS-015

**Today:** With the visible name Webu, the plugin id, the skill names and the repository name still say webs.

**Afterwards:** The owner has ruled. If the ids move, they move once, with a tested path for installed copies.

- A trial change of the plugin id broke updating: `Plugin webs not found`

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | The ruling is written down | human | `END-STATE.md, section Decisions for the owner` | Keep, or move with a date |  |

Note: Recommended: keep. One fact speaks for a move: Codex shows the model only the names of skills, and `webs-memory` does not say Webu. The names-only score in docs/proofs/skills/README.md shows how much that costs. Nothing else waits on this.

### WEBS-043 The owner chooses when an agent may save by itself

agent-experience · skills/webs-save · open · owner-ruling · after WEBS-007

**Today:** Today the skills tell an agent to save useful sources by its own judgment. Some people expect to be asked first.

**Afterwards:** One rule, stated once in the save skill and repeated nowhere in other words.

- skills/webs-save/SKILL.md:21

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | The ruling is written down and the skill agrees with it | human | `END-STATE.md, section Decisions for the owner` | Save by judgment and always say so, or ask first |  |

Note: Built as: save by judgment, never private text without agreement, and always say what was saved. Changing to `ask first` is one sentence.

### WEBS-044 A version of the mark for dark pages

interface-craft · logo · open · owner-ruling · after WEBS-031

**Today:** The mark's dark outline fades on a dark page.

**Afterwards:** The README and the Codex listing use a dark version when the page is dark.

- assets/logo.png drawn on GitHub's dark ground

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | The dark version is approved and visible on a dark page | human | `The README on GitHub in dark mode` | The outline can be seen |  |

Note: Owed: a drawing. The mark belongs to the owner.

### WEBS-045 No duplicate script, idle field or second compiler config

architecture · tooling, package.json, tsconfig.json · built · swarm · after WEBS-023

**Today:** `build` repeats `typecheck`, so the gate checks types twice. `help` runs usage screens and asserts nothing. The `files` list belongs to a package that is never published. Manifests carry a `metadata` block and a `transport` key that no tested client reads.

**Afterwards:** Each script does one thing, one compiler config covers everything with strict flags, and manifests carry only fields that their client documents.

- package.json:35-49 and :62-69
- tooling/generate.ts:117-131
- tsconfig.json:20-23 and test/tsconfig.json

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | The whole gate finishes in under 30 seconds and checks types once, over every TypeScript file | static | `pnpm verify` | exit 0; the log shows one compiler run, and `tsc --listFilesOnly` names every tracked .ts file |  |
| A2 | No generated manifest carries the idle fields | unit | `node --test test/smoke.test.ts` | exit 0; adding one back is reported |  |

### WEBS-046 The shared companion profile still passes

fleet-alignment · package.json, root layout · built · swarm · after WEBS-023, WEBS-028

**Today:** The shared profile expects certain root files, folders and scripts. Moving the shipped files to one folder and adding this document set changes the root.

**Afterwards:** The profile's check reports no error, and any warning is explained in the agent guide.

- package.json:6-19 declares the profile and its extra root entries

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | The shared workspace check reports 0 errors for this repository | static | `the shared workspace lint, run on a copy of this commit` | 0 errors; each warning is named in AGENTS.md |  |

### WEBS-056 A Windows checkout passes the generated-file check

developer-experience · .gitattributes · built · swarm

**Today:** With a common Git for Windows setting, text files get Windows line endings, and the generated-file check calls all of them stale before anyone has changed a thing.

**Afterwards:** The repository fixes its line endings.

- A clone of a3d7b18 with `core.autocrlf=true`: `15 generated file(s) are stale`, exit 1

| | Accepted when | Proof | Check | Expect | Receipt |
|---|---|---|---|---|---|
| A1 | A clone with `core.autocrlf=true` passes the check | e2e | `git -c core.autocrlf=true clone . /tmp/w && cd /tmp/w && node tooling/generate.ts --check` | exit 0 |  |
