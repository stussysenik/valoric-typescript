import { readExpr } from '../../runtime.js';

export default function Rung02Node2() {
  return <span style={{ position: 'relative', left: 16, top: 80, width: 160, height: 48 }} data-path="rung02/2" data-wire="rung02/1.hit->rung02/2.count">{readExpr('expr/display')}</span>;
}
