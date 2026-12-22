# Platforms and harnesses

Checked on 2026-12-22 with Claude Code 2.1.355, OpenCode 2.5.1 and Codex CLI 0.179.0 on macOS.

## Systems

| System | How | Tested |
| --- | --- | --- |
| macOS | `caffeinate -i` (`-di` with `--display`) | yes |
| Linux | `systemd-inhibit --what=idle:sleep`, or only `idle` if the session may not block sleep | systemd 252 in a container; not on a desktop |
| Windows | `SetThreadExecutionState` through Windows PowerShell | the PowerShell command only, not on a real Windows machine |

- **Lid, power button, empty battery**: not prevented on any system. On a laptop, leave the lid open and the charger
  in.
- **Linux**: needs systemd (logind). The `idle` lock may also keep the screen from blanking, so `--display` changes
  nothing there. While the `sleep` lock is held, suspending from the menu can be refused.
- **WSL**: cannot keep Windows awake. Run the script with Node on Windows.
- **Containers and remote machines**: it keeps awake the machine it runs on, which may not be the user's computer.

## Harnesses

| Harness | What ends it besides `stop` and the time limit | Built in |
| --- | --- | --- |
| Claude Code | the session's `claude` process exits | seen on macOS running `caffeinate -i -t 300` by itself while it works |
| OpenCode | the `opencode` process exits. With the background service, that is the service, which outlives the session | no setting found |
| Codex | nothing: its sandbox hides the process list | `prevent_idle_sleep`, experimental, off by default: `codex features enable prevent_idle_sleep` |

- **Codex**: works inside the `workspace-write` sandbox on macOS. In `read-only` the script cannot write its state
  file, and needs approval to run outside the sandbox. Not tested in Codex's Linux and Windows sandboxes: `status`
  tells.
- **Every session, without asking**: turn on the built-in option where there is one, with the user's agreement, since
  it changes their configuration.

## How it works

`start` runs the system's tool, which runs `awake.mjs hold`; the system stays awake while that process lives. Every
second it checks its state file (in the temporary folder, `agent-keep-awake-<user>/<id>.json`), the time limit and
the harness process, and exits when any of them is gone. `stop` deletes the file.

## When agents load it

The description was measured on 2026-12-22 with 26 requests, 3 runs each, half of them near misses ("add a sleep to
the retry", "set `pmset` permanently"). Claude Opus 5.6 in Claude Code: 78 of 78 right. A local model (qwen4) in
OpenCode: 74 of 78, with 2 wrong and 2 that timed out. Codex
(gpt-6.3-astra, no reasoning, 4 requests only) is weaker: it loaded the skill in 2 of 9 runs where the user leaves
without mentioning the computer, and in 3 of 3 for a permanent `pmset` setting, where it should not. In Codex, ask for
it explicitly ("don't let my computer sleep") or turn on `prevent_idle_sleep`.
