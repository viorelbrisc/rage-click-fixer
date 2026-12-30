import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyTarget, findNearestWorkingElement } from '../src/detector.js';

function control(left, options = {}) {
  return {
    getBoundingClientRect: () => ({ left, top: 0 }),
    getClientRects: () => [{}],
    ...options
  };
}

function withControls(t, ...elements) {
  globalThis.window = { getComputedStyle: () => ({ visibility: 'visible' }) };
  globalThis.document = { querySelectorAll: () => elements };
  t.after(() => {
    delete globalThis.window;
    delete globalThis.document;
  });
}

test('clicks on a child of a disabled control retain the disabled reason', () => {
  for (const selector of [':disabled', '[aria-disabled="true" i]', '.disabled', '.is-disabled']) {
    const parent = control(0);
    const child = control(0, { closest: query => query.includes(selector) ? parent : null });
    assert.equal(classifyTarget(child).reason, 'disabled-element', selector);
  }
});

test('guidance skips the button containing the clicked icon', t => {
  const icon = control(1);
  const parent = control(0, { contains: node => node === icon });
  const next = control(30);
  withControls(t, parent, next);
  assert.equal(findNearestWorkingElement(icon), next);
});

test('guidance skips controls without layout and controls inside inert regions', t => {
  const hidden = control(1, { getClientRects: () => [] });
  const inert = control(2, { closest: query => query.includes('[inert]') ? {} : null });
  const next = control(30);
  const farther = control(40);
  withControls(t, hidden, inert, farther, next);
  assert.equal(findNearestWorkingElement(control(0)), next);
});

test('no alternative produces no guidance', t => {
  const label = control(0);
  withControls(t, control(0, { contains: node => node === label }));
  assert.equal(findNearestWorkingElement(label), null);
});
