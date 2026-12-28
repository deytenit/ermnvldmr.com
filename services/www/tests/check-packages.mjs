import assert from 'node:assert/strict';

import '@ermnvldmr/ui';
import '@ermnvldmr/kits';
import { JSDOM } from 'jsdom';
import { createElement } from 'react';

const { window } = new JSDOM('<body></body>', { url: 'https://example.test/' });
Object.assign(globalThis, { window, document: window.document, HTMLElement: window.HTMLElement });
const { render, cleanup } = await import('@ermnvldmr/ui/testing');
try {
  const view = render(createElement('strong', null, 'Test page'));
  assert.equal(view.container.textContent, 'Test page');
} finally {
  cleanup();
  window.close();
}
