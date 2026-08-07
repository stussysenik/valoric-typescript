import Rung01Node1 from './rung01/1.jsx';
import Rung01Node2 from './rung01/2.jsx';

export default function Rung01() {
  return (
    <main style={{ position: 'relative', left: 0, top: 0, width: 640, height: 360 }} data-path="rung01">
      <Rung01Node1 />
      <Rung01Node2 />
    </main>
  );
}
