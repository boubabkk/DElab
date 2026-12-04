// Integration: start real PostgreSQL (PGlite), then submit every PostgreSQL
// solution through the screen's own Submit button logic and expect "Correct".
import { describe, it, expect, beforeAll } from 'vitest';
import Practice from '../../src/screens/SQLPractice.logic.js';

let p;
beforeAll(async () => {
  p = new Practice({});
  await p.initEngine();
  expect(p.state.engine, p.state.engineErr).toBe('ready');
});

describe('SQL practice on PostgreSQL', () => {
  it('runs a query and returns rows', async () => {
    p.renderVals().setAnswer({ target: { value: 'SELECT COUNT(*) AS n FROM orders;' } });
    await p.renderVals().run();
    const v = p.renderVals();
    expect(v.outIsTable).toBe(true);
    expect(v.outRows[0].cells[0]).toBe('24');
  });

  it('reports SQL errors instead of crashing', async () => {
    p.renderVals().setAnswer({ target: { value: 'SELECT nope FROM orders;' } });
    await p.renderVals().run();
    expect(p.renderVals().outIsError).toBe(true);
  });

  it('accepts every PostgreSQL solution way as Correct', async () => {
    let checked = 0;
    const failures = [];
    for (let t = 0; t < 10; t++) {
      p.renderVals().topics[t].pick();
      const nq = p.renderVals().pages.length;
      for (let q = 0; q < nq; q++) {
        p.renderVals().pages[q].pick();
        p.state.dia = 0;
        const nw = p.renderVals().ways.length;
        for (let w = 0; w < nw; w++) {
          p.renderVals().ways[w].pick();
          const sol = p.renderVals().solution;
          if (sol.trim().startsWith('--')) continue; // SQL Server-only way
          p.renderVals().setAnswer({ target: { value: sol } });
          await p.renderVals().submit();
          const v = p.renderVals();
          if (v.verdictTitle !== 'Correct') failures.push(`topic ${t + 1} q${q + 1} way ${w + 1}: ${v.verdictText || v.outError}`);
          checked++;
        }
      }
    }
    expect(failures).toEqual([]);
    expect(checked).toBe(204);
  });

  it('rejects a query that returns the wrong rows', async () => {
    p.renderVals().topics[0].pick();
    p.renderVals().pages[0].pick();
    p.renderVals().setAnswer({ target: { value: 'SELECT product_id, name, price FROM products ORDER BY price;' } });
    await p.renderVals().submit();
    expect(p.renderVals().verdictTitle).toBe('Not yet');
  });
});
