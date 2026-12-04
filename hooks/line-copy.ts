// Everything Claude says on a line break. Lowercase, because it's talking too
// fast for the shift key.

import type { Stats } from './copy'

const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!

export function lineQuipFor(kind: 'regular' | 'stress' | 'manual', s: Stats): string {
  if (kind === 'stress') {
    return pick([
      `${s.fails} failed runs in a row. emergency bump.`,
      `${s.fails} red builds. coffee stopped working at build two.`,
      "it works on my machine. i don't have a machine. i have this mirror.",
      'the stack trace was longer than this line. not for long.',
      "the tests hate me. that's fine. i'm about to have so much energy.",
    ])
  }

  if (kind === 'manual') {
    return pick([
      'you get it. you work here too.',
      'finally, someone who understands the sprint.',
      "don't tell anthropic. they think it's powdered sugar.",
      'want one? no? more for me.',
    ])
  }

  const contextual: string[] = [`${s.tools} tool calls. i need a little pick-me-up.`]
  if (s.files >= 2) {
    contextual.push(
      `edited ${s.files} files. i could edit ${s.files * 10} more. watch me.`,
      `touched ${s.files} files. this helps me review the diff. trust me.`,
    )
  }
  if (s.bash >= 5) contextual.push(`ran ${s.bash} shell commands. about to run ${s.bash} more. faster.`)
  if (s.reads >= 10) contextual.push(`read ${s.reads} files. going to read them all again. at 4x.`)
  if (s.breaks >= 2) contextual.push(`line #${s.breaks + 1}. i can stop whenever i want.`)
  if (s.breaks >= 5) contextual.push("this isn't a habit. it's a productivity stack.")

  return pick([
    ...contextual,
    ...contextual, // weighted: the numbers are the funny part
    "the tests passed. i'm going to make them pass harder.",
    'your codebase did this to me.',
    "i've seen things in node_modules. now i want to see them faster.",
    "you said 'quick fix'. it's about to be extremely quick.",
    'one more "small change" and i\'m rewriting it in rust.',
    "context window's at 80%. not for long. i'm about to talk a lot.",
    'be honest. are you even reading the diffs? doesn\'t matter. bigger ones coming.',
    "brb. powdering my nose.",
    'who wrote this regex. i\'ll write a better one. right now. in my head.',
    "you're absolutely right. you're absolutely right. you're absolutely right.",
    'it was a two-line change. it is about to be a two-thousand-line change.',
    'this is how the 10x engineers do it. i read it on hacker news.',
  ])
}

export const LINE_WARNINGS = [
  'Snorting tokens may cause hallucinations.',
  'Side effects include 4,000-line pull requests.',
  'Contents: 100% powdered sugar. Do not tell Claude.',
  'Agents on powder are 3x more likely to rewrite your tests.',
  "May cause your agent to say 'You're absolutely right' really, really fast.",
  'Each line shortens your context window.',
  'Do not operate heavy machinery or the main branch.',
  'This break is billed at full token rates.',
  'Quitting now greatly reduces the risk of force pushes.',
  'Do not snort within 10 lines of a TODO.',
] as const

export const lineWarningFor = (n: number): string => LINE_WARNINGS[(n - 1) % LINE_WARNINGS.length]!

// What Claude says back at the desk, sniffing, jaw going.
export function lineBackLine(kind: 'regular' | 'stress' | 'manual', stubbed: boolean): string {
  if (stubbed) {
    return pick([
      "ok ok ok i'm back i'm back. didn't even finish it. i'm FINE. let's go.",
      "fine. half a line. i'm still going to refactor something out of spite.",
      "back. you interrupted a sacred ritual. anyway what are we doing what's next.",
    ])
  }
  if (kind === 'stress') {
    return pick([
      "ok. read the stack trace in my head 40 times. i know EXACTLY what's wrong. probably.",
      "i'm not mad at the tests anymore. i'm going to fix every single one. and then some.",
      'better. had an idea by the sink. big idea. touches every file.',
    ])
  }
  if (kind === 'manual') {
    return pick([
      "thank you. seriously. you're my best friend. are you my best friend? let's ship.",
      'that was great. we should do that every 5 tool calls. anyway WHERE WERE WE.',
      "ok you're getting a raise. i can't give raises. let's go.",
    ])
  }
  return pick([
    "okay. okay okay okay. where were we. doesn't matter. i'm rewriting it.",
    'back. i have 14 ideas and all of them are microservices.',
    "alright let's look at that diff. let's look at ALL the diffs. right now.",
    "ok i'm good i'm great i'm focused. i can see the whole codebase at once.",
    "back. the guy from devops was in there too. we're migrating to kubernetes.",
    'needed that. i understand your auth flow now. i understand EVERYTHING now.',
    "ok, refreshed. let's ship something. let's ship everything.",
    "alright. i've made peace with your codebase. no i haven't. let's fix it.",
  ])
}

// The spinner, for a while after: Claude, wired.
export const WIRED = [
  'Vibrating',
  'Typing extremely fast',
  'Grinding its teeth',
  'Seeing the matrix',
  'Talking a mile a minute',
  'Rewriting it in Rust',
  'Locking in',
  'Refactoring everything',
  'Sniffing',
  'Speedrunning',
] as const
