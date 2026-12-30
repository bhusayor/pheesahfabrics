import { expect, test, type Page } from '@playwright/test';
import { loadEnv } from 'vite';

async function workspace(page: Page, products: Record<string, unknown>[] = []) {
  const env = loadEnv('development', process.cwd());
  test.skip(!env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_PUBLISHABLE_KEY);
  const names: {name: string}[] = [];
  const removed: string[] = [];
  await page.route(env.VITE_SUPABASE_URL + '/**', async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const post = request.method() === 'POST';
    if (path.endsWith('/token')) return route.fulfill({ json: {
      access_token: 'test', refresh_token: 'test', expires_in: 3600,
      user: { id: 'test-admin', email: 'admin@example.org', role: 'authenticated' },
    } });
    if (path.endsWith('/is_admin')) return route.fulfill({json: true});
    if (path.endsWith('/store_activity')) return route.fulfill({ json: {
      visitors: 16, active: 2, views: 30, clicks: 4,
    } });
    if (path.endsWith('/fabric_categories')) {
      if (post) names.push(request.postDataJSON());
      return route.fulfill({ json: names });
    }
    if (path.endsWith('/products')) {
      if (['PATCH', 'DELETE'].includes(request.method())) {
        const params = new URL(request.url()).searchParams;
        const index = products.findIndex(p => params.get('id') === 'eq.' + p.id &&
          params.get('updated_at') === 'eq.' + p.updated_at);
        if (index < 0) return route.fulfill({json: []});
        const record = products[index];
        if (request.method() === 'PATCH') Object.assign(record, request.postDataJSON(), { updated_at: new Date().toISOString() });
        else products.splice(index, 1);
        return route.fulfill({ json: [{ id: record.id }] });
      }
      if (post) products.push({ ...request.postDataJSON(), updated_at: new Date().toISOString() });
      return route.fulfill({ json: products });
    }
    if (path.includes('/storage/') && request.method() === 'DELETE') {
      const paths = request.postDataJSON().prefixes;
      removed.push(...paths);
      return route.fulfill({ json: paths.map((name: string) => ({ name })) });
    }
    if (path.includes('/storage/')) return post ? route.fulfill({json: {Key: path}}) :
      route.fulfill({ path: 'public/images/LL-01.jpg', headers: { 'access-control-allow-origin': '*' } });
    return route.abort();
  });
  await page.setViewportSize({width: 390, height: 844});
  await page.goto('/admin');
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click();
  await page.getByLabel('Email').fill('admin@example.org');
  await page.getByLabel('Password').fill('example-password');
  await click('Sign in');
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  return { products, removed, click };
}

