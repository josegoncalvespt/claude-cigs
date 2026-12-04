// The other vice: a line on the coffee table instead of a cigarette by the
// fire exit. Same rules as the smoke break: no backgrounds, only the theme's
// own colors, and a pure function of the frame number.
//
// The powder is powdered sugar. Claude doesn't know that.

import type { Ink, Row, Span } from './scene'

/** The smoke break's height, so the band keeps its size whatever the vice. */
const HEIGHT = 7

// Small deterministic hash, so particles wobble the same way every replay.
function hash(n: number): number {
  let x = (n | 0) ^ 0x9e3779b9
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b)
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35)
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296
}

type Cell = { ch: string; ink?: Ink }

export const LINE_CYCLE = 44 // frames per line: chop, lean, snort, snap, wired
const CYCLE = LINE_CYCLE

export type LinePose = 'chop' | 'lean' | 'snort' | 'snap' | 'wired'

const CHOP_END = 10
const LEAN_END = 12
const SNORT_END = 22
const SNAP_END = 28

export function linePoseAt(frame: number): LinePose {
  const t = frame % CYCLE
  if (t < CHOP_END) return 'chop'
  if (t < LEAN_END) return 'lean'
  if (t < SNORT_END) return 'snort'
  if (t < SNAP_END) return 'snap'
  return 'wired'
}

export type LineSceneInput = {
  frame: number
  width: number
  /** Empty baggies on the floor: one per break taken this session. */
  baggies: number
  /** Every third break is a fat one. Showing off. */
  isFat?: boolean
}

