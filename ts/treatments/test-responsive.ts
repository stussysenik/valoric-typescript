import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import {
  responsiveLayout,
  NARROW_BP,
  type LayoutRule,
  type ResponsiveLayout,
} from './responsive.ts';

const WIDTHS = [320, 768, 1440];

test('every spec breakpoint yields a reachable, named layout', () => {
  for (const width of WIDTHS) {
    const layout = responsiveLayout(width);
    assert.equal(layout.width, width);
    assert.ok(
      layout.rule === 'stacked' || layout.rule === 'side-by-side',
      `width ${width} must use a named rule`,
    );
    assert.equal(
      layout.inspectorReachable,
      true,
      `inspector must be reachable at ${width}`,
    );
    assert.equal(
      layout.actionReachable,
      true,
      `action must be reachable at ${width}`,
    );
  }
});

test('narrow handoff: 320px uses the named stacked rule', () => {
  const layout: ResponsiveLayout = responsiveLayout(320);
  assert.equal(layout.rule, 'stacked', 'narrow viewport stacks the inspector');
  assert.equal(layout.inspectorReachable, true);
  assert.equal(layout.actionReachable, true);
});

test('wide viewports are side-by-side', () => {
  for (const width of [768, 1440]) {
    assert.equal(responsiveLayout(width).rule, 'side-by-side');
  }
});

test('the narrow boundary is the stacked/side-by-side seam', () => {
  assert.equal(responsiveLayout(NARROW_BP - 1).rule, 'stacked');
  assert.equal(responsiveLayout(NARROW_BP).rule, 'side-by-side');
});

test('layout is a pure function of width (byte-neutral)', () => {
  const a = responsiveLayout(320);
  const b = responsiveLayout(320);
  assert.deepEqual(a, b, 'same width ⇒ same decision');
  const rules = new Set<LayoutRule>(WIDTHS.map((w) => responsiveLayout(w).rule));
  assert.ok(rules.has('stacked'), 'the named stacked rule is reachable');
  assert.ok(rules.has('side-by-side'), 'the side-by-side rule is reachable');
});
