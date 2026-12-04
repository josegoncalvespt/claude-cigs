// Renders assets/demo.svg: the real alley, frame by frame, as an animated SVG
// for the README. Run with `node scripts/render-demo.mjs` (Node 22.18+).

import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { FRAME_MS, HEIGHT, scene } from '../hooks/scene.ts'

const COLS = 76
const SCENE_W = 72
const FRAMES = 132 // three drags, so the smoke ring comes round once
const CW = 9
const CH = 18
const PAD_X = 22
const TOP = 46
const FONT = `'SF Mono', 'JetBrains Mono', Menlo, Consolas, 'DejaVu Sans Mono', monospace`
const DURATION = FRAMES * FRAME_MS

const C = {
  window: '#0e0f14',
  bar: '#1a1b22',
  text: '#d8d8de',
  dim: '#8b8b96',
  faint: '#55555f',
  orange: '#d97757',
  cream: '#f1e4d6',
  green: '#7ccf8a',
  user: '#2a2b33',
}

const QUIP = "edited 14 files. my hands are shaking."
const WARNING = "Smoking may cause your agent to say 'You're absolutely right'."
const BREAK_S = 12

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const x = col => PAD_X + col * CW
const y = row => TOP + row * CH

// Block glyphs become exact rectangles, so the pixel art has no seams.
const BLOCKS = {
  '█': [0, 0, 1, 1],
  '▄': [0, 0.5, 1, 0.5],
  '▀': [0, 0, 1, 0.5],
  '▌': [0, 0, 0.5, 1],
  '▐': [0.5, 0, 0.5, 1],
  '▗': [0.5, 0.5, 0.5, 0.5],
  '▖': [0, 0.5, 0.5, 0.5],
  '▝': [0.5, 0, 0.5, 0.5],
  '▘': [0, 0, 0.5, 0.5],
  '▁': [0, 0.875, 1, 0.125],
  '▔': [0, 0, 1, 0.125],
  '▏': [0, 0, 0.125, 1],
  '▕': [0.875, 0, 0.125, 1],
  '━': [0, 0.42, 1, 0.16],
}

function glyph(col, row, ch, fg, bold) {
  if (ch === ' ' || !fg) return ''
  const block = BLOCKS[ch]
  if (block) {
    const [bx, by, bw, bh] = block
    return `<rect x="${(x(col) + bx * CW).toFixed(2)}" y="${(y(row) + by * CH).toFixed(2)}" width="${(bw * CW).toFixed(2)}" height="${(bh * CH).toFixed(2)}" fill="${fg}"/>`
  }
  return `<text x="${x(col) + CW / 2}" y="${y(row) + CH * 0.72}" fill="${fg}"${bold ? ' font-weight="700"' : ''}>${esc(ch)}</text>`
}

// A run of text as one element, each glyph pinned to its cell.
function textRun(col, row, s, fg, opts = {}) {
  const chars = [...s]
  let out = ''
  if (opts.bg) {
    out += `<rect x="${x(col)}" y="${y(row)}" width="${chars.length * CW}" height="${CH}" fill="${opts.bg}"/>`
  }
  const xs = []
  let glyphs = ''
  chars.forEach((ch, i) => {
    if (ch === ' ') return
    xs.push(x(col + i) + CW / 2)
    glyphs += ch
  })
  if (!glyphs) return out
  const attrs = `${opts.bold ? ' font-weight="700"' : ''}${opts.italic ? ' font-style="italic"' : ''}`
  return `${out}<text x="${xs.join(' ')}" y="${y(row) + CH * 0.72}" fill="${fg}"${attrs}>${esc(glyphs)}</text>`
}

// The transcript above the band: a normal afternoon, until it isn't.
const SCENE_ROW = 10
const rowsOf = f =>
  scene({ frame: f + 8, width: SCENE_W, butts: 3 }).map(r =>
    r.flatMap(s => [...s.text].map(ch => ({ ch, fg: s.fg, bg: s.bg, bold: !!s.bold }))),
  )

