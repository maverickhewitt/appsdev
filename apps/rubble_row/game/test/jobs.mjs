// Every job can be done with its tools, without any upgrade. Four files share the work.
import test from 'node:test';
import assert from 'node:assert/strict';
import { job, site } from '../src/build.js';
import { play } from './bot.mjs';
export const jobs = (k) =>
  test(`jobs ${k + 1}, ${k + 5}, ... can be done`, () => {
    for (let n = k; n < 48; n += 4) {
      const j = job(n),
        r = play(site(n), j.kit, j.goal, 5);
      assert.ok(r.done * 100 >= j.goal, `job ${n + 1}, ${j.plan}: ${(r.done * 100).toFixed(0)}% of ${j.goal}%`);
      if (n < 6) assert.ok(r.tools < Object.values(j.kit).reduce((a, b) => a + b), `job ${n + 1} leaves a tool to spare`);
    }
  });
