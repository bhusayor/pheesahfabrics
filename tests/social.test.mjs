import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { enquiryMessage, findFabric, productPath } from '../src/lib/shop.mjs';
import { socialPage } from '../src/lib/social.mjs';
import fabric from '../api/fabric.js';

const origin = 'https://example.org';
const item = {
  id: 'd15c93f0-c4ad-420d-b8fc-c524287f0037',
  name: 'F1', category: 'Senator', price: 200, image: '/share/senator-f1-d15c93f0.jpg?v=1',
};
const path = '/fabric/senator-f1-d15c93f0/';

test('links keep the same unique reference after a rename', () => {
  assert.equal(productPath(item), path);
  assert.ok(enquiryMessage({ [item.id]: 2 }, [item], '', false, origin).includes(origin + path));
  const renamed = { ...item, name: 'Ọlá & Gold!' };
  assert.equal(productPath(renamed), '/fabric/senator-ola-gold-d15c93f0/');
  assert.equal(findFabric([renamed], item.id), renamed);
  assert.equal(findFabric([renamed], path.split('/')[2]), renamed);
  const duplicate = { ...renamed, id: item.id.replace('0037', '0038') };
  assert.equal(findFabric([renamed, duplicate], 'senator-ola-gold-d15c93f0'), undefined);
});

test('homepage and CMS pages have exactly one preview with escaped CMS text', async () => {
  const home = socialPage(await readFile('index.html', 'utf8'), origin);
  assert.ok(home.includes(origin + '/images/pheesah-share.jpg'));
  const html = socialPage(home, origin, { ...item, description: 'Gold & "<silk>" $&' });
  assert.equal(html.match(/property="og:image"/g).length, 1);
  assert.equal(html.match(/<title>/g).length, 1);
  assert.ok(!html.includes('pheesah-share.jpg'));
  assert.ok(html.includes('F1 · Senator · ₦200 per yard'));
  assert.ok(html.includes('Gold &amp; &quot;&lt;silk&gt;&quot; $&'));
  assert.ok(html.includes('property="og:url" content="' + origin + path + '"'));
  assert.ok(html.includes('property="og:image" content="' + origin + item.image + '"'));
  assert.ok(html.includes('name="twitter:image" content="' + origin + item.image + '"'));
});

test('the preview endpoint only queries published records and returns 404 for missing photos and pages', async t => {
  const base = process.env.VITE_SUPABASE_URL;
  process.env.VITE_SUPABASE_URL = origin;
  t.after(() => {
    if (base) process.env.VITE_SUPABASE_URL = base;
    else delete process.env.VITE_SUPABASE_URL;
  });
  const request = t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(url.searchParams.get('published'), 'eq.true');
    return Response.json([]);
  });
  for (const slug of ['senator-f1-d15c93f0', 'bad,slug']) {
    for (const photo of ['0', '1']) {
      const res = { setHeader() {}, status(code) { this.code = code; return this; }, send() {} };
      await fabric({ query: { slug, photo } }, res);
      assert.equal(res.code, 404);
    }
  }
  assert.equal(request.mock.callCount(), 2);
});
