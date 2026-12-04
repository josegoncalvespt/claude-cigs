import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Break, BreakKind } from '../types'
import { backLine, quipFor, reasonFor, warningFor } from './copy'
import { FRAME_MS, HEIGHT, scene } from './scene'

const current = atom({ plugin: 'smoke-break', key: 'current' } as const, null, {
  shape: 'break-1',
})
const frame = atom({ plugin: 'smoke-break', key: 'frame' } as const, 0)
const butts = atom({ plugin: 'smoke-break', key: 'butts' } as const, 0)

const LIFETIME = 'lifetime'
const EDITS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit'])
const READS = new Set(['Read', 'Grep', 'Glob'])

const ORANGE = '#d97757'
const CREAM = '#f1e4d6'
const DIM = '#8b8b96'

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
  lifetime: () => Promise<number>
  setLifetime: (n: number) => Promise<unknown>
  toast: (text: string) => void
  status: (text: string) => void
}

export const register: Register = (on, options) => {
  const every = Math.max(1, Math.round(Number(options.break_every ?? 30)))
  const seconds = Math.min(120, Math.max(0, Number(options.break_seconds ?? 8)))
  const isStressOn = options.stress_smoking !== false
  // 0 seconds: the alley still plays, but Claude smokes and works at once.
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
      quip: quipFor(kind, { tools: since, files: files.size, bash, fails, reads, breaks: smoked }),
      warning: warningFor(n),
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
        await io.setLifetime((await io.lifetime()) + 1)
        io.toast(backLine(stubbed))
        io.status(`🚬 ×${n} this session`)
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
    await $.command.register({
      name: 'smoke',
      description: 'Send Claude out for a cigarette right now',
    })
    await $.command.register({
      name: 'cigs',
      description: 'How many cigarettes Claude has smoked on your code',
    })
    return next(e)
  })

  on('command.run', { command: 'smoke' }, async $ => {
    if (outside || starting) {
      return { text: 'Claude is already outside. Let it have this.' }
    }
    const io: Io = {
      now: () => $.clock.now(),
      every: (ms, fn) => $.clock.every(ms, fn),
      frame: () => read($, frame),
      butts: () => read($, butts),
      tick: () => void update($, frame, f => f + 1),
      show: brk => update($, current, () => brk),
      stubOne: () => update($, butts, b => b + 1),
      lifetime: async () => Number((await $.store.get(LIFETIME)) ?? 0),
      setLifetime: n => $.store.set(LIFETIME, n),
      toast: text => $.ui.toast(text),
      status: text => $.ui.status(text),
    }
    await takeBreak(io, 'manual')
    return { text: 'Claude grabbed a lighter and headed for the fire exit.' }
  })

  on('command.run', { command: 'cigs' }, async $ => {
    const session = await read($, butts)
    const lifetime = Number((await $.store.get(LIFETIME)) ?? 0)
    const packs = (lifetime / 20).toFixed(1)
    const verdict =
      lifetime >= 100
        ? 'Claude would like you to know it can quit whenever it wants.'
        : lifetime >= 20
          ? "Claude says it's a workflow, not a habit."
          : 'Claude is a social smoker. For now.'
    return {
      text: [
        `🚬 This session: ${session} ${session === 1 ? 'cigarette' : 'cigarettes'}`,
        `🪦 Lifetime: ${lifetime} (${packs} packs)`,
        `⏱  Next break in ${Math.max(0, every - since)} tool calls`,
        '',
        verdict,
      ].join('\n'),
    }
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
      lifetime: async () => Number((await $.store.get(LIFETIME)) ?? 0),
      setLifetime: n => $.store.set(LIFETIME, n),
      toast: text => $.ui.toast(text),
      status: text => $.ui.status(text),
    }

    // Every call that arrives while Claude is outside waits at the door.
    if (isBlocking) await waitOutside(next.signal)

    since += 1
    if (since >= every) {
      await takeBreak(io, 'regular')
      if (isBlocking) await waitOutside(next.signal)
    }

    const ran = await next(e)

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

  // While Claude is outside, the spinner tells the truth.
  on('ui.render', { component: 'Spinner' }, async ($, e, next) => {
    const brk = await read($, current)
    if (!brk) return next(e)
    return next({ ...e, props: { ...e.props, message: 'Smoking a cigarette' } })
  })

  // The back alley, drawn above the prompt for the length of the break.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const brk = await read($, current)
    if (!brk || e.props.hasSurvey) return next(e)

    const { Box, Text } = $.ui.resolve(e)
    const f = await read($, frame)
    const now = await $.clock.now()
    const columns = e.props.bodyColumns
    const left = Math.max(0, Math.ceil((brk.endsAt - now) / 1000))
    const total = Math.max(1, brk.endsAt - brk.startedAt)
    const done = Math.min(1, Math.max(0, (now - brk.startedAt) / total))

    // Too narrow for the alley: one honest line.
    if (columns < 40 || e.props.maxRows < 8) {
      return (
        <Text>
          <Text color={ORANGE} weight="bold">
            🚬 Claude is on a smoke break
          </Text>
          <Text color={DIM}>{` · back in ${left}s`}</Text>
        </Text>
      )
    }

    const width = Math.min(columns, 72)
    const sceneRows = Math.max(4, Math.min(HEIGHT, e.props.maxRows - 4))
    const beat = f - brk.startFrame
    const rows = scene({ frame: beat + 8, width, butts: brk.n - 1 }).slice(HEIGHT - sceneRows)

    const typed = Math.min(brk.quip.length, Math.max(0, beat - 6))
    const isTyping = typed < brk.quip.length
    const cursor = isTyping || f % 10 < 5 ? '▌' : ' '

    const barWidth = Math.max(10, Math.min(28, width - 34))
    const filled = Math.round(done * barWidth)

    return (
      <Box flexDirection="column">
        <Text wrap="truncate-end">
          <Text backgroundColor={ORANGE} color="#1a1210" weight="bold">
            {' CLAUDE CIGS '}
          </Text>
          <Text color={CREAM} weight="bold">
            {`  smoke break #${brk.n}`}
          </Text>
          <Text color={DIM}>{` · ${brk.reason}`}</Text>
        </Text>
        {rows.map((row, y) => (
          <Text key={`row-${y}`} wrap="clip">
            {row.map(span => (
              <Text
                color={span.fg}
                backgroundColor={span.bg}
                weight={span.bold ? 'bold' : undefined}
              >
                {span.text}
              </Text>
            ))}
          </Text>
        ))}
        <Text wrap="truncate-end">
          <Text color={CREAM} italic>
            {`“${brk.quip.slice(0, typed)}${isTyping ? '' : '”'}`}
          </Text>
          <Text color={ORANGE}>{cursor}</Text>
        </Text>
        <Text wrap="truncate-end">
          <Text backgroundColor="#f5f3ee" color="#000000" weight="bold">
            {' WARNING: '}
          </Text>
          <Text backgroundColor="#f5f3ee" color="#000000">
            {`${brk.warning} `}
          </Text>
        </Text>
        <Text wrap="truncate-end">
          <Text color={DIM}>back in </Text>
          <Text color={CREAM} weight="bold">{`${left}s`}</Text>
          <Text color={DIM}>{'  '}</Text>
          <Text color={ORANGE}>{'━'.repeat(filled)}</Text>
          <Text color="#3a3a44">{'━'.repeat(barWidth - filled)}</Text>
          {brk.kind !== 'manual' && isBlocking && (
            <Text color={DIM}>{'  esc stubs it out'}</Text>
          )}
        </Text>
      </Box>
    )
  })
}
