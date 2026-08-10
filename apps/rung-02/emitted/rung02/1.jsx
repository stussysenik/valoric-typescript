import { wireClick } from '../../runtime.js';

export default function Rung02Node1() {
  return <button style={{ position: 'relative', left: 16, top: 16, width: 160, height: 48 }} data-path="rung02/1" onClick={() => wireClick('rung02/1')} />;
}
