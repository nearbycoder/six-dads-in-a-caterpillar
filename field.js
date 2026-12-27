import { guides } from './play/control-guide.js';
import { lines } from './play/lines.js';
import { names } from './play/engine.js';

const $ = (id) => document.getElementById(id);
const all = (selector) => [...document.querySelectorAll(selector)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const menu = document.querySelector('.menu');
function openMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
}
menu.addEventListener('click', () => openMenu(menu.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    openMenu(false);
    menu.focus();
  }
});
document.addEventListener('click', (e) => {
  if (!menu.contains(e.target)) openMenu(false);
});
document.addEventListener('focusin', (e) => {
  if (!e.target.closest('header')) openMenu(false);
});

const player = new Audio();
const pip = $('pip');
const movie = document.querySelector('video');
let firstShowing = true;
function silence() {
  player.pause();
  pip.setAttribute('aria-pressed', 'false');
  pip.querySelector('span').textContent = 'Hear Pip';
}
function play(key) {
  silence();
  player.src = 'assets/audio/' + key + '.mp3';
  player.volume = 0.8;
  player.play().catch(() => silence());
}
player.addEventListener('ended', silence);
pip.addEventListener('click', () => {
  if (pip.getAttribute('aria-pressed') === 'true') {
    silence();
    return;
  }
  play('that-jump');
  pip.setAttribute('aria-pressed', 'true');
  pip.querySelector('span').textContent = 'Stop';
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    cancelStart();
    movie.pause();
    silence();
  }
});

// An immediate tap shares the connection with both hero images. Give
// the movie one second of headroom while those requests are in flight.
let pendingStart;
function cancelStart() {
  clearTimeout(pendingStart);
  pendingStart = null;
  movie.removeAttribute('aria-busy');
}
function playFilm() {
  cancelStart();
  if ($('cinema').open && !document.hidden) movie.play().catch(() => {});
}
movie.addEventListener('play', cancelStart);
movie.addEventListener('progress', () => {
  if (pendingStart && movie.buffered.length && movie.buffered.end(0) >= 1) playFilm();
});

// The trailer remains a portable file link without JavaScript. No audio
// is started by scrolling, focus, hover or a URL fragment.
for (const trigger of all('.trailer'))
  trigger.addEventListener('click', (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || !$('cinema').showModal) return;
    e.preventDefault();
    silence();
    movie.poster = 'media/poster.webp';
    $('cinema').showModal();
    // WebKit may leave even a default caption track disabled. Enable
    // English on first play, then respect the viewer's own selection.
    if (firstShowing && movie.textTracks[0]) {
      movie.textTracks[0].mode = 'showing';
      firstShowing = false;
    }
    movie.currentTime = 0;
    // Keep the direct user gesture on data-saving or unknown connections.
    if (document.readyState !== 'complete' && !movie.readyState && navigator.connection?.saveData === false) {
      movie.setAttribute('aria-busy', 'true');
      movie.preload = 'auto';
      pendingStart = setTimeout(playFilm, 3500);
    } else playFilm();
  });
for (const dialog of all('dialog')) {
  dialog.querySelector('.close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => {
    const box = dialog.getBoundingClientRect();
    if (
      e.target === dialog &&
      (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
    )
      dialog.close();
  });
}
$('cinema').addEventListener('close', () => {
  cancelStart();
  movie.pause();
  $('cinema').querySelector('details').open = false;
});

const entries = [
  ['wave', 'The sack race', $('entry').querySelector('p').textContent, $('scene').alt],
  [
    'cake',
    'The cake stall',
    'Dad asked if we could stop here. I said yes. Then the awning stopped all six of them.',
    'A wave of dads climbs onto a gingham cake counter beneath a red and cream awning.',
  ],
  [
    'roof',
    'The grandstand',
    'Someone put the last bit of the race on the roof. Everyone downstairs could hear twelve shoes and one very bad knee.',
    'The caterpillar bounds up steps on the roof of the grandstand at sunset.',
  ],
  [
    'lights',
    'One more shoe',
    'When the first dad crossed the line, they got the medal out. I kept the camera on the last dad.',
    'Five yellow bulbs shine over the finish line. Len is still airborne just short of the sixth.',
  ],
  [
    'slide',
    'Back for seconds',
    'There’s a padded slide all the way back to the cake stall. For a little while we were the fastest team in school.',
    'All six dads slide backwards down a padded red chute.',
  ],
];
let current = 0;
const dots = document.querySelector('.dots');
const photos = entries.map(([key, title], i) => {
  const b = document.createElement('button');
  b.setAttribute('aria-label', 'Photo ' + (i + 1) + ', ' + title);
  b.setAttribute('aria-pressed', String(i === 0));
  b.addEventListener('click', () => view(i));
  dots.append(b);
  return b;
});
function view(index) {
  current = (index + photos.length) % photos.length;
  const [file, title, paragraph, alt] = entries[current];
  const scene = $('scene');
  scene.alt = alt;
  scene.src = 'media/' + file + '.webp';
  $('entry').querySelector('h3').textContent = title;
  $('entry').querySelector('p').textContent = paragraph;
  photos.forEach((b, i) => b.setAttribute('aria-pressed', String(current === i)));
  if ($('lightbox').open) large();
}
function large() {
  const box = $('lightbox'),
    image = box.querySelector('img');
  const [file, title, , alt] = entries[current];
  image.src = 'media/' + file + '.jpg';
  image.alt = alt;
  $('photo-title').textContent = title;
  if (!box.open) box.showModal();
}
$('enlarge').addEventListener('click', large);
$('prev').addEventListener('click', () => view(current - 1));
$('next').addEventListener('click', () => view(current + 1));
for (const id of ['course', 'lightbox']) {
  $(id).addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    view(current + (e.key === 'ArrowRight' ? 1 : -1));
    if (dots.contains(e.target)) photos[current].focus();
  });
}

