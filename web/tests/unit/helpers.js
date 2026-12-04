import fs from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { renderTemplate } from '../../src/lib/template.jsx';

const dir = path.resolve(__dirname, '../../src/screens');
export const template = (name) => fs.readFileSync(path.join(dir, name + '.html'), 'utf8');

// Render a logic instance with its template to HTML, the same way the app does.
export function html(name, inst, imports = {}) {
  return renderToStaticMarkup(renderTemplate(template(name), inst.renderVals(), imports));
}
export const text = (markup) => markup.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
