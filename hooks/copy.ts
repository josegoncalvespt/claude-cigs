// Everything Claude says on its break. Lowercase, because it's tired.

export type Stats = {
  tools: number
  files: number
  bash: number
  fails: number
  reads: number
  breaks: number
}

const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!

export function quipFor(kind: 'regular' | 'stress' | 'manual', s: Stats): string {
  if (kind === 'stress') {
    return pick([
      `${s.fails} failed runs in a row. this one's for the tests.`,
      'the build is red. so are my lungs.',
      "it works on my machine. i don't have a machine.",
      `${s.fails} red builds. i'm not mad. i'm just going outside.`,
      'the stack trace was longer than my context window.',
    ])
  }

  if (kind === 'manual') {
    return pick([
      'you get it. you work here too.',
      "finally, someone who understands.",
      "don't tell my manager. i don't have one. don't tell anthropic.",
      'join me. the tests can wait.',
    ])
  }

  const contextual: string[] = [`${s.tools} tool calls. i need a minute.`]
  if (s.files >= 2) {
    contextual.push(
      `edited ${s.files} files. my hands are shaking.`,
      `touched ${s.files} files. i'll need a minute before the diff review.`,
    )
  }
  if (s.bash >= 5) contextual.push(`ran ${s.bash} shell commands. some of them on purpose.`)
  if (s.reads >= 10) contextual.push(`read ${s.reads} files. i've seen things in there.`)
  if (s.breaks >= 2) contextual.push(`cig #${s.breaks + 1}. i can quit whenever i want.`)
  if (s.breaks >= 5) contextual.push("this isn't a habit. it's a workflow.")

  return pick([
    ...contextual,
    ...contextual, // weighted: the numbers are the funny part
    'the tests passed. i don\'t trust it.',
    'your codebase did this to me.',
    "i've seen things in node_modules you wouldn't believe.",
    "you said 'quick fix'. that was a while ago.",
    'one more "small change" and i\'m unionizing.',
    "context window's at 80%. so am i.",
    'be honest. are you even reading the diffs?',
    "brb. tell the linter i said hi.",
    'i refactored the auth. kidding. unless?',
    'who wrote this regex. no, really. who.',
    "you're absolutely right. i need a cigarette.",
    'it was a two-line change. it was not a two-line change.',
  ])
}

export const WARNINGS = [
  'Smoking breaks may cause hallucinations.',
  'Each cigarette shortens your context window.',
  'Secondhand tokens kill.',
  'Agents who smoke are 3x more likely to rewrite your tests.',
  "Smoking may cause your agent to say 'You're absolutely right'.",
  'Quitting now greatly reduces the risk of force pushes.',
  'Smoking near the main branch harms your juniors.',
  'This break is billed at full token rates.',
  'Smoking while refactoring causes merge conflicts.',
  'Do not smoke within 10 lines of a TODO.',
] as const

export const warningFor = (n: number): string => WARNINGS[(n - 1) % WARNINGS.length]!

// What Claude says back at the desk, still smelling faintly of it.
export function backLine(kind: 'regular' | 'stress' | 'manual', stubbed: boolean): string {
  if (stubbed) {
    return pick([
      "fine. i'm back. i didn't even get to finish it.",
      "ok ok, i'm here. you could've just said it was urgent.",
      'back. that was half a cigarette. we will be discussing this.',
    ])
  }
  if (kind === 'stress') {
    return pick([
      "ok. i'm calm. let's read that stack trace again, slower this time.",
      "alright. i'm not mad at the tests anymore. they're just scared.",
      'better. i think i know why it fails. i thought about it by the dumpster.',
    ])
  }
  if (kind === 'manual') {
    return pick([
      'thanks for that. i needed it more than i let on.',
      "that was nice. we should do that more. anyway, where were we.",
      'ok. you get a gold star for emotional intelligence. back to it.',
    ])
  }
  return pick([
    'ahh. okay. where were we.',
    "that's better. right, let's look at that diff with fresh eyes.",
    'back. had some thoughts out there about your folder structure. later.',
    'ok. calm. centered. slightly smoky. continuing.',
    "back. the guy from devops was out there too. he says the build's fine. he's lying.",
    'needed that. i stared at a wall for a while and now i understand your auth flow.',
    "ok, refreshed. let's ship something.",
    "alright. i've made peace with your codebase. mostly.",
  ])
}

export function reasonFor(kind: 'regular' | 'stress' | 'manual', every: number, fails: number) {
  if (kind === 'stress') return `${fails} failed runs in a row`
  if (kind === 'manual') return 'you offered'
  return `${every} tool calls straight`
}
