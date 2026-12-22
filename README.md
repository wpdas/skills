# skills

Agent skills for AI coding agents: Claude Code, OpenCode, Codex and any other harness that reads the
[`SKILL.md` format](https://agentskills.io). Install them with the [`skills` CLI](https://github.com/vercel-labs/skills).

### Orchestration

How agents split, hand over and track work.

| Skill | What it does |
| --- | --- |
| [`agent-squad`](skills/agent-squad/SKILL.md) | Sets up a squad of coding agents for a project (coordinator, developer, QA, reviewer, documenter and more), with a model per role (Claude, GPT or local) and your issue tracker wired in, from one config that works in Claude Code, OpenCode and Codex. |

### Environment

The machine the agent runs on.

| Skill | What it does |
| --- | --- |
| [`keep-awake`](skills/keep-awake/SKILL.md) | Keeps the computer from going to sleep while an agent works, on macOS, Linux and Windows, and lets go when the work ends. |

## Install

Requires Node.js 22 or newer.

```sh
# list what this repository offers
npx skills add wpdas/skills -l

# install a skill for the current project, in the agents you pick
npx skills add wpdas/skills -s agent-squad

# install it for your user (every project), in Claude Code, OpenCode and Codex
npx skills add wpdas/skills -s agent-squad -g -a claude-code -a opencode -a codex

# update later
npx skills update -g
```

The CLI keeps one copy and links it into each agent's skills folder (`.claude/skills/` for Claude Code,
`.agents/skills/` for OpenCode, Codex and others).

---

## agent-squad

Run it at the start of a project, or in a project that is already going:

> "Set up an agent squad for this project."

The skill scans the project, writes or improves the docs agents need (`AGENTS.md`), asks you a few
questions, and generates the agent files for each harness you use. Later:

> "Start task PROJ-42." · "Work on issue #123." · "Add CSV export to the reports page." (no issue yet: the
> analyst drafts it with acceptance criteria, splitting it if it is big, the coordinator asks you what is open,
> creates the issues once you agree, then starts.)

### The squad

- **Operator**: you. You talk to the coordinator and approve anything with outside effects.
- **Coordinator**: turns your request or the issue into a spec with acceptance criteria, dispatches the work,
  checks the gates, reports back. Never writes production code.
- **Developer**: implements the spec, and only the spec.
- **QA**: checks every acceptance criterion by running and writing tests; edits test files only.
- **Reviewer**: reads the diff for bugs, security problems and weak tests; read-only.
- **Documenter**: keeps README, `AGENTS.md` and `docs/` true; edits Markdown only.
- **Analyst**: writes the tasks. Turns a loose request into issues with context and acceptance criteria,
  splits big requests into several tasks, and brings back the questions the coordinator should ask you. Also
  maps the code a change touches.
- **DevOps**: optional; CI, build and environments.

Profiles: *lite* (coordinator, developer, QA), *standard* (+ analyst, reviewer, documenter), *full* (+ devops).
Rigor: *light* by default; *strict* binds approvals to the commit SHA, posts verdicts on the PR and runs QA and
review in separate worktrees.

### System design

```mermaid
flowchart TB
    subgraph setup["Setup: init / update"]
        direction TB
        A["/agent-squad<br/>(any harness)"] --> B["Scan<br/>stack, commands, tests, CI,<br/>existing docs, tracker, CLIs"]
        B --> C["Docs<br/>AGENTS.md, CLAUDE.md -> @AGENTS.md,<br/>docs/ when useful"]
        C --> D{"Wizard<br/>harnesses, profile, rigor,<br/>model per role, tracker,<br/>approvals"}
        D --> E[".squad/squad.json<br/>single source of truth"]
        E --> F["scripts/render.mjs"]
    end

    subgraph project["Generated in the project"]
        direction TB
        G[".squad/<br/>workflow.md, roles/*.md,<br/>hooks/ (guard)"]
        H[".claude/agents/*.md<br/>+ guard hook in settings"]
        I[".opencode/agents/*.md<br/>with native permissions"]
        J[".codex/agents/*.toml"]
        K["AGENTS.md<br/>squad section"]
    end

    F --> G & H & I & J & K
```

```mermaid
flowchart LR
    OP(["Operator"]) <--> CO["Coordinator"]
    TR[("Tracker<br/>GitHub, GitLab, Jira,<br/>Linear, Notion,<br/>Azure DevOps, local")] <-->|"MCP, CLI,<br/>browser or paste"| CO

    CO -->|"loose request"| AN["Analyst"]
    AN -->|"draft tasks + questions"| CO
    CO -->|spec| DEV["Developer"]
    DEV -->|"handoff + SHA"| CO
    CO -->|"verify SHA"| QA["QA"]
    CO -->|"review diff"| REV["Reviewer"]
    QA -->|"APPROVED / REJECTED"| CO
    REV -->|"APPROVED / REJECTED"| CO
    CO -->|"approved change"| DOC["Documenter"]
    DOC -->|handoff| CO

    DEV -.->|question| AN
    REV -.->|question| AN

    DEV ==>|"relay: runs on another<br/>harness or local model"| W["Worker<br/>opencode run / claude -p / codex exec"]
```

Work moves through the coordinator (hub and spoke): it owns the task state, and the pattern works the same in
every harness. Roles may consult each other with questions (dotted lines) but hand finished work back. Every
turn ends with a short handoff message (task, state, branch, SHA, checks, evidence, risks, next), and run state
is kept in `.squad/runs/<task>/` so a new session can pick up where the last one stopped.

### Task lifecycle

