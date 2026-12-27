import { RUN, TRIP, SLIDE, PHOTO, ARCH, NOODLE, AWNING, STEP, BUNCH, HZ } from './engine.js';
import { lines } from './lines.js';
import { get, put } from './tape.js';

// Pip narrates once per new stretch of track. Short reactions have a quiet
// period and cannot interrupt a story beat. The suit can always keep moving.
const story = [
  [1060, 'dad'],
  [2350, 'missing'],
  [3660, 'shirt'],
  [4510, 'cake'],
  [5500, 'stitches'],
  [6750, 'photos'],
  [8660, 'climb'],
  [10350, 'timer'],
  [11820, 'wait'],
];
const later = [
  [1170, 'echo'],
  [2650, 'len-here'],
  [4050, 'dev-cake'],
  [4960, 'string'],
  [6810, 'awning'],
  [8870, 'brace'],
  [10260, 'held'],
  [11730, 'shoe'],
];
const gripes = [
  ['bruno-lost', 'bruno-everybody', 'bruno-brace'],
  ['dev-boing', 'dev-physics'],
  ['kit-glasses', 'kit-off', 'kit-shirt', 'kit-dear', 'kit-shoe'],
  ['rafi'],
  ['gus-knees', 'gus-again'],
  ['len-knee', 'len-wait', 'len-here'],
];
const victory = ['bruno-us', 'dev-six', 'gus-right', 'len-spot', 'perfect'];
const rafi = ['I meant to do that.', 'How’s my hair?', 'Ten out of ten for the landing.'];

