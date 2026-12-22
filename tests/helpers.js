const base = require('@playwright/test');

// Analytics endpoints we block so daily visits don't inflate the site's stats.
const ANALYTICS = /google-analytics\.com|analytics\.google\.com|facebook\.com\/tr|clarity\.ms|\/api\/collect|monorail/i;

const test = base.test.extend({
  page: async ({ page }, use) => {
    await page.route(ANALYTICS, (route) => route.abort());
    await use(page);
  },
});

const note = (description) => test.info().annotations.push({ type: 'note', description });

/** Opens a page and fails clearly on errors or bot-protection blocks. */
async function open(page, url) {
  const res = await page.goto(url, { waitUntil: 'domcontentloaded' });
  await assertHealthy(page, res ? res.status() : 200, url);
  return res;
}

async function assertHealthy(page, status, url) {
  const title = await page.title();
  if ([401, 403, 429].includes(status) || /just a moment|attention required|access denied/i.test(title)) {
    throw new Error(`BLOCKED: the site refused the tester at ${url} (status ${status}). Bot protection may need to allow it.`);
  }
  if (status >= 400) throw new Error(`${url} returned status ${status}`);
}

/** Every real web link on the current page, including links inside closed menus. */
async function links(page) {
  return page.$$eval('a[href]', (as) =>
    as.map((a) => ({ text: a.textContent.replace(/\s+/g, ' ').trim(), url: a.href.split('#')[0] }))
      .filter((l) => /^https?:/.test(l.url)));
}

/** Finds a link's address by its text, preferring an exact match. */
async function urlFor(page, pattern) {
  const home = page.url().split('#')[0];
  const all = (await links(page)).filter((l) => l.url !== home);
  const exact = new RegExp(`^(?:${pattern.source})$`, 'i');
  const hit = all.find((l) => exact.test(l.text)) || all.find((l) => pattern.test(l.text));
  if (!hit) throw new Error(`No link matching "${pattern.source}" was found on ${home}`);
  return hit.url;
}

/** Closes cookie banners and email popups if any are showing. */
async function dismissPopups(page) {
  await page.waitForTimeout(3000);
  await page.keyboard.press('Escape');
  const names = /^(accept|accept all|allow all|got it|no,? thanks|close dialog|close popup|close modal)$/i;
  const buttons = page.getByRole('button', { name: names });
  for (let i = 0; i < Math.min(await buttons.count(), 3); i++) {
    await buttons.nth(i).click({ timeout: 2000 }).catch(() => {});
  }
}

module.exports = { test, expect: base.expect, note, open, links, urlFor, dismissPopups };
