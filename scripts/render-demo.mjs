// Renders assets/demo.svg: the real scene, frame by frame, as an animated SVG
// for the README. Run with `node scripts/render-demo.mjs` (Node 22.18+).
// VICE=line renders the other vice into assets/demo-line.svg.
// STILL=<frame> renders one frame alone into $TMPDIR, for checking a pose.

import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { lineScene } from '../hooks/line-scene.ts'
import { FRAME_MS, HEIGHT, scene } from '../hooks/scene.ts'

const IS_LINE = process.env.VICE === 'line'

const COLS = 78
const FRAMES = IS_LINE ? 88 : 132 // two lines; or three drags, so the smoke ring comes round once
const CW = 9
const CH = 19
const PAD_X = 22
const TOP = 50
const FONT = `'SF Mono', 'JetBrains Mono', Menlo, Consolas, 'DejaVu Sans Mono', monospace`
const DURATION = FRAMES * FRAME_MS

// A dark theme, as Claude Code's own colors land in a typical terminal.
const INK = {
  claude: '#d97757',
  text: '#e8e8ea',
  inactive: '#9a9aa4',
  subtle: '#585862',
  warning: '#e8c26e',
  error: '#e0705f',
  success: '#7ccf8a',
}
const BG = '#1d1e24'
const BAR = '#26272e'

const QUIP = IS_LINE ? 'edited 14 files. i could edit 140 more. watch me.' : 'edited 14 files. my hands are shaking.'
const WARNING = IS_LINE ? 'Contents: 100% powdered sugar. Do not tell Claude.' : 'Secondhand tokens kill.'
const BREAK_S = IS_LINE ? 8 : 12
const SPINNER = ['·', '✢', '✳', '✶', '✻', '✽', '✻', '✶', '✳', '✢']

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const x = col => PAD_X + col * CW
const y = row => TOP + row * CH

// Block glyphs become exact rectangles, so the block art has no seams.
// Quadrants: TL, TR, BL, BR as [x, y] halves of the cell.
const Q = { tl: [0, 0, 0.5, 0.5], tr: [0.5, 0, 0.5, 0.5], bl: [0, 0.5, 0.5, 0.5], br: [0.5, 0.5, 0.5, 0.5] }
const BLOCKS = {
  '█': [[0, 0, 1, 1]],
  '▄': [[0, 0.5, 1, 0.5]],
  '▀': [[0, 0, 1, 0.5]],
  '▌': [[0, 0, 0.5, 1]],
  '▐': [[0.5, 0, 0.5, 1]],
  '▗': [Q.br],
  '▖': [Q.bl],
  '▝': [Q.tr],
  '▘': [Q.tl],
  '▛': [[0, 0, 1, 0.5], Q.bl],
  '▜': [[0, 0, 1, 0.5], Q.br],
  '▙': [[0, 0.5, 1, 0.5], Q.tl],
  '▟': [[0, 0.5, 1, 0.5], Q.tr],
  '━': [[0, 0.42, 1, 0.16]],
  '▂': [[0, 0.75, 1, 0.25]],
  '═': [[0, 0.3, 1, 0.12], [0, 0.58, 1, 0.12]],
  '▍': [[0, 0.1, 0.4, 0.8]],
}

function glyph(col, row, ch, fill) {
  if (ch === ' ' || !fill) return ''
  const block = BLOCKS[ch]
  if (block) {
    return block
      .map(
        ([bx, by, bw, bh]) =>
          `<rect x="${(x(col) + bx * CW).toFixed(1)}" y="${(y(row) + by * CH).toFixed(1)}" width="${(bw * CW).toFixed(1)}" height="${(bh * CH).toFixed(1)}" fill="${fill}"/>`,
      )
      .join('')
  }
  return `<text x="${x(col) + CW / 2}" y="${(y(row) + CH * 0.72).toFixed(1)}" fill="${fill}">${esc(ch)}</text>`
}

