import { describe, it, expect, beforeEach } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import Workspace from '../../src/screens/Workspace.logic.js';
import { html, text } from './helpers.js';

beforeEach(() => localStorage.clear());

describe('SQL workspace screen', () => {
  it('has 4 lessons and every step renders with an explanation and SQL', () => {
    const w = new Workspace({});
    const { L } = w.data();
    expect(L.map((l) => l.id)).toEqual(['app-db', 'inner-join', 'left-join', 'group-by']);
    for (let li = 0; li < L.length; li++) {
      for (let s = 0; s < L[li].steps.length; s++) {
        w.go(li, s);
        const v = w.renderVals();
        expect(v.S.title.length).toBeGreaterThan(5);
        expect(v.S.text.length).toBeGreaterThan(30);
        v.tables.forEach((t) => expect(t.rows).toHaveLength(L[li].tables.find((x) => x.t.name === t.name).t.rows.length));
        const markup = html('Workspace', w);
        expect(markup).not.toMatch(/undefined|NaN/);
        expect(text(markup)).toContain(v.S.title);
      }
    }
  });

  it('every step highlights only existing SQL lines and every link points at real rows', () => {
    const { L } = new Workspace({}).data();
    for (const l of L) for (const s of l.steps) {
      s.sql.forEach((i) => expect(i).toBeLessThan(l.sql.length));
      (s.links || []).filter((k) => !k.app).forEach((k) => {
        const a = l.tables.find((x) => x.t.name === k.from[0]).t, b = l.tables.find((x) => x.t.name === k.to[0]).t;
        expect(a.rows[k.from[1]]).toBeTruthy(); expect(b.rows[k.to[1]]).toBeTruthy();
      });
    }
  });

  it('step buttons, keyboard and lesson completion work', () => {
    const w = new Workspace({});
    const k = (key, extra = {}) => w.renderVals().key({ key, preventDefault() {}, ...extra });
    k('ArrowRight'); k('ArrowRight');
    expect(w.state.step).toBe(2);
    k('ArrowLeft');
    expect(w.state.step).toBe(1);
    k('[');
    expect(w.state.drawer).toBe(false);
    k('/');
    expect(w.state.search).toBe(true);
    w.renderVals().key({ key: 'Escape' });
    expect(w.state.search).toBe(false);
    k('k', { ctrlKey: true });
    expect(w.state.search).toBe(true);
    w.setState({ search: false });
    w.go(0, 99);
    expect(w.state.step).toBe(6);
    expect(JSON.parse(localStorage.getItem('delab-workspace'))).toEqual({ 'app-db': true });
    expect(w.renderVals().chapters[0].lessons[0].mark).toBe('✓');
  });

  it('search finds lessons and individual steps', () => {
    const w = new Workspace({});
    w.setState({ search: true, q: 'having' });
    const hits = w.renderVals().hits;
    expect(hits.some((h) => h.title.startsWith('GROUP BY and HAVING'))).toBe(true);
    expect(hits.some((h) => h.title === 'HAVING filters groups, not rows')).toBe(true);
    hits.find((h) => h.title === 'HAVING filters groups, not rows').pick();
    expect(w.state.li).toBe(3);
    expect(w.state.step).toBe(3);
    w.setState({ q: 'zzz' });
    expect(w.renderVals().noHits).toBe(true);
  });

  it('hovering a result row lights up exactly its source rows', () => {
    const w = new Workspace({});
    w.go(3, 4);
    const r = w.renderVals().resRows[0];
    r.enter();
    const v = w.renderVals();
    const hot = v.tables.flatMap((t) => t.rows.map((x, i) => [t.name, i, x.s.includes('inset 0 0 0 2px')])).filter((x) => x[2]).map((x) => x[0] + ':' + x[1]);
    expect(hot.sort()).toEqual(['customers:0', 'orders:0', 'orders:2', 'orders:6']);
    r.leave();
    expect(w.renderVals().tables.every((t) => t.rows.every((x) => !x.s.includes('inset 0 0 0 2px')))).toBe(true);
  });

  it('zoom stays within limits and fit centres the tables', () => {
    const w = new Workspace({});
    for (let i = 0; i < 20; i++) w.renderVals().zoomIn();
    expect(w.state.zoom).toBeLessThanOrEqual(2);
    for (let i = 0; i < 30; i++) w.renderVals().zoomOut();
    expect(w.state.zoom).toBeGreaterThanOrEqual(0.35);
    w.fit();
    expect(w.state.zoom).toBeGreaterThan(0.35);
  });
});

describe('SQL workspace results match real PostgreSQL', () => {
  it('each lesson\'s final result equals running its SQL', async () => {
    const w = new Workspace({});
    const { L } = w.data();
    const db = await PGlite.create();
    const tables = {};
    L.forEach((l) => l.tables.forEach(({ t }) => { tables[t.name] = t; }));
    const types = { product_id: 'int', customer_id: 'int', order_id: 'int', price: 'numeric(8,2)', amount: 'numeric(8,2)', in_stock: 'boolean' };
    for (const t of Object.values(tables)) {
      await db.exec('CREATE TABLE ' + t.name + ' (' + t.cols.map((c) => c + ' ' + (types[c] || 'text')).join(', ') + ')');
      for (const r of t.rows) await db.query('INSERT INTO ' + t.name + ' VALUES (' + r.map((_, i) => '$' + (i + 1)).join(', ') + ')', r);
    }
    for (const l of L) {
      const last = l.steps[l.steps.length - 1].result;
      const res = await db.query(l.sql.join('\n'));
      const got = res.rows.map((row) => res.fields.map((f) => String(row[f.name])));
      expect(got, l.title).toEqual(last.rows.map((r) => r.cells));
      expect(res.fields.map((f) => f.name), l.title).toEqual(last.cols);
    }
    await db.close();
  });
});
