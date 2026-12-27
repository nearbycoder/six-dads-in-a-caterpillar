import { lines } from './lines.js';
import { clamp } from './paint.js';

const pathFor = (key) => new URL('../assets/audio/' + key + '.mp3', import.meta.url);
export const levels = { music: 0.62, fx: 0.76, voice: 0.9, muted: false };

export class Mixer {
  constructor(settings) {
    this.settings = settings;
    this.buffers = new Map();
    this.loops = new Map();
    this.effects = new Set();
    this.epoch = 0;
  }
  unlock() {
    if (!this.ctx) {
      try {
        const ctx = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());
        this.master = ctx.createGain();
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -6;
        limiter.knee.value = 4;
        limiter.ratio.value = 12;
        limiter.attack.value = 0.002;
        limiter.release.value = 0.16;
        this.master.connect(limiter);
        limiter.connect(ctx.destination);
        for (const channel of ['music', 'fx', 'voice']) {
          this[channel] = ctx.createGain();
          this[channel].connect(this.master);
        }
        this.update(true);
      } catch {
        return;
      }
    }
    this.paused = false;
    if (this.ctx.state !== 'running') this.activation = this.ctx.resume().catch(() => {});
  }
  load(key) {
    if (!this.ctx) return Promise.resolve(null);
    if (!this.buffers.has(key)) {
      const work = fetch(pathFor(key))
        .then((r) => {
          if (!r.ok) throw new Error('sound ' + key);
          return r.arrayBuffer();
        })
        .then((bytes) => this.ctx.decodeAudioData(bytes))
        .catch(() => {
          this.buffers.delete(key);
          return null;
        });
      this.buffers.set(key, work);
    }
    return this.buffers.get(key);
  }
  warm() {
    // Keep scratch buffers bounded. Decode dialogue only when needed.
    for (const key of [
      'opening',
      'sack',
      'echo',
      'hop',
      'thump',
      'feet',
      'bell',
      'bonk',
      'spring',
      'whistle',
      'shutter',
      'pop',
      'bump',
      'stitch',
      'hooray',
    ])
      this.load(key);
  }
  update(immediate = false) {
    if (!this.ctx) return;
    const cfg = this.settings;
    const level = (node, v) => {
      const at = this.ctx.currentTime;
      node.gain.cancelScheduledValues(at);
      if (immediate) node.gain.setValueAtTime(v, at);
      else node.gain.setTargetAtTime(v, at, 0.043);
    };
    level(this.music, clamp(cfg.music) * (this.speaker && cfg.voice > 0 ? 0.29 : 0.57));
    level(this.voice, clamp(cfg.voice) * 0.95);
    level(this.fx, clamp(cfg.fx) * 0.66);
    level(this.master, cfg.muted ? 0 : 0.88);
  }
  async play(name, level = 1, rate = 1, bus = 'fx', loop = false, offset = 0, channel = name) {
    if (!this.ctx) return;
    if (bus === 'fx' && !loop && this.settings.muted) return;
    const epoch = this.epoch;
    const item = { name };
    if (loop) {
      if (this.loops.has(channel)) return;
      this.loops.set(channel, item);
    }
    if (bus === 'voice') {
      this.hush();
      this.speaker = item;
      this.update();
    }
    const buffer = await this.load(name);
    // A controller can start a race even if the browser still needs a
    // pointer or keyboard gesture to begin audio. Discard stale effects
    // instead of queueing an entire race for the first audible sample.
    if (!loop && this.ctx.state === 'suspended' && !this.paused) {
      await Promise.race([this.activation, new Promise((ok) => setTimeout(ok, 180))]);
    }
    const unavailable = !loop && this.ctx.state === 'suspended' && !this.paused;
    if (
      !buffer ||
      unavailable ||
      epoch !== this.epoch ||
      (loop && this.loops.get(channel) !== item) ||
      (bus === 'voice' && item !== this.speaker)
    ) {
      if (item === this.speaker) this.hush();
      if (item === this.loops.get(channel)) this.loops.delete(channel);
      return;
    }
    const ctx = this.ctx;
    const node = (item.node = ctx.createBufferSource()),
      gain = (item.gain = ctx.createGain());
    node.buffer = buffer;
    node.loop = loop;
    node.playbackRate.value = rate;
    gain.gain.value = level;
    node.connect(gain);
    gain.connect(this[bus]);
    node.onended = () => {
      this.effects.delete(item);
      if (item === this.speaker) {
        this.speaker = null;
        this.update();
      }
      if (item === this.loops.get(channel)) this.loops.delete(channel);
      if (bus === 'voice' && this.buffers.size > 32) this.buffers.delete(name);
      node.disconnect();
      gain.disconnect();
    };
    this.effects.add(item);
    node.start(0, offset);
  }
  drop(item, fade = 0.04) {
    if (!item?.node || !this.ctx) return;
    const now = this.ctx.currentTime;
    item.gain.gain.cancelScheduledValues(now);
    item.gain.gain.setTargetAtTime(0, now, fade * 0.38);
    try {
      item.node.stop(now + fade + 0.025);
    } catch {}
  }
  off(key, fade = 0.05) {
    this.drop(this.loops.get(key), fade);
    this.loops.delete(key);
  }
  hush() {
    this.drop(this.speaker);
    this.speaker = null;
    this.update();
  }
  musicOn() {
    this.play('strides', 2.1, 1, 'music', true);
    this.play('field', 0.21, 1, 'fx', true);
  }
  steps(speed) {
    if (speed < 24) {
      this.off('feet', 0.03);
      return;
    }
    this.play('feet', 0.2, 1, 'fx', true);
    const loop = this.loops.get('feet');
    if (loop?.node)
      loop.node.playbackRate.setTargetAtTime(clamp(speed / 215, 0.58, 1.36), this.ctx.currentTime, 0.05);
  }
  say(key) {
    if (lines[key]) this.play(key, 1, 1, 'voice');
  }
  pause() {
    this.paused = true;
    this.ctx?.suspend().catch(() => {});
  }
  stop() {
    this.epoch++;
    for (const item of this.effects) this.drop(item);
    this.loops.clear();
    this.effects.clear();
    this.speaker = null;
    this.update();
  }
}
