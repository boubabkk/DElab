// Renders a screen template (plain HTML with {{holes}}, <sc-for> and <sc-if>)
// as React elements, using the values returned by the screen's logic class.
import React from 'react';
import { parse } from './parse.js';

const HOLE = /\{\{\s*([^}]+?)\s*\}\}/g;
const ONLY_HOLE = /^\{\{\s*([^}]+?)\s*\}\}$/;
const EVENTS = { onclick: 'onClick', onchange: 'onChange', oninput: 'onInput', onkeydown: 'onKeyDown', onsubmit: 'onSubmit' };
const RENAME = { class: 'className', for: 'htmlFor', tabindex: 'tabIndex', colspan: 'colSpan', rowspan: 'rowSpan', readonly: 'readOnly', maxlength: 'maxLength', autocomplete: 'autoComplete', spellcheck: 'spellCheck', viewbox: 'viewBox' };
const BOOL = new Set(['disabled', 'checked', 'hidden', 'selected', 'readonly', 'required', 'multiple', 'open']);
const ROUTES = { Book: 'book', Challenge: 'challenges', SQL: 'sql', SQLPractice: 'practice', Projects: 'projects', Transit: 'transit', Workspace: 'workspace' };
const cache = new Map();

function lookup(path, scopes) {
  const p = path.trim();
  if (p === 'true') return true;
  if (p === 'false') return false;
  const parts = p.split('.');
  for (const s of scopes) {
    if (s && Object.prototype.hasOwnProperty.call(s, parts[0])) {
      let v = s[parts[0]];
      for (let k = 1; k < parts.length; k++) v = v == null ? undefined : v[parts[k]];
      return v;
    }
  }
  return undefined;
}
const value = (raw, scopes) => {
  const m = ONLY_HOLE.exec(raw);
  if (m) return lookup(m[1], scopes);
  return raw.replace(HOLE, (_, p) => { const v = lookup(p, scopes); return v == null ? '' : String(v); });
};
const camel = (s) => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

function styleObj(css) {
  const out = {};
  let depth = 0, cur = '';
  const decls = [];
  for (const ch of String(css)) { if (ch === '(') depth++; if (ch === ')') depth--; if (ch === ';' && depth === 0) { decls.push(cur); cur = ''; } else cur += ch; }
  decls.push(cur);
  for (const d of decls) {
    const i = d.indexOf(':'); if (i < 0) continue;
    const k = d.slice(0, i).trim(); const v = d.slice(i + 1).trim(); if (!k || v === '') continue;
    if (k.startsWith('--')) out[k] = v;
    else out[k.startsWith('-webkit-') ? 'Webkit' + camel(k.slice(7)).replace(/^./, (c) => c.toUpperCase()).slice(1) : camel(k)] = v;
  }
  return out;
}

function linkProps(href) {
  const m = /^([A-Za-z]+)\.dc\.html(?:#(.*))?$/.exec(href);
  if (m) return { href: '#/' + (ROUTES[m[1]] || '') + (m[2] ? '?' + m[2] : '') };
  if (href.startsWith('#') && !href.startsWith('#/')) {
    const id = href.slice(1);
    return { href, onClick: (e) => { e.preventDefault(); const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } };
  }
  if (/^https?:/.test(href)) return { href, target: '_blank', rel: 'noopener noreferrer' };
  return { href };
}

function propsFor(node, scopes, inSvg) {
  const props = {};
  for (const [name, raw] of Object.entries(node.attrs)) {
    if (name.startsWith('hint-') || name === 'data-dc-script') continue;
    const lower = name.toLowerCase();
    const v = value(raw, scopes);
    if (EVENTS[lower]) { if (typeof v === 'function') props[EVENTS[lower]] = v; continue; }
    if (lower === 'style') { props.style = styleObj(v == null ? '' : v); continue; }
    if (lower === 'href') { Object.assign(props, linkProps(String(v == null ? '' : v))); continue; }
    if (BOOL.has(lower)) { if (v === '' || v === true || v === 'true') props[RENAME[lower] || lower] = true; continue; }
    let key = RENAME[lower] || name;
    if (inSvg && !name.startsWith('data-') && !name.startsWith('aria-')) key = RENAME[lower] || camel(name);
    props[key] = v == null ? '' : v;
  }
  if (node.tag === 'select' && 'value' in props && !props.onChange) { props.defaultValue = props.value; delete props.value; }
  if (node.tag === 'input' && 'value' in props && !props.onChange && !props.onInput) { props.defaultValue = props.value; delete props.value; }
  if (node.tag === 'input' && props.onInput && !props.onChange) props.onChange = props.onInput;
  if (props.onInput && props.onChange === props.onInput) delete props.onInput;
  return props;
}

function renderNodes(children, scopes, ctx, keyBase) {
  const out = [];
  children.forEach((c, i) => { const r = renderNode(c, scopes, ctx, keyBase + '.' + i); if (r !== null && r !== undefined) out.push(r); });
  return out;
}

function renderNode(node, scopes, ctx, key) {
  if (node.text !== undefined) {
    if (node.raw) return node.text;
    if (!ctx.pre && /^\s*$/.test(node.text) && node.text.includes('\n')) return null;
    return node.text.includes('{{') ? value(node.text, scopes) : node.text;
  }
  const tag = node.tag;
  if (tag === 'sc-for') {
    const list = value(node.attrs.list || '', scopes) || [];
    const as = node.attrs.as || 'item';
    return <React.Fragment key={key}>{(Array.isArray(list) ? list : []).map((item, i) => <React.Fragment key={i}>{renderNodes(node.children, [{ [as]: item }, ...scopes], ctx, key + ':' + i)}</React.Fragment>)}</React.Fragment>;
  }
  if (tag === 'sc-if') return value(node.attrs.value || '', scopes) ? <React.Fragment key={key}>{renderNodes(node.children, scopes, ctx, key)}</React.Fragment> : null;
  if (tag === 'helmet' || tag === 'x-dc' || tag === '#root') return <React.Fragment key={key}>{renderNodes(node.children, scopes, ctx, key)}</React.Fragment>;
  if (tag === 'script' || tag === 'title' || tag === 'meta') return null;
  if (tag === 'dc-import') {
    const C = ctx.imports[node.attrs.name];
    if (!C) return null;
    const p = {}; for (const [k, v] of Object.entries(node.attrs)) if (k !== 'name' && !k.startsWith('hint-')) p[k] = value(v, scopes);
    return <C key={key} {...p} />;
  }
  const inSvg = ctx.svg || tag === 'svg';
  const props = propsFor(node, scopes, inSvg);
  props.key = key;
  const childCtx = (tag === 'pre' || inSvg !== ctx.svg) ? Object.assign({}, ctx, { pre: ctx.pre || tag === 'pre', svg: inSvg }) : ctx;
  const kids = renderNodes(node.children, scopes, childCtx, key);
  if (tag === 'style') return <style key={key} dangerouslySetInnerHTML={{ __html: kids.join('') }} />;
  return React.createElement(tag, props, ...(kids.length ? [kids] : []));
}

export function renderTemplate(source, vals, imports) {
  let tree = cache.get(source);
  if (!tree) { tree = parse(source); cache.set(source, tree); }
  return renderNode(tree, [vals], { imports: imports || {}, pre: false, svg: false }, 'r');
}
