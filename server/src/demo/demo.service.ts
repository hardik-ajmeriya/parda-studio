// Public demo mode: sample data that resets itself, so visitors can try every feature without breaking anything.
import { env, isDemo } from '../config/env.js';
import { Setting } from '../models/Setting.js';
import { seedDemo, seedDemoIfEmpty } from './demoData.js';

const KEY = 'demoResetAt';
let running = false;

export async function lastReset(): Promise<Date | null> {
  const s = await Setting.findOne({ key: KEY }).lean();
  return s?.value ? new Date(s.value as string) : null;
}

export async function resetDemo(reason: string): Promise<void> {
  if (running) return;
  running = true;
  try {
    const t = Date.now();
    await seedDemo();
    await Setting.updateOne({ key: KEY }, { value: new Date().toISOString() }, { upsert: true });
    console.log(`Demo data reset (${reason}) in ${Date.now() - t} ms`);
  } finally {
    running = false;
  }
}

/** On start: seed if empty or overdue, then check every 15 minutes. */
export async function startDemo(): Promise<void> {
  if (!isDemo) return;
  const every = env.DEMO_RESET_HOURS * 3600e3;
  const due = async () => {
    const last = await lastReset();
    return !last || Date.now() - last.getTime() >= every;
  };
  if (await seedDemoIfEmpty()) await Setting.updateOne({ key: KEY }, { value: new Date().toISOString() }, { upsert: true });
  else if (await due()) await resetDemo('scheduled');
  setInterval(() => { void due().then((d) => (d ? resetDemo('scheduled') : undefined)).catch((e) => console.error('Demo reset failed:', e.message)); }, 15 * 60e3).unref();
  console.log(`Demo mode: data resets every ${env.DEMO_RESET_HOURS} h`);
}
