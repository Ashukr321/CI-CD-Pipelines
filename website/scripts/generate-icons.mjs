// Renders the PNG icons from src/app/icon.svg. Run: node scripts/generate-icons.mjs
// Uses the sharp copy that Next.js already installs.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const svg = fs.readFileSync(path.join(root, "src/app/icon.svg"), "utf8");
fs.mkdirSync(path.join(root, "public/icons"), { recursive: true });

const png = (input, size, out) =>
  sharp(Buffer.from(input), { density: 384 }).resize(size, size).png().toFile(path.join(root, out));

// Maskable: full-bleed background, artwork scaled to 80% so the safe zone keeps it.
const maskable = svg
  .replace('rx="112"', 'rx="0"')
  .replace('transform="translate(64 64) scale(16)"', 'transform="translate(102.4 102.4) scale(12.8)"');

await Promise.all([
  png(svg, 192, "public/icons/icon-192x192.png"),
  png(svg, 512, "public/icons/icon-512x512.png"),
  png(maskable, 512, "public/icons/icon-maskable-512x512.png"),
  png(svg, 180, "src/app/apple-icon.png"),
]);
console.log("icons written");
