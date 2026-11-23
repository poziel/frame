const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const {revealHeaderControl} = require('./header-overflow-helpers.cjs');

(async () => {
  const browser = await chromium.launch({channel: 'chrome', headless: true});
  try {
    const page = await browser.newPage({viewport: {width: 1280, height: 900}});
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
    const settle = () =>
      page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve))
          )
      );
    await web
      .getByRole('textbox', {name: 'Workspace draft', exact: true})
      .fill('workspace survives modes');
    await web
      .getByRole('textbox', {name: 'Header draft', exact: true})
      .fill('header survives modes');
    await web
      .getByRole('textbox', {name: 'Panel draft', exact: true})
      .fill('panel survives modes');
    await nav.getByRole('link', {name: 'Reports', exact: true}).click();
    await page.evaluate(() => {
      window.shellsFixture.workspaceNode = document.querySelector(
        '[aria-label="Web application"] input[aria-label="Workspace draft"]'
      );
      window.shellsFixture.headerNode = document.querySelector(
        '[aria-label="Web application"] input[aria-label="Header draft"]'
      );
    });
    await (await revealHeaderControl(page, nav, 'Tools')).click();
    await page.getByRole('menu').last().waitFor();
    for (let round = 0; round < 5; round++) {
      await page.evaluate((round) => {
        const {web} = window.shellsFixture;
        if (round % 2) return web.executeCommand('frame.shell.desktop');
        if (!web.shell.setMode('desktop'))
          throw new Error('Desktop switch rejected');
      }, round);
      await settle();
      assert.equal(
        await web.locator('.frame-root').getAttribute('data-shell'),
        'desktop'
      );
      assert.equal(
        await web
          .getByRole('navigation', {
            name: 'Application navigation',
            exact: true,
          })
          .count(),
        0
      );
      assert.equal(await page.getByRole('menu').count(), 0);
      assert.equal(
        await web.locator('input[aria-label="Header draft"]').inputValue(),
        'header survives modes'
      );
      await page.evaluate(() => {
        const frame = window.shellsFixture.web;
        frame.layout.menuBarVisible = false;
        frame.status.setBarVisible(false);
      });
      await page.evaluate((round) => {
        const {web} = window.shellsFixture;
        if (round % 2) return web.executeCommand('frame.shell.web');
        if (!web.shell.setMode('web')) throw new Error('Web switch rejected');
      }, round);
      await settle();
      assert.equal(
        await web.locator('.frame-root').getAttribute('data-shell'),
        'web'
      );
      assert.equal(await web.locator('.frame-shell-navigation').count(), 1);
      assert.equal(await web.getByRole('menubar').count(), 0);
      assert.equal(
        await nav
          .getByRole('link', {name: 'Reports', exact: true})
          .getAttribute('aria-current'),
        'page'
      );
      assert.equal(
        await web
          .getByRole('textbox', {name: 'Workspace draft', exact: true})
          .inputValue(),
        'workspace survives modes'
      );
      assert.equal(
        await web
          .getByRole('textbox', {name: 'Panel draft', exact: true})
          .inputValue(),
        'panel survives modes'
      );
      assert(
        await page.evaluate(
          () =>
            window.shellsFixture.workspaceNode ===
            document.querySelector(
              '[aria-label="Web application"] input[aria-label="Workspace draft"]'
            )
        )
      );
      assert(
        await page.evaluate(
          () =>
            window.shellsFixture.headerNode ===
            document.querySelector(
              '[aria-label="Web application"] input[aria-label="Header draft"]'
            )
        )
      );
    }
    await page.evaluate(() => {
      const frame = window.shellsFixture.web;
      frame.shell.setNavigationPlacement('left');
      frame.shell.setHeaderVisible(false);
      frame.shell.setNavigationCollapsed(true);
      frame.status.setBarVisible(true);
      frame.shell.setMode('desktop');
    });
    await settle();
    assert(await web.locator('header.frame-header').isVisible());
    assert.equal(await web.locator('footer.frame-footer').isVisible(), false);
    await page.evaluate(() => window.shellsFixture.web.shell.setMode('web'));
    await settle();
    assert.equal(await web.locator('header.frame-header').isVisible(), false);
    assert(await web.locator('footer.frame-footer').isVisible());
    assert(
      await nav
        .getByRole('button', {name: 'Expand navigation', exact: true})
        .isVisible()
    );
    assert.equal(
      await web.locator('input[aria-label="Header draft"]').inputValue(),
      'header survives modes'
    );
    assert.equal(
      await page.evaluate(() =>
        window.shellsFixture.desktop.shell.setMode('web')
      ),
      false
    );
    assert.equal(
      await page.evaluate(() => window.shellsFixture.routes.length),
      1
    );
    assert.deepEqual(errors, []);
    console.log(
      'Switching: API/commands opt-in, repeated mode changes, native input identities, profiles, active routes and portal cleanup passed'
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
