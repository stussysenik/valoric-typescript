// The round-trip page (emit-react task 3): a real, renderable page the importer can
// hold. Layout only — the document holds integers, not strings, so a page with text is
// refused by name. The reader projects this file's element tree into ops.
export function Dashboard() {
  return (
    <main style={{ x: 0, y: 0, w: 800, h: 600 }}>
      <header style={{ x: 0, y: 0, w: 800, h: 48 }}>
        <button style={{ x: 720, y: 8, w: 64, h: 32 }} />
      </header>
      <section style={{ x: 0, y: 48, w: 200, h: 552 }}>
        <button style={{ x: 16, y: 16, w: 168, h: 40 }} />
        <button style={{ x: 16, y: 64, w: 168, h: 40 }} />
      </section>
      <main style={{ x: 200, y: 48, w: 600, h: 552 }}>
        <section style={{ x: 16, y: 16, w: 568, h: 200 }}>
          <button style={{ x: 24, y: 32, w: 96, h: 40 }} />
        </section>
        <section style={{ x: 16, y: 232, w: 568, h: 200 }} />
      </main>
    </main>
  );
}
