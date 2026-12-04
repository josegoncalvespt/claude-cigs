import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

import { WIRED } from './line-copy'

const BAND = {
  plugin: 'smoke-break',
  component: 'AbovePrompt',
  requestId: 'above-prompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: true,
    maxRows: 24,
    bodyColumns: 80,
    scroll: { offset: 0, bodyRows: 24 },
    view: {},
  },
} as const

const engine = (on: On) => {
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('tool.call', () => ({ result: {} }))
}

test(
  'Claude steps out after the set number of tool calls, and the work waits',
  { options: { break_every: 2, break_seconds: 8 } },
  async ($, on) => {
    const clock = mock.clock(on)
    mock.store(on)
    const session = mock.session(on)
    engine(on)
    await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

    await $.tool.call({ tool: 'Bash', command: 'ls' })
    let isBack = false
    const second = $.tool.call({ tool: 'Bash', command: 'npm test' }).then(() => {
      isBack = true
    })
    await clock.settle()

    const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
    expect((await ui.find({ type: 'Text', text: /Smoke break/ }))?.text).toContain('Smoke break #1')
    expect(await ui.find({ type: 'Text', text: /WARNING/ })).toBeTruthy()
    expect(isBack).toBe(false)

    await clock.advance(4000)
    expect(isBack).toBe(false)

    await clock.advance(5000)
    await second
    expect(isBack).toBe(true)
    expect(await ui.find({ type: 'Text', text: /Smoke break/ })).toBeFalsy()
    await ui.unmount()

    // Back at the desk, Claude says a word about it.
    const back = session.appended().filter(row => row.message.name === 'smoke-break.back')
    expect(back.length).toBe(1)
    expect(back[0]?.message.type).toBe('system')
  },
)

test('a narrow terminal gets the header line alone', { options: { break_every: 1 } }, async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on)
  engine(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  const call = $.tool.call({ tool: 'Read', file_path: '/a' })
  await clock.settle()

  const ui = await $.ui.mount({ ...BAND, props: { ...BAND.props, bodyColumns: 30 }, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /Smoke break/ }))?.text).toContain('back in')
  expect(await ui.find({ type: 'Text', text: /WARNING/ })).toBeFalsy()
  await ui.unmount()

  await clock.advance(9000)
  await call
})

test('/cigs counts what was smoked, across sessions', { options: { break_every: 1 } }, async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on, { lifetime: 41 })
  engine(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  const call = $.tool.call({ tool: 'Read', file_path: '/a' })
  await clock.settle()
  await clock.advance(9000)
  await call

  const ran = await $.command.run({
    command: 'cigs',
    args: '',
    origin: { kind: 'composer' },
    presentation: { isFullscreen: false, columns: 80 },
  })
  expect(ran.text).toContain('This session: 1 cigarette')
  expect(ran.text).toContain('Lifetime: 42 (2.1 packs)')
})

// The other vice.

const SPIN = {
  plugin: 'smoke-break',
  component: 'Spinner',
  requestId: 'spinner',
  props: { word: 'Sauteing', message: null, suffix: '…', mode: 'tool-use' },
  surface: 'terminal',
} as const

// The engine's own spinner, drawing whatever message it is handed.
const spinnerEngine = (on: On) =>
  on('ui.render', { component: 'Spinner' }, ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>{e.props.message ?? e.props.word}</Text>
  })

const RUN = { args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } } as const

test(
  'line mode: /bump sends Claude for a line, and it comes back wired for a while',
  { options: { vice: 'line', break_every: 50 } },
  async ($, on) => {
    const clock = mock.clock(on)
    mock.store(on)
    engine(on)
    spinnerEngine(on)
    await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

    const spinner = async () => {
      const ui = await $.ui.mount(SPIN)
      const text = (await ui.find({ type: 'Text' }))?.text
      await ui.unmount()
      return text
    }

    const ran = await $.command.run({ command: 'bump', ...RUN })
    expect(ran.text).toContain('powder its nose')
    await clock.settle()

    const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
    expect((await ui.find({ type: 'Text', text: /Line break/ }))?.text).toContain('Line break #1')
    await ui.unmount()
    expect(await spinner()).toBe('Doing a line')

    await clock.advance(9000)
    await clock.settle()
    expect(WIRED).toContain(await spinner())

    for (let i = 0; i < 12; i++) await $.tool.call({ tool: 'Read', file_path: `/f${i}` })
    expect(await spinner()).toBe('Sauteing')
  },
)

test('line mode: /lines keeps its own lifetime count', { options: { vice: 'line', break_every: 1 } }, async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on, { lifetime: 41, 'lifetime-lines': 9 })
  engine(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  const call = $.tool.call({ tool: 'Read', file_path: '/a' })
  await clock.settle()
  await clock.advance(9000)
  await call

  const ran = await $.command.run({ command: 'lines', ...RUN })
  expect(ran.text).toContain('This session: 1 line')
  expect(ran.text).toContain('Lifetime: 10 (0.5 g of powdered sugar)')
})

test('cigarettes have no after-effects on the spinner', { options: { break_every: 50 } }, async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on)
  engine(on)
  spinnerEngine(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  await $.command.run({ command: 'smoke', ...RUN })
  await clock.settle()
  await clock.advance(9000)
  await clock.settle()

  const ui = await $.ui.mount(SPIN)
  expect((await ui.find({ type: 'Text' }))?.text).toBe('Sauteing')
  await ui.unmount()
})