const frames = Array.from({ length: FRAMES }, (_, f) => rowsOf(f))
const key = c => `${c.ch}|${c.fg}|${c.bg}|${c.bold}`

// Each cell's usual look: drawn once underneath; frames draw only departures.
const usual = frames[0].map((row, r) =>
  row.map((_, c) => {
    const seen = new Map()
    for (const fr of frames) {
      const k = key(fr[r][c])
      seen.set(k, (seen.get(k) ?? 0) + 1)
    }
    const top = [...seen.entries()].sort((a, b) => b[1] - a[1])[0][0]
    return frames.find(fr => key(fr[r][c]) === top)[r][c]
  }),
)

let base = ''

// Transcript.
base += `<rect x="${x(0) - 6}" y="${y(0)}" width="${COLS * CW + 12}" height="${CH}" rx="3" fill="${C.user}"/>`
base += textRun(0, 0, '> fix the flaky auth tests and tidy the session middleware', C.text)
base += textRun(0, 2, '⏺', C.green) + textRun(2, 2, 'Read', C.text, { bold: true }) + textRun(6, 2, '(src/auth/session.ts)', C.dim)
base += textRun(0, 3, '⏺', C.green) + textRun(2, 3, 'Update', C.text, { bold: true }) + textRun(8, 3, '(src/auth/session.ts)', C.dim)
base += textRun(2, 4, '⎿  Updated with 14 additions and 9 removals', C.dim)
base += textRun(0, 5, '⏺', C.green) + textRun(2, 5, 'Bash', C.text, { bold: true }) + textRun(6, 5, '(npm test -- auth)', C.dim)
base += textRun(2, 6, '⎿  31 passing (2s)', C.dim)

// Spinner line: the truth.
base += textRun(2, 8, 'Smoking a cigarette…', C.orange) + textRun(23, 8, '(esc to interrupt)', C.faint)

// Band header.
const B = SCENE_ROW - 1
base += textRun(0, B, ' CLAUDE CIGS ', '#1a1210', { bg: C.orange, bold: true })
base += textRun(13, B, '  smoke break #4', C.cream, { bold: true })
base += textRun(29, B, ' · 30 tool calls without a break', C.dim)

// The alley as it usually looks: background runs first, then glyphs.
for (let r = 0; r < HEIGHT; r++) {
  let c = 0
  while (c < SCENE_W) {
    const bg = usual[r][c].bg
    let end = c
    while (end < SCENE_W && usual[r][end].bg === bg) end++
    if (bg) {
      base += `<rect x="${x(c)}" y="${y(SCENE_ROW + r)}" width="${(end - c) * CW}" height="${CH}" fill="${bg}"/>`
    }
    c = end
  }
  for (let c2 = 0; c2 < SCENE_W; c2++) {
    const cell = usual[r][c2]
    base += glyph(c2, SCENE_ROW + r, cell.ch, cell.fg, cell.bold)
  }
}

// Warning label and prompt.
const W_ROW = SCENE_ROW + HEIGHT + 1
base += textRun(0, W_ROW, ' WARNING: ', '#000000', { bg: '#f5f3ee', bold: true })
base += textRun(10, W_ROW, `${WARNING} `, '#000000', { bg: '#f5f3ee' })
base += textRun(0, W_ROW + 1, 'back in ', C.dim)
base += `<rect x="${x(12)}" y="${(y(W_ROW + 1) + 0.42 * CH).toFixed(2)}" width="${28 * CW}" height="${(0.16 * CH).toFixed(2)}" fill="#3a3a44"/>`
base += textRun(42, W_ROW + 1, 'esc stubs it out', C.dim)
const P_ROW = W_ROW + 3
base += `<rect x="${x(0) - 4}" y="${y(P_ROW) - 4}" width="${COLS * CW + 8}" height="${CH + 8}" rx="6" fill="none" stroke="#3a3a44"/>`
base += textRun(1, P_ROW, '>', C.dim)