// A run of text as one element, each glyph pinned to its cell.
function run(col, row, s, fill, opts = {}) {
  const chars = [...s]
  let out = ''
  if (opts.bg) {
    out += `<rect x="${x(col)}" y="${y(row) + 1}" width="${chars.length * CW}" height="${CH - 2}" fill="${opts.bg}"/>`
  }
  const xs = []
  let text = ''
  chars.forEach((ch, i) => {
    if (ch === ' ') return
    xs.push(x(col + i) + CW / 2)
    text += ch
  })
  if (!text) return out
  const attrs = `${opts.bold ? ' font-weight="700"' : ''}${opts.italic ? ' font-style="italic"' : ''}`
  return `${out}<text x="${xs.join(' ')}" y="${(y(row) + CH * 0.72).toFixed(1)}" fill="${fill}"${attrs}>${esc(text)}</text>`
}

const SCENE_ROW = 10
const SCENE_W = COLS - 4
const cellsOf = f =>
  (IS_LINE ? lineScene({ frame: f, width: SCENE_W, baggies: 3 }) : scene({ frame: f + 8, width: SCENE_W, butts: 3 })).map(r =>
    r.flatMap(s => [...s.text].map(ch => ({ ch, ink: s.ink }))),
  )
const frames = Array.from({ length: FRAMES }, (_, f) => cellsOf(f))
const sceneW = frames[0][0].length
const key = c => `${c.ch}|${c.ink}`

// Each cell's usual look is drawn once; frames draw only departures from it.
const usual = frames[0].map((row, r) =>
  row.map((_, c) => {
    const seen = new Map()
    for (const fr of frames) seen.set(key(fr[r][c]), (seen.get(key(fr[r][c])) ?? 0) + 1)
    const top = [...seen.entries()].sort((a, b) => b[1] - a[1])[0][0]
    return frames.find(fr => key(fr[r][c]) === top)[r][c]
  }),
)

let base = ''

// A normal afternoon, until it isn't.
base += `<rect x="${x(0) - 6}" y="${y(0)}" width="${COLS * CW + 12}" height="${CH}" fill="#2c2d35"/>`
base += run(0, 0, '> fix the flaky auth tests and tidy the session middleware', INK.text)
base += run(0, 2, '⏺', INK.success) + run(2, 2, 'Read', INK.text, { bold: true }) + run(6, 2, '(src/auth/session.ts)', INK.inactive)
base += run(0, 3, '⏺', INK.success) + run(2, 3, 'Update', INK.text, { bold: true }) + run(8, 3, '(src/auth/session.ts)', INK.inactive)
base += run(2, 4, '⎿  Updated with 14 additions and 9 removals', INK.inactive)
base += run(0, 5, '⏺', INK.success) + run(2, 5, 'Bash', INK.text, { bold: true }) + run(6, 5, '(npm test -- auth)', INK.inactive)
base += run(2, 6, '⎿  31 passing (2s)', INK.inactive)

// The spinner, telling the truth.
const SPIN_TEXT = IS_LINE ? 'Doing a line…' : 'Smoking a cigarette…'
base += run(2, 8, SPIN_TEXT, INK.claude) + run(3 + SPIN_TEXT.length, 8, '(esc to interrupt)', INK.subtle)

// The band header.
const H_ROW = SCENE_ROW - 1
const TITLE = IS_LINE ? 'Line break #4' : 'Smoke break #4'
const REASON = ' · 30 tool calls straight · back in'
base += run(2, H_ROW, TITLE, INK.claude, { bold: true })
base += run(2 + TITLE.length, H_ROW, REASON, INK.inactive)

for (let r = 0; r < HEIGHT; r++) {
  for (let c = 0; c < sceneW; c++) {
    const cell = usual[r][c]
    base += glyph(c + 2, SCENE_ROW + r, cell.ch, INK[cell.ink])
  }
}

const Q_ROW = SCENE_ROW + HEIGHT
const W_ROW = Q_ROW + 1
base += run(2, W_ROW, ' WARNING ', BG, { bg: INK.text, bold: true })
base += run(12, W_ROW, WARNING, INK.inactive)

