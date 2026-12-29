import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';

import { createRsbuild, loadConfig } from '@rsbuild/core';
import { JSDOM } from 'jsdom';

const mode = process.env.NODE_ENV;
assert.ok(mode === 'production' || mode === 'development');
const pages = {
  index: ['Static Storage - ermnvldmr.com', 'Static file storage and content delivery'],
  error: ['Exceptional Situation - Static Storage', 'This location is unavailable at the moment'],
};
const root = await mkdtemp(join(tmpdir(), 'static-html-'));

try {
  const { content, filePath } = await loadConfig();
  assert.ok(filePath);
  const builder = await createRsbuild({
    rsbuildConfig: {
      ...content,
      mode,
      output: {
        ...content.output,
        cleanDistPath: false,
        distPath: { ...content.output?.distPath, root },
      },
    },
  });
  const build = await builder.build();
  await build.close();

  // The policy is published separately. A Static deploy must never replace it.
  for (const prefix of ['', 'www', 'docs']) {
    await assert.rejects(stat(join(root, prefix, 'privacy-policy.txt')), { code: 'ENOENT' });
  }

  for (const [entry, [title, description]] of Object.entries(pages)) {
    const html = await readFile(join(root, entry + '.html'), 'utf8');
    const dom = new JSDOM(html);
    const doc = dom.window.document;
    assert.equal(doc.querySelectorAll('title').length, 1);
    assert.equal(doc.title, title);
    const descriptions = doc.querySelectorAll('meta[name="description"]');
    assert.equal(descriptions.length, 1);
    assert.equal(descriptions[0].content, description);
    assert.equal(doc.querySelector('#root')?.innerHTML.trim(), '');

    assert.equal(doc.querySelector('meta[name="referrer"]')?.content, 'origin');
    const scripts = [...doc.querySelectorAll('script')];
    const theme = [...doc.head.querySelectorAll('script:not([src])')].filter((script) =>
      script.textContent.includes('ermnvldmr/ui/lib/theme')
    );
    assert.equal(theme.length, 1);
    assert.match(theme[0].textContent, /prefers-color-scheme/);
    assert.match(theme[0].textContent, /classList\.toggle/);
    const styles = [...doc.head.querySelectorAll('style')].map((style) => style.textContent);
    assert.ok(styles.some((css) => css.includes('--rb-background') && css.includes('.dark')));

    const trackers = scripts.filter((script) => script.src.includes('umami.ermnvldmr.com'));
    assert.equal(trackers.length, mode === 'production' ? 1 : 0);
    const bootstraps = scripts.filter((script) => script.src.includes('umami-errors.'));
    assert.equal(bootstraps.length, trackers.length);
    if (mode === 'production') {
      const [tracker] = trackers;
      assert.equal(tracker.getAttribute('src'), 'https://umami.ermnvldmr.com/trace.js');
      assert.ok(tracker.hasAttribute('defer'));
      assert.equal(tracker.dataset.websiteId, undefined);
      assert.equal(bootstraps[0].dataset.websiteId, 'de274e99-9e1e-41bb-981a-9a4fd21d39c5');
      assert.equal(tracker.dataset.domains, 'static.ermnvldmr.com');
      assert.equal(tracker.dataset.saltRotation, 'hourly');
      assert.equal(tracker.dataset.performance, 'true');
      assert.equal(tracker.dataset.doNotTrack, 'true');
      assert.equal(tracker.dataset.excludeSearch, 'true');
      assert.equal(tracker.dataset.excludeHash, 'true');
      assert.equal(tracker.dataset.errors, undefined);
      assert.equal(tracker.dataset.beforeSend, undefined);
      assert.ok(scripts.indexOf(bootstraps[0]) < scripts.indexOf(tracker));
      assert.ok(bootstraps[0].defer);
      assert.ok(!tracker.hasAttribute('async') && !bootstraps[0].hasAttribute('async'));
    }

    const files = scripts
      .filter((script) => script.src && !trackers.includes(script))
      .map((script) => script.getAttribute('src'));
    for (const name of Object.keys(pages)) {
      const entries = files.filter((file) => file.startsWith(`/static/js/${name}.`));
      assert.equal(entries.length, name === entry ? 1 : 0, `${entry}.html references ${name}`);
    }
    if (mode === 'production') {
      const css = [...doc.querySelectorAll('link[rel="stylesheet"]')];
      assert.ok(css.length > 0);
      files.push(...css.map((link) => link.getAttribute('href')));
    }
    for (const file of files) {
      assert.match(file, /^\/static\//);
      const path = new URL(file, 'http://localhost').pathname;
      if (mode === 'production') {
        assert.match(path, /\.[a-z0-9_-]{6,}\.(js|css)$/i);
      }
      assert.ok((await stat(join(root, path))).size > 0);
    }
    dom.window.close();
  }
} finally {
  await rm(root, { recursive: true, force: true });
}
