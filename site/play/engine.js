// Blood's command boundary has only two actions, init and step. Snapshots
// are outputs. Saved races and best times are tapes of player inputs.
export const HZ = 120;
export const DRIVE = 1,
  BRAKE = 2,
  HOP = 4,
  BUNCH = 8;
export const RUN = 0,
  TRIP = 1,
  SLIDE = 2,
  PHOTO = 3;
export const NOODLE = 1,
  BALE = 2,
  TABLE = 3,
  AWNING = 4,
  STEP = 5,
  ARCH = 6;
export const phases = ['The sack race', 'The cake stall', 'The grandstand'];
export const names = ['Bruno', 'Dev', 'Kit', 'Rafi', 'Gus', 'Len'];
const header =
  'tick mode age stage charge bunch kick reason who trigger grip rescue falls bonks saved misses furthest bulbs bestBulbs waves clean streak bestStreak rebound noodleAge noodle onChute slideSpeed keys progress destination brake'.split(
    ' ',
  );
const runner =
  'x y vx vy stride launch due pending air limp jam stress hops misses landings bumps floor hang'.split(' ');

export async function loadRace(bytes) {
  if (!bytes) {
    const res = await fetch(new URL('race.wasm', import.meta.url));
    if (!res.ok) throw new Error('Could not load the race (' + res.status + ')');
    bytes = await res.arrayBuffer();
  }
  const { instance, module } = await WebAssembly.instantiate(bytes, {});
  const api = instance.exports;
  api.__wasm_call_ctors?.();
  const length = 256;
  const out = api.blood_alloc(8 * length, 16);
  const count = api.race_course(out, length);
  const data = new Float64Array(api.memory.buffer, out, length);
  const course = {
    cake: data[0],
    stands: data[1],
    finish: data[2],
    head: data[3],
    terrain: api.race_terrain,
    support: api.race_support,
    chute: api.race_chute,
    props: Array.from({ length: count }, (_, i) => {
      const [kind, x, w, h, top] = data.subarray(4 + i * 5, 9 + i * 5);
      return { id: i, kind, x, w, h, top, bar: kind === ARCH || kind === AWNING };
    }),
  };
  function create() {
    const p = api.blood_alloc(api.race_size(), 16);
    if (!p) throw new Error('Out of room for the suit');
    api.race_init(p);
    const state = { dads: Array.from({ length: 6 }, () => ({})) };
    let values = data;
    function read() {
      api.race_read(p, out, length);
      if (values.buffer !== api.memory.buffer) values = new Float64Array(api.memory.buffer, out, length);
      for (let j = 0; j < header.length; j++) state[header[j]] = values[j];
      state.anchor = values[140];
      for (let i = 0; i < 6; i++) {
        const dad = state.dads[i];
        for (let j = 0; j < runner.length; j++) dad[runner[j]] = values[32 + 18 * i + j];
      }
      return state;
    }
    return {
      state: read(),
      course,
      reset() {
        api.race_init(p);
        return read();
      },
      step(mask = 0) {
        api.race_step(p, mask & 15);
        return read();
      },
      repeat(mask, n) {
        for (let i = 0; i < n; i++) if (api.race_step(p, mask & 15) === PHOTO) break;
        return read();
      },
      dispose() {
        api.blood_free(p, api.race_size());
      },
    };
  }
  return { create, course, module };
}

export function time(ticks, decimal = true) {
  const n = Math.floor(ticks / HZ);
  return (
    Math.floor(n / 60) +
    ':' +
    String(n % 60).padStart(2, '0') +
    (decimal ? '.' + String(Math.floor(((ticks % HZ) * 100) / HZ)).padStart(2, '0') : '')
  );
}