test('categories start blank and a new name and colour carry into the saved fabric', async ({ page }) => {
  const { products, click } = await workspace(page);
  await expect(page.getByText('No categories yet')).toBeVisible();
  await expect(page.locator('.activity dd')).toHaveText(['16', '2', '30', '4']);
  await click('New category');
  await page.getByLabel('Category name').fill('Handwoven');
  await click('Create category');
  await page.locator('.desk-categories button').click();
  await click('Add fabric');
  const editor = page.locator('dialog.editor');
  const category = editor.getByRole('combobox', { name: 'Category' });
  await expect(category).toHaveText('Handwoven');
  await category.click();
  await expect(editor.getByRole('option')).toHaveText(['Handwoven', 'New category']);
  await category.press('Escape');
  await expect(editor).toBeVisible();
  await expect(editor.locator('.tone-options button')).toHaveCount(10);
  await click('Wine');
  await expect(editor.getByLabel('Custom colour')).toHaveValue('#812445');
  await expect(editor.getByRole('combobox', {name: 'Visibility'})).toHaveText('Published');
  await click('Open colour picker');
  await expect(editor.locator('.react-colorful')).toBeVisible();
  await editor.getByLabel('Custom colour').fill('a11d44');
  await editor.getByLabel('Fabric name').fill('Crimson');
  await editor.getByLabel('Price per yard').fill('20000');
  await expect(editor.locator('.turntable')).toHaveAttribute('aria-busy', 'false');
  const mannequin = editor.locator('.turntable canvas');
  await expect(mannequin).toHaveAccessibleName(/Neutral fabric/);
  const neutral = await mannequin.screenshot();
  await expect(editor.locator('input[type=range]')).toHaveCount(0);
  await editor.locator('input[type=file]').first().setInputFiles('public/images/LL-01.jpg');
  await expect(mannequin).toHaveAccessibleName(/Crimson/);
  await expect(editor.locator('input[type=file]')).toHaveCount(1);
  await expect(editor.locator('.turntable')).toHaveAttribute('aria-busy', 'false');
  expect((await mannequin.screenshot()).equals(neutral)).toBe(false);
  await click('Female');
  await click('Rotate right');
  await expect(editor.locator('.turntable canvas')).toHaveAttribute('aria-valuenow', '33');
  await expect(editor.locator('.turntable')).toHaveAttribute('aria-busy', 'false');
  expect(products).toHaveLength(0);
  await page.setViewportSize({width: 320, height: 740});
  await editor.locator('.react-colorful').scrollIntoViewIfNeeded();
  expect(await editor.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.setViewportSize({width: 1366, height: 900});
  await editor.locator('.main-upload').scrollIntoViewIfNeeded();
  const square = (await editor.locator('.photo-picker span').boundingBox())!;
  expect(Math.abs(square.height - square.width)).toBeLessThan(1);
  await expect.poll(async () => (await editor.locator('.turntable').boundingBox())!.x).toBeGreaterThan(650);
  await click('Publish fabric');
  await expect(page.getByText('Fabric published.')).toBeVisible();
  expect(products[0]).toMatchObject({name: 'Crimson', category: 'Handwoven', tone: '#a11d44', published: true});
  await click('Dashboard');
  await expect(page.locator('.category-cover img')).toHaveCount(1);
});

const fabric = {
  id: 'abc', name: 'Silk', category: 'Luxury', price: 12000, description: 'Fabric', published: true,
  updated_at: '2026-12-29T11:00:00Z', image_path: 'abc/main.jpg', texture_path: 'abc/texture.jpg', featured: 1,
};

test('rail accepts multiple fabrics in selection order and enforces nine spaces', async ({page}) => {
  const { products, click } = await workspace(page, Array.from({length: 10}, (_, i) => ({
    ...fabric, id: String(i), name: 'Lace ' + i, featured: i < 7 ? i + 1 : null,
  })));
  await click('Fabric rail');
  await page.getByLabel('Select Lace 8').check();
  await page.getByLabel('Select Lace 7').check();
  await expect(page.getByLabel('Select Lace 9')).toBeDisabled();
  await click('Add to rail');
  await expect(page.getByText('9 of 9')).toBeVisible();
  expect(products[8].featured).toBe(8);
  expect(products[7].featured).toBe(9);
  expect(products[9].featured).toBeNull();
  await page.getByLabel('Unpin Lace 7').check();
  await page.getByLabel('Unpin Lace 8').check();
  const checkbox = (await page.getByLabel('Unpin Lace 8').boundingBox())!;
  const thumb = (await page.getByRole('button', {name: 'Edit Lace 8'}).locator('img').boundingBox())!;
  expect(checkbox.x).toBeLessThan(thumb.x);
  await click('Remove from rail (2)');
  await expect(page.getByText('7 of 9')).toBeVisible();
  expect(products[7].featured).toBeNull();
  expect(products[8].featured).toBeNull();
  expect(products).toHaveLength(10);
});

test('replace, remove and restore photos without losing product details, then delete the fabric', async ({page}) => {
  const { products, click, removed } = await workspace(page, [{...fabric}]);
  await click('Photos');
  await click('Replace photo for Silk');
  const editor = page.getByRole('dialog', {name: 'Manage photos'});
  await editor.locator('input[type=file]').first().setInputFiles('public/images/CS-01.jpg');
  await click('Save photos');
  await expect(page.getByText('Photos updated.')).toBeVisible();
  expect(products[0]).toMatchObject({name: 'Silk', published: true, price: 12000});
  const replacement = products[0].image_path;
  expect(replacement).not.toBe(fabric.image_path);
  expect(removed).toEqual([fabric.image_path]);
  await click('View photos for Silk');
  await click('View texture');
  await click('Delete texture');
  await page.getByRole('dialog', {name: 'Delete texture?'}).getByRole('button', {name: 'Delete texture'}).click();
  await expect(page.getByText('Texture deleted.')).toBeVisible();
  expect(products[0]).toMatchObject({published: true, texture_path: null});
  await click('Delete photo for Silk');
  await click('Cancel');
  expect(products[0].image_path).toBe(replacement);
  await click('Delete photo for Silk');
  await click('Delete photo');
  await expect(page.getByText('Needs a main photo')).toBeVisible();
  expect(products[0]).toMatchObject({image_path: '', published: false, featured: null, name: 'Silk', price: 12000});
  expect(removed).toEqual([fabric.image_path, fabric.texture_path, replacement]);
  await click('Add photo for Silk');
  await editor.locator('input[type=file]').first().setInputFiles('public/images/CS-02.jpg');
  await click('Save photos');
  await expect(page.getByText('Photos updated.')).toBeVisible();
  await click('CMS');
  await click('Edit Silk');
  await page.getByRole('combobox', {name: 'Visibility'}).click();
  await page.getByRole('option', {name: 'Published'}).click();
  await click('Publish fabric');
  await expect(page.getByText('Fabric published.')).toBeVisible();
  await click('Delete fabric for Silk');
  await click('Delete fabric');
  await expect(page.getByText('Fabric deleted.')).toBeVisible();
  expect(products).toHaveLength(0);
  expect(removed).toHaveLength(4);
});

test('stale photo deletions leave storage untouched', async ({page}) => {
  const { products, click, removed } = await workspace(page, [{...fabric}]);
  await click('Photos');
  await click('Delete photo for Silk');
  products[0].updated_at = new Date().toISOString();
  await click('Delete photo');
  await expect(page.getByRole('alert')).toContainText('This fabric changed');
  expect(removed).toEqual([]);
  await click('Cancel');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
