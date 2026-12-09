import sharp from 'sharp'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <!-- Background -->
  <rect width="1200" height="630" fill="#f5f7f9"/>

  <!-- Left accent bar -->
  <rect x="0" y="0" width="8" height="630" fill="#2F6178"/>

  <!-- Logo mark (centered left area) ~x=80, y=200 scaled up from 40x40 to 120x120 -->
  <!-- Left bracket -->
  <path d="M 119 195 L 99 195 L 99 325 L 119 325"
    fill="none" stroke="#2F6178" stroke-width="9.6" stroke-linecap="square"/>
  <!-- Right bracket -->
  <path d="M 221 195 L 241 195 L 241 325 L 221 325"
    fill="none" stroke="#2F6178" stroke-width="9.6" stroke-linecap="square"/>
  <!-- Center circle -->
  <circle cx="170" cy="260" r="22" fill="#C26E55"/>

  <!-- Main text: Cognis Analytics -->
  <text x="300" y="295"
    font-family="'Helvetica Neue', Helvetica, Arial, sans-serif"
    font-size="72"
    font-weight="700"
    fill="#1a2634"
    dominant-baseline="middle">Cognis Analytics</text>

  <!-- Sub text -->
  <text x="300" y="365"
    font-family="'Helvetica Neue', Helvetica, Arial, sans-serif"
    font-size="36"
    font-weight="400"
    fill="#4a6274"
    dominant-baseline="middle">Demo — Altamar Distribuciones</text>

  <!-- Bottom right: cognis.app -->
  <text x="1160" y="600"
    font-family="'Helvetica Neue', Helvetica, Arial, sans-serif"
    font-size="28"
    font-weight="400"
    fill="#8aabb8"
    text-anchor="end">cognis.app</text>
</svg>`

const outPath = join(__dirname, '..', 'public', 'og.png')

await sharp(Buffer.from(svg))
  .png()
  .toFile(outPath)

console.log('Generated public/og.png (1200×630)')
