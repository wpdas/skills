<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/readme-dark.svg">
    <img src="brand/readme-light.svg" width="560" alt="Gandos AI Skills. Teach your coding agent once. Reuse it in every project.">
  </picture>
</h1>

Agent skills for AI coding agents: Claude Code, OpenCode, Codex and any other harness that reads the
[`SKILL.md` format](https://agentskills.io). Install them with the [`skills` CLI](https://github.com/vercel-labs/skills).

## Skills

Each skill has its own page with how to use it, its limits and what was tested.

### Orchestration

How agents split, hand over and track work.

| Skill | What it does |
| --- | --- |
| [`agent-squad`](skills/agent-squad/README.md) | Sets up a squad of coding agents for a project (coordinator, developer, QA, reviewer, documenter and more), with a model per role (Claude, GPT or local) and your issue tracker wired in, from one config that works in Claude Code, OpenCode and Codex. |

### Environment

The machine the agent runs on.

| Skill | What it does |
| --- | --- |
| [`keep-awake`](skills/keep-awake/README.md) | Keeps the computer from going to sleep while an agent works, on macOS, Linux and Windows, and lets go when the work ends. |

### Quality

Checking code, models or an agent's output.

| Skill | What it does |
| --- | --- |
| [`iphone-safari`](skills/iphone-safari/README.md) | Shows a web page as Safari on an iPhone draws it, from a Mac: pictures and measures in the simulator, with the on-screen keyboard simulated, and the rules to place sheets and chats over it. |

### Building

Producing something specific.

| Skill | What it does |
| --- | --- |
| [`brand-kit`](skills/brand-kit/README.md) | Designs a logo in rounds, with different marks compared at real sizes and another try as often as needed, then builds the favicons and app icons from the chosen one. Designs the picture of a shared link (SEO art, `og:image`) the same way, and the App Store and Google Play pictures from the real screens of the app. |
| [`living-mascot`](skills/living-mascot/README.md) | Brings the mascot of a site or app to life, in 3D and with no library: it follows the cursor, sleeps, thinks, talks and opens a chat. Asks for pictures of the mascot and draws it from them. |

## Install

Requires Node.js 22 or newer.

```sh
# list what this repository offers
npx skills add wpdas/skills -l

# install a skill for the current project, in the agents you pick
npx skills add wpdas/skills -s <skill>

# install it for your user (every project), in Claude Code, OpenCode and Codex
npx skills add wpdas/skills -s <skill> -g -a claude-code -a opencode -a codex

# update later
npx skills update -g
```

The CLI keeps one copy and links it into each agent's skills folder (`.claude/skills/` for Claude Code,
`.agents/skills/` for OpenCode, Codex and others).

## Repository layout

```
skills/
  <skill-name>/
    README.md       # for people: how to use it, limits, what was tested
    SKILL.md        # for agents: frontmatter (name, description) + instructions
    references/     # loaded only when needed
    templates/      # files the skill copies into projects
    scripts/        # scripts the skill runs
tests/
  <skill-name>/     # tests for its scripts, not installed
brand/              # the logo and the art of this page, not installed
AGENTS.md           # guide for agents maintaining this repository (CLAUDE.md imports it)
CONVENTIONS.md      # how skills here are written
IDEAS.md            # patterns that may become skills
```

`skills/<name>/SKILL.md` is the layout the `skills` CLI and most skill repositories use for multi-skill
repositories. To try a change before pushing, install from the local folder, in another project:

```sh
npx skills add <path to this repository> -s <skill> -a claude-code -y
```

Writing a new skill: [CONVENTIONS.md](CONVENTIONS.md). Files to update when adding, renaming or removing one:
[AGENTS.md](AGENTS.md#what-to-change-and-where).

## License

[MIT](LICENSE)
