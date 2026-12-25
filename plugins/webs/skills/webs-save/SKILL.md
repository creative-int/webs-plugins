---
name: webs-save
description: Save web pages or supplied text to Webu with a reason, so that people and agents find them later. Use when the user says "save this to Webu", "keep this source" or "remember this article", or when your research turned up a source worth finding again. Not for secrets, preferences, chat history or notes that belong in the repository.
---

# Save to Webu

## What to save

Save what the user asks for, and sources you judge worth finding again. One good source beats eight thin ones, because each new page uses the account's allowance.

Everyone in the same Space can read the page, the `task` and the `why`. So:

- Save private text only if the user agreed. Name the `space` when it matters who reads it.
- What you send leaves this machine. Leave out secrets, client names and personal details.

## Send one kind of input

- `urls`: one to eight public pages. Webu fetches them, so a page behind a sign-in fails.
- `content`: text you already have, up to 200,000 characters, with a `title`. Add `sourceUrl` if it came from a public page.

Never send both. Always add `task`, what you were doing, and `why`, what makes this worth finding again. Webu uses them to match the source to later work, so write a real sentence in each.

```json save
{
  "urls": ["https://example.com/pricing"],
  "task": "Compare hosted search prices for the docs site",
  "why": "The only vendor page that states the price per extra query"
}
```

```json save
{
  "content": "We chose vendor A because its free tier covers the docs site.",
  "title": "Search vendor decision",
  "task": "Compare hosted search prices for the docs site",
  "why": "Records the choice and its reason for whoever looks again"
}
```

## Read the receipt

`saved` holds one entry for each source, with a `webId` and a `status`.

- `COMPLETE`: ready to find.
- `FAILED`: not read. Tell the user, with the `message` if there is one.
- Anything else, such as `queued`: still being read. Say that it is queued, not that it is ready. To check later, call `recall` with the `webId`.
- `dedupeHit` is true: it was saved before. Do not save it again.

Send an `idempotencyKey` with the first save already. After a timeout or a lost reply, repeat the same call with the same key: it is then saved once.

If a limit stops the call, nothing in it was saved. Give the user the reply's own words and a choice: wait until the time it names, if it names one, or continue without saving.

A save that ends with only a general error may have met the plan's amount for this month. Do not name a limit as fact: tell the user that Webu gave no reason, and offer to continue without saving. If the error holds the code `ENTITLEMENT_DENIED`, this save goes over the plan's amount for this month and nothing was saved; fewer pages may still fit.

If the Webu tool you need is not listed, the `webs` server is not connected, not signed in, or signed in without that permission. Tell the user, and do not act as if it had answered.

Always tell the user what you saved and where.
