import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Linter } from 'eslint';
import tseslint from 'typescript-eslint';

import { effectRules } from './index.js';

const linter = new Linter();
const cleanup = 'require-effect-cleanup';
const stale = 'no-unsafe-async-effect';
const refs = 'no-effect-ref-forwarding';
const config = {
  plugins: { effects: { rules: effectRules } },
  languageOptions: { parser: tseslint.parser },
  rules: Object.fromEntries(Object.keys(effectRules).map((name) => ['effects/' + name, 'error'])),
};

function check(code, ...expected) {
  const messages = linter.verify(code, config);
  assert.deepEqual(
    messages.map((message) => message.ruleId),
    expected.map((name) => 'effects/' + name),
    code + '\n' + messages.map((message) => message.message).join('\n')
  );
}

const imports = "import React, { useEffect, useLayoutEffect as layout } from 'react';";
function effect(body, ...expected) {
  check(imports + 'useEffect(() => { ' + body + ' }, []);', ...expected);
}

describe('lib/effects/index', () => {
  it('recognizes React imports, aliases and local callback references without confusing shadowed hooks', () => {
    check(imports + 'const { useEffect: run } = React; run(() => setInterval(fn, 10));', cleanup);
    check(imports + 'const run = React.useLayoutEffect; run(() => setInterval(fn, 10));', cleanup);
    check(imports + 'const run = useEffect; run(() => setInterval(fn, 10));', cleanup);
    check(imports + 'layout(() => { setInterval(update, 10); });', cleanup);
    check(
      imports + 'function start() { setInterval(update, 10); } React.useEffect(start);',
      cleanup
    );
    check(
      "import * as R from 'react'; R.useLayoutEffect(() => requestAnimationFrame(tick));",
      cleanup
    );
    check("import { useEffect } from 'another-lib'; useEffect(() => setInterval(fn, 10));");
    check(imports + 'function f(useEffect) { useEffect(() => setTimeout(fn)); }');
    effect('scheduler.setTimeout(task);');
    effect('const setTimeout = custom; setTimeout(task);');
  });

  it('matches individual timer handles with the corresponding cancellation in the returned cleanup', () => {
    effect('const id = window.setTimeout(sync, 5); return () => clearTimeout(id);');
    effect(
      'const id = setInterval(sync, 5); const stop = () => window.clearInterval(id); return stop;'
    );
    effect('const id = setInterval(sync, 5); return () => clearInterval(wrong);', cleanup);
    effect('const id = setInterval(sync, 5); return () => clearTimeout(id);', cleanup);
    effect(
      'const id = setTimeout(sync); return () => { const unused = () => clearTimeout(id); };',
      cleanup
    );
    effect('const id = setTimeout(sync); clearTimeout(id);', cleanup);
    effect(
      'const id = setTimeout(sync); return () => { const id = other; clearTimeout(id); };',
      cleanup
    );
  });

  it('requires cancellation of animation frames scheduled by a scroll listener', () => {
    const setup =
      "let frame; const onScroll = () => { frame = window.requestAnimationFrame(render); }; window.addEventListener('scroll', onScroll);";
    const remove = "window.removeEventListener('scroll', onScroll);";
    effect(setup + 'return () => { ' + remove + ' };', cleanup);
    effect(setup + 'return () => { ' + remove + ' if(frame) cancelAnimationFrame(frame); };');
  });

  it('matches listener targets, event names, callbacks and capture or an explicitly aborted signal', () => {
    effect(
      "node.addEventListener('click', fn, { passive: true }); return () => node.removeEventListener('click', fn);"
    );
    effect(
      "node.addEventListener('click', fn, true); return () => node.removeEventListener('click', fn);",
      cleanup
    );
    effect(
      "node.addEventListener('click', fn); return () => other.removeEventListener('click', fn);",
      cleanup
    );
    effect(
      "node.addEventListener('click', fn); return () => node.removeEventListener('input', fn);",
      cleanup
    );
    effect(
      "node.addEventListener('click', fn); return () => node.removeEventListener('click', other);",
      cleanup
    );
    effect(
      "node.addEventListener('click', fn, { signal: controller.signal }); return () => controller.abort();"
    );
  });

  it('disconnects the right observer or releases each observed target', () => {
    effect(
      'const observer = new ResizeObserver(sync); observer.observe(node); return () => observer.disconnect();'
    );
    effect(
      'const observer = new IntersectionObserver(sync); observer.observe(node); return () => observer.unobserve(node);'
    );
    effect(
      'const observer = new MutationObserver(sync); observer.observe(node); return () => other.disconnect();',
      cleanup
    );
    effect(
      'const observer = new ResizeObserver(sync); observer.observe(a); observer.observe(b); return () => observer.unobserve(a);',
      cleanup
    );
  });

  it('accepts returned unsubscribe functions and explicit disposal', () => {
    effect('store.subscribe(update);', cleanup);
    effect('subscribe(update);', cleanup);
    effect('const stop = subscribe(update); return () => stop();');
    effect('return store.subscribe(update);');
    effect('const stop = store.subscribe(update); return stop;');
    effect('const sub = store.subscribe(update); return () => sub.unsubscribe();');
  });

  it('checks post-await state writes, including aliased setters and early cancellation returns', () => {
    check(imports + 'layout(async () => await task());', stale);
    const component = imports + 'const [value, commit] = React.useState();';
    check(
      component + 'useEffect(() => { async function run() { commit(await load()); } run(); });',
      stale
    );
    effect(
      'async function run() { setLoading(true); await load(); setLoading(false); } run();',
      stale
    );
    effect(
      'let active = true; async function run() { const data = await load(); if (active) setData(data); } run(); return () => { active = false; };'
    );
    effect(
      'let ignore = false; async function run() { const data = await load(); if (ignore) return; setData(data); } run(); return () => { ignore = true; };'
    );
    effect(
      'let active = true; async function run() { if (active) setData(await load()); } run(); return () => { active = false; };',
      stale
    );
    effect('async function run() { await log(); } run();');
  });

  it('checks both promise handlers and requires a matching stale guard', () => {
    effect('load().then(setData);', stale);
    effect('const update = data => setData(data); load().then(update);', stale);
    effect(
      'let id; load().then(() => { id = setTimeout(sync, 5); }); return () => clearTimeout(id);'
    );
    effect('load().then(data => setData(data), err => setError(err));', stale, stale);
    effect(
      'let active = true; load().then(data => { if(active) setData(data); }); return () => { active = true; };',
      stale
    );
    effect(
      'let active = true; load().then(data => { if(active) setData(data); }); return () => { active = false; };'
    );
    effect(
      'const c = new AbortController(); load().then(data => { if (!c.signal.aborted) setData(data); }); return () => c.abort();'
    );
  });

  it('restricts manual ref forwarding to explicit React refs', () => {
    const start = imports + 'React.forwardRef((props, target) => { layout(() => { ';
    check(start + 'target(inner.current); }); });', refs);
    check(
      imports +
        'function Inner(props, ref) { layout(() => { ref.current = node; }); } React.forwardRef(Inner);',
      refs
    );
    check(imports + 'function regular(props, ref) { layout(() => { ref.current = node; }); }');
    check(start + 'target.current = inner.current; }); });', refs);
    check(
      "import { castMutableRef } from '@ermnvldmr/stl';" +
        start +
        'castMutableRef<Element>(target).current = inner.current; }); });',
      refs
    );
    check(
      imports +
        'function View({ref: target}) { useEffect(() => { target.current = inner.current; }); }',
      refs
    );
    check(
      imports + 'function View(props) { useEffect(() => { props.ref?.(inner.current); }); }',
      refs
    );
    check(start + 'inner.current = props.value; props.onReady(inner.current); }); });');
    effect('callbackRef.current = callback; callbackRef.current();');
  });

  it('follows immutable setter aliases across promise continuations', () => {
    const component = (body) =>
      imports +
      'function View(){const [, setText] = React.useState(""); const update = setText; useEffect(() => {const commit = update; ' +
      body +
      '}, []); }';
    check(component('task.then(commit);'), stale);
    check(component('task.then(result => commit(result));'), stale);
    check(
      component(
        'let active = true; task.then(result => {if(active) commit(result)}); return () => {active = false};'
      )
    );
    check(component('function start(commit){task.then(commit)}'));
  });
});
