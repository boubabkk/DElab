// Mounts one screen: creates its logic object once, re-renders when it calls setState.
import React, { useEffect, useReducer, useRef } from 'react';
import { renderTemplate } from './template.jsx';

export default function Screen({ Logic, template, imports, ...props }) {
  const [, bump] = useReducer((n) => n + 1, 0);
  const ref = useRef(null);
  if (!ref.current) ref.current = new Logic(props);
  const inst = ref.current;
  inst.props = Object.assign({}, inst.props, props);
  useEffect(() => {
    inst._update = bump;
    if (inst.componentDidMount) inst.componentDidMount();
    return () => { inst._update = null; if (inst.componentWillUnmount) inst.componentWillUnmount(); };
  }, []);
  return renderTemplate(template, inst.renderVals(), imports);
}

export class ScreenBoundary extends React.Component {
  constructor(p) { super(p); this.state = { err: null }; }
  static getDerivedStateFromError(err) { return { err }; }
  render() {
    if (this.state.err) return <div className="screen-error"><h2>This screen hit an error</h2><pre>{String(this.state.err && this.state.err.stack || this.state.err)}</pre></div>;
    return this.props.children;
  }
}