export class Director {
  constructor(mixer, caption) {
    this.mix = mixer;
    this.caption = caption;
    this.counts = get('voices', {}) ?? {};
    if (typeof this.counts !== 'object') this.counts = {};
  }
  start(s, continuing = false, again = false) {
    this.mix.stop();
    this.mix.musicOn();
    this.mix.warm();
    this.caption(null);
    this.again = again;
    this.last = s.tick;
    this.busy = 0;
    this.deadline = 0;
    this.pending = [];
    this.seen = new Set();
    this.lastX = s.furthest;
    this.oldKeys = s.keys;
    this.oldBulbs = s.bulbs;
    this.oldSaved = s.saved;
    this.oldRebound = s.rebound;
    this.oldClean = s.clean;
    this.oldMode = s.mode;
    this.oldHops = s.dads.map((d) => d.hops);
    this.oldLand = s.dads.map((d) => d.landings);
    this.nextReaction = 0;
    this.feedbackAt = 0;
    this.footClock = 0;
    this.showing = false;
    if (!continuing) {
      if (!again) {
        this.speak('opening', s.tick);
        this.queue('sack', s.tick + 478, 5);
      } else if (this.uses('bruno-go') < 1) this.speak('bruno-go', s.tick);
      else if (this.uses('gus-right') < 1) this.speak('gus-right', s.tick);
    }
  }
  uses(id) {
    return Number(this.counts[id]) || 0;
  }
  queue(id, tick, wait = 3) {
    if (id) this.pending.push({ id, tick, expire: tick + HZ * wait });
  }
  speak(id, tick) {
    let line = lines[id];
    if (id === 'rafi') line = ['Rafi’s sign', rafi[this.uses(id) % rafi.length], 2.2];
    if (!line) return;
    const [name, body, duration] = line;
    this.showing = true;
    this.caption({ name, body, silent: id === 'rafi' });
    if (id !== 'rafi') this.mix.say(id);
    this.deadline = tick + Math.ceil(Math.max(1.85, duration + 0.1) * HZ);
    this.busy = this.deadline + 67;
    this.counts[id] = this.uses(id) + 1;
    this.seen.add(id);
    put('voices', this.counts);
  }
  pick(pool) {
    const items = pool.filter((k) => !this.seen.has(k));
    return items.sort((a, b) => this.uses(a) - this.uses(b))[0];
  }
  react(s) {
    const t = s.tick,
      r = s.reason,
      i = s.who;
    if (r !== ARCH && t < this.nextReaction) return;
    const old = this.uses('that-jump');
    let key;
    if (r === ARCH) key = this.pick(['medal', 'slide', 'view', 'less']);
    else if (r === NOODLE && !this.seen.has('noodle') && !this.uses('noodle')) key = 'noodle';
    else if (i > 3 && !this.seen.has('that-jump') && old < 2) key = 'that-jump';
    else if (i === 3 && !this.uses('rafi')) key = 'rafi';
    else if (r === AWNING) key = this.pick(['awning', 'sponge', 'string']);
    else if (r === STEP) key = this.pick(['save', 'brace', 'view']);
    else if (s.falls % 2 === 1 || s.falls < 3) key = this.pick(gripes[i]);
    if (!key && s.falls % 3 === 1) key = this.pick(gripes[i]);
    if (r === ARCH) {
      this.mix.hush();
      this.busy = t;
      this.caption(null);
      this.pending = [];
    }
    // Early reset loops wear a joke out fastest. Avoid repeating the
    // same voice clip during the first twelve seconds of a retry.
    if (this.again && t < 12 * HZ && this.uses(key)) return;
    if (key) {
      this.nextReaction = t + HZ * 5;
      this.queue(key, t + 25, r === ARCH ? 5 : 2.55);
    }
  }
  tick(s) {
    const m = this.mix,
      t = s.tick;
    if (this.showing && t >= this.deadline) {
      this.caption(null);
      this.showing = false;
    }
    if (s.mode === PHOTO && this.oldMode !== PHOTO) {
      m.off('strides', 0.65);
      m.off('field', 0.9);
      m.off('feet');
      m.play('hooray', 0.7);
      m.play('shutter', 0.86);
      m.play('fanfare', 0.8, 1, 'music', false, 26.1);
      this.pending = [];
      if (!this.uses('six')) {
        this.queue('six', t + 102, 4);
        this.queue('lens', t + 539, 5);
        this.queue('stitched', t + 1097, 5);
        this.queue('laughing', t + 1580, 5);
      } else {
        this.queue(!s.bonks ? 'perfect' : this.pick(victory), t + 106, 6);
        this.queue('on-end', t + 535, 4);
      }
    }
    if (t >= this.footClock) {
      this.footClock = t + 12;
      m.steps(s.mode !== RUN ? 0 : (Math.abs(s.dads[0].vx) * s.dads.filter((d) => !d.air).length) / 6);
    }
    if (s.bulbs !== this.oldBulbs) {
      const plus = s.bulbs > this.oldBulbs;
      m.play(
        plus ? 'bell' : 'pop',
        s.bulbs === 6 ? 0.59 : 0.36,
        0.78 + Math.max(this.oldBulbs, s.bulbs) * 0.103,
      );
      this.oldBulbs = s.bulbs;
    }
    if (s.keys & BUNCH && !(this.oldKeys & BUNCH)) m.play('stitch', 0.42);
    if (s.kick > 0 && this.oldKeys & BUNCH && !(s.keys & BUNCH)) m.play('spring', 0.44, 1.39);
    if (s.rebound > this.oldRebound) {
      this.queue(this.pick(['dev-physics', 'gus-fly']), t + 20);
      this.oldRebound = s.rebound;
    }
    if (s.saved > this.oldSaved) {
      this.oldSaved = s.saved;
      m.play('pop', 0.56, 1.33);
      this.queue(this.pick(['held', 'bruno-got', 'len-here']), t + 22);
    }
    if (s.mode !== this.oldMode) {
      if (s.mode === TRIP) {
        m.play(s.reason === NOODLE ? 'thump' : 'bonk', 0.8, s.reason === ARCH ? 0.8 : 1.04);
        this.react(s);
      }
      if (s.mode === SLIDE && s.reason !== NOODLE) m.play('bump', 0.55, s.onChute ? 0.87 : 1.28);
      if (s.mode === RUN && s.reason === ARCH && !s.saved) this.queue(this.pick(['less', 'kit-off']), t + 94);
    }
    for (let i = 0; i < 6; i++) {
      const d = s.dads[i];
      if (d.hops !== this.oldHops[i]) {
        m.play(i % 2 ? 'pop' : 'hop', i === 0 ? 0.39 : 0.24, 0.85 + i * 0.082);
        this.oldHops[i] = d.hops;
      }
      if (d.landings !== this.oldLand[i]) {
        m.play('thump', 0.175, 1.14 - i * 0.04);
        this.oldLand[i] = d.landings;
      }
    }
    if (s.clean > this.oldClean) {
      this.oldClean = s.clean;
      if (s.streak > 0 && s.streak % 4 === 0) m.play('bell', 0.26, 1.51);
      if (this.again && s.streak > 0 && s.streak % 5 === 0)
        this.queue(this.pick(['dev-timing', 'gus-hop', 'dev-six', 'len-pip']), t + 30, 1);
    }
    if (s.furthest > this.lastX) {
      for (const [at, id] of story)
        if (this.lastX < at && s.furthest >= at) {
          if (!this.uses(id)) this.queue(id, t, 5);
        }
      if (this.again)
        for (const [at, id] of later) {
          if (this.lastX < at && s.furthest >= at && !this.seen.has(id) && this.uses(id) < 2)
            this.queue(id, t, 2);
        }
      this.lastX = s.furthest;
    }
    if (s.dads[0].jam > 100 && this.feedbackAt < t && s.mode === RUN) {
      this.feedbackAt = t + 1500;
      this.queue(this.pick(['string', 'brace', 'save']), t, 1.4);
    }
    this.oldKeys = s.keys;
    this.oldMode = s.mode;
    this.last = t;
    this.drain(t);
  }
  drain(tick) {
    if (this.showing && tick >= this.deadline) {
      this.caption(null);
      this.showing = false;
    }
    if (tick < this.busy || !this.pending.length) return;
    this.pending = this.pending.filter((x) => x.expire >= tick);
    const i = this.pending.findIndex((x) => x.tick <= tick);
    if (i >= 0) this.speak(this.pending.splice(i, 1)[0].id, tick);
  }
}
