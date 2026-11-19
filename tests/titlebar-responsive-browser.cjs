const {chromium} = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({
    channel: 'chrome',
    args: ['--no-proxy-server'],
  });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(
      (process.env.FRAME_TEST_URL || 'http://127.0.0.1:1457') +
        '/tests/fixtures/titlebar-responsive/index.html'
    );
    await page
      .getByRole('button', {name: 'Toggle primary sidebar', exact: true})
      .waitFor();
    let logoX;
    const counts = new Set();
    let controlWidths;
    for (const width of [1200, 700, 540, 480, 420, 360, 260, 1200]) {
      await page.setViewportSize({width, height: 700});
      await page.waitForTimeout(100);
      const logo = await page.locator('.app-mark').boundingBox();
      if (logoX === undefined) logoX = logo.x;
      assert(Math.abs(logo.x - logoX) < 0.1);
      const title = await page.locator('.header-center').boundingBox();
      assert(Math.abs(title.x + title.width / 2 - width / 2) < 1);
      const widths = await page
        .locator('.window-controls button')
        .evaluateAll((es) => es.map((e) => e.getBoundingClientRect().width));
      if (!controlWidths) controlWidths = widths;
      assert.deepEqual(widths, controlWidths);
      assert.equal(widths[0], 36);
      const visible = await page
        .locator(
          '.frame-menubar > .menubar-groups:not(.menubar-measure) > button'
        )
        .allTextContents();
      counts.add(visible.length);
      let hidden = [];
      if (await page.locator('.menubar-overflow').count()) {
        await page.locator('.menubar-overflow').click();
        hidden = await page
          .getByRole('menu', {name: 'Application menu', exact: true})
          .locator('.menu-label')
          .allTextContents();
        await page.keyboard.press('Escape');
      }
      assert.deepEqual([...visible, ...hidden], ['File', 'View', 'Inspect']);
    }
    assert(counts.has(3) && counts.has(2) && counts.has(1) && counts.has(0));
    const welcome = page.locator('.pane-welcome-actions');
    await page.getByAltText('Frame', {exact: true}).waitFor();
    assert.deepEqual(await welcome.locator('kbd').allTextContents(), [
      'Ctrl+O',
    ]);
    await welcome.getByRole('button', {name: /Open document/}).click();
    assert.equal(await page.evaluate(() => window.welcomeOpened), true);
    await page.locator('.pane-placeholder').click({button: 'right'});
    assert.equal(
      await page
        .getByRole('menu', {name: 'Workspace pane', exact: true})
        .count(),
      0
    );
    await page
      .getByRole('navigation', {name: 'Primary view bar', exact: true})
      .click({button: 'right'});
    assert.equal(
      await page
        .getByRole('menuitem', {name: 'View Bar Size', exact: true})
        .count(),
      0
    );
    assert.equal(
      await page
        .getByRole('menuitem', {name: 'View Bar Display', exact: true})
        .count(),
      0
    );
    await page.keyboard.press('Escape');
    const toggle = page.getByRole('button', {
      name: 'Toggle primary sidebar',
      exact: true,
    });
    await toggle.click();
    assert.equal(await page.locator('#side-panel').isVisible(), false);
    await toggle.click();
    assert(await page.locator('#side-panel').isVisible());
    assert.deepEqual(errors, []);
    console.log(
      'PASS: centered title, fixed controls, gradual menu overflow, welcome actions, disabled pane menu and locked view bar at 260–1200px.'
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
