# With a chat

The chat is the project's: this skill does not make the assistant that answers. What joins the two is one function:

```js
const tell = chatMood(mascot.setMood);
tell({ isOpen: true, status: 'waiting' });   // "idle", "waiting" or "answered"
```

| The chat | The mascot |
| --- | --- |
| closed | attentive; sleeps when nobody is there |
| opened | a jump, happy |
| waiting for an answer | thinking, looking up |
| the answer came | a jump, talks for 4 s; while it comes, when it is streamed |
| it failed | back to happy: it does not "talk" when there is nothing to tell |

- Its button opens and closes the chat, with `aria-expanded` and a name that changes. Closing gives the focus back to it.
- On a computer the chat floats above the mascot, which stays in sight; on a phone it is a sheet that covers it, so inside use the still picture beside its
  messages. Never a WebGL canvas for each message.
- The field has at least 16 px of text, or an iPhone zooms the page, and has to stay above the keyboard (the skill `iphone-safari` shows it).
- Say that an AI answers. A mascot that looks alive makes this easier to forget.

If there is no chat and the user wants one, ask before writing it: who answers (which model, run by whom), what it may read, what it costs, and how many questions each
person has. The key of the model stays on the server, never in the page, and a public chat without a limit is a bill anyone can run up. With no answer to
these yet, deliver the mascot opening something that exists (the help, a contact form) and leave the chat for later.
