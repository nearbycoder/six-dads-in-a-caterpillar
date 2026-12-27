// Installed into the isolated capture page by the media build.
export function setupCamera({ shots, duration }) {
  const { s, expose, picture, c, output, art, grain, w, h } = window.studio;
  const pi = Math.PI;
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const smooth = (v) => ((v = clamp(v)), v * v * (3 - 2 * v));
  const lerp = (a, b, t) => a + t * (b - a);
  const navy = '#102843',
    paper = '#fff2d3',
    orange = '#c83c29',
    yellow = '#ffcf3e';
  const scale = h / 900;
  function type(str, x, y, size, color = navy, font = 'Lilita', align = 'center') {
    c.font = (font === 'Nunito' ? '1000 ' : font === 'Kalam' ? '700 ' : '') + size + 'px ' + font;
    c.fillStyle = color;
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillText(str, x, y);
  }
  function fill(color, x = 0, y = 0, ww = w, hh = h) {
    c.fillStyle = color;
    c.fillRect(x, y, ww, hh);
  }
  function paperBase() {
    fill(paper);
    fill(grain);
    c.save();
    c.globalAlpha = 0.28;
    for (let i = 0; i < 2; i++) {
      c.beginPath();
      c.lineWidth = 4 * scale;
      c.strokeStyle = orange;
      c.setLineDash([15 * scale, 10 * scale]);
      c.roundRect(11 * scale, 11 * scale, w - 22 * scale, h - 22 * scale, 24 * scale);
      c.stroke();
    }
    c.restore();
  }
  function photo(image, x, y, width, height, angle) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.shadowBlur = 24 * scale;
    c.shadowOffsetY = 11 * scale;
    c.shadowColor = '#3e291863';
    const edge = h * 0.018;
    fill('#fffdf4', -width / 2 - edge, -height / 2 - edge, width + 2 * edge, height + 2 * edge);
    c.shadowColor = 'transparent';
    c.drawImage(image, -width / 2, -height / 2, width, height);
    c.restore();
  }
  function pennants(x, y, direction) {
    c.save();
    c.translate(x, y);
    c.scale(scale * direction, scale);
    for (let n = 0; n < 7; n++) {
      const left = n * 68,
        top = 18 + 62 * Math.sin(n * 0.4);
      const right = left + 68,
        next = 18 + 62 * Math.sin((n + 1) * 0.4);
      c.beginPath();
      c.moveTo(left, top);
      c.lineTo(right, next);
      c.strokeStyle = navy;
      c.lineWidth = 4;
      c.stroke();
      c.beginPath();
      c.moveTo(left + 4, top);
      c.lineTo(right - 4, next);
      c.lineTo(left + 26, (top + next) / 2 + 68);
      c.fillStyle = [navy, yellow, '#12828a', orange][n % 4];
      c.fill();
      c.fillStyle = grain;
      c.fill();
    }
    c.restore();
  }
  function title(fraction, card = false) {
    paperBase();
    pennants(0, 0, 1);
    pennants(w, 0, -1);
    const width = Math.min(0.938 * w, 1.63 * h);
    photo(art['field-day'], w * 0.5, h * 0.575, width, width / 2, -0.009);
    c.save();
    c.translate(w * 0.49, h * 0.186);
    c.rotate(-0.041);
    const z = card ? 1 : 1 + 0.17 * Math.sin(Math.min(pi, fraction * 19)) * Math.exp(-fraction * 6);
    const tw = w * 0.355 * z,
      th = (tw * art.title.height) / art.title.width;
    c.shadowOffsetY = 9 * scale;
    c.shadowBlur = 7 * scale;
    c.shadowColor = '#583c2060';
    c.drawImage(art.title, -tw / 2, -th / 2, tw, th);
    c.restore();
    if (!card) {
      const f = smooth((fraction - 0.14) * 4);
      c.save();
      c.translate(w / 2, h * 0.915 + (1 - f) * h * 0.22);
      c.rotate(0.012);
      c.scale(scale, scale);
      c.fillStyle = navy;
      c.beginPath();
      c.roundRect(-325, -46, 650, 88, 26);
      c.fill();
      c.strokeStyle = yellow;
      c.lineWidth = 2;
      c.setLineDash([10, 6]);
      c.beginPath();
      c.roundRect(-316, -38, 632, 72, 20);
      c.stroke();
      type('Play free in your browser', 0, 0, 47, paper);
      c.restore();
    }
  }
  function finder(t) {
    const line = 6 * scale;
    c.save();
    c.globalAlpha = 0.9;
    c.shadowBlur = 2 * scale;
    c.shadowColor = '#543426';
    for (const x of [1, -1])
      for (const y of [1, -1]) {
        c.save();
        c.translate(x > 0 ? w * 0.045 : w * 0.955, y > 0 ? h * 0.075 : h * 0.925);
        c.scale(x, y);
        fill(paper, 0, 0, 105 * scale, line);
        fill(paper, 0, 0, line, 98 * scale);
        c.restore();
      }
    if (t % 0.8 < 0.6) {
      c.fillStyle = orange;
      c.strokeStyle = paper;
      c.lineWidth = 2 * scale;
      c.beginPath();
      c.arc(w * 0.915, h * 0.129, 13 * scale, 0, 2 * pi);
      c.fill();
      c.stroke();
    }
    c.restore();
  }
  function game(t, shot, end) {
    const [start, name, a, b, z1, z2, x, y, style] = shot;
    const f = clamp((t - start) / (end - start));
    const tick = Math.round(lerp(a, b, f)),
      z = lerp(z1, z2, smooth(f));
    if (style === 'title') {
      title(f);
      return;
    }
    expose(name, tick, style === 'hud', a === b ? t : tick / 120, [z, x, y]);
    if (style === 'photo') {
      const q = smooth(f * 2.7);
      paperBase();
      const r = 1 - q * 0.18;
      photo(picture, w / 2, h / 2, w * r, h * r, -q * 0.045);
      if (f < 0.23) {
        c.save();
        c.globalAlpha = 0.77 * (1 - smooth(f / 0.23));
        fill(paper);
        c.restore();
      }
    } else {
      c.drawImage(picture, 0, 0);
      if (style === 'finder') finder(t);
    }
  }
  window.captureFrame = (t, kind = 'reel') => {
    if (kind === 'cover') title(0, true);
    else if (kind === 'poster') {
      expose('perfect', 2218, false);
      c.drawImage(picture, 0, 0);
    } else if (kind === 'reel') {
      const i = shots.findLastIndex((a) => a[0] <= t);
      game(t, shots[i], shots[i + 1]?.[0] ?? duration);
    } else {
      expose(kind, t, true);
      c.drawImage(picture, 0, 0);
    }
    return output.toDataURL('image/jpeg', kind === 'reel' ? 0.955 : 0.94).split(',')[1];
  };
}
