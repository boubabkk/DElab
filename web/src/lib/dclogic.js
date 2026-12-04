// Base class for screen logic. A screen keeps its state here and returns
// everything its template needs from renderVals().
export default class DCLogic {
  constructor(props) {
    this.props = props || {};
    this.state = {};
    this._update = null;
  }
  setState(patch) {
    const next = typeof patch === 'function' ? patch(this.state) : patch;
    this.state = Object.assign({}, this.state, next);
    if (this._update) this._update();
  }
}
