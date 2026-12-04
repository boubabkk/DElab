import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { renderTemplate } from '../../src/lib/template.jsx';

const r = (tpl, vals, imports) => renderTemplate(tpl, vals, imports);
const h = (tpl, vals, imports) => renderToStaticMarkup(r(tpl, vals, imports));

describe('template renderer', () => {
  it('fills holes in text and attributes', () => {
    expect(h('<p title="Hi {{name}}">{{a.b}} and {{missing}}</p>', { name: 'Bkk', a: { b: 'x' } })).toBe('<p title="Hi Bkk">x and </p>');
  });
  it('loops with sc-for and nests scopes', () => {
    expect(h('<ul><sc-for list="{{xs}}" as="x"><li>{{x.n}}-{{k}}</li></sc-for></ul>', { xs: [{ n: 1 }, { n: 2 }], k: 'z' })).toBe('<ul><li>1-z</li><li>2-z</li></ul>');
  });
  it('shows sc-if content only when true', () => {
    expect(h('<div><sc-if value="{{ok}}"><b>yes</b></sc-if></div>', { ok: false })).toBe('<div></div>');
    expect(h('<div><sc-if value="{{ok}}"><b>yes</b></sc-if></div>', { ok: true })).toBe('<div><b>yes</b></div>');
  });
  it('turns style strings into style objects', () => {
    expect(h('<div style="{{s}}"></div>', { s: 'min-height: 44px; background: rgb(1, 2, 3); --c: red' })).toBe('<div style="min-height:44px;background:rgb(1, 2, 3);--c:red"></div>');
  });
  it('wires event handlers', () => {
    const fn = vi.fn();
    const el = r('<button onClick="{{go}}">x</button>', { go: fn });
    el.props.children[0].props.onClick();
    expect(fn).toHaveBeenCalledOnce();
  });
  it('rewrites links between screens to app routes', () => {
    expect(h('<a href="Challenge.dc.html#ch=3">c</a>', {})).toBe('<a href="#/challenges?ch=3">c</a>');
    expect(h('<a href="SQLPractice.dc.html">p</a>', {})).toBe('<a href="#/practice">p</a>');
    expect(h('<a href="https://x.org">e</a>', {})).toBe('<a href="https://x.org" target="_blank" rel="noopener noreferrer">e</a>');
  });
  it('camel-cases SVG attributes', () => {
    expect(h('<svg viewBox="0 0 1 1"><line stroke-width="2" text-anchor="end"/></svg>', {})).toBe('<svg viewBox="0 0 1 1"><line stroke-width="2" text-anchor="end"></line></svg>');
  });
  it('handles boolean attributes', () => {
    expect(h('<button disabled="{{b}}">x</button>', { b: true })).toBe('<button disabled="">x</button>');
    expect(h('<button disabled="{{b}}">x</button>', { b: false })).toBe('<button>x</button>');
  });
  it('renders imported components', () => {
    const C = ({ start }) => <i>{start}</i>;
    expect(h('<div><dc-import name="C" start="rownum" hint-size="1"></dc-import></div>', {}, { C })).toBe('<div><i>rownum</i></div>');
  });
  it('drops layout whitespace but keeps text spacing', () => {
    expect(h('<div>\n  <b>a</b>\n  <b>b</b>\n</div>', {})).toBe('<div><b>a</b><b>b</b></div>');
    expect(h('<p><b>a</b> <i>b</i></p>', {})).toBe('<p><b>a</b> <i>b</i></p>');
  });
});
