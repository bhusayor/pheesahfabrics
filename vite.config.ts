import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import products from './src/data/products.json';
import { productPath, money } from './src/lib/shop.mjs';

function productPages(site: string): Plugin {
  const escape = (s: string) =>
    s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
  function page(html: string, product: (typeof products)[number], root: string) {
    const url = root + productPath(product.id);
    const title = escape(product.name + ' · ' + product.category + ' | Pheesah Fabrics');
    const description = escape(
      product.id + ' · ' + money(product.price) + ' per yard. ' + product.description,
    );
    return html
      .replace(/<title>.*?<\/title>/, '')
      .replace(/<meta name="description"[^>]*>/, '')
      .replace(
        '</head>',
        `
    <title>${title}</title>
    <meta name="description" content="${description}">
    <link rel="canonical" href="${escape(url)}">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${description}">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="Pheesah Fabrics">
    <meta property="og:url" content="${escape(url)}">
    <meta property="og:image" content="${escape(root + product.image)}">
    <meta property="og:image:alt" content="${title}">
    <meta property="og:image:type" content="image/jpeg">
    </head>`,
      );
  }
  return {
    name: 'fabric-links',
    transformIndexHtml(html, ctx) {
      const product = products.find((p) => productPath(p.id) === ctx.originalUrl?.split('?')[0]);
      if (!product || !ctx.server) return html;
      const address = ctx.server.httpServer?.address();
      const port = typeof address === 'object' && address ? address.port : 5173;
      return page(html, product, site || 'http://127.0.0.1:' + port);
    },
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const index = bundle['index.html'];
        if (index?.type !== 'asset') throw new Error('Missing storefront HTML');
        for (const product of products) {
          this.emitFile({
            type: 'asset',
            fileName: productPath(product.id).slice(1) + 'index.html',
            source: page(String(index.source), product, site),
          });
        }
      },
    },
  };
}
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  const host =
    env.VITE_SITE_URL ||
    (env.VERCEL_URL
      ? 'https://' +
        ((env.VERCEL_ENV === 'production' && env.VERCEL_PROJECT_PRODUCTION_URL) || env.VERCEL_URL)
      : env.DEPLOY_PRIME_URL || env.CF_PAGES_URL);
  return { plugins: [react(), productPages(host ? new URL(host).origin : '')] };
});
