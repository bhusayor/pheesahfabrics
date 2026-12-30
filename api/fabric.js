import { readFile } from 'node:fs/promises';
import { findFabric, productPath } from '../src/lib/shop.mjs';
import { socialPage } from '../src/lib/social.mjs';

let template;
function storefront() {
  return template ??= readFile('dist/index.html', 'utf8');
}

async function publishedFabric(slug, base, key) {
  const ref = slug.split('-').at(-1);
  const query = new URL('/rest/v1/products', base);
  // Match legacy IDs, readable links and the stable prefix of CMS UUIDs.
  query.searchParams.set('or', '(id.ilike.' + slug + ',id.ilike.' + ref + ',id.ilike.' + ref + '-*)');
  query.searchParams.set('published', 'eq.true');
  query.searchParams.set('select', 'id,name,category,price,description,image_path,updated_at');
  const response = await fetch(query, { headers: { apikey: key }, signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error('Catalogue unavailable');
  const product = findFabric(await response.json(), slug);
  if (!product?.image_path) return;
  const name = productPath(product).split('/')[2];
  return { ...product, image: '/share/' + name + '.jpg?v=' + Date.parse(product.updated_at) };
}

async function thumbnail(base, path) {
  const parts = path.split('/');
  if (parts.some(part => !part || part === '.' || part === '..')) throw new Error('Invalid path');
  const url = new URL('/storage/v1/object/public/product-images/' + parts.map(encodeURIComponent).join('/'), base);
  const [response, { default: sharp }] = await Promise.all([
    fetch(url, { signal: AbortSignal.timeout(6500), redirect: 'error' }), import('sharp'),
  ]);
  if (!response.ok) throw new Error('Photo unavailable');
  const source = sharp(await response.arrayBuffer(), { limitInputPixels: 64000000 }).rotate();
  const { width, height } = (await source.metadata()).autoOrient;
  const card = source.clone().resize(1200, 630).flatten({ background: '#fbfaf7' });
  // Preserve a portrait photo of a finished garment from neckline to hem.
  if (width < height) {
    const input = await source.resize({ height: 630 }).png().toBuffer();
    card.blur(30).composite([{ input, gravity: 'centre' }]);
  }
  return card.jpeg({ quality: 80, mozjpeg: true }).toBuffer();
}

export default async function fabric(req, res) {
  const { slug, photo } = req.query;
  res.setHeader('Cache-Control', 'no-store');
  if (typeof slug !== 'string' || !/^[a-z0-9-]{1,128}$/i.test(slug)) {
    return res.status(404).send('Fabric not found');
  }
  try {
    const { VITE_SUPABASE_URL: base, VITE_SUPABASE_PUBLISHABLE_KEY: key,
      VITE_SITE_URL, VERCEL_PROJECT_PRODUCTION_URL } = process.env;
    const origin = new URL(VITE_SITE_URL || 'https://' + (VERCEL_PROJECT_PRODUCTION_URL || 'pheesahfabrics.vercel.app')).origin;
    const product = await publishedFabric(slug, base, key);
    if (!product) return res.status(404).send('This fabric is no longer available.');
    if (photo === '1') {
      const jpeg = await thumbnail(base, product.image_path);
      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300');
      return res.status(200).send(jpeg);
    }
    const html = socialPage(await storefront(), origin, product);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=30');
    return res.status(200).send(html);
  } catch (error) {
    console.error('Fabric preview unavailable', error.message);
    res.setHeader('Retry-After', '30');
    return res.status(503).send('Unable to load this fabric. Please try again shortly.');
  }
}
