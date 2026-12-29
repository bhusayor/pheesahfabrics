import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import products from '../src/data/products.json' with { type: 'json' };

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
test.beforeEach(async ({ page }) => {
  // Keep browser tests deterministic while the real storefront can read the live CMS.
  await page.route('**/rest/v1/rpc/record_store_event', route => route.fulfill({ status: 204 }));
  await page.route('**/rest/v1/products**', route => route.fulfill({
    json: products.map(p => ({ ...p, image_path: p.image.split('/').pop(), published: true })),
  }));
  await page.route('**/storage/v1/object/public/product-images/**', route =>
    route.fulfill({ path: 'public/images/' + route.request().url().split('/').pop(), headers: { 'access-control-allow-origin': '*' } }));
});
const openStore = async (page: Page) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
};
test('rail glides, expands and opens a rotatable garment only at purchase', async ({ page }) => {
  const models: string[] = [];
  page.on('response', (r) => {
    const path = new URL(r.url()).pathname;
    if (path.endsWith('.glb') && r.ok()) models.push(path);
  });
  await page.goto('/');
  await expect(page.locator('.turntable')).toHaveCount(0);
  const rail = page.locator('.rail');
  const featured = rail.locator('.front');
  await expect
    .poll(() =>
      rail.locator('canvas').evaluateAll(
        (items) =>
          items.length === 18 &&
          items.every((item) => {
            const canvas = item as HTMLCanvasElement;
            return (
              (canvas.getContext('2d')?.getImageData(canvas.width / 2, canvas.height / 2, 1, 1)
                .data[3] || 0) > 200
            );
          }),
      ),
    )
    .toBe(true);
  await expect(featured.locator('.face-on')).toHaveCSS('opacity', '1');
  const wine = rail.getByRole('button', { name: /View Port Wine/ });
  const width = (await wine.boundingBox())!.width;
  await wine.hover();
  await expect(featured).toHaveAccessibleName(/Port Wine/);
  await expect.poll(async () => (await wine.boundingBox())!.width).toBeGreaterThan(width * 1.8);
  await wine.focus();
  await page.keyboard.press('ArrowRight');
  await expect(featured).toHaveAccessibleName(/Teal Diamond/);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/fabric\/ts-01\/$/);
  const form = page.locator('.turntable canvas');
  await expect(page.locator('.turntable')).toHaveAttribute('aria-busy', 'false');
  await expect(page.locator('.fallback')).toHaveCount(0);
  const box = (await form.boundingBox())!;
  const before = await form.screenshot();
  await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.75, box.y + box.height * 0.5, { steps: 5 });
  await page.mouse.up();
  await expect(form).toHaveAttribute('aria-valuenow', '168');
  expect((await form.screenshot()).equals(before)).toBeFalsy();
  await button(page, 'Reset rotation').click();
  await form.press('ArrowLeft');
  await expect(form).toHaveAttribute('aria-valuenow', '-15');
  await button(page, 'Female').click();
  await expect(form).toHaveAccessibleName(/female mannequin/);
  await expect(page.locator('.turntable')).toHaveAttribute('aria-busy', 'false');
  await expect(page.locator('.fallback')).toHaveCount(0);
  await expect
    .poll(() => models)
    .toEqual(expect.arrayContaining(['/models/male.glb', '/models/female.glb']));
  await expect(page.locator('.turntable')).toHaveAttribute('aria-busy', 'false');
  await expect(page.locator('.fallback')).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('dialog')).toHaveAccessibleName('Teal Diamond');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Rail collection' })).toHaveCount(0);
  await expect(rail.locator('button')).toHaveCount(9);
});
test('mobile swipe and catalogue filters', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openStore(page);
  const front = page.locator('.front');
  const box = (await front.boundingBox())!;
  await page.mouse.move(190, box.y + 125);
  await page.mouse.down();
  await page.mouse.move(48, box.y + 125, { steps: 8 });
  await page.mouse.up();
  await expect(front).toHaveAccessibleName(/Warm Sand/);
  await button(page, 'Shop all fabrics').click();
  await button(page, 'Filters').click();
  await page.getByLabel('Luxury Lace').check();
  await expect(page.locator('.card')).toHaveCount(4);
  await button(page, 'Filter by Emerald Garden').click();
  await expect(page.locator('.card')).toHaveCount(1);
  await button(page, 'Clear all').click();
  await button(page, 'Show 12 fabrics').click();
  const sort = page.getByRole('combobox', { name: 'Sort fabrics' });
  await sort.click();
  await expect(page.getByRole('option')).toHaveText(['Lowest price', 'Highest price']);
  await page.getByRole('option', {name: 'Highest price'}).click();
  await expect(page.locator('.card').first()).not.toHaveAccessibleName('View Charcoal');
  await sort.press('Home');
  await sort.press('Enter');
  await expect(page.locator('.card').first()).toHaveAccessibleName('View Charcoal');
});
test('mobile menu, cancelled filters, guide and bag stay in sync', async ({ page }) => {
  await page.setViewportSize({width: 375, height: 780});
  await page.goto('/');
  await button(page, 'Menu').click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', {name: 'How to order'}).click();
  const guide = page.locator('dialog.guide');
  await expect.poll(async () => {
    const box = await guide.boundingBox();
    return Math.abs(box!.y + box!.height / 2 - 390);
  }).toBeLessThan(2);
  await button(page, 'View all fabrics').click();
  await expect(page.locator('#all')).toBeFocused();
  await button(page, 'Menu').click();
  await dialog.getByRole('button', {name: 'Luxury Lace'}).click();
  await expect(page.locator('#all')).toBeFocused();
  await expect(page.locator('.card')).toHaveCount(4);
  await button(page, 'Filters').click();
  await button(page, 'Clear all').click();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('.card')).toHaveCount(4);
  await button(page, 'Add one yard of Emerald Garden').click();
  await button(page, 'My bag, 1 yard').click();
  await button(page, 'Increase Yards of Emerald Garden').dblclick();
  await expect(page.getByRole('spinbutton')).toHaveValue('3');
  await expect(dialog.locator('.total')).toContainText('3 yards');
  await page.keyboard.press('Escape');
  await button(page, 'My bag, 3 yards').click();
  await button(page, 'Remove Emerald Garden').click();
  await expect(dialog.getByText('Your bag is empty')).toBeVisible();
});

