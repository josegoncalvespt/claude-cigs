export type BreakKind = 'regular' | 'stress' | 'manual'

export type Break = {
  /** Which cigarette of the session this is, from 1. */
  n: number
  kind: BreakKind
  reason: string
  quip: string
  warning: string
  startedAt: number
  endsAt: number
  /** The frame the break started on, so each break opens on the same beat. */
  startFrame: number
}

declare module 'claude-code' {
  interface PluginState {
    'smoke-break': {
      current: Shaped<Break | null>
      frame: number
      butts: number
      /** Tool calls left before a vice's after-effects wear off. */
      after: number
    }
  }
}
