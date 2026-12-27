// Small shared vocabulary for the hand-painted course, cutouts and HUD.
export const ink = '#122f44',
  navy = '#102843',
  paper = '#fff3d6',
  red = '#d63728';
export const yellow = '#ffc638',
  teal = '#167f88',
  lime = '#c2cf2a';
export const tau = 2 * Math.PI;
export const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
export const mix = (a, b, f) => a + (b - a) * f;
export const hash = (n) => {
  const a = Math.sin(n * 24.17 + 71.33) * 16277.238;
  return a - Math.floor(a);
};
export const smooth = (x) => ((x = clamp(x)), x * x * (3 - 2 * x));
export const artURL = (name) => new URL('../assets/img/' + name + '.webp', import.meta.url).href;
export const drawFont = (size, style = 'Lilita') =>
  (style === 'Nunito' ? '900 ' : '') + size + 'px ' + style + ', sans-serif';

export function rect(c, x, y, w, h, radius, fill, line = null, width = 2) {
  c.beginPath();
  c.roundRect(x, y, w, h, radius);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (line) {
    c.strokeStyle = line;
    c.lineWidth = width;
    c.stroke();
  }
}
export function oval(c, x, y, rx, ry, fill, tilt = 0, line, width = 2) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, tilt, 0, tau);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (line) {
    c.strokeStyle = line;
    c.lineWidth = width;
    c.stroke();
  }
}
export function line(c, color, width, ...points) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.stroke();
}
export function shape(c, fill, ...points) {
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.closePath();
  c.fill();
}
export function label(c, str, x, y, size, color, font, align = 'center', stroke = 0, outline = navy) {
  c.font = drawFont(size, font);
  c.textAlign = align;
  c.textBaseline = 'middle';
  if (stroke) {
    c.strokeStyle = outline;
    c.lineWidth = stroke;
    c.strokeText(str, x, y);
  }
  c.fillStyle = color;
  c.fillText(str, x, y);
}
export function grad(c, y0, y1, ...colors) {
  const g = c.createLinearGradient(0, y0, 0, y1);
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  return g;
}
export function sprite(c, img, index, x, y, w, h, columns = 3, rows = 2) {
  const sw = img.width / columns,
    sh = img.height / rows;
  c.drawImage(img, (index % columns) * sw, Math.floor(index / columns) * sh, sw, sh, x, y, w, h);
}
export function star(c, x, y, r, color, rotation = -0.4, n = 5) {
  c.beginPath();
  c.fillStyle = color;
  for (let i = 0; i < n * 2; ++i) {
    const a = (i / n) * Math.PI + rotation,
      d = i % 2 ? r * 0.48 : r;
    c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  c.closePath();
  c.fill();
}
export function arcs(c, x, y, r, t, color, width) {
  c.beginPath();
  c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + clamp(t) * tau);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
export function texture(c) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 241;
  const t = tile.getContext('2d');
  const d = t.createImageData(241, 241);
  let seed = 0x12345678;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < d.data.length; i += 4) {
    const bright = rand() > 0.48;
    d.data[i] = bright ? 255 : 40;
    d.data[i + 1] = bright ? 244 : 20;
    d.data[i + 2] = bright ? 193 : 34;
    d.data[i + 3] = rand() ** 2 * 44;
  }
  t.putImageData(d, 0, 0);
  t.lineCap = 'round';
  for (let j = 0; j < 270; j++) {
    const x = rand() * 241,
      y = rand() * 241;
    line(t, rand() < 0.48 ? '#fff6d424' : '#2a100b15', rand() * 2, x, y, x + rand() * 5, y + rand() * 2 - 1);
  }
  return c.createPattern(tile, 'repeat');
}

export async function loadArt() {
  const images = {};
  const jobs = ['school', 'sunset', 'kit', 'pip', 'cast', 'stumble', 'judge', 'sidelines'].map(
    async (name) => {
      const img = new Image();
      img.src = artURL(name);
      await img.decode();
      images[name] = img;
    },
  );
  await Promise.all([
    ...jobs,
    ...['Lilita', 'Nunito', 'Kalam'].map((f) => document.fonts.load(drawFont(19, f))),
  ]);
  return images;
}
