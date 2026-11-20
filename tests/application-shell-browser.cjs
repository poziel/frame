const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const {revealHeaderControl} = require('./header-overflow-helpers.cjs');

(async () => {
  const browser = await chromium.launch({channel: 'chrome', headless: true});
  try {
    const page = await browser.newPage({viewport: {width: 2400, height: 850}});
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(
      `${process.env.FRAME_TEST_URL || 'http://127.0.0.1:15903'}/tests/fixtures/application-shell/`
    );
    const web = page.getByRole('region', {
      name: 'Web application',
      exact: true,
    });
    const desktop = page.getByRole('region', {
      name: 'Desktop application',
      exact: true,
    });
    const nav = web.getByRole('navigation', {
      name: 'Application navigation',
      exact: true,
    });
    const brand = web
      .locator('header.frame-header')
      .getByRole('img', {name: 'Fixture app', exact: true});
    await brand.waitFor();
    assert.equal(await brand.locator('[data-fixture-app-icon]').count(), 1);
    await nav.getByRole('button', {name: 'Run', exact: true}).click();
    assert.equal(await web.locator('output').textContent(), '1');
    const badge = nav
      .getByRole('button', {name: 'Run', exact: true})
      .locator('.bar-item-badge');
    assert.equal(await badge.textContent(), '3');
    await page.evaluate(() =>
      window.shellsFixture.web.shell.navigation.setBadge('run', 7)
    );
    assert.equal(await badge.textContent(), '7');
    await page.evaluate(() =>
      window.shellsFixture.web.shell.navigation.setBadgeVisible('run', false)
    );
    assert.equal(await badge.count(), 0);
    assert.equal(
      await web.locator('.frame-body .frame-shell-navigation').count(),
      0
    );
    assert.equal(
      await web.locator('header .frame-shell-navigation').count(),
      1
    );
    assert.equal(await web.locator('.frame-footer').isVisible(), false);
    assert.equal(await desktop.locator('.frame-footer').isVisible(), true);
    assert.equal(await web.getByRole('menubar').count(), 0);
    await web
      .getByRole('textbox', {name: 'Workspace draft', exact: true})
      .fill('keep workspace');
    await web
      .getByRole('textbox', {name: 'Panel draft', exact: true})
      .fill('keep panel');
    await nav.getByRole('button', {name: 'Tools', exact: true}).focus();
    await page.keyboard.press('Enter');
    await page
      .getByRole('menuitem', {name: 'Nested action', exact: true})
      .click();
    assert.equal(await web.locator('output').textContent(), '2');
    await web
      .getByRole('button', {name: 'Maximize panel', exact: true})
      .click();
    assert(await nav.isVisible());
    await nav.getByRole('button', {name: 'Run', exact: true}).click();
    await page.evaluate(() => {
      const {web, snapshot} = window.shellsFixture;
      web.menuBar.enable();
      web.menuBar.open();
      web.layout.menuBarVisible = true;
      web.features.enable('menuBar');
      web.setZenMode(true);
      web.restoreLayout(snapshot);
      web.resetLayout();
    });
    assert(await nav.isVisible());
    assert.equal(await web.getByRole('menubar').count(), 0);
    assert.equal(
      await web
        .getByRole('button', {name: 'Application menu', exact: true})
        .count(),
      0
    );
    assert.equal(
      await web
        .getByRole('textbox', {name: 'Workspace draft', exact: true})
        .inputValue(),
      'keep workspace'
    );
    await page.setViewportSize({width: 360, height: 720});
    await page.waitForTimeout(100);
    await (await revealHeaderControl(page, nav, 'Tools')).click();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    const breadcrumb = page.getByRole('button', {
      name: 'Header breadcrumb',
      exact: true,
    });
    if (!(await breadcrumb.isVisible()))
      await web
        .getByRole('button', {name: 'More application navigation', exact: true})
        .click();
    await breadcrumb.focus();
    await breadcrumb.click();
    assert(
      await breadcrumb.evaluate((element) => {
        const box = element.getBoundingClientRect();
        return element.contains(
          document.elementFromPoint(
            box.x + box.width / 2,
            box.y + box.height / 2
          )
        );
      })
    );
    await page.keyboard.press('Escape');
    await (await revealHeaderControl(page, nav, 'Tools')).click();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    assert.deepEqual(errors, []);
    console.log(
      'Application shells: protected navigation, keyboard dropdown, desktop defaults, retained content and narrow header passed'
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
