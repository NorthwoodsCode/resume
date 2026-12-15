// The real, pinned tracker runs in a simulated document. All requests stay in memory.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const wrapper = read('analytics.js');
const tracker = read('umami/script.js');
const host = 'northwoodscode.github.io';
const path = '/resume/';
const tag = 'resume';
const action = 'proof-open';

async function visit({ hostname = host, page = '', query = '?for=PRIVATE', agent = {}, optOut = false, blocked = false } = {}) {
  const location = new URL('https://' + hostname + path + page + query + '#/orders/PRIVATE');
  const requests = [];
  const listeners = new Map();
  const document = {
    title: 'PRIVATE', referrer: 'https://example.org/PRIVATE',
    getElementById: () => null,
    createElement: () => ({ dataset: {} }),
    addEventListener: (name, callback) => listeners.set(name, callback),
    head: { append(script) {
      if (blocked) return;
      assert.equal(script.src, path + 'umami/script.js');
      script.getAttribute = key => key.startsWith('data-')
        ? script.dataset[key.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] ?? null : null;
      document.currentScript = script;
      runInNewContext(tracker, context);
      document.currentScript = null;
      script.onload();
    } },
  };
  class Element { closest() { return { origin: location.origin, pathname: path + 'proof-hub.html' }; } }
  const context = {
    location, document, Element, URL, URLSearchParams, history: {},
    navigator: { language: 'en-US', onLine: true, ...agent },
    localStorage: { getItem: () => optOut ? '1' : null },
    screen: { width: 1280, height: 800 },
    addEventListener: document.addEventListener,
    fetch: async (url, opts) => {
      requests.push({ url, body: JSON.parse(opts.body), credentials: opts.credentials });
      return { json: async () => ({}) };
    },
  };
  context.window = context;
  context.top = context;
  runInNewContext(wrapper, context);
  if (action === 'proof-open') listeners.get('click')?.({ target: new Element() });
  else listeners.get('northwoods:' + action)?.();
  listeners.get('northwoods:unknown')?.();
  await new Promise(resolve => setImmediate(resolve));
  return requests;
}

test('one clean pageview and only the intended action', async () => {
  const requests = await visit();
  assert.equal(requests.length, action ? 2 : 1);
  for (const [i, request] of requests.entries()) {
    assert.equal(request.url, 'https://gateway.umami.is/api/send');
    assert.equal(request.credentials, 'omit');
    assert.equal(request.body.type, 'event');
    assert.equal(JSON.stringify(request).includes('PRIVATE'), false);
    const fields = request.body.payload;
    assert.equal(fields.hostname, host);
    assert.equal(fields.url, path);
    assert.equal(fields.tag, tag);
    assert.equal(fields.website, 'f7c81587-9633-408d-a0c0-af7abefc1767');
    assert.equal(fields.name, i ? action : undefined);
    assert.equal(fields.data, undefined);
    assert.equal(fields.id, undefined);
  }
});

test('no requests on other hosts, unlisted paths, opt-out, automation or failure', async () => {
  for (const options of [
    { hostname: 'localhost' }, { page: 'unknown' }, { agent: { onLine: false } },
    { agent: { webdriver: true } }, { agent: { doNotTrack: '1' } },
    { agent: { globalPrivacyControl: true } }, { optOut: true }, { blocked: true },
    ...(tag === 'resume' ? [{ query: '?plain=1' }] : []),
  ]) assert.deepEqual(await visit(options), []);
});

test('all six content pages use safe paths, and plain mode and redirects remain untracked', async () => {
  const pages = ['index.html', 'resume-atlas.html', 'resume-signal.html', 'proof-hub.html', 'resume-switchboard.html', 'now.html'];
  for (const page of pages) {
    const html = read(page);
    assert.equal(html.match(/src="analytics\.js"/g)?.length, 1);
    assert.match(html, /Umami counts pageviews/);
    assert.doesNotMatch(html, /no analytics/i);
    const [{ body }] = await visit({ page });
    assert.equal(body.payload.url, page === 'index.html' ? path : path + page);
    assert(!JSON.stringify(body).includes('PRIVATE'));
    assert.deepEqual(await visit({ page, query: '?for=PRIVATE&plain=1' }), []);
  }
  for (const page of ['offline.html', '404.html']) {
    assert.doesNotMatch(read(page), /src="analytics\.js"/);
    assert.deepEqual(await visit({ page }), []);
  }
});
