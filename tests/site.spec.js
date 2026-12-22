const { test, expect, note, open, links, urlFor, dismissPopups } = require('./helpers');

// Pages to check: [name in the report, link text on the homepage]
const PAGES = [
  ['Vista Closets', /vista closets?/i],
  ['Alto Closets', /alto closets?/i],
  ['Closet Kits', /closet kits/i],
  ['Wardrobes', /wardrobes/i],
  ['Accessories', /(closet )?accessories/i],
  ['Inspiration Gallery', /(inspiration )?gallery/i],
  ['FAQs', /faqs/i],
  ['For Pros', /for pros/i],
  ['Shipping & Returns', /shipping & returns/i],
  ['Contact Us', /contact us/i],
];

// Main buttons: [name, link text, what the destination's address, title or heading should mention]
const BUTTONS = [
  ['Free Design Service', /free design service/i, /design/i],
  ['3D Design Tool', /3d design tool/i, /3d|design|tool|planner/i],
  ['Shop Closets', /shop closets/i, /closet/i],
  ['Order samples', /order samples|get samples/i, /sample/i],
];

test('Homepage loads @mobile', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page, '/');
  await expect(page).toHaveTitle(/modular closets/i);
  await expect(page.getByText(/closet/i).filter({ visible: true }).first()).toBeVisible();
  await page.waitForTimeout(3000);
  if (errors.length) note(`${errors.length} JavaScript error(s), first: ${errors[0]}`);
});

for (const [name, text] of PAGES) {
  test(`Page loads: ${name} @mobile`, async ({ page }) => {
    await open(page, '/');
    await open(page, await urlFor(page, text));
    await expect(page.locator('h1, h2, main').filter({ visible: true }).first()).toBeVisible();
  });
}

for (const [name, text, expected] of BUTTONS) {
  test(`Button goes to the right place: ${name}`, async ({ page }) => {
    await open(page, '/');
    await open(page, await urlFor(page, text));
    const heading = await page.locator('h1').first().textContent({ timeout: 5000 }).catch(() => '');
    expect(`${new URL(page.url()).pathname} ${await page.title()} ${heading}`).toMatch(expected);
  });
}

test('Homepage links are not broken', async ({ page }) => {
  test.setTimeout(300_000);
  await open(page, '/');
  const host = new URL(page.url()).host;
  const urls = [...new Set((await links(page)).map((l) => l.url))]
    .filter((u) => new URL(u).host === host && !/logout|\/cart\/|\/checkout/i.test(u));
  expect(urls.length, 'links found on the homepage').toBeGreaterThan(5);

  const broken = [];
  const refused = [];
  for (const url of urls) {
    try {
      const status = (await page.request.get(url, { timeout: 20_000 })).status();
      if ([401, 403, 429].includes(status)) refused.push(`${status} ${url}`);
      else if (status >= 400) broken.push(`${status} ${url}`);
    } catch (e) {
      broken.push(`no response ${url}`);
    }
    await page.waitForTimeout(250);
  }
  note(`${urls.length} links checked`);
  if (refused.length) note(`${refused.length} could not be verified (site refused): ${refused[0]}`);
  expect(broken, 'broken links').toEqual([]);
  expect(refused.length, 'links the site refused to serve').toBeLessThan(urls.length / 2);
});

test('Search returns results', async ({ page }) => {
  await open(page, '/');
  await dismissPopups(page);
  const box = page.locator('input[type="search"], input[name="q"]').filter({ visible: true }).first();
  if (!(await box.isVisible())) {
    await page.locator('button, a, summary').filter({ visible: true })
      .and(page.locator('[aria-label*="search" i], [class*="search" i], [href*="/search"]').or(page.getByText(/^\s*search\s*$/i)))
      .first().click();
  }
  await box.fill('shelf');
  await box.press('Enter');
  const results = page.locator('a[href*="/products/"]').filter({ visible: true, hasText: /shel/i });
  await expect(results.first()).toBeVisible({ timeout: 20_000 });
});

test('Product can be added to the cart', async ({ page }) => {
  await open(page, '/');
  let product = (await links(page)).find((l) => l.url.includes('/products/'));
  if (!product) {
    await open(page, await urlFor(page, /(closet )?accessories/i));
    await page.locator('a[href*="/products/"]').first().waitFor({ state: 'attached' });
    product = (await links(page)).find((l) => l.url.includes('/products/'));
  }
  note(`Product: ${product.url}`);
  await open(page, product.url);
  await dismissPopups(page);
  await page.getByRole('button', { name: /add to (cart|bag)/i }).filter({ visible: true }).first().click();

  // Confirms the cart really holds an item. Stops here: never goes to checkout.
  await expect.poll(async () => {
    const res = await page.request.get('/cart.js');
    if (res.ok()) return (await res.json().catch(() => ({}))).item_count || 0;
    const text = await page.locator('body').innerText();
    return Number((text.match(/shopping cart\s*\(?(\d+)/i) || [])[1] || 0);
  }, { message: 'items in the cart', timeout: 20_000 }).toBeGreaterThan(0);
});

test('3D Design Tool opens', async ({ page }) => {
  await open(page, '/');
  await open(page, await urlFor(page, /3d design tool/i));
  // The tool should draw on a canvas or load in a large frame.
  await expect.poll(() => page.locator('canvas, iframe').evaluateAll((els) =>
    els.some((e) => { const r = e.getBoundingClientRect(); return r.width > 250 && r.height > 250; })),
  { message: 'design tool visible on the page', timeout: 45_000 }).toBe(true);
});

test('Sale countdown shows real numbers', async ({ page }) => {
  await open(page, '/');
  const readTimer = async () => {
    const text = await page.locator('body').innerText();
    const m = text.match(/ends in:?\s*(\d+)\s*days?\s*(\d+)\s*hrs?\s*(\d+)\s*mins?\s*(\d+)\s*sec/i);
    return m ? m.slice(1).map(Number) : null;
  };
  await page.waitForTimeout(5000);
  const timer = await readTimer();
  test.skip(!timer, 'No sale countdown on the homepage');
  await expect.poll(async () => ((await readTimer()) || []).some((n) => n > 0),
    { message: 'countdown is above zero' }).toBe(true);
});
