// The back alley. A pure function of the frame number: no engine, no state,
// so the same frame always draws the same picture (and previews in plain Node).

export type Span = { text: string; fg?: string; bg?: string; bold?: boolean }
export type Row = Span[]

type Cell = { ch: string; fg?: string; bg?: string; bold?: boolean }

export const FRAME_MS = 90
const CYCLE = 44 // frames per drag: rest, raise, inhale, lower, exhale

const C = {
  sky: '#0b0d17',
  skyLow: '#0e101c',
  star: '#5d6180',
  starHot: '#c9cde8',
  moon: '#f3e6b5',
  wall: '#3d1f1a',
  mortar: '#2b1512',
  wallLit: '#4a2620',
  door: '#1f232b',
  doorEdge: '#2e333d',
  handle: '#9aa1ad',
  exitBg: '#06210f',
  exit: '#3dff86',
  exitDim: '#1a6b3a',
  ground: '#15161c',
  curb: '#2b2d36',
  body: '#d97757',
  eye: '#1a1210',
  cig: '#efe9dc',
  filter: '#d9a066',
  ember: '#ff6a1f',
  emberHot: '#ffd36b',
  emberLow: '#a8361a',
  bin: '#2c3038',
  binLid: '#3f4550',
  butt: '#bdb6a6',
}

const SMOKE = ['#f2f2f2', '#d4d4d8', '#a9a9b2', '#7c7c87', '#55555f', '#3a3a44']

// Small deterministic hash, so particles wobble the same way every replay.
function hash(n: number): number {
  let x = (n | 0) ^ 0x9e3779b9
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b)
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35)
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296
}

export type Pose = 'rest' | 'raise' | 'inhale' | 'lower' | 'exhale'

export function poseAt(frame: number): Pose {
  const t = frame % CYCLE
  if (t < 12) return 'rest'
  if (t < 15) return 'raise'
  if (t < 25) return 'inhale'
  if (t < 28) return 'lower'
  return 'exhale'
}

export type SceneInput = {
  frame: number
  width: number
  /** Butts on the ground: one per break taken this session. */
  butts: number
}

export const HEIGHT = 12

