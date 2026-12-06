# Writing commentary

Each chapter's notes live in `public/data/commentaries/<bookId>_<chapter>.json` (for example `john_3.json`). They are written with AI help and must follow the [commentary guidelines](commentary-guidelines.md). Every method below uses that document, so changing it changes all future notes.

The workflow is always the same: **build the prompt → let an AI write → import**. Importing validates the result, and nothing invalid is saved.

The notes are an open study aid, so there is no human sign-off step. If something reads wrong, revise it (see [Revising a chapter](#revising-a-chapter)).

## What's left to write?

```bash
npm run -s commentary:todo                # every chapter without notes, in priority order
npm run -s commentary:todo -- gospels     # only a range: john, pauline, nt, …
npm run -s commentary:todo -- --next 5    # just the next 5, e.g. "luke:2 luke:3 …"
```

Priority: the four Gospels → Psalms and Proverbs → Paul's letters → Genesis and Exodus → everything else in canonical order.

Targets can be written as `john`, `john:3`, `john:1-5`, or a group: `gospels`, `wisdom`, `pauline`, `torah`, `ot`, `nt`, `all`.

## Option 1: GitHub Copilot (VS Code)

In Copilot Chat, switch to Agent mode and run:

```
/commentary
```

Enter chapters (`john:3`) or just a number (`3`) to take the next three chapters in priority order. Copilot follows [`.github/prompts/commentary.prompt.md`](../.github/prompts/commentary.prompt.md): it reads the prompt, writes the notes, imports them and fixes any validation errors until they pass.

## Option 2: any chat AI (Claude, ChatGPT, Gemini, DeepSeek, …)

```bash
npm run -s commentary:prompt -- john:3 | pbcopy
```

This copies the full prompt (guidelines, output format and the chapter text) to the clipboard. Paste it into the AI, copy its whole reply, then:

```bash
pbpaste | npm run -s commentary:import -- john:3 --model ChatGPT
```

Extra text and code fences in the reply are stripped. If validation fails, the terminal prints a correction request you can paste straight back to the AI. Add `--force` to replace a chapter that already has notes.

> Use the strongest model you have and generate one chapter at a time. Quality varies a lot between models.

## Option 3: Claude API in bulk (paid, optional)

Useful for generating many chapters at once.

```bash
ant auth login     # sign in to the Claude Console in your browser; or set ANTHROPIC_API_KEY
```

API usage is billed to your Claude Console account, separately from a claude.ai subscription.

```bash
npm run commentary:generate -- john:3               # one chapter, done in a few minutes
npm run commentary:generate -- john:1-5 --dry-run   # list what would be generated, no API calls
npm run commentary:generate -- gospels --batch      # Batch API: half price, usually within an hour
npm run commentary:generate -- --collect            # fetch finished batch results
```

- Chapters that already have notes are skipped; add `--force` to regenerate.
- Defaults: model `claude-opus-5-5`, effort `high`. Change with `--model` and `--effort`.
- Each chapter is validated after generation. Wrong verse numbers or references trigger one automatic retry; anything still wrong is listed for you to fix.

## Revising a chapter

When something reads wrong, or a reader reports a problem, run this in Copilot Chat (Agent mode):

```
/revise-commentary
```

Enter the chapter and what to change. You can paste a reader's GitHub issue straight in. Copilot reads the existing notes, changes only what's relevant, then imports and validates them ([prompt file](../.github/prompts/revise-commentary.prompt.md)). If the feedback is really just a different interpretation, it explains why and asks before changing anything.

With a chat AI, send it the output of `npm run -s commentary:prompt -- john:3` together with the current JSON and your request, then import the reply with `--force`.

## Checks

```bash
npm run commentary:validate     # validate every file and show coverage
```

Validation checks the JSON structure, that every verse number exists in the chapter, that every cited reference ("约翰福音 3:16", "John 3:16") exists, duplicate ids, empty fields, Chinese and English in the wrong place, and item counts and lengths. Errors fail the build, so a broken file never gets deployed. Warnings (`!`) don't.

## Writing by hand

```bash
python3 scripts/new_commentary.py matthew 5
```

This creates a template file to fill in. The full format is in [Architecture → Commentary files](architecture.md#commentary-files). Run `npm run commentary:validate` when you're done.
