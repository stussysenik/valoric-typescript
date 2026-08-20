import AppNode0 from './app/0.jsx';
import AppNode1 from './app/1.jsx';

export default function App() {
  return (
    <div style={{ position: 'relative', left: 0, top: 0, width: 480, height: 360 }} data-path="app">
      <AppNode0 />
      <AppNode1 />
    </div>
  );
}