const P_ROW = W_ROW + 2
base += `<line x1="${x(0) - 6}" x2="${x(COLS) + 6}" y1="${y(P_ROW) - 4}" y2="${y(P_ROW) - 4}" stroke="${INK.subtle}"/>`
base += `<line x1="${x(0) - 6}" x2="${x(COLS) + 6}" y1="${y(P_ROW + 1) + 4}" y2="${y(P_ROW + 1) + 4}" stroke="${INK.subtle}"/>`
base += run(0, P_ROW, '>', INK.text) + `<rect x="${x(2)}" y="${y(P_ROW) + 2}" width="${CW}" height="${CH - 4}" fill="${INK.text}"/>`

let layers = ''
for (let f = 0; f < FRAMES; f++) {
  let g = ''
  for (let r = 0; r < HEIGHT; r++) {
    for (let c = 0; c < sceneW; c++) {
      const cell = frames[f][r][c]
      const was = usual[r][c]
      if (key(cell) === key(was)) continue
      // Paint over what is usually there, then draw this frame's cell.
      g += `<rect x="${x(c + 2)}" y="${y(SCENE_ROW + r)}" width="${CW}" height="${CH}" fill="${BG}"/>`
      g += glyph(c + 2, SCENE_ROW + r, cell.ch, INK[cell.ink])
    }
  }
  const spin = SPINNER[Math.floor(f / 2) % SPINNER.length]
  g += run(0, 8, spin, INK.claude) + run(0, H_ROW, spin, INK.claude)

  const left = Math.max(1, Math.ceil(BREAK_S - (f * FRAME_MS) / 1000))
  g += run(3 + TITLE.length + REASON.length, H_ROW, `${left}s`, INK.inactive)

  const typed = Math.min(QUIP.length, Math.max(0, f - 6))
  const isTyping = typed < QUIP.length
  const quip = `“${QUIP.slice(0, typed)}${isTyping ? '' : '”'}`
  g += run(2, Q_ROW, quip, INK.text, { italic: true })
  if (isTyping || f % 12 < 6) g += glyph(2 + [...quip].length, Q_ROW, '▍', INK.claude)

  if (process.env.STILL === undefined) {
    layers += `<g class="f" style="animation-delay:${f * FRAME_MS - DURATION}ms">${g}</g>`
  } else if (Number(process.env.STILL) === f) {
    layers += `<g>${g}</g>`
  }
}

const width = COLS * CW + PAD_X * 2
const height = y(P_ROW + 2) + 18
const step = (100 / FRAMES).toFixed(4)

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="${FONT}" font-size="14" text-anchor="middle" shape-rendering="crispEdges">
<title>${IS_LINE ? 'Claude Cigs: Claude does a line in the terminal' : 'Claude Cigs: Claude takes a smoke break in the terminal'}</title>
<style>
.f{visibility:hidden;animation:show ${DURATION}ms step-end infinite}
@keyframes show{0%{visibility:visible}${step}%{visibility:hidden}100%{visibility:hidden}}
</style>
<rect width="${width}" height="${height}" rx="12" fill="${BG}"/>
<path d="M0 12a12 12 0 0 1 12-12h${width - 24}a12 12 0 0 1 12 12v20h-${width}z" fill="${BAR}"/>
<circle cx="20" cy="16" r="6" fill="#ff5f57"/><circle cx="40" cy="16" r="6" fill="#febc2e"/><circle cx="60" cy="16" r="6" fill="#28c840"/>
<text x="${width / 2}" y="21" fill="${INK.inactive}" font-size="12">claude — ~/work/api</text>
${base}
${layers}
</svg>
`

const out =
  process.env.STILL === undefined
    ? fileURLToPath(new URL(IS_LINE ? '../assets/demo-line.svg' : '../assets/demo.svg', import.meta.url))
    : `${process.env.TMPDIR ?? '/tmp'}/still-${process.env.STILL}.svg`
writeFileSync(out, svg)
console.log(`wrote ${out} (${(svg.length / 1024).toFixed(0)} KB)`)
