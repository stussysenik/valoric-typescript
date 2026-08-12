import type { ReactElementNode } from './model.ts';

/** A small page that stays inside the importable subset and exercises nesting. */
export const reactExamplePage: ReactElementNode = {
  type: 'main',
  props: { style: { x: 0, y: 0, w: 640, h: 360 } },
  children: [
    {
      type: 'section',
      props: { style: { x: 24, y: 24, w: 280, h: 120 } },
      children: [{ type: 'button', props: { style: { x: 16, y: 16, w: 120, h: 40 } } }],
    },
    { type: 'div', props: { style: { x: 340, y: 24, w: 240, h: 120 } } },
  ],
};