test('empty CMS does not replace the shop with demo fabrics', async ({ page }) => {
  test.skip(!process.env.VITE_SUPABASE_URL && !(await import('vite')).loadEnv('development', process.cwd()).VITE_SUPABASE_URL);
  await page.route('**/rest/v1/products**', route => route.fulfill({json: []}));
  await openStore(page);
  await expect(page.getByText('The rail is empty')).toBeVisible();
  await expect(page.locator('.card')).toHaveCount(0);
});

test('local JPEG preview uses a swatch and applies a different texture without submitting it', async ({
  page,
}) => {
  await page.goto('/?studio=1');
  const form = page.locator('.turntable canvas');
  const ready = () => expect(page.locator('.turntable')).toHaveAttribute('aria-busy', 'false');
  await ready();
  const before = await form.screenshot();
  await page.locator('input[type=file]').setInputFiles('public/images/LL-02.jpg');
  await ready();
  expect((await form.screenshot()).equals(before)).toBe(false);
  await page.getByLabel('Crop size').press('ArrowLeft');
  await ready();
  await expect(page.locator('.fallback')).toHaveCount(0);
  await expect(page.locator('.whatsapp')).toHaveCount(0);
  const download = page.waitForEvent('download');
  await button(page, 'Download swatch').click();
  expect((await download).suggestedFilename()).toBe('fabric-swatch.png');
});
test('all shared URLs have server-rendered metadata and point to the correct thumbnails', async ({
  request,
}) => {
  for (const p of products) {
    const path = '/fabric/' + p.id.toLowerCase() + '/';
    const response = await request.get(path);
    expect(response.ok()).toBeTruthy();
    const html = await response.text();
    expect(html).toContain('property="og:title" content="' + p.name);
    expect(html).toContain('property="og:url" content="' + response.url() + '"');
    const image = new URL(p.image, response.url()).href;
    expect(html).toContain('property="og:image" content="' + image + '"');
    expect((await request.get(image)).headers()['content-type']).toContain('image/jpeg');
  }
});
test('whole yards, persistence and single and multiple WhatsApp links', async ({ page }) => {
  await openStore(page);
  await button(page, 'View fabric').click();
  await button(page, 'Zoom in').click();
  await button(page, 'Zoom out').click();
  await page.getByLabel('Measure fabric in whole yards').press('ArrowRight');
  await expect(page.getByRole('spinbutton')).toHaveValue('2');
  await page.getByRole('spinbutton').fill('3');
  await expect(page.locator('.total')).toContainText('₦28,500');
  const link = async () => new URL((await page.locator('.whatsapp').getAttribute('href'))!);
  const single = (await link()).searchParams.get('text')!;
  expect(single).toContain('Teal Diamond (TS-01) — 3 yards');
  expect(single).toContain(page.url());
  await button(page, 'Add to bag').click();
  await page.keyboard.press('Escape');
  await button(page, 'Shop all fabrics').click();
  await button(page, 'Add one yard of Midnight Navy').click();
  await page.reload();
  await button(page, 'My bag, 4 yards').click();
  await expect(page.locator('.total')).toContainText('₦35,000');
  await page.locator('textarea').fill('Delivery to Lagos & Ibadan?');
  const url = await link();
  expect(url.origin + url.pathname).toBe('https://wa.me/2347066979130');
  const text = url.searchParams.get('text');
  for (const part of [
    '₦35,000',
    'Delivery to Lagos & Ibadan?',
    '/fabric/cs-01/',
    '/fabric/ts-01/',
  ])
    expect(text).toContain(part);
  await button(page, 'Remove Midnight Navy').click();
  await expect(page.locator('.total')).toContainText('₦28,500');
});
test('search, comparison and favourites work together', async ({ page }) => {
  await openStore(page);
  await button(page, 'Search fabrics').click();
  const search = page.getByRole('searchbox');
  await expect(search).toBeFocused();
  await search.fill('no match here');
  await expect(page.getByText(/No matching/)).toBeVisible();
  await search.fill('lace');
  await expect(page.locator('.card')).toHaveCount(4);
  await button(page, 'Save Dusty Rose').click();
  for (const name of ['Dusty Rose', 'Champagne Bloom', 'Plum Orchid', 'Emerald Garden'])
    await button(page, 'Compare ' + name).click();
  await expect(page.getByRole('status')).toContainText('Remove a fabric');
  await button(page, 'View comparison (3)').click();
  await expect(page.locator('dialog .card')).toHaveCount(3);
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Remove from comparison Dusty Rose' })
    .click();
  await expect(page.locator('dialog .card')).toHaveCount(2);
  await page.keyboard.press('Escape');
  await button(page, 'Saved fabrics').click();
  await page.getByRole('dialog').getByRole('button', { name: 'View Dusty Rose' }).click();
  await expect(page).toHaveURL(/fabric\/ll-02\/$/);
  await expect(page.getByRole('dialog')).toHaveAccessibleName('Dusty Rose');
});
test('responsive layout and the fabric fallback without WebGL', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const context = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value: function (type: string, ...args: unknown[]) {
        return type.startsWith('webgl') ? null : Reflect.apply(context, this, [type, ...args]);
      },
    });
  });
  await openStore(page);
  for (const width of [1440, 1280, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 840 });
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'overflow at ' + width,
    ).toBe(true);
  }
  await button(page, 'View fabric').click();
  await expect(page.locator('.fallback')).toBeVisible();
  await expect(page.locator('.whatsapp')).toBeVisible();
  await page.keyboard.press('Escape');
  for (const p of products) {
    const card = page.locator('.card').filter({ hasText: p.name });
    await card.scrollIntoViewIfNeeded();
    await expect
      .poll(() => card.locator('img').evaluate((img) => (img as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);
  }
  expect(errors).toEqual([]);
});
test('keyboard focus and automated accessibility', async ({ page }) => {
  await openStore(page);
  const check = async () => {
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(
      results.violations.map((item) => ({ id: item.id, nodes: item.nodes.map((n) => n.target) })),
    ).toEqual([]);
  };
  await check();
  const trigger = button(page, 'View fabric');
  await trigger.click();
  await check();
  await button(page, 'Add to bag').click();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await button(page, 'My bag, 1 yard').click();
  await check();
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 390, height: 844 });
  await check();
  await button(page, 'Shop all fabrics').click();
  await check();
});
