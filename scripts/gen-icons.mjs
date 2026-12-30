// Generates the PWA icons from one vector mark: a cream "हि" on deep pine,
// with the crimson margin rule of a Nepali khata ledger along the left edge.
import { mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const OUT = path.join(process.cwd(), "public", "icons");
await mkdir(OUT, { recursive: true });

const FONT = "Nirmala UI, Mangal, Noto Sans Devanagari, sans-serif";

function mark({ size, rounded, scale = 1 }) {
  const bg = rounded ? `<rect width="512" height="512" rx="112" fill="#10241F"/>` : `<rect width="512" height="512" fill="#10241F"/>`;
  // Text is nudged right of centre so the left matra and the margin rule both breathe.
  const s = (v) => (256 + (v - 256) * scale).toFixed(2);
  const fontSize = 252 * scale;
  const textX = 288;
  const textY = 338;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
    ${bg}
    <rect x="${s(64)}" y="${s(108)}" width="${14 * scale}" height="${296 * scale}" rx="${7 * scale}" fill="#C92A3E"/>
    <text x="${s(textX)}" y="${s(textY)}" text-anchor="middle" font-family="${FONT}" font-size="${fontSize}" font-weight="700" fill="#F3F1E6">हि</text>
  </svg>`;
}

async function render(file, size, opts) {
  const svg = mark({ size, ...opts });
  await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(path.join(OUT, file));
  console.log("wrote", file);
}

await render("icon-192.png", 192, { rounded: true, scale: 1 });
await render("icon-512.png", 512, { rounded: true, scale: 1 });
await render("icon-maskable-512.png", 512, { rounded: false, scale: 0.86 });
await render("apple-touch-icon.png", 180, { rounded: false, scale: 1 });
await render("icon-96.png", 96, { rounded: true, scale: 1 });
