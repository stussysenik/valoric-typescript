//! apps/showcase/harden.mjs — offline hardening of the assembled faces: strip
//! external font <link>s from the built pages (a USB stick has no network;
//! the token CSS falls back to the system stack) and inject a small back link
//! to the showcase index into the studio and journey faces.

import fs from 'node:fs';
import path from 'node:path';

const usb = path.join(path.dirname(new URL(import.meta.url).pathname), '../../dist/usb');
const pages = ['index.html', 'studio/index.html', 'journey/index.html'];

const stripFonts = (html) => html.replace(/\s*<link[^>]*fonts\.(googleapis|gstatic)\.com[^>]*>/g, '');

const backLink = (href) =>
  `<a href="${href}" style="position:fixed;top:8px;right:12px;z-index:9999;font:600 11px/1 ui-monospace,Menlo,monospace;letter-spacing:.08em;text-transform:uppercase;color:#5C7CFF;background:#0E0E10;border:1px solid #2C2C35;border-radius:999px;padding:6px 10px;text-decoration:none">valoric ←</a>`;

for (const page of pages) {
  const file = path.join(usb, page);
  if (!fs.existsSync(file)) {
    console.error(`missing ${page} — build order wrong`);
    process.exit(1);
  }
  let html = fs.readFileSync(file, 'utf8');
  html = stripFonts(html);
  if (page === 'studio/index.html') {
    html = html.replace('<div id="wb">', `${backLink('../index.html')}\n    <div id="wb">`);
  }
  if (page === 'journey/index.html') {
    html = html.replace('<body>', `<body>\n    ${backLink('../index.html')}`);
  }
  fs.writeFileSync(file, html);
  console.log(`hardened ${page}`);
}
