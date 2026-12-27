import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  loadRace,
  HZ,
  DRIVE,
  BRAKE,
  HOP,
  BUNCH,
  RUN,
  TRIP,
  SLIDE,
  PHOTO,
  NOODLE,
  AWNING,
  ARCH,
  time,
} from '../site/play/engine.js';
import { record, valid, player, resume, limit } from '../site/play/tape.js';
import { arch, comeback, perfect, earlyTail, playback, tape, doubleStep } from './runs.mjs';

const bytes = await readFile(new URL('../site/play/race.wasm', import.meta.url));
const engine = await loadRace(bytes);
const race = () => engine.create();

test('the shipped Blood binary has no host simulation imports', () => {
  assert.deepEqual(WebAssembly.Module.imports(engine.module), []);
  const names = WebAssembly.Module.exports(engine.module).map((x) => x.name);
  for (const name of [
    'blood_alloc',
    'race_init',
    'race_step',
    'race_read',
    'race_course',
    'race_terrain',
    'race_support',
    'race_chute',
  ])
    assert.ok(names.includes(name), name);
  const course = engine.course;
  assert.equal(course.props.length, 26);
  assert.equal(course.props.at(-1).kind, ARCH);
  assert.equal(course.support(4930) - course.terrain(4930), 100);
  assert.equal(course.chute(6920), course.terrain(6920));
  assert.ok(course.terrain(12240) > 900);
});

test('a half-second queue uses the original takeoff impulse, even with changing spacing', () => {
  const g = race(),
    s = g.state;
  g.repeat(HOP, 32);
  g.step();
  const power = s.dads[0].launch;
  assert.equal(s.dads[5].due, 2.5 * HZ);
  assert.ok(power > 400);
  for (let i = 1; i < 6; i++) {
    g.repeat(i % 2 ? BUNCH : 0, 59);
    assert.equal(s.dads[i].due, 1);
    assert.equal(s.dads[i].hops, 0);
    g.step();
    assert.equal(s.dads[i].hops, 1);
    assert.equal(s.dads[i].launch, power);
    assert.equal(s.dads[i].due, 0);
  }
  assert.equal(s.misses, 0);
  assert.equal(s.rebound, 0);
});

test('coasting for 1/6 s can bring the whole suit down on the last shoe', () => {
  const g = race(),
    s = playback(g, earlyTail, 635);
  assert.equal(s.mode, RUN);
  assert.equal(s.dads[5].hops, 1);
  assert.equal(s.dads[0].x > 1000, true);
  g.step(earlyTail(635));
  assert.equal(s.mode, TRIP);
  assert.equal(s.reason, NOODLE);
  assert.equal(s.who, 5);
  assert.ok(s.dads[5].limp);
  assert.equal(s.falls, 1);
  g.repeat(0, 226);
  assert.equal(s.mode, RUN);
  assert.equal(s.noodleAge, 0);
  assert.equal(s.dads[0].x, 226);
  assert.ok(s.dads.every((d) => !d.limp));
});

test('running or holding a crouch cannot get past a noodle unassisted', () => {
  const g = race();
  for (const bits of [DRIVE, DRIVE | HOP, DRIVE | BUNCH, DRIVE | BUNCH | HOP]) {
    g.reset();
    const s = g.repeat(bits, HZ * 30);
    assert.ok(s.falls > 2 && s.furthest < 480);
  }
});

test('the awning knocks the leader down and causes genuine missed turns', () => {
  const g = race(),
    s = playback(g, (t) => (t < 2938 ? perfect(t) : t < 3010 ? 5 : 1), 3016);
  assert.equal(s.mode, TRIP);
  assert.equal(s.reason, AWNING);
  assert.equal(s.bonks, 1);
  assert.equal(s.dads[0].bumps, 1);
  assert.equal(s.dads[1].limp, 0);
  g.repeat(0, 26);
  assert.ok(s.dads.every((d) => d.limp));
  g.repeat(0, 128);
  assert.equal(s.mode, RUN);
  assert.ok(s.misses >= 4);
  assert.equal(s.dads[0].x, 4520);
});

