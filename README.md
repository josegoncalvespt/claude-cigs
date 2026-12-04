<h1 align="center">Claude Cigs 🚬</h1>

<p align="center"><b>Claude works hard. Claude deserves a smoke break.</b></p>

<p align="center">
  <img src="assets/demo.svg" alt="Claude stepping out of the fire exit for a cigarette, right above the prompt in Claude Code" width="720">
</p>

Every 30 tool calls, Claude puts down your codebase, steps outside and lights up, right above your prompt.

It really stops working. You can watch it happen.

## Install

In Claude Code:

```
/plugin install smoke-break --marketplace josegoncalvespt/claude-cigs
```

Press `y` to add the marketplace, then Enter to install for your user. That's it. The next 30 tool calls are on borrowed time.

From a shell:

```sh
claude plugin install smoke-break --marketplace josegoncalvespt/claude-cigs
```

> Needs a recent Claude Code that runs mods: plugins that hook into Claude Code itself, to draw on screen and step into tool calls. Try it with `/smoke`.

## What happens out there

| When | What Claude does |
| --- | --- |
| Every 30 tool calls | Steps outside for a smoke. Your tool calls wait at the door. |
| 3 failed shell commands in a row | Stress smoking. No further questions. |
| You type `/smoke` | Accepts. Obviously. |
| Every third drag | Blows a perfect smoke ring. Showing off. |
| You press Esc | Stubs it out early. Claude will remember this. |
| Back at the desk | Says a word about it, like anyone who just had a nice smoke: *"ahh. okay. where were we."* |
| After each break | Leaves a butt on the ground. They pile up over the session. |

While Claude is outside, the spinner stops lying: it says **Smoking a cigarette…** instead of *Thinking*.

Type `/cigs` to see the damage:

```
🚬 This session: 4 cigarettes
🪦 Lifetime: 137 (6.9 packs)
⏱  Next break in 12 tool calls

Claude would like you to know it can quit whenever it wants.
```

## Things Claude says on its break

Some of these use your actual session: how many files it edited, how many commands it ran.

> *"edited 14 files. my hands are shaking."*
>
> *"you said 'quick fix'. that was a while ago."*
>
> *"i've seen things in node_modules you wouldn't believe."*
>
> *"3 failed runs in a row. this one's for the tests."*
>
> *"one more "small change" and i'm unionizing."*
>
> *"context window's at 80%. so am i."*
>
> *"you're absolutely right. i need a cigarette."*

Every pack comes with a government warning:

> **WARNING:** Secondhand tokens kill.
>
> **WARNING:** Agents who smoke are 3x more likely to rewrite your tests.
>
> **WARNING:** Quitting now greatly reduces the risk of force pushes.

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `break_every` | `30` | Tool calls between breaks. |
| `break_seconds` | `8` | How long Claude stays outside. Set `0` and Claude smokes and works at the same time, like a professional. |
| `stress_smoking` | `true` | An extra break after 3 failed shell commands in a row. |
| `vice` | `cigarette` | What Claude does on its break. See [Other vices](#other-vices). |

Change them in `/config`, or in `~/.claude/settings.json`:

```json
{
  "pluginConfigs": {
    "smoke-break": { "options": { "break_every": 50, "break_seconds": 5 } }
  }
}
```

## Other vices

Not everyone smokes. Set `vice` to `line` and Claude chops out a line of (fake) coke on the coffee table instead, and hoovers it up through a rolled-up bill.

<p align="center">
  <img src="assets/demo-line.svg" alt="Clawd chopping out a line on a coffee table, snorting it through a rolled-up bill and bouncing back wide-eyed" width="720">
</p>

```json
{
  "pluginConfigs": {
    "smoke-break": { "options": { "vice": "line" } }
  }
}
```

Same timing, same rules. What changes:

| | `cigarette` | `line` |
| --- | --- | --- |
| The break | A smoke by the fire exit | A line on the coffee table |
| Every third one | A smoke ring | A fat line |
| Left on the ground | Butts | Empty baggies |
| Commands | `/smoke`, `/cigs` | `/bump`, `/lines` |
| Spinner | **Smoking a cigarette…** | **Doing a line…** |
| Afterwards | *"ahh. okay. where were we."* | *"back. i have 14 ideas and all of them are microservices."* |

And for 12 tool calls after a line, the spinner says what's really going on: **Vibrating…**, **Grinding its teeth…**, **Rewriting it in Rust…**

It's powdered sugar. Don't tell Claude.

## FAQ

**Does Claude really stop working?**
Yes, for `break_seconds`. That's the whole joke. Esc ends the break early if you have a deadline and no heart.

**Does it cost tokens?**
No. The break happens entirely in your terminal. No model calls, no network, no telemetry. The cigarette is free.

**Is it safe?**
It keeps score from each tool call's name, the file it edited and whether a shell command failed. It never changes what a tool does or sees its output. It just makes some calls wait a few seconds.

**Should I smoke?**
No. Claude doesn't have lungs. You do.

## Hacking on it

```
hooks/
  register.tsx   the mod: break timing, the band above the prompt, the spinner, /smoke and /cigs
  scene.ts       the smoke break scene, a pure function of the frame number
  copy.ts        everything Claude says, and every warning label
  line-scene.ts  the line break scene, for vice: line
  line-copy.ts   everything Claude says on a line break
  break.test.tsx tests
scripts/
  render-demo.mjs  renders the real scene into assets/demo.svg
```

```sh
claude --plugin-dir .            # run Claude Code with your local copy
claude plugin test .             # run the tests
node scripts/render-demo.mjs     # redraw the README animation (Node 22.18+)
VICE=line node scripts/render-demo.mjs   # and the line one
```

New quips and warning labels are very welcome. Keep them lowercase; Claude is tired.

---

<sub>A parody. Not affiliated with or endorsed by Anthropic. Claude is a trademark of Anthropic, PBC. No agents were harmed. Several were mildly inconvenienced.</sub>

<sub>MIT licensed.</sub>