export function lineScene({ frame, width, baggies, isFat = false }: LineSceneInput): Row[] {
  const W = Math.max(30, Math.min(width, 60))
  const H = HEIGHT
  const GROUND = H - 1
  const grid: Cell[][] = Array.from({ length: H }, () =>
    Array.from({ length: W }, () => ({ ch: ' ' })),
  )

  const solid = new Set<number>()
  const put = (x: number, y: number, cell: Cell, isSolid = false) => {
    if (y < 0 || y >= H || x < 0 || x >= W) return
    grid[y]![x] = cell
    if (isSolid) solid.add(y * W + x)
  }
  const text = (x: number, y: number, s: string, ink: Ink, isSolid = true) => {
    ;[...s].forEach((ch, i) => {
      if (ch !== ' ') put(x + i, y, { ch, ink }, isSolid)
    })
  }

  const pose = linePoseAt(frame)
  const t = frame % CYCLE

  // The floor: a quiet rule, with the session's empty baggies on it.
  for (let x = 0; x < W; x++) put(x, GROUND, { ch: '─', ink: 'subtle' })
  for (let i = 0; i < Math.min(baggies, 12); i++) {
    const x = 12 + Math.floor(hash(i * 31 + 3) * (W - 14))
    put(x, GROUND, { ch: hash(i * 17) < 0.5 ? '▫' : '▱', ink: 'inactive' })
  }

  // The coffee table, the line on it, and the stash at the far end.
  const CX = 2
  const TABLE_Y = GROUND - 1
  const LINE_Y = TABLE_Y - 1
  const TX0 = CX + 12
  const TX1 = TX0 + 13
  const LX0 = TX0 + 2
  const LEN = isFat ? 8 : 6
  const LX1 = LX0 + LEN - 1
  const dust = isFat ? '▄' : '▂'

  // Where the line has got to: chopped out, then hoovered up.
  const chopped = pose === 'chop' ? Math.min(LEN, Math.floor(((t + 1) / CHOP_END) * (LEN + 1))) : LEN
  const snortP = pose === 'snort' ? (t - LEAN_END) / (SNORT_END - LEAN_END - 1) : pose === 'lean' ? 0 : 1
  const START_X = CX
  const END_X = LX1 + 1 - 11 // bill tip just past the end of the line
  const isGone = pose === 'snap' || pose === 'wired'

  // The snorter: Clawd, drawn the way Claude Code draws it, eyes notched out
  // of the body. Leans in over the table, slides along the line, snaps back.
  let x = CX
  let top = GROUND - 3
  let isKneeling = false
  if (pose === 'lean' || pose === 'snort') {
    isKneeling = true
    top = GROUND - 2
    x = Math.round(START_X + (END_X - START_X) * snortP)
  } else if (pose === 'snap') {
    const k = t - SNORT_END
    const HOPS = [-1, -2, -2, -1, -1, 0]
    const XS = [1, 0.8, 0.55, 0.3, 0.1, 0]
    top = GROUND - 3 + HOPS[k]!
    x = Math.round(START_X + (END_X - START_X) * XS[k]!)
  } else if (pose === 'wired') {
    // Vibrating. Can't stop. Won't stop.
    x = CX + (frame % 2)
    if (hash(frame * 7) < 0.12) top -= 1
  }

  const isBlink = pose === 'chop' && (frame % 37 === 0 || frame % 37 === 1)
  const isFocused = pose === 'lean' || pose === 'snort'
  const isWide = pose === 'snap' || (pose === 'wired' && !(hash(frame * 11) < 0.15))
  const eye = isBlink || isFocused ? '▀' : isWide ? '▌' : '▛'
  const isUp = isKneeling

  text(x, top, ` ▐${eye}███${eye}█${isUp ? '▄' : ''}`, 'claude')
  text(x, top + 1, `▝▜██████${isUp ? '▘' : '▀'}`, 'claude')
  if (!isKneeling) text(x, top + 2, ' ▝▝   ▝▝ ', 'claude')

  // The rolled-up bill: at the nose while snorting, otherwise at the side.
  const billY = isUp ? top : top + 1
  text(x + 9, billY, '══', 'success')
  const tip = x + 11

  // The table goes in front of Clawd, so leaning in hides its legs behind it.
  for (let tx = TX0; tx <= TX1; tx++) {
    put(tx, TABLE_Y, { ch: tx === TX0 ? '▛' : tx === TX1 ? '▜' : '▀', ink: 'inactive' }, true)
  }
  text(TX1 - 2, LINE_Y, '▗▖', 'text')

  if (!isGone) {
    for (let lx = LX0; lx <= LX1; lx++) {
      const i = lx - LX0
      if (i >= chopped) continue
      if (pose === 'snort' && lx < tip) continue
      put(lx, LINE_Y, { ch: dust, ink: 'text' }, true)
    }
  }

  // The card, chopping it out of the stash.
  if (pose === 'chop') {
    const front = LX0 + Math.max(0, chopped - 1)
    const cx = t % 2 === 0 ? front + 1 : Math.max(LX0, front - 1)
    put(cx, LINE_Y, { ch: '▭', ink: 'warning' }, true)
  }

  // Particles: every one a pure function of when it was born.
  const spark = (px: number, py: number, age: number, life: number, chars: string[], inks: Ink[]) => {
    const rx = Math.round(px)
    const ry = Math.round(py)
    if (ry < 0 || ry >= TABLE_Y || rx < 0 || rx >= W || solid.has(ry * W + rx)) return
    const k = Math.min(chars.length - 1, Math.floor((age / life) * chars.length))
    const ink = inks[Math.min(inks.length - 1, Math.floor((age / life) * inks.length))]!
    put(rx, ry, { ch: chars[k]!, ink })
  }

  // A little puff off the line as it goes up the bill.
  if (pose === 'snort' && tip <= LX1 + 1) {
    for (let j = 0; j < 2; j++) {
      if (hash(frame * 13 + j) < 0.55) {
        spark(tip + j, LINE_Y - 1 - (j & 1), 0, 1, [j ? '˙' : '·'], ['text'])
      }
    }
  }

  for (let born = Math.max(0, frame - 30); born <= frame; born++) {
    const age = frame - born
    const bornT = born % CYCLE

    // The hit: a burst of sparkles off the head as it snaps back.
    if (bornT === SNORT_END && age < 16) {
      const n = isFat ? 12 : 8
      for (let j = 0; j < n; j++) {
        const a = (j / n) * Math.PI * 2 + hash(born * 3 + j) * 0.6
        const v = 0.7 + hash(born * 5 + j) * 0.5
        const ox = END_X + 4
        const oy = GROUND - 4
        spark(
          ox + Math.cos(a) * v * age * 1.3,
          oy + Math.sin(a) * v * age * 0.55,
          age,
          16,
          ['✦', '✧', '✧', '*', '·'],
          ['warning', 'text', 'inactive', 'subtle'],
        )
      }
    }

    // Wired: stray sparkles popping off the head.
    if (linePoseAt(born) === 'wired' && hash(born * 19) < 0.25 && age < 8) {
      const s = hash(born * 23)
      const ox = CX + 1 + Math.floor(s * 9)
      spark(ox + (s - 0.5) * age, GROUND - 4 - age * 0.3, age, 8, ['✧', '*', '·'], ['warning', 'inactive', 'subtle'])
    }
  }

  // *sniff*
  if (pose === 'wired' && t >= SNAP_END + 2 && t < SNAP_END + 9) {
    text(CX + 11, GROUND - 4, '*sniff*', 'inactive', false)
  }

  // Runs of one ink.
  return grid.map(row => {
    const spans: Span[] = []
    for (const cell of row) {
      const last = spans[spans.length - 1]
      if (last && last.ink === cell.ink) last.text += cell.ch
      else spans.push({ text: cell.ch, ink: cell.ink })
    }
    return spans
  })
}
