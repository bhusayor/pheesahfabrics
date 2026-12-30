import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import products from './src/data/products.json';
import { productPath, findFabric } from './src/lib/shop.mjs';
import { socialPage } from './src/lib/social.mjs';

function productPages(site: string, cms: boolean): Plugin {
  return {
    name: 'fabric-links',
    transformIndexHtml(html, ctx) {
      const slug = ctx.originalUrl?.match(/^\/fabric\/([^/?]+)/)?.[1];
      const address = ctx.server?.httpServer?.address();
      const port = typeof address === 'object' && address ? address.port : 5173;
      const root = site || (ctx.server ? 'http://127.0.0.1:' + port : 'https://pheesahfabrics.vercel.app');
      return socialPage(html, root, findFabric(products, slug));
    },
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        // On Vercel, the function renders published CMS fabrics on request.
        if (cms) return;
        const index = bundle['index.html'];
        if (index?.type !== 'asset') throw new Error('Missing storefront HTML');
        for (const product of products) {
          this.emitFile({
            type: 'asset',
            fileName: productPath(product).slice(1) + 'index.html',
            source: socialPage(String(index.source), site, product),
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
  const cms = Boolean(env.VITE_SUPABASE_URL && env.VITE_SUPABASE_PUBLISHABLE_KEY);
  return { plugins: [react(), productPages(host ? new URL(host).origin : '', cms)] };
});
