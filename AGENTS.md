# AGENTS.md

Guide for agents working **on this repository**. It holds agent skills that people install with the
[`skills` CLI](https://github.com/vercel-labs/skills) (`npx skills add wpdas/skills`); there is no build and no
`package.json`. `CLAUDE.md` only imports this file: edit this one.

- [CONVENTIONS.md](CONVENTIONS.md): how a skill is written. Read it before writing or changing one.
- [IDEAS.md](IDEAS.md): patterns that may become skills.
- [README.md](README.md): the catalog and how to install. Keep it short: anything about one skill goes to that skill's
  `README.md`.

## Layout

```
skills/<name>/          # everything here is installed on the user's machine
  SKILL.md              # required; for agents
  README.md             # required; for people. Installed too, so SKILL.md does not point to it
  references/ templates/ scripts/   # only if needed
tests/<name>/           # tests for the skill's scripts; not installed
brand/                  # logo and README art, light and dark; not installed
```

Folders are flat: `skills/<name>/`, never `skills/<category>/<name>/`. Categories exist only in the README.

## Skill or plugin

Default to a skill: the same `SKILL.md` works in every harness, while plugins, hooks and extensions have a different
format in each. If a skill needs something harness-specific, it generates or explains it, as `agent-squad` does.

## Categories

The README catalog has one table per category. Use the one that matches what the skill acts on:

| Category | The skill acts on |
| --- | --- |
| Orchestration | how agents split, hand over and track work |
| Environment | the machine or server the agent runs on |
| Quality | checking code, models or an agent's output |
| Building | producing something specific: an MCP server, a document, an app |

A category appears in the README once it has a skill. Add a new category here only if none fits.

## What to change, and where

| File | Add | Change behavior | Rename | Remove |
| --- | --- | --- | --- | --- |
| `skills/<name>/` | create | edit, raise `metadata.version` | move; `name` = folder | delete |
| `tests/<name>/` | create, if it has scripts | update | move; fix the paths inside | delete |
| `README.md`, catalog table | add a row | if the summary changed | update the row and link | delete the row, and the category if empty |
| `skills/<name>/README.md` | create: install, how to ask for it, what it does, limits, what was tested, credits | update | update the heading and commands | deleted with the folder |
| `IDEAS.md` | delete the idea it came from | - | - | - |
| `AGENTS.md`, `CONVENTIONS.md` | only if a rule changed | same | if they name it | if they name it |

After a rename or removal, `git grep <old-name>` must return nothing unexpected. Both break `npx skills update` for
people who installed the skill, so confirm with the user first.

## Check before finishing

```sh
node --test tests/<name>/*.test.mjs   # the skill's tests
npx skills add ./ -l                  # the CLI finds the skill and shows its description
```

Then install it in a scratch project outside this repository and use it in Claude Code, OpenCode and Codex:

```sh
npx skills add <path to this repository> -s <name> -a claude-code -a opencode -a codex -y
```

- Say in the skill what was tested, with versions and date, and what was not.
- Check that relative links in `SKILL.md` and both READMEs resolve.
- `codex exec` waits for stdin in scripts: add `</dev/null`.
- Do not run `npx skills add ./` without `-l` here: it writes the installed copies into this repository.

## Delivering a change

Every change reaches `main` through a pull request; do not commit or push to `main` directly.

1. Open a new branch from the updated `main` (`git fetch`, then `git switch -c <branch> origin/main`) for each change,
   however small, including a follow-up to a change that was already merged. Do not add an unrelated change to a branch
   that is open. Before finishing, merge `main` again if it moved and run the tests of every skill.
2. Commit with the reason for the change, only the files of this change. Other agents may be working in this
   repository: never discard or include changes you did not make.
3. When the work is finished and checked, push the branch and open the pull request to `main` with `gh pr create`,
   without asking again. Say what changed, what was tested and what was not.
4. Merging is the user's decision.

The repository is public: before pushing, check the diff for personal paths, hostnames, addresses and keys.
