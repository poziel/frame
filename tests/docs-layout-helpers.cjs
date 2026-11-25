const assert = require('node:assert/strict');

async function openLayout(page) {
  const dialog = page.getByRole('dialog', {
    name: 'Customize Layout',
    exact: true,
  });
  await page.keyboard.press('Control+Shift+P');
  await page.locator('.palette-input input').fill('Customize layout');
  await page.locator('[data-quick-menu-item="frame.layout.customize"]').click();
  await dialog.waitFor();
  return dialog;
}

async function chooseLayout(page, id, value) {
  const dialog = await openLayout(page);
  const row = (item) => page.locator(`[data-quick-menu-item="${item}"]`);
  if (typeof value === 'string') {
    await row(id).click();
    await row(`${id}:${value}`).click();
  } else if (typeof value === 'boolean') {
    const selected = await row(id)
      .getByLabel('Selected', {exact: true})
      .count();
    if (Boolean(selected) !== value) await row(id).click();
    assert.equal(
      Boolean(await row(id).getByLabel('Selected', {exact: true}).count()),
      value
    );
  } else await row(id).click();
  await page.keyboard.press('Escape');
  if (await page.locator('[role="dialog"] .command-result:visible').count()) {
    await page.keyboard.press('Escape');
  }
  await dialog.waitFor({state: 'hidden'});
}

// Mode is selected before construction; this intentionally creates a fresh app.
async function loadShell(page, mode) {
  const url = new URL(page.url());
  url.searchParams.set('shell', mode);
  await page.goto(url.href);
  await page.locator(`.frame-root[data-shell="${mode}"]`).waitFor();
}

module.exports = {openLayout, chooseLayout, loadShell};
