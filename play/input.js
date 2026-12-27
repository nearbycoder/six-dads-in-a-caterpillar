import { DRIVE, BRAKE, HOP, BUNCH } from './engine.js';

const driveKeys = {
  KeyD: DRIVE,
  ArrowRight: DRIVE,
  KeyA: BRAKE,
  ArrowLeft: BRAKE,
  Space: HOP,
  KeyW: HOP,
  ArrowUp: HOP,
  ShiftLeft: BUNCH,
  ShiftRight: BUNCH,
};
const button = (pad, n) => !!pad?.buttons?.[n]?.pressed;
const combine = (items) => {
  let mask = 0;
  for (const v of items) mask |= v;
  return mask;
};

export function bindControls({ stage, unlock, pause, retry, mute, menu, cancel, device, playing, falling }) {
  const canvas = stage.querySelector('canvas');
  const keys = new Map(),
    pointers = new Map();
  let cruise = false,
    gamepad = 0,
    pressedHop = false,
    deviceName = matchMedia('(pointer:coarse)').matches ? 'touch' : 'keys';
  let prev = [],
    direction = '',
    repeatAt = 0,
    buttons = 0,
    havePad = false,
    blockedPad = 0;
  const mice = new Map();
  const driveButton = document.querySelector('[data-key="1"]');
  const controls = [...document.querySelectorAll('[data-key]')];
  const previousButtons = new WeakMap();
  function active(mode) {
    if (deviceName === mode) return;
    deviceName = mode;
    device(deviceName);
  }
  function focusField() {
    canvas.focus({ preventScroll: true });
  }
  function nextItem(delta) {
    const list = menu();
    if (!list.length) return;
    let index = list.indexOf(document.activeElement);
    if (index < 0) index = delta > 0 ? -1 : 0;
    const item = list[(index + delta + list.length) % list.length];
    item.focus({ preventScroll: true });
    item.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  function navigate(dir) {
    const el = document.activeElement;
    const step = dir === 'left' || dir === 'up' ? -1 : 1;
    if ((dir === 'left' || dir === 'right') && el?.type === 'range') {
      if (step > 0) el.stepUp();
      else el.stepDown();
      el.dispatchEvent(new Event('input', { bubbles: true }));
    } else nextItem(step);
  }
  function clear() {
    cruise = false;
    gamepad = 0;
    keys.clear();
    pointers.clear();
    mice.clear();
    pressedHop = false;
    repeatAt = Infinity;
    drawMask(0);
  }
  function drawMask(mask) {
    if (mask === buttons && driveButton.getAttribute('aria-pressed') === String(cruise)) return;
    buttons = mask;
    for (const el of controls) {
      const on = Boolean(mask & Number(el.dataset.key));
      if (previousButtons.get(el) !== on) el.classList.toggle('held', on);
      previousButtons.set(el, on);
    }
    driveButton.setAttribute('aria-pressed', String(cruise));
    driveButton.setAttribute('aria-label', cruise ? 'Jogging, tap to coast' : 'Jog at a steady pace');
    driveButton.querySelector('.action-name').textContent = cruise ? 'Jogging' : 'Jog';
  }
  function mask() {
    const pad = gamepad | combine(keys.values()) | combine(pointers.values());
    let bits = pad;
    if (pressedHop) bits |= HOP;
    pressedHop = false;
    if (cruise && !(bits & BRAKE)) bits |= DRIVE;
    // A single mouse can dig in on the brake pad during a slide.
    if (deviceName === 'pointer' && falling() && bits & BRAKE) bits |= BUNCH;
    drawMask(bits);
    return bits;
  }
  window.addEventListener('keydown', (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey) return;
    active('keys');
    if (e.code === 'KeyM') {
      e.preventDefault();
      if (!e.repeat) mute();
      return;
    }
    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault();
      if (!e.repeat) (playing() ? pause : cancel)();
      return;
    }
    if (!playing()) {
      if (e.key.startsWith('Arrow')) {
        e.preventDefault();
        navigate(e.key.substring(5).toLowerCase());
      } else if (e.code === 'Enter' && e.target.type === 'checkbox') {
        e.preventDefault();
        if (!e.repeat) e.target.click();
      } else if ((e.code === 'Space' || e.code === 'Enter') && e.target === document.body) {
        e.preventDefault();
        if (!e.repeat) menu()[0]?.click();
      }
      return;
    }
    if (e.code === 'KeyR') {
      e.preventDefault();
      if (!e.repeat) retry();
      return;
    }
    if (e.code === 'Space' && e.target.closest('#tools')) return;
    const key = driveKeys[e.code];
    if (!key) return;
    e.preventDefault();
    if (e.repeat) return;
    unlock();
    if (key & (DRIVE | BRAKE)) cruise = false;
    if (key === HOP) pressedHop = true;
    keys.set(e.code, key);
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    if (playing() && driveKeys[e.code] && !e.target.closest('#tools')) e.preventDefault();
  });
  // Pointer capture keeps the release paired with the right finger even
  // if a thumb slides off its pad or the viewport changes size.
  function pressLeft(key, field) {
    if (key === DRIVE) cruise = !cruise;
    if (key === HOP) {
      pressedHop = true;
      if (field) cruise = true;
    }
  }
  // Subsequent mouse buttons change the buttons bitfield on pointermove.
  // Keeping their states separate allows a right-click rebound in mid-hop.
  function mouseButtons(e) {
    const info = mice.get(e.pointerId);
    if (!info) return;
    if (e.buttons & 1 && !(info.buttons & 1)) pressLeft(info.key, info.field);
    info.buttons = e.buttons;
    const left = e.buttons & 1 && info.key !== DRIVE ? info.key : 0;
    pointers.set(e.pointerId, left | (e.buttons & 2 ? BUNCH : 0) | (e.buttons & 4 ? BRAKE : 0));
  }
  function pointer(e) {
    if (!playing()) return;
    e.preventDefault();
    focusField();
    unlock();
    const isMouse = e.pointerType === 'mouse';
    active(isMouse ? 'pointer' : 'touch');
    const key = Number(e.currentTarget.dataset.key) || HOP;
    const field = e.currentTarget === canvas;
    if (isMouse) {
      mice.set(e.pointerId, { key, field, buttons: 0 });
      mouseButtons(e);
    } else {
      pressLeft(key, field);
      if (key !== DRIVE) pointers.set(e.pointerId, key);
    }
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
  }
  function release(e) {
    pointers.delete(e.pointerId);
    mice.delete(e.pointerId);
  }
  for (const el of [...controls, canvas]) {
    el.addEventListener('pointerdown', pointer);
    el.addEventListener('lostpointercapture', release);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('dragstart', (e) => e.preventDefault());
  }
  window.addEventListener('pointermove', mouseButtons);
  for (const name of ['pointerup', 'pointercancel']) window.addEventListener(name, release);
  window.addEventListener(
    'pointerdown',
    (e) => active(e.pointerType === 'mouse' ? 'pointer' : 'touch'),
    true,
  );
  function poll(now) {
    let pads;
    try {
      pads = navigator.getGamepads?.();
    } catch {
      return;
    }
    const p = pads && Array.from(pads).find((p) => p?.connected !== false && p?.buttons?.length >= 12);
    if (!p) {
      gamepad = 0;
      prev = [];
      direction = '';
      blockedPad = 0;
      if (havePad && playing()) pause();
      havePad = false;
      return;
    }
    havePad = true;
    const b = Array.from({ length: 16 }, (_, i) => button(p, i));
    const edge = (i) => b[i] && !prev[i];
    const axisX = p.axes[0] || 0,
      axisY = p.axes[1] || 0;
    const dir =
      b[12] || axisY < -0.55
        ? 'up'
        : b[13] || axisY > 0.55
          ? 'down'
          : b[14] || axisX < -0.48
            ? 'left'
            : b[15] || axisX > 0.48
              ? 'right'
              : '';
    const fresh = b.some((x, i) => x && !prev[i]) || (dir && dir !== direction);
    if (fresh) active('pad');
    // Selecting or leaving a menu must not queue a jump on the first
    // gameplay frame. Require a fresh press after that button comes up.
    if (!b[0]) blockedPad &= ~HOP;
    if (!b[1]) blockedPad &= ~BUNCH;
    if (playing()) {
      repeatAt = Infinity;
      if (fresh) unlock();
      gamepad =
        (axisX > 0.34 || b[15] || b[7] ? DRIVE : 0) |
        (axisX < -0.34 || b[14] || b[2] || b[6] ? BRAKE : 0) |
        (b[0] && !(blockedPad & HOP) ? HOP : 0) |
        ((b[1] && !(blockedPad & BUNCH)) || b[4] || b[5] ? BUNCH : 0);
      if (edge(9) || edge(8)) pause();
      else if (edge(3)) retry();
    } else {
      gamepad = 0;
      if (b[0]) blockedPad |= HOP;
      if (b[1]) blockedPad |= BUNCH;
      if (edge(1) || edge(9)) cancel();
      else if (edge(0)) {
        const list = menu();
        (list.includes(document.activeElement) ? document.activeElement : list[0])?.click();
      } else if (dir && (dir !== direction || now >= repeatAt)) {
        navigate(dir);
        repeatAt = now + (dir !== direction ? 355 : 145);
      }
    }
    prev = b;
    direction = dir;
  }
  const loseFocus = () => {
    if (playing()) pause();
    clear();
  };
  window.addEventListener('blur', loseFocus);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) loseFocus();
  });
  return {
    mask,
    clear,
    poll,
    focusField,
    get device() {
      return deviceName;
    },
    get cruise() {
      return cruise;
    },
    set cruise(value) {
      cruise = !!value;
    },
  };
}
