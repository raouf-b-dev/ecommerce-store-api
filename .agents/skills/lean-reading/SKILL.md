---
name: lean-reading
description: Keep the context small while working in a repo. Use at the start of an issue or a longer task, before reading several files, before printing a file, log or diff, and after a context summary.
---

# Lean reading

Everything read stays in the context and is read again on every later step. Once the context is full it is summarized, and lost details have to be read again.

## Read

1. Search first, then read the lines around the match. Read a whole file only when you will change most of it or it is short.
2. For a pattern to copy, read one closest example, not every sibling.
3. Look up a signature or a path with a search instead of opening the file.
4. Do not read a file again to confirm an edit, and do not print again what is already in the conversation.
5. Limit broad searches: file names first, then the matching lines of the files that matter.
6. Read a guide only when the repo's `AGENTS.md` names it for the task at hand.

## Run

1. Send noisy commands through `npx agent-run -- <command>`. A pass is one line; a failure is the error block only.
2. While iterating, run the one spec you are working on. Run `npm run check:agent` once, before the push.
3. For a diff, start with `git diff --stat`, then open the files that matter.

## Write

1. Change the lines that change. Do not rewrite a file for a small edit.
2. Put a script you will run more than once in a scratch file instead of sending it again.

## Keep notes

For work longer than a few steps, keep one short notes file outside the repo, or in a place git ignores: the decision taken, the files that matter with their line ranges, what is done, what is next. Update it when a part is finished. After a context summary, read the notes instead of the files.

## What this never means

Do not guess to save reading. Read what a correct change needs: the code you edit, its callers, its tests and the rule that covers it. Do not skip a check to save output.
