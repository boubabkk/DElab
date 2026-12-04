import DCLogic from '../lib/dclogic.js';
export default class Component extends DCLogic {
  renderVals() {
    const hours = [];
    for (let h = 5; h <= 23; h++) hours.push(String(h));
    const names = ['[line A]', '[line B]', '[line C]', '[line D]', '[line E]', '[line F]'];
    const shades = ['#E8F1FB', '#9CC3EA', '#F2A65A', '#C2410C'];
    const rows = names.map((name, i) => ({
      name,
      cells: hours.map((h) => {
        const n = Number(h);
        const peak = (n >= 7 && n <= 9) || (n >= 16 && n <= 18);
        const lvl = Math.max(0, Math.min(3, (peak ? 2 : 0) + ((i + n) % 3 === 0 ? 1 : 0) - (i > 3 ? 1 : 0)));
        return 'height: 26px; border-radius: 4px; background: ' + shades[lvl];
      })
    }));
    return { hours, rows };
  }
}