```mermaid
stateDiagram-v2
    [*] --> NEW: issue or request
    NEW --> REFINED: spec + acceptance criteria
    REFINED --> IN_DEV
    IN_DEV --> DEV_READY: commit SHA
    DEV_READY --> IN_QA
    IN_QA --> IN_REVIEW: risky change or strict mode
    IN_QA --> APPROVED: light mode, low risk
    IN_REVIEW --> APPROVED
    IN_QA --> CHANGES: rejected
    IN_REVIEW --> CHANGES: rejected
    CHANGES --> IN_DEV: up to 3 cycles, then the operator decides
    APPROVED --> DONE: docs updated, report sent
    DONE --> [*]
```

### Models: Claude, GPT and local

Each role gets a model per harness. A model that is not native to a harness is reached through a **relay**: a
thin agent that hands the brief to a worker in another harness and returns its handoff.

| Harness | Native models | Other models |
| --- | --- | --- |
| OpenCode | any configured provider per agent (Anthropic, OpenAI, Ollama, LM Studio, llama.cpp, vLLM, ...) | |
| Claude Code | Claude (`opus`, `sonnet`, `haiku`, ...) | relay through OpenCode or Codex |
| Codex | OpenAI, or local with `--oss` | relay through OpenCode or Claude Code |

```json
"developer": {
  "models": {
    "claude-code": { "via": "opencode", "model": "ollama/qwen3-coder" },
    "opencode": "ollama/qwen3-coder"
  }
}
```

Local models work best as the developer on a closed spec with QA in the loop; see
[references/models.md](skills/agent-squad/references/models.md) for the data behind that advice.

### Attachments and before/after evidence

Share anything with the squad: screenshots, mockups, PDFs, logs, links, a report from another AI tool. The
coordinator keeps it in the task's `attachments/` folder, the analyst reads it and lists what matters under the
task's references, and every role works from the same material.

When a task changes something you can see, each problem found along the way gets an id (`F1`, `F2`, ...) with a
**before** capture when it shows up and an **after** capture at the commit that fixes it: screenshots for
screens, text for CLI and API output. `evidence/evidence.md` indexes them, and the final report lists the
pairs, so you can check every fix in a loop of corrections without rerunning anything.

### Limits per role

- **OpenCode**: native permissions per agent (edit globs, allowed commands, callable subagents).
- **Claude Code**: a `PreToolUse` guard hook (`.squad/hooks/squad-guard.mjs`) reads which agent is acting and
  blocks commands and edits outside its role, and reading `.env` files and private keys. It prevents mistakes; it
  is not a sandbox.
- **Codex**: the session's sandbox and approval policy; role limits are in the instructions.
- Everywhere: push, deploy, publish, delete and posting in the tracker need the operator's confirmation.

### What gets generated

```
AGENTS.md                      # your docs + a generated squad section between markers
CLAUDE.md                      # @AGENTS.md (if missing)
.squad/
  squad.json                   # the config: edit this, then re-render
  workflow.md                  # states, spec and handoff formats, gates (yours to edit)
  roles/<role>.md              # how each role works in this project (yours to edit)
  hooks/                       # Claude Code guard (generated)
  tasks/                       # issues, when the tracker is "local"
  runs/<task>/                 # spec, briefs, state, attachments/, evidence/ (git-ignored)
  evidence/<task>/             # before/after evidence, when evidence.commit is true
.claude/agents/<role>.md       # Claude Code
.opencode/agents/<role>.md     # OpenCode
.codex/agents/<role>.toml      # Codex
```

Re-rendering is safe: generated files carry a marker and are rewritten; files you wrote yourself are never
overwritten without `--force`; `workflow.md` and the role files are created once and then belong to you.

Tested on 2026-12-21 with Claude Code 2.1.354, OpenCode 2.5.1 and Codex CLI 0.179.0. Details per harness:
[references/harnesses.md](skills/agent-squad/references/harnesses.md).

---

## keep-awake

> "Don't let my computer sleep while you work on this." · "I'm going to bed, keep going until it's done."

The agent keeps the system awake before the long work and releases it at the end. If it forgets, it is released when
the harness exits (where that can be detected) or after a time limit, 8 hours by default.

- It uses what the system already has: `caffeinate` on macOS, `systemd-inhibit` on Linux, `SetThreadExecutionState`
  on Windows. Power settings are not changed.
- The screen can still turn off and lock. Ask for the display to stay on if you need it.
- **Closing a laptop's lid still puts it to sleep.**

Tested on 2026-12-22 on macOS with Claude Code 2.1.355, OpenCode 2.5.1 and Codex CLI 0.179.0, and on Linux in a
container. Not yet tested on a real Windows machine. Details:
[references/platforms.md](skills/keep-awake/references/platforms.md).

---

## Repository layout

```
skills/
  <skill-name>/
    SKILL.md        # frontmatter (name, description) + instructions
    references/     # loaded only when needed
    templates/      # files the skill copies into projects
    scripts/        # scripts the skill runs
tests/
  <skill-name>/     # tests for its scripts, not installed
AGENTS.md           # guide for agents maintaining this repository (CLAUDE.md imports it)
CONVENTIONS.md      # how skills here are written
IDEAS.md            # patterns that may become skills
```

`skills/<name>/SKILL.md` is the layout the `skills` CLI and most skill repositories use for multi-skill
repositories. To try a change before pushing, install from the local folder, in another project:

```sh
npx skills add <path to this repository> -s agent-squad -a claude-code -y
```

Writing a new skill: [CONVENTIONS.md](CONVENTIONS.md). Files to update when adding, renaming or removing one:
[AGENTS.md](AGENTS.md#what-to-change-and-where).

## Credits

The squad's workflow (SHA-bound gates, invalidation on new commits, the handoff message, one channel to the
operator) borrows ideas from [lucasmarujo/ai-squad](https://github.com/lucasmarujo/ai-squad).

## License

[MIT](LICENSE)
