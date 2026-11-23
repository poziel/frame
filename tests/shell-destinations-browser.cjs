const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const {revealHeaderControl} = require('./header-overflow-helpers.cjs');

(async () => {
  const browser = await chromium.launch({channel: 'chrome', headless: true});
  try {
    const context = await browser.newContext({
      viewport: {width: 1400, height: 900},
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(
      `${process.env.FRAME_TEST_URL || 'http://127.0.0.1:15903'}/tests/fixtures/application-shell/`
    );
    const web = page.getByRole('region', {
      name: 'Web application',
      exact: true,
    });
    const nav = web.getByRole('navigation', {
      name: 'Application navigation',
      exact: true,
    });
    const home = nav.getByRole('link', {name: 'Home', exact: true});
    const reports = nav.getByRole('link', {name: 'Reports', exact: true});
    await home.waitFor();
    const inactiveColor = await reports.evaluate(
      (element) => getComputedStyle(element).color
    );
    assert.equal(await home.getAttribute('aria-current'), 'page');
    assert.equal(await reports.getAttribute('href'), '?page=reports');
    await web
      .getByRole('textbox', {name: 'Workspace draft', exact: true})
      .fill('retained route content');
    await reports.focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(
      () => window.shellsFixture.route.value === 'reports'
    );
    assert.equal(await reports.getAttribute('aria-current'), 'page');
    assert.notEqual(
      await reports.evaluate((element) => getComputedStyle(element).color),
      inactiveColor
    );
    assert.equal(
      await web
        .getByRole('textbox', {name: 'Workspace draft', exact: true})
        .inputValue(),
      'retained route content'
    );
    await page.goBack();
    await page.waitForFunction(
      () => window.shellsFixture.route.value === 'home'
    );
    assert.equal(await home.getAttribute('aria-current'), 'page');
    assert.equal(
      await reports.evaluate((element) => getComputedStyle(element).color),
      inactiveColor
    );
    await page.goForward();
    await page.waitForFunction(
      () => window.shellsFixture.route.value === 'reports'
    );
    const requests = await page.evaluate(
      () => window.shellsFixture.routes.length
    );
    for (const options of [{modifiers: ['Control']}, {button: 'middle'}]) {
      const popup = context.waitForEvent('page');
      await reports.click(options);
      await (await popup).close();
      assert.equal(
        await page.evaluate(() => window.shellsFixture.routes.length),
        requests
      );
    }
    const popup = context.waitForEvent('page');
    await nav.getByRole('link', {name: 'New tab', exact: true}).click();
    await (await popup).close();
    assert.equal(
      await page.evaluate(() => window.shellsFixture.routes.length),
      requests
    );

    await (await revealHeaderControl(page, nav, 'Tools')).click();
    const nested = page.getByRole('menuitem', {
      name: 'Settings page',
      exact: true,
    });
    await nested.waitFor();
    assert(
      ['left', 'right'].includes(
        await nested
          .locator('xpath=ancestor::*[@role="menu"][1]')
          .getAttribute('data-side')
      )
    );
    await nested.click();
    await page.waitForFunction(
      () => window.shellsFixture.route.value === 'settings'
    );
    const tools = await revealHeaderControl(page, nav, 'Tools');
    assert.equal(
      await tools.getAttribute('aria-description'),
      'Contains current destination'
    );
    await tools.click();
    const nestedPopup = context.waitForEvent('page');
    await page
      .getByRole('menuitem', {name: 'Settings page', exact: true})
      .click({modifiers: ['Control']});
    await (await nestedPopup).close();
    assert.equal(
      await page.evaluate(() => window.shellsFixture.routes.length),
      requests + 1
    );
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await page.evaluate(() =>
      window.shellsFixture.web.shell.navigation.setItemDisabled('reports', true)
    );
    const disabled = nav.locator('a[aria-label="Reports"]:visible');
    assert.equal(await disabled.getAttribute('href'), null);
    await disabled.dispatchEvent('click');
    assert.equal(
      await page.evaluate(() => window.shellsFixture.routes.length),
      requests + 1
    );
    await page.evaluate(() =>
      window.shellsFixture.web.shell.navigation.setItemAvailable(
        'reports',
        false
      )
    );
    assert.equal(await nav.locator('[aria-label="Reports"]').count(), 0);
    await page.evaluate(() => {
      const navigation = window.shellsFixture.web.shell.navigation;
      navigation.setItemAvailable('reports', true);
      navigation.setItemDisabled('reports', false);
      navigation.update('reports', {
        label: 'Analytics',
        onNavigate() {
          window.shellsFixture.routes.push('updated');
        },
      });
    });
    await nav.getByRole('link', {name: 'Analytics', exact: true}).click();
    assert.equal(
      await page.evaluate(() => window.shellsFixture.routes.at(-1)),
      'updated'
    );
    assert.equal(
      await web
        .getByRole('textbox', {name: 'Workspace draft', exact: true})
        .inputValue(),
      'retained route content'
    );
    assert.deepEqual(errors, []);
    console.log(
      'Destinations: host routes/Back/Forward, active state, grouped and native new-tab links, updates, permissions and retained content passed'
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
