"""Regenerate web/src/screens from the design-canvas screens in app/lab.

Usage (from the repo root): python web/tools/extract_screens.py
Each app/lab/<Name>.dc.html becomes <Name>.html (template) and <Name>.logic.js (logic class).
Note: label fixes made directly in web/src/screens are overwritten; make them in app/lab first.
"""
import re, sys, os
ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC=os.path.join(ROOT,'app','lab')
OUT=os.path.join(ROOT,'web','src','screens')
for name in ['Book','Challenge','SQL','SQLPractice','SQLExplainer','Projects','Transit','Workspace']:
    s=open(f'{SRC}/{name}.dc.html').read()
    x0=s.index('<x-dc>')+len('<x-dc>'); x1=s.index('</x-dc>')
    body=s[x0:x1]
    helmet=re.search(r'<helmet>.*?</helmet>',body,re.S).group(0)
    rest=body.replace(helmet,'')
    if 'class="app-root"' in rest:
        a=rest.index('<div class="app-root"'); a=rest.index('>',a)+1
        b=rest.rindex('</div>')
        inner=rest[a:b]
        inner=re.sub(r'<nav aria-label="App" class="app-nav".*?</nav>','',inner,flags=re.S)
        rest=inner
    tpl=helmet+'\n'+rest.strip()+'\n'
    open(f'{OUT}/{name}.html','w').write(tpl)
    js=re.search(r'<script type="text/x-dc"[^>]*>(.*)</script>',s,re.S).group(1)
    js=js.replace('class Component extends DCLogic','export default class Component extends DCLogic',1)
    js=js.replace("window.location.hash || ''","this.props.query || ''").replace('/[#&]ch=(\\d+)/','/[?#&]ch=(\\d+)/').replace('/[#&]t=(\\d+)/','/[?#&]t=(\\d+)/')
    if name=='SQLPractice':
        i=js.index('  async initEngine() {'); j=js.index('  async execSql(sql) {')
        js=js[:i]+"""  async initEngine() {
    try {
      const { PGlite } = await import('@electric-sql/pglite');
      const asText = (v) => v;
      this.db = await PGlite.create({ parsers: { 1082: asText, 1114: asText, 1184: asText } });
      await this.db.exec(this.seedSql());
      this.setState({ engine: 'ready' });
    } catch (e) {
      this.setState({ engine: 'error', engineErr: String(e && e.message || e) });
    }
  }
"""+js[j:]
    js="import DCLogic from '../lib/dclogic.js';\n"+js.strip()+'\n'
    open(f'{OUT}/{name}.logic.js','w').write(js)
    print(name, len(tpl), len(js), 'window.location' in js, 'PGliteLib' in js)