export function scene({ frame, width, butts }: SceneInput): Row[] {
  const W = Math.max(40, Math.min(width, 72))
  const H = HEIGHT
  const grid: Cell[][] = []

  const WALL_TOP = 4
  const GROUND = H - 1

  // Sky, wall, ground.
  for (let y = 0; y < H; y++) {
    const row: Cell[] = []
    for (let x = 0; x < W; x++) {
      if (y < WALL_TOP - 1) {
        row.push({ ch: ' ', bg: y < 2 ? C.sky : C.skyLow })
      } else if (y === WALL_TOP - 1) {
        row.push({ ch: '▄', fg: C.wall, bg: C.skyLow })
      } else if (y < GROUND) {
        // Bricks two rows tall: a mortar course, then a row of joints.
        const course = Math.floor((y - WALL_TOP) / 2)
        const isCourse = (y - WALL_TOP) % 2 === 1
        const isJoint = (x + (course % 2) * 4) % 8 === 0
        row.push(
          isCourse
            ? { ch: '▁', fg: C.mortar, bg: C.wall }
            : { ch: isJoint ? '▏' : ' ', fg: C.mortar, bg: C.wall },
        )
      } else {
        row.push({ ch: '▔', fg: C.curb, bg: C.ground })
      }
    }
    grid.push(row)
  }

  // Cells smoke drifts behind: the smoker, the sign, the bin.
  const solid = new Set<number>()
  let isSolid = false
  const put = (x: number, y: number, cell: Cell) => {
    if (y < 0 || y >= H || x < 0 || x >= W) return
    const line = grid[y]!
    line[x] = { ...cell, bg: cell.bg ?? line[x]!.bg }
    if (isSolid) solid.add(y * W + x)
  }
  const text = (x: number, y: number, s: string, fg: string, bg?: string, bold?: boolean) => {
    ;[...s].forEach((ch, i) => put(x + i, y, { ch, fg, bg, bold }))
  }

  // Stars that twinkle on their own schedule.
  for (let i = 0; i < Math.floor(W / 5); i++) {
    const x = Math.floor(hash(i * 7 + 1) * W)
    const y = Math.floor(hash(i * 13 + 5) * 3)
    const phase = Math.floor((frame + hash(i) * 40) / 9) % 5
    const ch = phase === 0 ? '✦' : phase === 1 ? '·' : '⋅'
    put(x, y, { ch, fg: phase === 0 ? C.starHot : C.star })
  }

  // The moon, and the light it throws on the top course of bricks.
  put(W - 6, 1, { ch: '●', fg: C.moon })
  for (let x = 0; x < W; x++) {
    const line = grid[WALL_TOP]!
    line[x] = { ...line[x]!, bg: C.wallLit }
  }

  // The fire door and its EXIT sign, which flickers like every EXIT sign.
  const DOOR_X = 3
  const DOOR_W = 9
  for (let y = WALL_TOP + 2; y < GROUND; y++) {
    for (let x = DOOR_X; x < DOOR_X + DOOR_W; x++) {
      const isEdge = x === DOOR_X || x === DOOR_X + DOOR_W - 1
      put(x, y, { ch: isEdge ? '▕' : ' ', fg: C.doorEdge, bg: C.door })
    }
  }
  for (let x = DOOR_X; x < DOOR_X + DOOR_W; x++) {
    put(x, WALL_TOP + 1, { ch: '▄', fg: C.door, bg: C.wall })
  }
  put(DOOR_X + DOOR_W - 3, WALL_TOP + 4, { ch: '▪', fg: C.handle, bg: C.door })
  text(DOOR_X + 1, WALL_TOP + 4, '▁▁', C.doorEdge, C.door)
  const flicker = hash(Math.floor(frame / 3)) < 0.06
  isSolid = true
  text(
    DOOR_X + 2,
    WALL_TOP,
    ' EXIT ',
    flicker ? C.exitDim : C.exit,
    C.exitBg,
    true,
  )
  isSolid = false

  // The bin, with a lid that has seen things.
  const BIN_X = W - 13
  text(BIN_X, GROUND - 3, '▁▄▄▄▄▁', C.binLid)
  for (let y = GROUND - 2; y < GROUND; y++) {
    text(BIN_X, y, '▕║║║║▏', C.binLid, C.bin)
  }

  // Butts on the ground: the session's receipts.
  for (let i = 0; i < Math.min(butts, 14); i++) {
    const x = 15 + Math.floor(hash(i * 31 + 3) * (W - 31))
    put(x, GROUND, { ch: hash(i * 17) < 0.5 ? '╾' : '╼', fg: C.butt, bg: C.ground })
  }

  // The smoker.
  const pose = poseAt(frame)
  const t = frame % CYCLE
  const CX = 16
  const TOP = GROUND - 4
  const blink = frame % 57 === 0 || frame % 57 === 1
  const isBlissed = pose === 'exhale' && t < 36
  const eye = blink || isBlissed ? '‿' : '●'

  isSolid = true
  text(CX, TOP, '▗▄▄▄▄▄▖', C.body)
  for (let x = 0; x < 7; x++) {
    put(CX + x, TOP + 1, { ch: ' ', bg: C.body })
    put(CX + x, TOP + 2, { ch: ' ', bg: C.body })
  }
  put(CX + 2, TOP + 1, { ch: eye, fg: C.eye, bg: C.body })
  put(CX + 5, TOP + 1, { ch: eye, fg: C.eye, bg: C.body })
  if (pose === 'inhale') {
    // Cheeks in. Commitment.
    put(CX + 3, TOP + 2, { ch: '◦', fg: C.eye, bg: C.body })
  }
  if (pose === 'exhale' && t < 32) {
    put(CX + 4, TOP + 2, { ch: 'o', fg: C.eye, bg: C.body })
  }
  put(CX + 1, GROUND - 1, { ch: '▌', fg: C.body })
  put(CX + 5, GROUND - 1, { ch: '▌', fg: C.body })
  put(CX - 1, TOP + 2, { ch: '▐', fg: C.body }) // the other arm, very relaxed

  // The arm and the cigarette.
  const isUp = pose === 'raise' || pose === 'inhale' || pose === 'lower'
  const ember =
    pose === 'inhale'
      ? t % 2 === 0
        ? C.emberHot
        : C.ember
      : hash(frame * 3) < 0.25
        ? C.emberLow
        : C.ember
  if (isUp) {
    put(CX + 7, TOP + 1, { ch: '▀', fg: C.body })
    text(CX + 8, TOP + 1, '━', C.filter)
    text(CX + 9, TOP + 1, '━━', C.cig)
    put(CX + 11, TOP + 1, { ch: pose === 'inhale' ? '●' : '▪', fg: ember })
  } else {
    put(CX + 7, TOP + 2, { ch: '▄', fg: C.body })
    put(CX + 8, TOP + 3, { ch: '▝', fg: C.body })
    text(CX + 9, TOP + 3, '━', C.filter)
    text(CX + 10, TOP + 3, '━━', C.cig)
    put(CX + 12, TOP + 3, { ch: '▪', fg: ember })
  }
  isSolid = false
  const mouth = { x: CX + 7, y: TOP + 2 }

  // Smoke. Every particle is a pure function of when it was born.
  const sprite = (x: number, y: number) => solid.has(y * W + x)

  const drawPuff = (x: number, y: number, age: number, life: number, chars: string[]) => {
    const rx = Math.round(x)
    const ry = Math.round(y)
    // The roofline stays crisp: smoke passes behind it.
    if (ry < 0 || ry >= GROUND || ry === WALL_TOP - 1 || rx < 0 || rx >= W || sprite(rx, ry)) return
    const k = Math.min(chars.length - 1, Math.floor((age / life) * chars.length))
    const shade = SMOKE[Math.min(SMOKE.length - 1, Math.floor((age / life) * SMOKE.length))]
    put(rx, ry, { ch: chars[k]!, fg: shade })
  }

  for (let born = frame - 80; born <= frame; born++) {
    if (born < 0) continue
    const age = frame - born
    const bornT = born % CYCLE
    const bornPose = poseAt(born)
    const seed = hash(born)

    // A thin wisp off the ember, most of the time.
    if (bornPose !== 'inhale' && born % 3 === 0 && age < 34) {
      const bornUp = bornPose === 'raise' || bornPose === 'lower'
      const ox = bornUp ? CX + 11 : CX + 12
      const oy = bornUp ? TOP + 1 : TOP + 3
      const x = ox + age * 0.12 + Math.sin(age * 0.32 + seed * 6.28) * (0.3 + age * 0.05)
      const y = oy - 1 - age * 0.24
      drawPuff(x, y, age, 34, ['˙', '·', '∙', '⋅'])
    }

    // The exhale: a plume that drifts up and right, rolling as it goes.
    if (bornPose === 'exhale' && bornT < 34 && age < 60) {
      for (let j = 0; j < 3; j++) {
        const s = hash(born * 5 + j)
        const x =
          mouth.x + 1 + age * (0.32 + s * 0.12) + Math.sin(age * 0.2 + s * 6) * 1.2
        const y = mouth.y - 0.4 - age * (0.13 + s * 0.07) - j * 0.6
        drawPuff(x, y, age, 60, ['∘', '○', '◯', '◌', '·'])
      }
    }
  }

  // Every third drag, a perfect smoke ring. Showing off.
  const ringBorn = frame - (frame % (CYCLE * 3)) + 30
  const ringAge = frame - ringBorn
  if (ringAge >= 0 && ringAge < 40) {
    const x = mouth.x + 2 + ringAge * 0.55
    const y = mouth.y - 1 - ringAge * 0.14
    drawPuff(x, y, ringAge, 40, ['o', 'O', '◯', '◯', '◌'])
  }

  // Compress each row into runs of one style.
  return grid.map(row => {
    const spans: Span[] = []
    for (const cell of row) {
      const last = spans[spans.length - 1]
      if (last && last.fg === cell.fg && last.bg === cell.bg && !!last.bold === !!cell.bold) {
        last.text += cell.ch
      } else {
        spans.push({ text: cell.ch, fg: cell.fg, bg: cell.bg, bold: cell.bold })
      }
    }
    return spans
  })
}
