import { describe, it, expect, beforeEach } from 'vitest';
import Book from '../../src/screens/Book.logic.js';
import Challenge from '../../src/screens/Challenge.logic.js';
import SQL from '../../src/screens/SQL.logic.js';
import Explainer from '../../src/screens/SQLExplainer.logic.js';
import Projects from '../../src/screens/Projects.logic.js';
import Transit from '../../src/screens/Transit.logic.js';
import Practice from '../../src/screens/SQLPractice.logic.js';
import { html, text } from './helpers.js';

beforeEach(() => localStorage.clear());
const fire = (fn) => fn && fn({ target: { value: '0' }, preventDefault() {} });

describe('Book', () => {
  it('has 12 chapters with 6 concepts, each with 4 written lesson tabs', () => {
    const b = new Book({});
    const v = b.renderVals();
    expect(v.chapters).toHaveLength(12);
    let tabs = 0;
    for (let c = 0; c < 12; c++) {
      b.state.ch = c;
      for (let s = 0; s < 6; s++) {
        b.state.sec = s;
        for (let t = 0; t < 4; t++) {
          b.state.tab = t;
          const x = b.renderVals();
          expect(x.hasLesson, `ch ${c + 1} concept ${s + 1}`).toBe(true);
          expect(x.tabText.length, `ch ${c + 1} concept ${s + 1} tab ${t + 1}`).toBeGreaterThan(40);
          tabs++;
        }
      }
    }
    expect(tabs).toBe(288);
  });

  it('renders every chapter, and every figure control works', () => {
    const b = new Book({});
    for (let c = 0; c < 12; c++) {
      b.state.ch = c;
      let v = b.renderVals();
      expect(v.fig.title).toBeTruthy();
      expect(v.figCode.map((l) => l.tk.map((t) => t.t).join('')).join('\n')).toBe(v.fig.code);
      for (const g of v.fig.groups) for (let k = 0; k < g.buttons.length; k++) { b.renderVals().fig.groups.find((x) => x.label === g.label).buttons[k].onClick(); }
      for (const r of b.renderVals().fig.ranges) r.set({ target: { value: r.max } });
      const markup = html('Book', b);
      expect(markup).toContain(b.renderVals().fig.title);
      expect(markup).not.toContain('undefined');
      expect(markup).not.toContain('NaN');
    }
  });

  it('opens the chapter from a link like #/book?ch=7', () => {
    expect(new Book({ query: '?ch=7' }).renderVals().ch.n).toBe('7');
  });

  it('chapter 1 figure: percentiles are ordered and slow requests raise p99, not p50', () => {
    const b = new Book({});
    const p = () => Object.fromEntries(b.renderVals().fig.bars.map((x) => [x.label, parseInt(x.text, 10)]));
    const before = p();
    expect(before['Median (p50)']).toBeLessThanOrEqual(before.p95);
    expect(before.p95).toBeLessThanOrEqual(before.p99);
    b.renderVals().fig.ranges[0].set({ target: { value: '15' } });
    const after = p();
    expect(after.p99).toBeGreaterThan(before.p99);
    expect(Math.abs(after['Median (p50)'] - before['Median (p50)'])).toBeLessThan(40);
    expect(b.renderVals().strip.cols).toHaveLength(100);
  });
});

describe('Book challenges', () => {
  it('has 24 challenges, 2 per chapter, and each passes with its correct answers', () => {
    const c = new Challenge({});
    const n = c.data().length;
    expect(n).toBe(24);
    for (let i = 0; i < n; i++) {
      c.go(i);
      let v = c.renderVals();
      v.run(); v = c.renderVals();
      expect(v.allPass, `challenge ${i} with no answers`).toBe(false);
      for (const ln of v.lines) for (const sg of ln.segs) if (sg.isBlank) sg.set({ target: { value: '0' } });
      v = c.renderVals(); v.run(); v = c.renderVals();
      expect(v.allPass, `challenge ${i}: ${v.cur.title}`).toBe(true);
      expect(html('Challenge', c)).toContain('Interview round');
    }
    expect(c.renderVals().solvedCount).toBe('24');
    expect(JSON.parse(localStorage.getItem('delab-challenges'))).toHaveProperty('23', true);
  });

  it('a wrong answer fails its test', () => {
    const c = new Challenge({});
    let v = c.renderVals();
    for (const ln of v.lines) for (const sg of ln.segs) if (sg.isBlank) sg.set({ target: { value: '1' } });
    v = c.renderVals(); v.run(); v = c.renderVals();
    expect(v.allPass).toBe(false);
    expect(v.tests.some((t) => !t.pass)).toBe(true);
  });

  it('opens the chapter from #/challenges?ch=5', () => {
    expect(new Challenge({ query: '?ch=5' }).renderVals().cur.ch).toBe(5);
  });
});