test('five lights, a sixth head bump and a full slide to the cake stall', () => {
  const g = race();
  const lights = [];
  const s = playback(g, arch, 7652, (state) => {
    if (lights.at(-1) !== state.bulbs) lights.push(state.bulbs);
  });
  assert.deepEqual(lights, [0, 1, 2, 3, 4, 5]);
  assert.equal(s.mode, TRIP);
  assert.equal(s.reason, ARCH);
  assert.equal(s.who, 5);
  assert.equal(s.dads[5].bumps, 1);
  g.repeat(DRIVE, 30);
  assert.equal(s.mode, SLIDE);
  assert.ok(s.onChute);
  while (s.mode === SLIDE && s.tick < 8400) {
    g.step(DRIVE);
    if (lights.at(-1) !== s.bulbs) lights.push(s.bulbs);
  }
  assert.deepEqual(lights, [0, 1, 2, 3, 4, 5, 4, 3, 2, 1, 0]);
  assert.equal(s.bestBulbs, 5);
  assert.equal(s.mode, RUN);
  assert.equal(s.stage, 1);
  assert.equal(s.dads[0].x, 6875);
  assert.equal(s.saved, 0);
});

test('brake and bunch catch a stair, the rebound can finish the same race', () => {
  const g = race(),
    s = playback(g, comeback, 7819);
  assert.equal(s.grip, 29);
  g.step(BRAKE | BUNCH);
  assert.ok(s.rescue);
  assert.equal(s.saved, 1);
  assert.equal(s.onChute, 0);
  assert.ok(s.dads[0].x > 11620);
  for (let t = 7820; t < 8613; t++) g.step(comeback(t));
  assert.equal(s.falls, 1);
  assert.equal(s.rebound, 1);
  assert.equal(s.mode, PHOTO);
  assert.equal(s.bulbs, 6);
  assert.equal(s.tick, 8613);
});

test('the perfect run is 21 player releases and wins exactly as the native test does', () => {
  const g = race(),
    stages = new Set(),
    s = playback(g, perfect, 7725, (s) => stages.add(s.stage));
  assert.deepEqual([...stages], [0, 1, 2]);
  assert.equal(s.mode, RUN);
  assert.equal(s.bulbs, 5);
  g.step(DRIVE);
  assert.equal(s.mode, PHOTO);
  assert.equal(s.tick, 7726);
  assert.equal(time(s.tick), '1:04.38');
  assert.equal(s.bulbs, 6);
  assert.equal(s.progress, 1);
  assert.equal(s.waves, 21);
  assert.equal(s.bestStreak, 20);
  assert.equal(s.falls + s.misses + s.bonks, 0);
  assert.ok(s.dads.every((d) => d.hops === 21 && d.x >= engine.course.finish + 10));
  const photo = structuredClone(s);
  g.repeat(BRAKE, 1400);
  assert.deepEqual(s, photo);
});

test('save, continue and racing the ghost reconstruct every queue and limb', () => {
  const run = race(),
    other = race();
  const mid = playback(run, comeback, 7700);
  const log = JSON.parse(JSON.stringify(tape(comeback, 7700)));
  assert.equal(resume(other, log), true);
  assert.deepEqual(other.state, mid);
  const ghost = player(other, tape(comeback, 8613));
  run.reset();
  for (let k = 0; k < 8613; k++) {
    run.step(comeback(k));
    ghost.step();
    if (k % 211 === 0) assert.deepEqual(ghost.state, run.state);
  }
  assert.deepEqual(ghost.step(), run.state);
  assert.equal(resume(other, tape(perfect, 7726)), false);
});

test('saved tapes reject malformed or excessive counter values', () => {
  for (const bad of [
    [0, NaN],
    [1, 0],
    [16, 1],
    [0.1, 4],
    [15, -1],
    [0, limit, 0, 1],
    [1, 1, 1],
    null,
    'saved',
    [],
    Array(200002).fill(1),
  ]) {
    assert.equal(valid(bad), false);
  }
  const log = [];
  for (const bits of [1, 1, 5, 0, 9, 9, 9]) record(log, bits);
  assert.deepEqual(log, [1, 2, 5, 1, 0, 1, 9, 3]);
  assert.equal(valid(log), true);
});

test('all six can use the spring to clear two grandstand rows per jump', () => {
  const g = race(),
    s = playback(g, doubleStep, 5732);
  assert.ok(s.bunch > 0.99 && s.anchor >= 42);
  const arrivals = [],
    last = s.dads.map((d) => d.landings);
  const second = engine.course.props[17].top;
  for (let i = 5732; i < 6156; i++) {
    g.step(doubleStep(i));
    s.dads.forEach((d, j) => {
      if (d.landings > last[j] && !arrivals[j]) arrivals[j] = [s.tick, d.y];
    });
  }
  assert.deepEqual(
    arrivals,
    Array.from({ length: 6 }, (_, i) => [5854 + 60 * i, second]),
  );
  assert.equal(s.rebound, 1);
  assert.equal(s.misses + s.falls, 0);
});
