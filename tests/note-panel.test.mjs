// Opening a note during its close animation must survive a delayed animation frame.
// WebKit's street-figures check exposed the old close timer leaving #note hidden.open.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../scale/app.js', import.meta.url), 'utf8');
const from = source.indexOf('const panel = $("#note");');
const to = source.indexOf('\n$("#note-close").addEventListener', from);
assert.ok(from >= 0 && to > from, 'the note panel functions are in app.js');

function fixture() {
  const elements = new Map(), frames = [], timers = [];
  const element = () => {
    const classes = new Set();
    return {
      hidden: false, isConnected: true, textContent: '', children: [],
      classList: { add: value => classes.add(value), remove: value => classes.delete(value), contains: value => classes.has(value) },
      replaceChildren(...children) { this.children = children; },
      querySelector: () => get('#note-read-list'), focus() {},
    };
  };
  const get = selector => { if (!elements.has(selector)) elements.set(selector, element()); return elements.get(selector); };
  const panel = get('#note'); panel.hidden = true;
  const canvas = element();
  const sandbox = {
    $: get, canvas, lw: 0, theoryFigure: () => null,
    document: { activeElement: canvas, createElement: element },
    requestAnimationFrame: callback => frames.push(callback),
    setTimeout: (callback, ms) => { assert.equal(ms, 220); timers.push(callback); },
  };
  vm.createContext(sandbox);
  vm.runInContext(source.slice(from, to), sandbox);
  const note = title => ({ key: title, title, kind: 'Measured', body: [], facts: [], read: [] });
  return { panel, get, frames, timers, open: title => sandbox.openNote(note(title)), close: () => sandbox.closeNote() };
}

test('a pending close timer cannot hide a reopened note before its open animation frame', () => {
  const f = fixture();
  f.open('First'); f.frames.shift()();
  assert.equal(f.panel.classList.contains('open'), true);
  f.close();
  f.open('Second');
  // The old 220 ms close timer can run while WebKit is still waiting to paint
  // the new note. It must not hide that new note, even before .open is added.
  assert.equal(f.panel.hidden, false);
  assert.equal(f.panel.classList.contains('open'), false);
  f.timers.shift()();
  f.frames.shift()();
  assert.equal(f.panel.hidden, false, 'the reopened note stays visible');
  assert.equal(f.panel.classList.contains('open'), true);
  assert.equal(f.get('#note-title').textContent, 'Second');
});

test('closing before the open animation frame prevents that stale frame reopening the note', () => {
  const f = fixture();
  f.open('First');
  f.close();
  f.frames.shift()();
  assert.equal(f.panel.classList.contains('open'), false, 'a closed note cannot become open again');
  f.timers.shift()();
  assert.equal(f.panel.hidden, true);
});
