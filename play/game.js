import { guides } from './control-guide.js';
import { loadRace, phases, time, HZ, RUN, TRIP, SLIDE, PHOTO } from './engine.js';
import { loadArt, artURL } from './paint.js';
import { makeScene } from './scene.js';
import { raceHud, tip } from './hud.js';
import { bindControls } from './input.js';
import { Director } from './director.js';
import { Mixer, levels } from './audio.js';
import { finishPhoto, keepsake } from './photo.js';
import { get, put, record, valid, player, rebuild, resume } from './tape.js';

const $ = (id) => document.getElementById(id);
const pages = ['title', 'race', 'guide', 'break', 'settings', 'win', 'loading'];
const options = {
  ...levels,
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
  captions: true,
  tips: true,
  showGhost: true,
};
const stored = get('settings', {});
for (const p of Object.keys(options)) {
  if (typeof stored?.[p] === typeof options[p]) options[p] = stored[p];
}
const mixer = new Mixer(options);
let page = 'loading',
  parent = 'title',
  pausedCaption = null;
let engine, game, art, painter, ghostEngine, ghost, inputs;
let log = [],
  activeName = '',
  recent = get('saved'),
  best = get('best');
if (!valid(recent?.log)) recent = null;
if (!valid(best?.log) || !Number.isInteger(best?.ticks)) best = null;
let albumId = 0,
  flipping = false,
  finishAt = 0,
  previousTime = 0,
  accumulator = 0,
  clock = 0,
  waiting = true;
let pausedCruise = false,
  paintAt = -1,
  margin = {},
  messageTimer,
  sinceStart = 0,
  photoUrl;
let runCount = Number(get('starts', 0)) || 0;
const director = new Director(mixer, caption);
const portrait = $('memory');
const reduced = () => options.reduced;

