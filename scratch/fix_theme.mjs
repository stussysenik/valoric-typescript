import fs from 'fs';

let css = fs.readFileSync('ts/workspace/shell.css', 'utf-8');

// Replace usage of primitive variables with semantic tokens
const replacements = [
  [/var\(--paper-0\)/g, 'var(--color-bg)'],
  [/var\(--paper-10\)/g, 'var(--color-surface)'],
  [/var\(--paper-20\)/g, 'var(--color-surface)'],
  [/var\(--paper-30\)/g, 'var(--color-surface-2)'],
  [/var\(--paper-40\)/g, 'var(--color-border)'],
  [/var\(--paper-50\)/g, 'var(--color-border-strong)'],
  
  [/var\(--ink-100\)/g, 'var(--color-text)'],
  [/var\(--ink-70\)/g, 'var(--color-text-dim)'],
  [/var\(--ink-50\)/g, 'var(--color-text-faint)'],
  [/var\(--ink-30\)/g, 'var(--color-border-strong)'],
  
  [/var\(--blue-40\)/g, 'var(--color-accent-hover)'],
  [/var\(--blue-60\)/g, 'var(--color-accent)'],
  [/var\(--blue-70\)/g, 'var(--color-accent-pressed)'],
  [/var\(--blue-10\)/g, 'var(--color-accent-soft)'],
  [/var\(--blue-20\)/g, 'var(--color-accent-soft)'],
  
  [/var\(--amber-60\)/g, 'var(--color-warning)'],
  [/var\(--amber-10\)/g, 'var(--color-warning-soft)'],
  
  [/var\(--red-60\)/g, 'var(--color-danger)'],
  [/var\(--red-10\)/g, 'var(--color-danger-soft)'],
  
  [/var\(--green-60\)/g, 'var(--color-success)'],
  [/var\(--green-10\)/g, 'var(--color-success-soft)'],
];

for (const [regex, replacement] of replacements) {
  css = css.replace(regex, replacement);
}

// Now replace the Light Mode Overrides block.

const lightModeRegex = /\/\*\s*Light Mode Overrides\s*\*\/[\s\S]*?body\.light-mode\s*\{[\s\S]*?\}/;

const newLightMode = `/* Light Mode Overrides */
body.light-mode {
  --color-bg: #FFFFFF;
  --color-surface: #FAFAFA;
  --color-surface-2: #F4F4F5;
  --color-border: #E4E4E7;
  --color-border-strong: #D4D4D8;
  --color-text: #18181B;
  --color-text-dim: #52525B;
  --color-text-faint: #71717A;
  --color-accent: #3B82F6;
  --color-accent-hover: #2563EB;
  --color-accent-pressed: #1D4ED8;
  --color-accent-soft: #EFF6FF;
  --color-danger: #EF4444;
  --color-danger-soft: #FEF2F2;
  --color-warning: #F59E0B;
  --color-warning-soft: #FFFBEB;
  --color-success: #10B981;
  --color-success-soft: #ECFDF5;
  
  --glass-bg: rgba(255, 255, 255, 0.85);
  --glass-bg-soft: rgba(250, 250, 250, 0.65);
  --focus-ring: 0 0 0 1px #FFFFFF, 0 0 0 3px var(--color-accent);
  --elev-1: 0 1px 2px rgba(0,0,0,0.05);
  --elev-2: 0 2px 6px rgba(0,0,0,0.08);
  --elev-3: 0 8px 24px rgba(0,0,0,0.12);
  --grid-dot: #E4E4E7;
  
  --wb-bezel-phone-color: #E4E4E7;
  --wb-bezel-tablet-color: #D4D4D8;
}`;

css = css.replace(lightModeRegex, newLightMode);

// For :root, we can just prepend the semantic tokens to the :root block
const semanticTokens = `  /* Base semantic tokens */
  --color-bg: #0E0E10;
  --color-surface: #17171C;
  --color-surface-2: #1F1F26;
  --color-border: #2C2C35;
  --color-border-strong: #3A3A45;
  --color-text: #EDEDF0;
  --color-text-dim: #9A9AA6;
  --color-text-faint: #63636E;
  --color-accent: #5C7CFF;
  --color-accent-hover: #7192FF;
  --color-accent-pressed: #4665E0;
  --color-accent-soft: #12182B;
  --color-danger: #FF5C5C;
  --color-danger-soft: #2C1414;
  --color-warning: #E8A200;
  --color-warning-soft: #2A2000;
  --color-success: #14AE5C;
  --color-success-soft: #0D2418;
`;

css = css.replace(':root {', ':root {\n' + semanticTokens);

fs.writeFileSync('ts/workspace/shell.css', css, 'utf-8');
console.log('Done mapping tokens.');
