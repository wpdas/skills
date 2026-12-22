---
name: keep-awake
description: "Keeps the computer awake while an AI agent works, on macOS (caffeinate), Linux (systemd-inhibit) and Windows, in Claude Code, OpenCode, Codex and other harnesses, and lets it sleep again at the end. Load it BEFORE starting the work whenever the user leaves you working alone - going to bed, to lunch, to a meeting, out, or \"I'll check later/tomorrow\" - even if they never mention the computer, because if it sleeps the work stops. Also use when the user asks not to let the computer, Mac, PC or laptop sleep, suspend or turn the screen off while you work, mentions caffeinate, asks whether you are keeping it awake, or wants it to sleep again. Not for permanent power settings, finding out why a computer does not sleep, or sleep, idle and wake locks in the user's own code or servers."
license: MIT
metadata:
  version: "0.1.1"
---

# Keep awake

`<skill>` below is the folder this file is in. The script needs Node.js 18 or newer and nothing else.

## 1. Start, before the long work

```sh
node <skill>/scripts/awake.mjs start            # up to 8 hours
node <skill>/scripts/awake.mjs start --for 90m  # another limit: minutes (m) or hours (h)
```

It returns at once and prints an id: **keep it**, it is what stops this one later. Do not run it in the background
or with `&`.

- **Limit**: 8 hours unless the user gave a time or the task clearly needs another.
- **Display**: the screen may still turn off and lock, and the work goes on. Add `--display` only if the user wants
  the screen on or the task needs it (controlling the desktop, a visible browser). An unlocked screen is open to
  whoever walks by, so say so when you use it.
- **"Harness process not found"** in the output: only the time limit will end it, so step 3 matters more. It is
  normal in Codex's sandbox.

## 2. Check, in a separate command

```sh
node <skill>/scripts/awake.mjs status
```

If your id is not listed, the harness killed the process when the first command ended: run `start` again outside
the sandbox, with the user's approval. If `start` itself failed, tell the user the reason it printed. Do not change
the system's power settings (`pmset`, `powercfg`, `gsettings`) as a workaround: they outlive the task.

Tell the user in one line that the computer will stay awake, until when, and that **closing a laptop's lid still
puts it to sleep**.

## 3. Stop, when the work ends

```sh
node <skill>/scripts/awake.mjs stop <id>
```

Do it when the task is finished, and also when it failed or you are stopping to wait for the user's answer. Lost the
id? `status` lists each one with the folder it was started from. Use `stop --all` only if the user asks: other
sessions may be using theirs.

## More

Read [references/platforms.md](references/platforms.md) if something fails, or if the user wants this to happen in
every session without asking: some harnesses have it built in.
