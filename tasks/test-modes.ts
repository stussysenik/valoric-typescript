import assert from 'node:assert/strict';
import test from 'node:test';
import { MODE_NAMES, modeProfile, renderModePrompt } from './modes.ts';

test('every mode has an explicit control policy', () => {
  for (const name of MODE_NAMES) {
    const profile = modeProfile(name);
    assert.ok(profile.purpose.length > 0);
    assert.ok(profile.loss.length > 0);
    assert.ok(profile.writes.length > 0);
    assert.ok(profile.stop.length > 0);
  }
});

test('mode prompt distills intent and forces an executable report', () => {
  const prompt = renderModePrompt('autoresearch', 'make the first generated app useful overnight');
  assert.match(prompt, /DISTILL:/);
  assert.match(prompt, /LOSS FUNCTIONS:/);
  assert.match(prompt, /LOSS DISCOVERY:/);
  assert.match(prompt, /red repro\/gate/);
  assert.match(prompt, /NOT PROVEN/);
  assert.match(prompt, /make the first generated app useful overnight/);
});

test('unknown modes refuse by name', () => {
  assert.throws(() => modeProfile('magic'), /unknown mode: magic/);
});
