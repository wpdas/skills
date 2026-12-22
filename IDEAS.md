# Skill ideas

Patterns that keep coming back in work with agents and may become skills.

## Candidates

- **model-quality-test**: compare a model (local or not) with Claude Haiku, Sonnet and Opus using
  script-graded questions and no judge model: code against a reference, numbers by brute force, verifiable
  instruction rules, tool calls in JSON, software tasks with hidden tests, model code run in a sandbox without
  network.
- **isolate-risky-model**: before serving a model without refusals or of doubtful origin, cut its network
  access, check from outside that it is unreachable, run it without tools, and restore everything at the end.
  Agents that use it get "everything needs approval" permissions.
- **roadmap-and-incidents**: keep a `ROADMAP.md` with "How to resume", "Next steps" and "Done", and record
  incidents with cause, fix and follow-up, so another session can continue without asking.
- **safe-server-operations**: on a server someone uses every day, do not restart or benchmark without being
  asked; check temperature and disk before large copies; verify checksums; undo test changes at the end.
- **safe-mcp**: when writing an MCP server, no uploads to public services, tokens outside the repository, and
  tools that publish anything ask for confirmation.

## Promoting an idea

When a pattern shows up a third time, or a session has to rediscover it, it becomes a draft in
`skills/<name>/` following [CONVENTIONS.md](CONVENTIONS.md).
