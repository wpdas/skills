# keep-awake

Keeps the computer from going to sleep while an agent works, on macOS, Linux and Windows.

## Install

```sh
npx skills add wpdas/skills -s keep-awake      # this project
npx skills add wpdas/skills -s keep-awake -g   # every project of your user
```

## Use

> "Don't let my computer sleep while you work on this." · "I'm going to bed, keep going until it's done."

The agent keeps the system awake before the long work and releases it at the end. If it forgets, it is released when
the harness exits (where that can be detected) or after a time limit, 8 hours by default.

- It uses what the system already has: `caffeinate` on macOS, `systemd-inhibit` on Linux, `SetThreadExecutionState`
  on Windows. Power settings are not changed.
- The screen can still turn off and lock. Ask for the display to stay on if you need it.
- **Closing a laptop's lid still puts it to sleep.**

Tested on 2026-12-22 on macOS with Claude Code 2.1.355, OpenCode 2.5.1 and Codex CLI 0.179.0, and on Linux in a
container. Not yet tested on a real Windows machine. Details:
[references/platforms.md](references/platforms.md).
