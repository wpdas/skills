# Conventions

How skills in this repository are written.

## Format

- One folder per skill in `skills/<name>/`, with a `SKILL.md`. The name is kebab-case and equal to the `name`
  field, as the [Agent Skills spec](https://agentskills.io/specification) requires.
- Frontmatter:

  ```yaml
  ---
  name: agent-squad
  description: <what it does and when to use it, with the words a user would say>
  license: MIT
  ---
  ```

  The `description` (at most 1,024 characters) is what an agent reads to decide whether to load the skill. It
  says **when** to use it (triggers), not only what it does.
- The body stays under 500 lines: the steps and the decisions. Long tables, full examples and file templates go
  to `references/` (read on demand) and `templates/` (copied into projects). Scripts go to `scripts/`.
- A `README.md` next to it, for people: install command, how to ask for the skill, what it does, limits, what was
  tested, credits. The root README only lists the skill.
- Written in English. Tool names, commands and config fields stay as they are.

## Content

- **Portable**: nothing depends on one machine or person. No hostnames, private addresses, keys or personal
  paths; use placeholders (`<local-model-url>`).
- **Works in every harness**: Claude Code, OpenCode and Codex at least. When behavior differs, say how in each,
  and test in each.
- **Ask before deciding what belongs to the user**: choices with cost, privacy or risk (which model, what runs
  without approval, where data goes) are questions the skill asks, not hidden defaults.
- **Data over opinion**: when a recommendation comes from a test, say what was tested and when. Numbers age:
  date them.
- **Explicit safety**: if a skill sets up agents with tools, say which tools each one gets and what needs
  approval.
- **Tests for scripts** live in `tests/<name>/`, outside the skill, so they are not installed with it. Run them with
  `node --test tests/<name>/*.test.mjs`.
- **Scripts without dependencies** when possible (Node's standard library), so they run wherever the skills CLI
  runs.

## Cycle

1. An idea starts in [IDEAS.md](IDEAS.md), with the pattern observed.
2. It becomes a draft in `skills/<name>/` (the `skill-creator` skill helps structure it and test the
   description).
3. Install it from the local folder, inside another project (`npx skills add <path to this repository> -s <name> -y`),
   use it on real projects, fix it.
4. Update the files listed in [AGENTS.md](AGENTS.md#what-to-change-and-where).
5. Commit with the reason for the change, push the branch and open a pull request to `main`
   ([how](AGENTS.md#delivering-a-change)). Once merged, `npx skills update` on other machines.