// One layer per frame: what moves.
const SPIN = ['✻', '✽', '✶', '✳', '✢', '·', '✢', '✳', '✶', '✽']
let layers = ''
for (let f = 0; f < FRAMES; f++) {
  let g = ''
  for (let r = 0; r < HEIGHT; r++) {
    for (let c = 0; c < SCENE_W; c++) {
      const cell = frames[f][r][c]
      if (key(cell) === key(usual[r][c])) continue
      if (cell.bg) {
        g += `<rect x="${x(c)}" y="${y(SCENE_ROW + r)}" width="${CW}" height="${CH}" fill="${cell.bg}"/>`
      }
      g += glyph(c, SCENE_ROW + r, cell.ch, cell.fg, cell.bold)
    }
  }
  g += textRun(0, 8, SPIN[Math.floor(f / 2) % SPIN.length], C.orange)

  const typed = Math.min(QUIP.length, Math.max(0, f - 6))
  const isTyping = typed < QUIP.length
  const quip = `“${QUIP.slice(0, typed)}${isTyping ? '' : '”'}`
  g += textRun(0, SCENE_ROW + HEIGHT, quip, C.cream, { italic: true })
  if (isTyping || f % 10 < 5) g += textRun([...quip].length, SCENE_ROW + HEIGHT, '▌', C.orange)

  const elapsed = (f * FRAME_MS) / 1000
  const left = Math.max(1, Math.ceil(BREAK_S - elapsed))
  const barW = 28
  const filled = Math.round((elapsed / BREAK_S) * barW)
  const bRow = W_ROW + 1
  g += textRun(8, bRow, `${left}s`, C.cream, { bold: true })
  if (filled > 0) {
    g += `<rect x="${x(12)}" y="${(y(bRow) + 0.42 * CH).toFixed(2)}" width="${filled * CW}" height="${(0.16 * CH).toFixed(2)}" fill="${C.orange}"/>`
  }

  // STILL=<frame> renders that frame alone, for checking a pose.
  if (process.env.STILL === undefined) {
    layers += `<g class="f" style="animation-delay:${f * FRAME_MS - DURATION}ms">${g}</g>`
  } else if (Number(process.env.STILL) === f) {
    layers += `<g>${g}</g>`
  }
}

const width = COLS * CW + PAD_X * 2
const height = y(P_ROW) + CH + 26
const step = (100 / FRAMES).toFixed(4)

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="${FONT}" font-size="14" text-anchor="middle" shape-rendering="crispEdges">
<title>Claude Cigs: Claude takes a smoke break in the terminal</title>
<style>
.f{visibility:hidden;animation:show ${DURATION}ms step-end infinite}
@keyframes show{0%{visibility:visible}${step}%{visibility:hidden}100%{visibility:hidden}}
</style>
<rect width="${width}" height="${height}" rx="12" fill="${C.window}"/>
<rect width="${width}" height="32" rx="12" fill="${C.bar}"/>
<rect y="20" width="${width}" height="12" fill="${C.bar}"/>
<circle cx="20" cy="16" r="6" fill="#ff5f57"/><circle cx="40" cy="16" r="6" fill="#febc2e"/><circle cx="60" cy="16" r="6" fill="#28c840"/>
<text x="${width / 2}" y="21" fill="${C.dim}" text-anchor="middle" font-size="12">claude — ~/work/api</text>
${base}
${layers}
</svg>
`

const out =
  process.env.STILL === undefined
    ? fileURLToPath(new URL('../assets/demo.svg', import.meta.url))
    : `${process.env.TMPDIR ?? '/tmp'}/still-${process.env.STILL}.svg`
writeFileSync(out, svg)
console.log(`wrote ${out} (${(svg.length / 1024).toFixed(0)} KB, ${FRAMES} frames)`)
