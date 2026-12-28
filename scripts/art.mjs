// Convert the master paintings to web textures. The source cell coordinates
// stay proportional, so no project-specific atlas packer is needed.
import sharp from 'sharp';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const root = new URL('../', import.meta.url);
const images = new URL('site/assets/img/', root);
const fonts = new URL('site/assets/fonts/', root);
await mkdir(images, { recursive: true });
await mkdir(fonts, { recursive: true });
for (const [name, width, quality] of [
  ['field-day', 1774, 91],
  ['title', 1320, 91],
  ['school', 1983, 86],
  ['sunset', 1983, 85],
  ['cast', 960, 91],
  ['stumble', 768, 91],
  ['pip', 1152, 89],
  ['kit', 960, 89],
  ['judge', 1248, 90],
  ['sidelines', 1500, 86],
  ['portrait', 1681, 91],
]) {
  const path = new URL('art/' + name + '.png', root);
  await sharp(fileURLToPath(path))
    .resize({ width, withoutEnlargement: true })
    .webp({ quality, effort: 6, alphaQuality: 94 })
    .toFile(fileURLToPath(new URL(name + '.webp', images)));
}
// The camera illustration also makes a legible application icon.
for (const size of [64, 180, 192, 512]) {
  await sharp(fileURLToPath(new URL('art/kit.png', root)))
    .extract({ left: 512, top: 512, width: 512, height: 512 })
    .resize(size)
    .png()
    .toFile(fileURLToPath(new URL('camera-' + size + '.png', images)));
}
// iOS and Android's masked icons need an opaque square with room around the camera.
for (const [name, size, inner] of [
  ['touch-180', 180, 160],
  ['maskable-512', 512, 370],
]) {
  const camera = await sharp(fileURLToPath(new URL('art/kit.png', root)))
    .extract({ left: 512, top: 512, width: 512, height: 512 })
    .resize(inner)
    .png()
    .toBuffer();
  await sharp({ create: { width: size, height: size, channels: 3, background: '#102843' } })
    .composite([{ input: camera }])
    .png()
    .toFile(fileURLToPath(new URL('camera-' + name + '.png', images)));
}
for (const [pkg, source, output] of [
  ['@fontsource/lilita-one', 'lilita-one-latin-400-normal', 'lilita'],
  ['@fontsource-variable/nunito', 'nunito-latin-wght-normal', 'nunito'],
  ['@fontsource/kalam', 'kalam-latin-700-normal', 'kalam'],
]) {
  const dir = new URL('node_modules/' + pkg + '/', root);
  await copyFile(new URL('files/' + source + '.woff2', dir), new URL(output + '.woff2', fonts));
  const license = await readFile(new URL('LICENSE', dir), 'utf8');
  await writeFile(new URL(output + '-OFL.txt', fonts), license.replace(/[ \t]+$/gm, '').trimEnd() + '\n');
}
await sharp(fileURLToPath(new URL('art/field-day.png', root)))
  .resize(864)
  .webp({ quality: 86, effort: 5 })
  .toFile(fileURLToPath(new URL('field-day-small.webp', images)));

// A small repeatable tile gives the programme its recycled-paper grain.
const width = 197;
let seed = 2420;
function rand() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const points = Buffer.alloc(width * width * 4);
for (let i = 0; i < points.length; i += 4) {
  const light = rand() > 0.5;
  points[i] = light ? 255 : 75;
  points[i + 1] = light ? 251 : 44;
  points[i + 2] = light ? 211 : 29;
  points[i + 3] = Math.floor(rand() ** 2 * 38);
}
await sharp(points, { raw: { width, height: width, channels: 4 } })
  .webp({ lossless: true, effort: 6 })
  .toFile(fileURLToPath(new URL('paper.webp', images)));
