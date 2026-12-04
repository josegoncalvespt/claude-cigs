import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Break, BreakKind } from '../types'
import { backLine, quipFor, reasonFor, warningFor } from './copy'
import { WIRED, lineBackLine, lineQuipFor, lineWarningFor } from './line-copy'
import { lineScene } from './line-scene'
import { FRAME_MS, HEIGHT, scene } from './scene'
import type { Row } from './scene'

const current = atom({ plugin: 'smoke-break', key: 'current' } as const, null, {
  shape: 'break-1',
})
const frame = atom({ plugin: 'smoke-break', key: 'frame' } as const, 0)
const butts = atom({ plugin: 'smoke-break', key: 'butts' } as const, 0)
const after = atom({ plugin: 'smoke-break', key: 'after' } as const, 0)

/** Tool calls a vice's after-effects last, for a vice that has any. */
const AFTER_CALLS = 12
const EDITS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit'])
const READS = new Set(['Read', 'Grep', 'Glob'])

// The spinner's own glyphs, so the header breathes like Claude Code does.
const SPINNER = ['·', '✢', '✳', '✶', '✻', '✽', '✻', '✶', '✳', '✢']

/** Everything a break looks and sounds like. Which one is a setting. */
type Vice = {
  title: string
  spinner: string
  /** What the spinner says for a while after the break; none leaves it alone. */
  after: readonly string[]
  go: { description: string; busy: string; off: string }
  stats: {
    description: string
    text: (session: number, lifetime: number, next: number) => string
  }
  /** Each vice keeps its own lifetime count. */
  lifetimeKey: string
  quip: typeof quipFor
  warning: (n: number) => string
  back: typeof backLine
  /** The scene for the break's `beat`th frame, on its `n`th break. */
  draw: (beat: number, width: number, n: number) => Row[]
}

const VICES: Record<'cigarette' | 'line', Vice> = {
  cigarette: {
    title: 'Smoke break',
    spinner: 'Smoking a cigarette',
    after: [],
    go: {
      description: 'Send Claude out for a cigarette right now',
      busy: 'Claude is already outside. Let it have this.',
      off: 'Claude grabbed a lighter and headed for the fire exit.',
    },
    stats: {
      description: 'How many cigarettes Claude has smoked on your code',
      text: (session, lifetime, next) =>
        [
          `🚬 This session: ${session} ${session === 1 ? 'cigarette' : 'cigarettes'}`,
          `🪦 Lifetime: ${lifetime} (${(lifetime / 20).toFixed(1)} packs)`,
          `⏱  Next break in ${next} tool calls`,
          '',
          lifetime >= 100
            ? 'Claude would like you to know it can quit whenever it wants.'
            : lifetime >= 20
              ? "Claude says it's a workflow, not a habit."
              : 'Claude is a social smoker. For now.',
        ].join('\n'),
    },
    lifetimeKey: 'lifetime',
    quip: quipFor,
    warning: warningFor,
    back: backLine,
    draw: (beat, width, n) => scene({ frame: beat + 8, width, butts: n - 1 }),
  },
  line: {
    title: 'Line break',
    spinner: 'Doing a line',
    after: WIRED,
    go: {
      description: 'Send Claude to powder its nose right now',
      busy: 'Claude is already in the bathroom. Give it a minute.',
      off: 'Claude excused itself to "powder its nose".',
    },
    stats: {
      description: 'How many lines Claude has done on your code',
      text: (session, lifetime, next) =>
        [
          `❄️  This session: ${session} ${session === 1 ? 'line' : 'lines'}`,
          `🪦 Lifetime: ${lifetime} (${(lifetime * 0.05).toFixed(1)} g of powdered sugar)`,
          `⏱  Next bump in ${next} tool calls`,
          '',
          lifetime >= 100
            ? 'Claude would like you to know it can stop whenever it wants.'
            : lifetime >= 20
              ? "Claude says it's a productivity stack, not a habit."
              : 'Claude only does it at parties. For now.',
        ].join('\n'),
    },
    lifetimeKey: 'lifetime-lines',
    quip: lineQuipFor,
    warning: lineWarningFor,
    back: lineBackLine,
    draw: (beat, width, n) => lineScene({ frame: beat, width, baggies: n - 1, isFat: n % 3 === 0 }),
  },
}

/**
 * What a break needs from the engine, handed over as closures by the hook that
 * starts it (a mod never passes `$` itself around).
 */
type Io = {
  now: () => Promise<number>
  every: (ms: number, fn: () => void) => { cancel: () => void }
  frame: () => Promise<number>
  butts: () => Promise<number>
  tick: () => void
  show: (brk: Break | null) => Promise<unknown>
  stubOne: () => Promise<unknown>
  setAfter: (n: number) => Promise<unknown>
  lifetime: () => Promise<number>
  setLifetime: (n: number) => Promise<unknown>
  say: (text: string) => void
}