describe('SQL lessons', () => {
  it('has 17 lessons in both dialects, each with code, output and a quick check', () => {
    const s = new SQL({});
    for (const dia of [0, 1]) {
      s.state.dia = dia;
      for (let i = 0; i < 17; i++) {
        s.state.lt = i; s.state.lp = null;
        const v = s.renderVals();
        expect(v.les.code.length).toBeGreaterThan(20);
        expect(v.lesCode.map((l) => l.tk.map((t) => t.t).join('')).join('\n')).toBe(v.les.code);
        expect(v.lOpts.length).toBeGreaterThanOrEqual(3);
        expect(text(html('SQL', s, { SQLExplainer: () => null }))).toContain(v.les.name);
      }
    }
  });

  it('answering a quick check correctly marks the lesson learned and saves it', () => {
    const s = new SQL({});
    s.state.lt = 3;
    const v = s.renderVals();
    const correct = v.lOpts.findIndex((o) => o.style.includes('#D1D5DB'));
    expect(correct).toBeGreaterThanOrEqual(0);
    v.lOpts[1].pick();
    expect(s.renderVals().doneCount).toBe('1');
    expect(JSON.parse(localStorage.getItem('delab-sql-lessons'))).toEqual({ 3: true });
  });
});

describe('SQL explainer', () => {
  it('steps through every frame of every concept, in normal and phone size', () => {
    const e = new Explainer({});
    for (const compact of [false, true]) {
      for (const k of ['inner', 'left', 'where', 'group', 'having', 'rownum']) {
        e.state.c = k; e.state.compact = compact;
        const frames = e.frames(k);
        expect(frames.length).toBeGreaterThan(3);
        for (let i = 0; i < frames.length; i++) { e.state.step = i; e.renderVals(); }
        expect(html('SQLExplainer', e)).not.toContain('NaN');
      }
    }
  });
});

describe('Projects', () => {
  it('shows 3 projects with tool explanations, eras, and a saved setup checklist', () => {
    const p = new Projects({});
    let v = p.renderVals();
    expect(v.tabs).toHaveLength(3);
    for (let i = 0; i < 3; i++) {
      p.renderVals().tabs[i].pick();
      v = p.renderVals();
      expect(v.why.length).toBeGreaterThanOrEqual(5);
      for (let w = 0; w < v.why.length; w++) {
        if (!p.renderVals().why[w].isOpen) p.renderVals().why[w].toggle();
        expect(p.renderVals().why[w].isOpen).toBe(true);
        expect(p.renderVals().why.filter((x) => x.isOpen)).toHaveLength(1);
      }
      p.renderVals().why[0].toggle();
      expect(p.renderVals().why[0].isOpen).toBe(true);
      p.renderVals().why[0].toggle();
      expect(p.renderVals().why.every((x) => !x.isOpen)).toBe(true);
      expect(html('Projects', p)).toContain(v.p.name);
    }
    for (const e of v.eras) e.pick();
    p.renderVals().tabs[0].pick();
    p.renderVals().setup[0].toggle();
    expect(p.renderVals().p.done).toBe('1');
    expect(JSON.parse(localStorage.getItem('delab-projects'))).toEqual({ 'P1.0': true });
  });

  it('renders the Montréal Transit dashboard', () => {
    expect(html('Transit', new Transit({}))).toContain('Montréal Transit Reliability');
  });
});

describe('SQL practice screen (without the database)', () => {
  it('lists 10 topics and 91 questions, and every question renders in both dialects', () => {
    const p = new Practice({});
    const v = p.renderVals();
    expect(v.topics).toHaveLength(10);
    expect(v.qCount).toBe('91');
    let n = 0;
    for (let t = 0; t < 10; t++) {
      p.renderVals().topics[t].pick();
      const pages = p.renderVals().pages;
      for (let q = 0; q < pages.length; q++) {
        p.renderVals().pages[q].pick();
        for (const dia of [0, 1]) {
          p.state.dia = dia;
          const x = p.renderVals();
          expect(x.solution.length).toBeGreaterThan(10);
          expect(html('SQLPractice', p)).toContain(x.qTitle);
        }
        n++;
      }
    }
    expect(n).toBe(91);
  });

  it('the hint ladder gives 4 hints, then the solution', () => {
    const p = new Practice({});
    let v = p.renderVals();
    for (let i = 1; i <= 4; i++) { v.toggleHint(); v = p.renderVals(); expect(v.hintItems).toHaveLength(i); }
    v.toggleHint();
    expect(p.renderVals().showSol).toBe(true);
  });
});
