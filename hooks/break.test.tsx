import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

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
