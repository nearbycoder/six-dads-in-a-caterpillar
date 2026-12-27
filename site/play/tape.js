// Device-local input logs. Re-running Blood restores the exact queue,
// including the timing of a leap still travelling toward the last dad.
import { HZ, PHOTO } from './engine.js';
export const version = 'six.dads.1.';
export const limit = 2 * 60 * 60 * HZ;
const memory = new Map();
export function get(name, fallback = null) {
  try {
    const raw = memory.get(name) ?? localStorage.getItem(version + name);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}
export function put(name, value) {
  const raw = JSON.stringify(value);
  memory.set(name, raw);
  try {
    if (value === null) localStorage.removeItem(version + name);
    else localStorage.setItem(version + name, raw);
    return true;
  } catch {
    return false;
  }
}

export function valid(log) {
  if (!Array.isArray(log) || !log.length || log.length % 2 || log.length > 200000) return false;
  let t = 0;
  for (let i = 0; i < log.length; i += 2) {
    if (
      !Number.isInteger(log[i]) ||
      log[i] < 0 ||
      log[i] > 15 ||
      !Number.isInteger(log[i + 1]) ||
      log[i + 1] < 1
    )
      return false;
    if ((t += log[i + 1]) > limit) return false;
  }
  return true;
}

export function record(log, keys) {
  if (log.length && log.at(-2) === keys) log[log.length - 1]++;
  else log.push(keys, 1);
}

export function rebuild(engine, log) {
  engine.reset();
  if (!valid(log)) return false;
  for (let i = 0; i < log.length; i += 2) engine.repeat(log[i], log[i + 1]);
  return true;
}

export function resume(engine, log) {
  return rebuild(engine, log) && engine.state.mode !== PHOTO;
}

export function player(engine, log) {
  if (!valid(log)) return null;
  engine.reset();
  let index = 0,
    left = log[1];
  return {
    get state() {
      return engine.state;
    },
    step() {
      if (index >= log.length) return engine.state;
      const next = engine.step(log[index]);
      if (--left === 0) {
        index += 2;
        left = log[index + 1];
      }
      return next;
    },
  };
}