function caption(entry) {
  pausedCaption = entry;
  const box = $('caption');
  if (!entry || (!options.captions && !entry.silent) || !['race', 'win'].includes(page)) {
    box.hidden = true;
    return;
  }
  box.classList.toggle('written', !!entry.silent);
  box.querySelector('strong').textContent = entry.name;
  box.querySelector('span').textContent = entry.body;
  box.hidden = false;
}
function notice(body) {
  clearTimeout(messageTimer);
  $('notice').textContent = body;
  $('notice').hidden = false;
  messageTimer = setTimeout(() => ($('notice').hidden = true), 2600);
}
function menu() {
  if (page === 'race' || page === 'loading') return [];
  const els = [...$(page).querySelectorAll('button, a, input')];
  if (page === 'title' || page === 'win') els.push(...$('tools').querySelectorAll('button'));
  return els.filter((el) => !el.disabled && el.getClientRects().length);
}
function focus(item) {
  item?.focus({ preventScroll: true });
}
function go(next, focusId) {
  const embeddedIntro = page === 'loading' && window.top !== window.self && !document.hasFocus();
  page = next;
  document.body.dataset.page = page;
  for (const id of pages) $(id).hidden = id !== page;
  $('tools').hidden = !['title', 'race', 'win'].includes(page);
  $('pause').hidden = page !== 'race';
  $('prefs').hidden = page !== 'title';
  $('shade').hidden = page === 'race' || page === 'title' || page === 'loading';
  $('caption').hidden = true;
  if (page === 'race' || page === 'win') caption(pausedCaption);
  $(page).scrollTop = 0;
  if (page === 'race') inputs.focusField();
  else if (!embeddedIntro) focus(focusId ? $(focusId) : menu()[0]);
  $('track').style.pointerEvents = page === 'race' ? 'auto' : 'none';
  inputs?.clear();
  previousTime = performance.now();
  accumulator = 0;
  paintAt = -1;
}
function save() {
  if (!log.length || !game || game.state.mode === PHOTO) return;
  recent = { log, ticks: game.state.tick };
  if (!put('saved', recent) && !get('temporary')) {
    put('temporary', true);
  }
}
function title() {
  albumId++;
  finishAt = 0;
  mixer.stop();
  caption(null);
  game.reset();
  ghost = null;
  $('start').querySelector('span').textContent = recent
    ? 'Continue · ' + time(recent.ticks, false)
    : best
      ? 'Race again'
      : 'Start race';
  $('fresh').hidden = !recent;
  $('record').hidden = !best;
  $('record').querySelector('span').textContent = best ? 'Best ' + time(best.ticks) : '';
  go('title', 'start');
}
function start(restore = false) {
  albumId++;
  mixer.unlock();
  mixer.stop();
  caption(null);
  const saved = restore && recent;
  const continuing = !!(saved && resume(game, saved.log));
  if (!continuing) {
    game.reset();
    recent = null;
    put('saved', null);
  }
  log = continuing ? [...saved.log] : [];
  waiting = !continuing;
  sinceStart = performance.now();

  ghost = best && options.showGhost ? player(ghostEngine, best.log) : null;
  if (ghost && continuing) syncGhost();
  activeName = '';
  finishAt = 0;
  go('race');
  director.start(game.state, continuing, runCount > 0);
  if (inputs.device === 'pad')
    setTimeout(() => {
      if (page === 'race' && !options.muted && mixer.ctx?.state === 'suspended')
        notice('Your browser needs a tap or a key for sound.');
    }, 900);
  if (!continuing) {
    runCount++;
    put('starts', runCount);
  }
  if (!portrait.getAttribute('src')) portrait.src = artURL('portrait');
}
function syncGhost() {
  if (!best || !ghost) return;
  for (let n = 0; n < Math.min(game.state.tick, best.ticks); n++) ghost.step();
}
function pause() {
  if (page !== 'race' || game.state.mode === PHOTO) return;
  pausedCruise = inputs.cruise;
  save();
  mixer.pause();
  const s = game.state;
  $('progress').textContent =
    phases[s.stage] + ' · ' + time(s.tick) + ' · ' + Math.floor(s.progress * 100) + '%';
  $('volatile').hidden = !get('temporary');
  $('leave').textContent = get('temporary') || !s.tick ? 'Return to start' : 'Save & return to start';
  go('break', 'resume');
}
function unpause() {
  const toggled = !!(options.showGhost && best) !== !!ghost;
  if (toggled) {
    ghost = options.showGhost ? player(ghostEngine, best.log) : null;
    syncGhost();
  }
  mixer.unlock();
  go('race');
  inputs.cruise = pausedCruise;
  sinceStart = performance.now() - (game.state.tick * 1000) / HZ;
}
function cancel() {
  if (page === 'guide' || page === 'settings') go(parent, parent === 'break' ? 'resume' : 'start');
  else if (page === 'break') unpause();
  else if (page === 'win') title();
}
function guide(method) {
  for (const tab of document.querySelectorAll('.tab'))
    tab.setAttribute('aria-pressed', String(method === tab.dataset.method));
  const dl = $('instructions');
  dl.replaceChildren();
  for (const [action, body] of guides[method]) {
    const k = document.createElement('dt'),
      v = document.createElement('dd');
    k.textContent = action;
    v.textContent = body;
    dl.append(k, v);
  }
}
function openInfo(next) {
  parent = page;
  if (next === 'guide') guide(inputs.device);
  go(next);
  if (next === 'guide') focus(document.querySelector('.tab[aria-pressed=true]'));
}
function settings() {
  put('settings', options);
  $('sound')
    .querySelector('use')
    .setAttribute('href', '../assets/icons.svg#' + (options.muted ? 'mute' : 'audio'));
  const word = options.muted ? 'Unmute' : 'Mute';
  $('sound').title = word + ' (M)';
  $('sound').setAttribute('aria-label', word);
  for (const el of document.querySelectorAll('.option input')) el.checked = options[el.id];
  document.body.dataset.reduce = options.reduced;
  mixer.update();
}
function mute() {
  if (page !== 'break' && page !== 'settings') mixer.unlock();
  options.muted = !options.muted;
  settings();
}
function setupMenus() {
  for (const [id, name] of [
    ['voice', 'Voices'],
    ['music', 'Music'],
    ['fx', 'Effects'],
  ]) {
    const row = document.createElement('label'),
      slider = document.createElement('input'),
      out = document.createElement('output');
    slider.type = 'range';
    slider.min = 0;
    slider.max = 100;
    slider.step = 1;
    slider.value = Math.round(options[id] * 100);
    slider.setAttribute('aria-label', name);
    out.value = slider.value;
    slider.oninput = () => {
      out.value = slider.value;
      options[id] = Number(slider.value) / 100;
      settings();
    };
    row.append(name, slider, out);
    $('sliders').append(row);
  }
  for (const el of document.querySelectorAll('.option input'))
    el.onchange = () => {
      options[el.id] = el.checked;
      settings();
    };
  settings();
  const clicks = {
    record: openBest,
    start: () => start(true),
    fresh: () => start(),
    pause,
    resume: unpause,
    again: () => start(),
    leave: () => {
      save();
      title();
    },
    rerun: () => {
      options.showGhost = true;
      settings();
      start();
    },
    done: title,
    sound: mute,
    flip: flipPhoto,
  };
  for (const [id, fn] of Object.entries(clicks)) $(id).onclick = fn;
  document.querySelector('.flip').onclick = flipPhoto;
  for (const tab of document.querySelectorAll('.tab')) tab.onclick = () => guide(tab.dataset.method);
  for (const b of document.querySelectorAll('.return')) b.onclick = cancel;
  for (const id of ['learn', 'help', 'prefs', 'options'])
    $(id).onclick = () => openInfo(id === 'help' || id === 'learn' ? 'guide' : 'settings');
  if (document.fullscreenEnabled) {
    $('fullscreen').hidden = false;
    $('fullscreen').onclick = async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await $('game').requestFullscreen();
      } catch {
        notice('Full screen is unavailable here.');
      }
    };
  }
  for (const event of ['pointerdown', 'keydown'])
    window.addEventListener(
      event,
      () => {
        if (page === 'race' && mixer.ctx?.state === 'suspended') mixer.unlock();
      },
      { capture: true },
    );
  window.addEventListener('pagehide', () => {
    if (page === 'race' || page === 'break') save();
  });
}
function flipPhoto() {
  flipping = !flipping;
  $('memory').hidden = flipping;
  $('snapshot').hidden = !flipping;
  $('signed').textContent = flipping ? 'The last shoe, by a whisker.' : 'We got you in it, Dad.';
  mixer.play('shutter', 0.52);
}
function finish(now) {
  waiting = false;
  finishAt = now;
  const s = game.state;
  const isBest = !best || s.tick < best.ticks;
  if (isBest) {
    best = { ticks: s.tick, log };
    put('best', best);
  }
  recent = null;
  put('saved', null);
  prepareAlbum(isBest ? 'New best time' : 'Best ' + time(best.ticks));
}
function openBest() {
  if (!best || !rebuild(game, best.log) || game.state.mode !== PHOTO || game.state.tick !== best.ticks) {
    game.reset();
    best = null;
    put('best', null);
    title();
    notice('This saved run is from a different course.');
    return;
  }
  mixer.unlock();
  mixer.play('shutter', 0.5);
  if (!portrait.getAttribute('src')) portrait.src = artURL('portrait');
  prepareAlbum('Your best finish');
  go('win', 'done');
}
function prepareAlbum(note) {
  const s = game.state;
  $('time').textContent = time(s.tick);
  $('win-note').textContent = note;
  $('ribbon').hidden = !!s.falls;
  $('stats').textContent =
    s.waves +
    ' hops · ' +
    s.falls +
    ' fall' +
    (s.falls === 1 ? '' : 's') +
    ' · ' +
    s.saved +
    ' save' +
    (s.saved === 1 ? '' : 's');
  $('medals').textContent =
    !s.falls && !s.misses
      ? 'Perfect wave · No falls or missed turns'
      : !s.falls
        ? 'Clean run · Nobody went limp'
        : !s.bonks
          ? 'No head bumps · Still together'
          : s.bonks + ' head bump' + (s.bonks === 1 ? '' : 's') + ' · Still together';
  flipping = false;
  $('memory').hidden = false;
  $('snapshot').hidden = true;
  $('signed').textContent = 'We got you in it, Dad.';
  const actual = finishPhoto(s, art, engine.course);
  $('snapshot').src = actual.toDataURL('image/jpeg', 0.93);
  if (photoUrl) URL.revokeObjectURL(photoUrl);
  $('download').removeAttribute('href');
  const thisRun = ++albumId;
  portrait
    .decode()
    .catch(() => null)
    .then(() => {
      if (thisRun !== albumId) return;
      if (!portrait.naturalWidth) {
        $('memory').hidden = true;
        $('snapshot').hidden = false;
      }
      const canvas = keepsake(portrait.naturalWidth ? portrait : actual, actual, s, art.kit);
      canvas.toBlob((blob) => {
        if (blob && thisRun === albumId) {
          photoUrl = URL.createObjectURL(blob);
          $('download').href = photoUrl;
        }
      }, 'image/png');
    });
}
let previousSize = '';
function paint(now) {
  const s = game.state;
  paintAt = now;
  painter.draw(s, {
    ghostState: ghost?.state,
    seconds: page === 'title' || waiting || finishAt ? clock : s.tick / HZ,
    reduce: reduced(),
    after: page === 'race' ? (c, v, w, h) => raceHud(c, v, w, h, s, art, margin, false, ghost?.state) : null,
  });
}
function resize() {
  const box = $('game').getBoundingClientRect();
  if (!box.width || !box.height) return;
  const signature = [box.width, box.height, devicePixelRatio].join(',');
  if (signature === previousSize) return;
  previousSize = signature;
  painter.resize(box.width, box.height, devicePixelRatio || 1);
  const safe = getComputedStyle($('settings'));
  margin = {
    x: parseFloat(safe.paddingLeft) || 12,
    y: parseFloat(safe.paddingTop) || 12,
    right: parseFloat(safe.paddingRight) || 12,
  };
  paintAt = -1;
  // Changing canvas dimensions clears its buffer, so redraw in the same task.
  if (page !== 'loading') paint(performance.now());
}
function setCoach(s) {
  const message =
    options.tips || s.mode === TRIP || s.mode === SLIDE ? tip(s, inputs.device, inputs.cruise) : '';
  const hint = $('hint');
  if (hint.textContent !== message || hint.hidden === !!message) {
    hint.textContent = message;
    hint.hidden = !message;
  }
  hint.classList.toggle('urgent', s.mode === TRIP || s.mode === SLIDE);
  const status =
    phases[s.stage] + ' · ' + s.bulbs + ' across · ' + s.falls + (s.falls === 1 ? ' fall' : ' falls');
  if (activeName !== status) {
    activeName = status;
    $('aria-race').textContent = status;
  }
}
function frame(now) {
  inputs.poll(now);
  let elapsed = Math.min(0.125, Math.max(0, (now - previousTime) / 1000));
  previousTime = now;
  clock += elapsed;
  const s = game.state;
  if (page === 'race' && !finishAt) {
    accumulator += elapsed;
    while (accumulator >= 1 / HZ) {
      const mask = inputs.mask();
      accumulator -= 1 / HZ;
      if (waiting && !mask) {
        director.drain(Math.floor(((now - sinceStart) * HZ) / 1000));
        continue;
      }
      if (waiting) {
        // Dialogue can start before the first step. Rebase its deadlines
        // so the race clock is determined by inputs alone.
        const delay = Math.floor(((now - sinceStart) * HZ) / 1000);
        director.deadline -= delay;
        director.busy -= delay;
        for (const item of director.pending) {
          item.tick -= delay;
          item.expire -= delay;
        }
        waiting = false;
      }
      game.step(mask);
      record(log, mask);
      if (ghost) ghost.step();
      director.tick(s);
      if (s.mode === PHOTO) {
        finish(now);
        break;
      }
      if (s.tick % (HZ * 3) === 0) save();
    }
    setCoach(s);
  }
  if (finishAt && (page === 'race' || page === 'win')) {
    const ticks = Math.floor(((now - finishAt) * HZ) / 1000);
    director.drain(s.tick + ticks);
    if (page === 'race' && ticks > 169) go('win', 'rerun');
  }
  const still = options.reduced || page !== 'title';
  const shouldPaint = paintAt < 0 || page === 'race' || (!still && now - paintAt >= 1000 / 30);
  if (shouldPaint) paint(now);
  requestAnimationFrame(frame);
}
function showDevice(method) {
  document.body.dataset.device = method;
  const keys = method === 'pad' ? ['X', '→', 'B', 'A'] : ['A', 'D', 'Shift', 'Space'];
  document.querySelectorAll('.pedal kbd').forEach((label, i) => (label.textContent = keys[i]));
}
async function ready() {
  [engine, art] = await Promise.all([loadRace(), loadArt()]);
  game = engine.create();
  ghostEngine = engine.create();
  painter = makeScene($('track'), art, engine.course);
  inputs = bindControls({
    stage: $('game'),
    unlock: () => mixer.unlock(),
    pause,
    retry: () => start(),
    mute,
    menu,
    cancel,
    device: showDevice,
    playing: () => page === 'race' && !finishAt,
    falling: () => game.state.mode !== RUN,
  });
  showDevice(inputs.device);
  setupMenus();
  guide(inputs.device);
  resize();
  title();
  new ResizeObserver(resize).observe($('game'));
  // Let longer captions wrap without ever covering a coaching tip.
  new ResizeObserver(() => {
    $('hint').style.setProperty('--captionHeight', $('caption').offsetHeight + 'px');
  }).observe($('caption'));
  window.addEventListener('resize', resize);
  window.visualViewport?.addEventListener('resize', resize);
  requestAnimationFrame(frame);
}
ready().catch((error) => {
  console.error(error);
  $('loading').querySelector('[role=status]').textContent = 'The race couldn’t load. Check your connection.';
  const b = document.createElement('button');
  b.className = 'big main';
  b.textContent = 'Try again';
  b.onclick = () => location.reload();
  $('loading').append(b);
});