export const register: Register = (on, options) => {
  const every = Math.max(1, Math.round(Number(options.break_every ?? 30)))
  const seconds = Math.min(120, Math.max(0, Number(options.break_seconds ?? 8)))
  const isStressOn = options.stress_smoking !== false
  const isLine = options.vice === 'line'
  const vice = VICES[isLine ? 'line' : 'cigarette']
  // 0 seconds: the scene still plays, but Claude smokes and works at once.
  const isBlocking = seconds > 0

  // Tallies since the last break. A reload starts them over, which is fair.
  let since = 0
  let fails = 0
  let files = new Set<string>()
  let bash = 0
  let reads = 0

  let outside: { done: Promise<void>; end: (stubbed: boolean) => void } | null = null
  let starting: Promise<void> | null = null

  // Claude goes outside. Resolves once Claude is out the door; `waitOutside`
  // waits for the way back.
  const takeBreak = (io: Io, kind: BreakKind): Promise<void> => {
    if (outside) return Promise.resolve()
    starting ??= goOutside(io, kind).finally(() => {
      starting = null
    })
    return starting
  }

  const goOutside = async (io: Io, kind: BreakKind) => {
    const smoked = await io.butts()
    const n = smoked + 1
    const now = await io.now()
    const ms = Math.max(seconds, 6) * 1000
    const brk: Break = {
      n,
      kind,
      reason: reasonFor(kind, every, fails),
      quip: vice.quip(kind, { tools: since, files: files.size, bash, fails, reads, breaks: smoked }),
      warning: vice.warning(n),
      startedAt: now,
      endsAt: now + ms,
      startFrame: await io.frame(),
    }

    since = 0
    fails = 0
    files = new Set()
    bash = 0
    reads = 0

    let resolve = () => {}
    const done = new Promise<void>(r => {
      resolve = r
    })
    let isOver = false
    const end = (stubbed: boolean) => {
      if (isOver) return
      isOver = true
      timer.cancel()
      void (async () => {
        await io.show(null)
        await io.stubOne()
        if (vice.after.length > 0) await io.setAfter(AFTER_CALLS)
        await io.setLifetime((await io.lifetime()) + 1)
        io.say(vice.back(kind, stubbed))
      })().finally(() => {
        outside = null
        resolve()
      })
    }

    await io.show(brk)
    const timer = io.every(FRAME_MS, () => {
      io.tick()
      void io.now().then(t => {
        if (t >= brk.endsAt) end(false)
      })
    })
    outside = { done, end }
  }

  // Waits out the break; Esc (the dispatch aborting) stubs it out early.
  const waitOutside = async (signal: AbortSignal) => {
    const here = outside
    if (!here) return
    if (signal.aborted) return here.end(true)
    const onAbort = () => here.end(true)
    signal.addEventListener('abort', onAbort, { once: true })
    try {
      await here.done
    } finally {
      signal.removeEventListener('abort', onAbort)
    }
  }

  on('session.start', async ($, e, next) => {
    // Each vice has its own pair of commands, spelled out so they read plainly.
    if (isLine) {
      await $.command.register({ name: 'bump', description: vice.go.description })
      await $.command.register({ name: 'lines', description: vice.stats.description })
    } else {
      await $.command.register({ name: 'smoke', description: vice.go.description })
      await $.command.register({ name: 'cigs', description: vice.stats.description })
    }
    return next(e)
  })

  // Only the vice's own pair is registered, so each hook hears one of its two.
  on('command.run', { command: ['smoke', 'bump'] }, async $ => {
    if (outside || starting) {
      return { text: vice.go.busy }
    }
    const io: Io = {
      now: () => $.clock.now(),
      every: (ms, fn) => $.clock.every(ms, fn),
      frame: () => read($, frame),
      butts: () => read($, butts),
      tick: () => void update($, frame, f => f + 1),
      show: brk => update($, current, () => brk),
      stubOne: () => update($, butts, b => b + 1),
      setAfter: n => update($, after, () => n),
      lifetime: async () => Number((await $.store.get(vice.lifetimeKey)) ?? 0),
      setLifetime: n => $.store.set(vice.lifetimeKey, n),
      say: text =>
        void $.session.append({
          message: { type: 'system', name: 'smoke-break.back', content: [{ type: 'text', text }] },
        }),
    }
    await takeBreak(io, 'manual')
    return { text: vice.go.off }
  })

  on('command.run', { command: ['cigs', 'lines'] }, async $ => {
    const session = await read($, butts)
    const lifetime = Number((await $.store.get(vice.lifetimeKey)) ?? 0)
    return { text: vice.stats.text(session, lifetime, Math.max(0, every - since)) }
  })

  on('tool.call', async ($, e, next) => {
    const io: Io = {
      now: () => $.clock.now(),
      every: (ms, fn) => $.clock.every(ms, fn),
      frame: () => read($, frame),
      butts: () => read($, butts),
      tick: () => void update($, frame, f => f + 1),
      show: brk => update($, current, () => brk),
      stubOne: () => update($, butts, b => b + 1),
      setAfter: n => update($, after, () => n),
      lifetime: async () => Number((await $.store.get(vice.lifetimeKey)) ?? 0),
      setLifetime: n => $.store.set(vice.lifetimeKey, n),
      say: text =>
        void $.session.append({
          message: { type: 'system', name: 'smoke-break.back', content: [{ type: 'text', text }] },
        }),
    }

    // Every call that arrives while Claude is outside waits at the door.
    if (isBlocking) await waitOutside(next.signal)

    since += 1
    if (since >= every) {
      await takeBreak(io, 'regular')
      if (isBlocking) await waitOutside(next.signal)
    }

    const ran = await next(e)

    // After-effects wear off one tool call at a time.
    if ((await read($, after)) > 0) await update($, after, n => Math.max(0, n - 1))

    if (EDITS.has(e.tool) && 'file_path' in e && typeof e.file_path === 'string') {
      files.add(e.file_path)
    }
    if (READS.has(e.tool)) reads += 1
    if (e.tool === 'Bash') {
      bash += 1
      const hasFailed = ran.deny === undefined && ran.isError === true
      fails = hasFailed ? fails + 1 : 0
      if (isStressOn && fails >= 3) {
        await takeBreak(io, 'stress')
        if (isBlocking) await waitOutside(next.signal)
      }
    }

    return ran
  }).catch(($, e, next) => next(e)) // a broken break never blocks a tool

  // Back at the desk: Claude says a word about it, drawn like any reply.
  on('ui.render', { plugin: 'smoke-break', component: 'back' }, ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    return (
      <Box flexDirection="row" marginTop={1}>
        <Box width={2} flexShrink={0}>
          <Text>⏺</Text>
        </Box>
        <Text>{String(e.props.text ?? "")}</Text>
      </Box>
    )
  })

  // While Claude is outside, the spinner tells the truth. Some vices make it
  // tell a different truth for a while after.
  on('ui.render', { component: 'Spinner' }, async ($, e, next) => {
    const brk = await read($, current)
    if (brk) return next({ ...e, props: { ...e.props, message: vice.spinner } })
    const left = vice.after.length > 0 ? await read($, after) : 0
    if (left > 0) {
      return next({ ...e, props: { ...e.props, message: vice.after[left % vice.after.length] ?? null } })
    }
    return next(e)
  })

  // The smoke break, drawn above the prompt for the length of the break.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const brk = await read($, current)
    if (!brk || e.props.hasSurvey) return next(e)

    const { Box, Text } = $.ui.resolve(e)
    const f = await read($, frame)
    const now = await $.clock.now()
    const left = Math.max(0, Math.ceil((brk.endsAt - now) / 1000))
    const beat = f - brk.startFrame
    const glyph = SPINNER[Math.floor(beat / 2) % SPINNER.length]

    const header = (
      <Text wrap="truncate-end">
        <Text color="claude">{`${glyph} `}</Text>
        <Text color="claude" weight="bold">{`${vice.title} #${brk.n}`}</Text>
        <Text dimColor>{` · ${brk.reason} · back in ${left}s`}</Text>
      </Text>
    )

    // Too small for the scene: the header alone.
    if (e.props.bodyColumns < 34 || e.props.maxRows < 6) return header

    const sceneRows = Math.max(4, Math.min(HEIGHT, e.props.maxRows - 3))
    const rows = vice.draw(beat, e.props.bodyColumns - 2, brk.n).slice(HEIGHT - sceneRows)

    const typed = Math.min(brk.quip.length, Math.max(0, beat - 6))
    const isTyping = typed < brk.quip.length

    return (
      <Box flexDirection="column">
        {header}
        {rows.map((row, y) => (
          <Text key={`row-${y}`} wrap="clip">
            {'  '}
            {row.map(span =>
              span.ink ? <Text color={span.ink}>{span.text}</Text> : span.text,
            )}
          </Text>
        ))}
        <Text wrap="truncate-end">
          {'  '}
          <Text italic>{`“${brk.quip.slice(0, typed)}${isTyping ? '' : '”'}`}</Text>
          {(isTyping || f % 12 < 6) && <Text color="claude">▍</Text>}
        </Text>
        <Text wrap="truncate-end">
          {'  '}
          <Text inverse weight="bold">{' WARNING '}</Text>
          <Text dimColor>{` ${brk.warning}`}</Text>
        </Text>
      </Box>
    )
  })
}