// The taped print is Pip's little contact sheet of outtakes.
const hero = $('running');
const original = {
  alt: hero.alt,
  src: hero.getAttribute('src'),
  sizes: hero.sizes,
  set: hero.srcset,
  note: $('note').textContent,
};
let frame = 0;
const notes = [
  'All those knees!',
  'No cake until the end.',
  'Mind the roof, Dad!',
  'Don’t look down.',
  'We passed Mum twice.',
];
$('shutter').addEventListener('click', () => {
  frame = (frame + 1) % (entries.length + 1);
  const entry = entries[frame - 1];
  hero.srcset = entry ? '' : original.set;
  hero.src = entry ? 'media/' + entry[0] + '.webp' : original.src;
  hero.alt = entry ? entry[3] : original.alt;
  $('counter').textContent = String(frame + 1).padStart(2, '0');
  $('note').textContent = entry ? notes[frame - 1] : original.note;
  $('shutter').classList.remove('snapped');
  requestAnimationFrame(() => requestAnimationFrame(() => $('shutter').classList.add('snapped')));
  play('shutter');
});

function method(key) {
  for (const b of all('[data-input]')) b.setAttribute('aria-pressed', String(b.dataset.input === key));
  const list = $('guide');
  list.replaceChildren();
  for (const [control, instruction] of guides[key]) {
    const dt = document.createElement('dt'),
      dd = document.createElement('dd');
    dt.textContent = control;
    dd.textContent = instruction;
    list.append(dt, dd);
  }
}
for (const b of all('[data-input]')) b.addEventListener('click', () => method(b.dataset.input));
method(matchMedia('(pointer:coarse)').matches ? 'touch' : 'keys');

const quips = [
  ['bruno-everybody', 'bruno-go', 'bruno-lost'],
  ['dev-physics', 'dev-boing', 'dev-cake'],
  ['kit-shirt', 'kit-glasses', 'kit-off'],
  [],
  ['gus-knees', 'gus-again', 'gus-fly'],
  ['len-knee', 'len-pip', 'len-here'],
];
const cards = ['I meant to do that.', 'How’s my hair?', 'Ten out of ten for the landing.'];
const uses = Array(6).fill(0);
const dads = all('[data-dad]');
const text = (str) => ($('quote').querySelector('span').textContent = str);
let demo;
async function getTeam() {
  if (!demo) demo = import('./team.js').then((module) => module.mount($('crew'), reduce));
  return demo;
}
function talk(id) {
  const n = uses[id]++ % 3;
  for (const b of dads) b.setAttribute('aria-pressed', String(Number(b.dataset.dad) === id));
  const line = quips[id][n];
  silence();
  if (line) play(line);
  text(names[id] + (line ? ' — “' + lines[line][1] + '”' : ' holds up a sign — “' + cards[n] + '”'));
  getTeam()
    .then((team) => team.pick(id))
    .catch(() => {});
}
for (const b of dads) b.addEventListener('click', () => talk(Number(b.dataset.dad)));
$('crew').addEventListener('click', (e) => {
  const r = $('crew').getBoundingClientRect();
  talk(5 - Math.max(0, Math.min(5, Math.floor(((e.clientX - r.left) / r.width) * 6))));
});
$('test-hop').addEventListener('click', async () => {
  try {
    const team = await getTeam();
    for (const b of dads) b.setAttribute('aria-pressed', 'false');
    text('Follow the stripes from Bruno to Len.');
    team.hop();
  } catch {
    text('Open the race to try your hop.');
  }
});
const lazy = new IntersectionObserver(
  (entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      lazy.unobserve(target);
      if (target.id === 'dads') {
        getTeam().catch(() => {
          $('crew').hidden = true;
        });
      } else {
        target.classList.add('nearby');
      }
    }
  },
  { rootMargin: '550px' },
);
for (const block of all('#dads, .kid, .ref')) lazy.observe(block);

const rulings = [
  '4.80 m. That’s quite far enough.',
  '4.80 m. The last 20 cm are school property.',
  '4.80 m. Appeal denied.',
  '4.80 m. My other shoe agrees.',
];
let appeals = 0;
document.querySelector('.tape').addEventListener('click', () => {
  document.querySelector('.blade i').hidden = false;
  document.querySelector('.appeal').classList.add('checked');
  $('decision').textContent = rulings[appeals++ % rulings.length];
  if (!reduce.matches)
    document
      .querySelector('.ref')
      .animate(
        [
          { transform: 'rotate(-6deg)' },
          { transform: 'rotate(2deg) translateY(-5px)' },
          { transform: 'rotate(-6deg)' },
        ],
        { duration: 330 },
      );
});
