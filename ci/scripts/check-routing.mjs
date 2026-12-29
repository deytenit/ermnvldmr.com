import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const [, , service, origin] = process.argv;
if (service === 'docs') {
  async function checkDocsRoute(path) {
    const response = await fetch(new URL(path, origin), {
      redirect: 'manual',
      signal: AbortSignal.timeout(10000),
    });
    assert.equal(response.status, 200, path);
    const file = path.endsWith('/') ? path + 'index.html' : path;
    const bytes = await readFile('services/docs/public' + file);
    assert.ok(bytes.equals(Buffer.from(await response.arrayBuffer())), path);
    return bytes;
  }

  const home = await checkDocsRoute('/en/');
  const russianHome = await checkDocsRoute('/ru/');
  for (const page of [home, russianHome]) {
    assert.match(
      page.toString(),
      /href=["']?https:\/\/static\.ermnvldmr\.com\/privacy-policy\.txt(?=["'\s>])/
    );
  }
  await checkDocsRoute('/en/apex/');

  // Hextra embeds the fingerprinted index URL in the locale's search script.
  const script = home
    .toString()
    .match(/<script\b[^>]*\ssrc=["']?(\/en\.search\.min\.[a-f0-9]+\.js)(?=["'\s>])/);
  assert.ok(script, 'Missing search script in /en/');
  const source = await checkDocsRoute(script[1]);
  const index = source.toString().match(/["'](\/en\.search-data\.min\.[a-f0-9]+\.json)["']/);
  assert.ok(index, `Missing search index URL in ${script[1]}`);
  await checkDocsRoute(index[1]);
  console.log('docs passed locale, nested page and search index checks');
  process.exit(0);
}

assert.ok(service === 'www' || service === 'exp');
const dist = `services/${service}/dist`;
const cases = [
  ['?1', 'Desktop Browser', 'mobile'],
  ['?0', 'iPhone Mobile', 'desktop'],
  [null, 'Android Mobile', 'mobile'],
  ['bad', 'iPad', 'mobile'],
  [null, 'unclassified', 'desktop'],
];

async function get(path, status, headers = {}, platformVary = false) {
  const response = await fetch(new URL(path, origin), {
    headers,
    redirect: 'manual',
    signal: AbortSignal.timeout(10000),
  });
  const label = `${path} ${JSON.stringify(headers)}`;
  assert.equal(response.status, status, label);
  const vary = (response.headers.get('vary') ?? '').toLowerCase().split(/\s*,\s*/);
  for (const header of ['sec-ch-ua-mobile', 'user-agent']) {
    assert.equal(vary.includes(header), platformVary, `${label} Vary: ${header}`);
  }
  if (service === 'www' && (platformVary || path.endsWith('/robots.txt'))) {
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff', label);
    assert.equal(response.headers.get('x-frame-options'), 'DENY', label);
    assert.equal(response.headers.get('referrer-policy'), 'strict-origin-when-cross-origin', label);
    assert.equal(response.headers.get('cross-origin-opener-policy'), 'same-origin', label);
    assert.match(
      response.headers.get('strict-transport-security') ?? '',
      /max-age=63072000/,
      label
    );
  }
  return response;
}

if (service === 'www') {
  for (const [locale, language] of [
    ['en', 'fr'],
    ['ru', 'ru-RU,ru'],
  ]) {
    const root = await get('/', 302, { 'accept-language': language });
    assert.equal(root.headers.get('location'), `/${locale}/`);
    assert.match(root.headers.get('vary') ?? '', /accept-language/i);
    const redirect = await get(`/${locale}?a=b`, 301);
    assert.equal(redirect.headers.get('location'), `/${locale}/?a=b`);
    const robots = await get(`/${locale}/robots.txt`, 200, { 'sec-ch-ua-mobile': '?1' });
    assert.equal(robots.headers.get('cache-control'), 'no-cache');
    assert.equal(
      await robots.text(),
      await readFile(`${dist}/${locale}/desktop/robots.txt`, 'utf8')
    );
  }
} else {
  assert.equal((await get('/', 302)).headers.get('location'), '/anchorer');
  await get('/unknown', 404);
  await get('/mobile/static/js/missing.12345678.js', 404);
}

const routes =
  service === 'www'
    ? ['/en', '/ru']
        .flatMap((base) => [
          [`${base}/`, base, 'index.html'],
          [`${base}/articles`, base, 'articles/index.html'],
          [`${base}/articles/`, base, 'articles/index.html'],
          [`${base}/articles/index.html`, base, 'articles/index.html'],
          [`${base}/unknown`, base, 'index.html'],
        ])
        .concat([
          ['/unknown', '/en', 'index.html', 404],
          ['/ru/desktop/static/js/missing.12345678.js', '/en', 'index.html', 404],
        ])
    : ['anchorer', 'qriosity'].flatMap((entry) => [
        [`/${entry}`, '', `${entry}.html`],
        [`/${entry}.html`, '', `${entry}.html`],
      ]);

const assets = new Set();
for (const [path, base, file, status = 200] of routes) {
  for (const [hint, ua, platform] of cases) {
    const headers = { 'user-agent': ua, 'accept-encoding': 'gzip' };
    if (hint !== null) {
      headers['sec-ch-ua-mobile'] = hint;
    }
    const response = await get(path, status, headers, true);
    const prefix = `${base}/${platform}`;
    const label = `${path} ${hint} ${ua} → ${prefix}/${file}`;
    assert.match(response.headers.get('content-type') ?? '', /^text\/html/, label);
    assert.doesNotMatch(response.headers.get('cache-control') ?? '', /immutable/i, label);
    if (service === 'www' && status === 200) {
      assert.match(response.headers.get('vary') ?? '', /accept-encoding/i, label);
    }
    const html = await response.text();
    assert.ok(html === (await readFile(`${dist}${prefix}/${file}`, 'utf8')), label);
    const urls = [...html.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)="([^"]+)"/gi)]
      .map((match) => match[1])
      .filter((url) => url.includes('/static/'));
    assert.ok(
      urls.some((url) => url.endsWith('.js')),
      label
    );
    assert.ok(
      urls.some((url) => url.endsWith('.css')),
      label
    );
    for (const url of urls) {
      assert.ok(url.startsWith(`${prefix}/static/`), `${label} ${url}`);
      assets.add(url);
    }
  }
}

for (const url of assets) {
  const bytes = await readFile(`${dist}${url}`);
  for (const hint of ['?0', '?1']) {
    const response = await get(url, 200, { 'sec-ch-ua-mobile': hint });
    assert.match(response.headers.get('cache-control') ?? '', /max-age=31536000, immutable/i, url);
    assert.ok(bytes.equals(Buffer.from(await response.arrayBuffer())), url);
  }
}
console.log(
  `${service} passed ${routes.length * cases.length} HTML checks and ${assets.size} immutable URLs`
);
