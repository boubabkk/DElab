import React, { useEffect, useState } from 'react';
import Screen, { ScreenBoundary } from './lib/Screen.jsx';
import BookLogic from './screens/Book.logic.js';
import BookTpl from './screens/Book.html?raw';
import ChallengeLogic from './screens/Challenge.logic.js';
import ChallengeTpl from './screens/Challenge.html?raw';
import SQLLogic from './screens/SQL.logic.js';
import SQLTpl from './screens/SQL.html?raw';
import PracticeLogic from './screens/SQLPractice.logic.js';
import PracticeTpl from './screens/SQLPractice.html?raw';
import ExplainerLogic from './screens/SQLExplainer.logic.js';
import ExplainerTpl from './screens/SQLExplainer.html?raw';
import ProjectsLogic from './screens/Projects.logic.js';
import ProjectsTpl from './screens/Projects.html?raw';
import TransitLogic from './screens/Transit.logic.js';
import TransitTpl from './screens/Transit.html?raw';
import WorkspaceLogic from './screens/Workspace.logic.js';
import WorkspaceTpl from './screens/Workspace.html?raw';

const SQLExplainer = (props) => <Screen Logic={ExplainerLogic} template={ExplainerTpl} {...props} />;
const IMPORTS = { SQLExplainer };

const ROUTES = {
  projects: { title: 'Projects', Logic: ProjectsLogic, tpl: ProjectsTpl },
  transit: { title: 'Montréal Transit', Logic: TransitLogic, tpl: TransitTpl, sub: true },
  book: { title: 'Book', Logic: BookLogic, tpl: BookTpl },
  challenges: { title: 'Book challenges', Logic: ChallengeLogic, tpl: ChallengeTpl, sub: true },
  sql: { title: 'SQL', Logic: SQLLogic, tpl: SQLTpl },
  practice: { title: 'SQL practice', Logic: PracticeLogic, tpl: PracticeTpl, sub: true },
  workspace: { title: 'SQL workspace', Logic: WorkspaceLogic, tpl: WorkspaceTpl, sub: true }
};
const ORDER = ['projects', 'transit', 'book', 'challenges', 'sql', 'practice', 'workspace'];

function readHash() {
  const h = window.location.hash.replace(/^#\/?/, '');
  const [path, query] = h.split('?');
  return { route: ROUTES[path] ? path : 'projects', query: query ? '?' + query : '' };
}

export default function App() {
  const [loc, setLoc] = useState(readHash);
  useEffect(() => {
    const on = () => { setLoc(readHash()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const r = ROUTES[loc.route];
  useEffect(() => { document.title = r.title + ' · DE Lab'; }, [r]);
  return (
    <div className="shell">
      <nav className="nav" aria-label="DE Lab">
        <a className="brand" href="#/projects">
          <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><rect width="30" height="30" rx="8" fill="#6366F1" /><path d="M9 21V9h7a4 4 0 010 8H9" stroke="#FFFFFF" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <span>DE Lab</span>
        </a>
        {ORDER.map((k) => (
          <a key={k} href={'#/' + k} className={'nav-link' + (ROUTES[k].sub ? ' sub' : '') + (k === loc.route ? ' on' : '')} aria-current={k === loc.route ? 'page' : undefined}>{ROUTES[k].title}</a>
        ))}
      </nav>
      <main className="content">
        <ScreenBoundary key={loc.route + loc.query}>
          <Screen key={loc.route + loc.query} Logic={r.Logic} template={r.tpl} imports={IMPORTS} query={loc.query} />
        </ScreenBoundary>
      </main>
    </div>
  );
}
