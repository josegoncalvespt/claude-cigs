// The smoke break, drawn the way Claude Code draws itself: no backgrounds,
// only the theme's own colors, so it sits in any terminal like it belongs.
// A pure function of the frame number: the same frame always draws the same.

export type Ink = 'claude' | 'text' | 'inactive' | 'subtle' | 'warning' | 'error'
export type Span = { text: string; ink?: Ink }
export type Row = Span[]

type Cell = { ch: string; ink?: Ink }

export const FRAME_MS = 90
export const HEIGHT = 7
const CYCLE = 44 // frames per drag: rest, raise, inhale, lower, exhale

export type Pose = 'rest' | 'raise' | 'inhale' | 'lower' | 'exhale'

export function poseAt(frame: number): Pose {
  const t = frame % CYCLE
  if (t < 12) return 'rest'
  if (t < 15) return 'raise'
  if (t < 25) return 'inhale'
  if (t < 28) return 'lower'
  return 'exhale'
}

// Small deterministic hash, so particles wobble the same way every replay.
function hash(n: number): number {
  let x = (n | 0) ^ 0x9e3779b9
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b)
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35)
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296
}

export type SceneInput = {
  frame: number
  width: number
  /** Butts on the ground: one per break taken this session. */
  butts: number
}

export function scene({ frame, width, butts }: SceneInput): Row[] {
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
  const text = (x: number, y: number, s: string, ink: Ink) => {
    ;[...s].forEach((ch, i) => put(x + i, y, { ch, ink }, true))
  }

  // The ground: a quiet rule, with the session's butts on it.
  for (let x = 0; x < W; x++) put(x, GROUND, { ch: '─', ink: 'subtle' })
  for (let i = 0; i < Math.min(butts, 12); i++) {
    const x = 14 + Math.floor(hash(i * 31 + 3) * (W - 16))
    put(x, GROUND, { ch: hash(i * 17) < 0.5 ? '╾' : '╼', ink: 'inactive' })
  }

  // The smoker: block art in the theme's Claude color, eyes cut out of it.
  const pose = poseAt(frame)
  const t = frame % CYCLE
  const CX = 2
  const TOP = GROUND - 4
  const isBlink = frame % 57 === 0 || frame % 57 === 1
  const isBlissed = pose === 'exhale' && t < 36
  const eye = isBlink || isBlissed ? '▄' : ' '
  const isUp = pose === 'raise' || pose === 'inhale' || pose === 'lower'

  text(CX, TOP, '▗█████▖', 'claude')
  text(CX, TOP + 1, `██${eye}█${eye}██`, 'claude')
  // Cheeks in on the drag; an O on the way out.
  const mouth = pose === 'inhale' ? '▀' : pose === 'exhale' && t < 33 ? ' ' : '█'
  text(CX, TOP + 2, `███${mouth}███`, 'claude')
  text(CX, TOP + 3, ' ▀   ▀ ', 'claude')

  const ember: Ink =
    pose === 'inhale' ? (t % 2 === 0 ? 'warning' : 'error') : hash(frame * 3) < 0.2 ? 'warning' : 'error'

  if (isUp) {
    put(CX + 7, TOP + 1, { ch: '▀', ink: 'claude' }, true)
    text(CX + 8, TOP + 1, '━━', 'text')
    put(CX + 10, TOP + 1, { ch: pose === 'inhale' ? '●' : '•', ink: ember }, true)
  } else {
    put(CX + 7, TOP + 2, { ch: '▄', ink: 'claude' }, true)
    text(CX + 8, TOP + 2, '━━', 'text')
    put(CX + 10, TOP + 2, { ch: '•', ink: ember }, true)
  }
  const lips = { x: CX + 7, y: TOP + 1 }

  // Smoke: every particle a pure function of when it was born; it thins and
  // fades from the text color to the subtle one as it rises.
  const puff = (x: number, y: number, age: number, life: number, chars: string[]) => {
    const rx = Math.round(x)
    const ry = Math.round(y)
    if (ry < 0 || ry >= GROUND || rx < 0 || rx >= W || solid.has(ry * W + rx)) return
    const k = Math.min(chars.length - 1, Math.floor((age / life) * chars.length))
    const ink: Ink = age < life * 0.3 ? 'text' : age < life * 0.65 ? 'inactive' : 'subtle'
    put(rx, ry, { ch: chars[k]!, ink })
  }

  for (let born = Math.max(0, frame - 70); born <= frame; born++) {
    const age = frame - born
    const bornPose = poseAt(born)
    const bornT = born % CYCLE
    const seed = hash(born)

    // A thin wisp off the ember.
    if (bornPose !== 'inhale' && born % 3 === 0 && age < 26) {
      const up = bornPose === 'raise' || bornPose === 'lower'
      const ox = CX + 10
      const oy = up ? TOP + 1 : TOP + 2
      const x = ox + age * 0.1 + Math.sin(age * 0.35 + seed * 6.28) * (0.3 + age * 0.05)
      const y = oy - 1 - age * 0.2
      puff(x, y, age, 26, ['·', '·', '˙', '˙'])
    }

    // The exhale: a plume that rolls up and away to the right.
    if (bornPose === 'exhale' && bornT < 34 && age < 44) {
      for (let j = 0; j < 2; j++) {
        const s = hash(born * 5 + j)
        const x = lips.x + 1 + age * (0.42 + s * 0.14) + Math.sin(age * 0.22 + s * 6) * 0.9
        const y = lips.y - age * (0.08 + s * 0.05) - j * 0.6
        puff(x, y, age, 44, ['∘', '○', '○', '◦', '·', '·'])
      }
    }
  }

  // Every third drag, a smoke ring. Showing off.
  const ringBorn = frame - (frame % (CYCLE * 3)) + 30
  const ringAge = frame - ringBorn
  if (ringAge >= 0 && ringAge < 34) {
    puff(lips.x + 2 + ringAge * 0.6, lips.y - 0.5 - ringAge * 0.1, ringAge, 34, ['o', 'O', 'O', '◯', '○'])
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
