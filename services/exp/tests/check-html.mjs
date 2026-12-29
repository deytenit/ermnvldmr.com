import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const websiteId =
  (process.env.UMAMI_EXP_WEBSITE_ID ?? '').trim() || '0328078e-28e8-48a0-be43-812ff1be27e2';
for (const platform of ['mobile', 'desktop']) {
  for (const page of ['anchorer', 'qriosity']) {
    const file = `dist/${platform}/${page}.html`;
    const html = await readFile(file, 'utf8');
    assert.match(html, /<div id="root">\s*<[^/]/, file);
    assert.match(html, /<meta name="referrer" content="origin"\s*\/?>/, file);
    assert.match(
      html,
      /aria-label="Toggle analytics and(?:\s|&nbsp;|&#160;)error reporting"/,
      file
    );
    assert.match(html, /static\.ermnvldmr\.com\/privacy-policy\.txt/, file);
    const trackers = html.match(/<script\b[^>]*\bdata-salt-rotation=[^>]*>/g) ?? [];
    assert.equal(trackers.length, 1, file);
    const scripts = html.match(/<script\b[^>]*>/g) ?? [];
    const bootstraps = scripts.filter((tag) => tag.includes('umami-errors.'));
    assert.equal(bootstraps.length, 1, file);
    assert.doesNotMatch(trackers[0], /data-website-id/);
    assert.equal(bootstraps[0].match(/data-website-id="([^"]+)"/)?.[1], websiteId, file);
    assert.match(trackers[0], /data-salt-rotation="hourly"/, file);
    assert.match(trackers[0], /data-performance="true"/, file);
    assert.match(trackers[0], /data-exclude-hash="true"/, file);
    assert.match(trackers[0], /data-exclude-search="true"/, file);
    assert.ok(scripts.indexOf(bootstraps[0]) < scripts.indexOf(trackers[0]), file);
    for (const tag of [bootstraps[0], trackers[0]]) {
      assert.match(tag, /\bdefer\b/, file);
      assert.doesNotMatch(tag, /\basync\b|data-errors|data-before-send/, file);
    }
    const src = bootstraps[0].match(/src="([^"]+)"/)?.[1];
    assert.ok(src?.startsWith('/' + platform + '/static/js/'), file);
    assert.match(await readFile('dist' + src, 'utf8'), /umamiConfig/, file);
    assert.match(trackers[0], /src="\/trace\/trace\.js"/, file);
  }
}
