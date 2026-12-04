import { describe, it, expect } from 'vitest';
import { parse, decode } from '../../src/lib/parse.js';

describe('parse', () => {
  it('reads attributes in every quoting style', () => {
    const n = parse('<a href="x.html" data-x=\'1\' disabled title=plain>t</a>').children[0];
    expect(n.tag).toBe('a');
    expect(n.attrs).toEqual({ href: 'x.html', 'data-x': '1', disabled: '', title: 'plain' });
  });
  it('keeps <sc-for> inside a table body (no browser re-parenting)', () => {
    const t = parse('<table><tbody><sc-for list="{{rows}}" as="r"><tr><td>{{r}}</td></tr></sc-for></tbody></table>');
    const tbody = t.children[0].children[0];
    expect(tbody.tag).toBe('tbody');
    expect(tbody.children[0].tag).toBe('sc-for');
  });
  it('handles void and self-closing elements', () => {
    const t = parse('<div><input type="range"><br/><span>a</span></div>');
    expect(t.children[0].children.map((c) => c.tag)).toEqual(['input', 'br', 'span']);
  });
  it('keeps style content raw', () => {
    const t = parse('<style>a>b{color:red}</style>');
    expect(t.children[0].children[0]).toEqual({ text: 'a>b{color:red}', raw: true });
  });
  it('keeps SVG attribute case', () => {
    const t = parse('<svg viewBox="0 0 10 10"><line x1="0" stroke-width="2"/></svg>');
    expect(t.children[0].attrs.viewBox).toBe('0 0 10 10');
  });
  it('decodes entities', () => {
    expect(decode('a &amp; b &rarr; &#233; &#x41;')).toBe('a & b → é A');
  });
  it('skips comments', () => {
    expect(parse('<!-- x --><b>y</b>').children.map((c) => c.tag)).toEqual(['b']);
  });
});
