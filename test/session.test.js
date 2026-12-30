import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const script = readFileSync(new URL('../dist/rage-click-fixer.min.js', import.meta.url), 'utf8');
const highlight = 'data-rcf-highlight';

function element() {
  const attributes = new Map();
  return {
    classList: Object.assign([], { contains: () => false }),
    setAttribute: (name, value) => attributes.set(name, value),
    getAttribute: name => attributes.get(name),
    removeAttribute: name => attributes.delete(name),
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
    querySelector: () => ({}),
    scrolls: 0,
    scrollIntoView() { this.scrolls++; },
    remove() {}
  };
}

function setup() {
  const target = element();
  const action = element();
  const timers = new Set();
  const window = { getComputedStyle: () => ({}), dispatchEvent() {} };
  const document = {
    createElement: element,
    head: { appendChild() {} },
    body: { appendChild() {} },
    querySelectorAll: () => [action],
    addEventListener() {},
    removeEventListener() {}
  };
  runInNewContext(script, {
    window, document,
    CustomEvent: class { constructor(type, options) { this.detail = options.detail; } },
    setTimeout(fn) { timers.add(fn); return fn; },
    clearTimeout(fn) { timers.delete(fn); }
  });
  function start() {
    const fixer = new window.RageClickFixer({ overlay: true, showHelper: false });
    fixer.start();
    return fixer;
  }
  function click(fixer, ...xs) {
    for (const clientX of xs) fixer.handleClick({ clientX, clientY: 0, target });
  }
  return { window, action, timers, start, click };
}

test('overlay reports the same four-click cluster as the event after a distant click', () => {
  const { window, start, click } = setup();
  const fixer = start();
  let count;
  window.dispatchEvent = event => { count = event.detail.clickCount; };
  click(fixer, 0, 400, 1, 0, 1, 2);
  assert.equal(count, 4);
  assert.equal(fixer.overlayApi.cluster.textContent, String(count));
});

test('stop cancels the highlight and its timer before an immediate restart', () => {
  const { action, timers, start, click } = setup();
  const fixer = start();
  click(fixer, 0, 0, 0, 0);
  assert.equal(action.getAttribute(highlight), 'true');
  fixer.stop();
  fixer.start();
  assert.equal(action.getAttribute(highlight), undefined);
  assert.equal(timers.size, 0);
});

test('a listener can stop and restart without the old event affecting the new session', () => {
  const { window, action, start, click } = setup();
  const fixer = start();
  window.dispatchEvent = () => {
    fixer.stop();
    fixer.start();
    click(fixer, 1);
  };
  click(fixer, 0, 0, 0, 0);
  assert.equal(fixer.overlayApi.totalEvents, 0);
  assert.equal(action.scrolls, 0);
  assert.equal(action.getAttribute(highlight), undefined);
  assert.equal(fixer.clicks.length, 1);
});

test('a listener can stop guidance before the target scrolls', () => {
  const { window, action, timers, start, click } = setup();
  const fixer = start();
  window.dispatchEvent = () => fixer.stop();
  click(fixer, 0, 0, 0, 0);
  assert.equal(action.scrolls, 0);
  assert.equal(action.getAttribute(highlight), undefined);
  assert.equal(timers.size, 0);
});

test('only the final owner clears a shared highlight and repeated clicks renew its timer', () => {
  const { action, timers, start, click } = setup();
  const first = start();
  const second = start();
  click(first, 0, 0, 0, 0);
  click(second, 0, 0, 0, 0);
  click(second, 0, 0, 0, 0);
  assert.equal(timers.size, 2);
  second.stop();
  assert.equal(action.getAttribute(highlight), 'true');
  assert.equal(timers.size, 1);
  for (const expire of [...timers]) expire();
  assert.equal(action.getAttribute(highlight), undefined);
  first.stop();
});
