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
    const header = web.locator('header.frame-header');
    const footer = web.locator('footer.frame-footer');
    const body = web.locator('.frame-body');
    const settle = () =>
      page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve))
          )
      );
    await web
      .getByRole('textbox', {name: 'Workspace draft', exact: true})
      .fill('body retained');
    await web
      .getByRole('textbox', {name: 'Header draft', exact: true})
      .fill('header retained');
    await page.evaluate(() => {
      window.shellsFixture.bodyNode = document.querySelector(
        '[aria-label="Web application"] .frame-body'
      );
      window.shellsFixture.web.status.setBarVisible(true);
    });
    for (const placement of ['left', 'right', 'header', 'left', 'right']) {
      await page.evaluate(
        (placement) =>
          window.shellsFixture.web.shell.setNavigationPlacement(placement),
        placement
      );
      await settle();
      assert.equal(await web.locator('.frame-shell-navigation').count(), 1);
      assert.equal(
        await web
          .getByRole('textbox', {name: 'Header draft', exact: true})
          .inputValue(),
        'header retained'
      );
      assert.equal(
        await web
          .getByRole('textbox', {name: 'Workspace draft', exact: true})
          .inputValue(),
        'body retained'
      );
      assert(
        await page.evaluate(
          () =>
            window.shellsFixture.bodyNode ===
            document.querySelector('[aria-label="Web application"] .frame-body')
        )
      );
      assert.equal(
        await web.locator('.frame-body .frame-shell-navigation').count(),
        0
      );
      const rootBox = await web.locator('.frame-root').boundingBox();
      const headerBox = await header.boundingBox();
      const footerBox = await footer.boundingBox();
      const bodyBox = await body.boundingBox();
      const navBox = await nav.boundingBox();
      assert(Math.abs(headerBox.width - rootBox.width) < 1);
      assert(Math.abs(footerBox.width - rootBox.width) < 1);
      if (placement === 'header') {
        assert.equal(
          await header.locator('.frame-shell-navigation').count(),
          1
        );
        assert.equal(
          await nav
            .getByRole('button', {name: 'Collapse navigation', exact: true})
            .count(),
          0
        );
      } else {
        assert(navBox.y >= headerBox.y + headerBox.height - 1);
        assert(navBox.y + navBox.height <= footerBox.y + 1);
        assert(
          placement === 'left'
            ? navBox.x + navBox.width <= bodyBox.x + 1
            : navBox.x >= bodyBox.x + bodyBox.width - 1
        );
        await nav
          .getByRole('button', {name: 'Collapse navigation', exact: true})
          .click();
        const collapsedBox = await nav.boundingBox();
        assert(collapsedBox.width < navBox.width);
        assert.equal(
          await nav
            .getByRole('button', {name: 'Expand navigation', exact: true})
            .getAttribute('aria-expanded'),
          'false'
        );
        await nav
          .getByRole('button', {name: 'Expand navigation', exact: true})
          .click();
        await page.evaluate(() =>
          window.shellsFixture.web.shell.setHeaderVisible(false)
        );
        await settle();
        assert.equal(await header.isVisible(), false);
        if (placement === 'left') {
          const brand = nav.getByRole('img', {
            name: 'Fixture app',
            exact: true,
          });
          assert(await brand.isVisible());
          assert.equal(
            await brand.locator('[data-fixture-app-icon]').count(),
            1
          );
        }
        const top = await web.locator('.frame-middle').boundingBox();
        assert(Math.abs(top.y - rootBox.y) < 1);
        await page.evaluate(() =>
          window.shellsFixture.web.shell.setHeaderVisible(true)
        );
        assert.equal(
          await web
            .getByRole('textbox', {name: 'Header draft', exact: true})
            .inputValue(),
          'header retained'
        );
      }
    }
    for (const placement of ['left', 'right', 'header']) {
      await page.setViewportSize({width: 360, height: 740});
      await page.evaluate((placement) => {
        const frame = window.shellsFixture.web;
        frame.layout.zoom = 1.25;
        frame.layout.density = 'compact';
        frame.shell.setNavigationPlacement(placement);
      }, placement);
      await settle();
      await (await revealHeaderControl(page, nav, 'Tools')).click();
      const menu = page.getByRole('menu').last();
      await menu.waitFor();
      const box = await menu.boundingBox();
      assert(box.x >= -1 && box.x + box.width <= 361);
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
      await (
        await revealHeaderControl(page, web.locator('.frame-header'), 'Account')
      ).click();
      await page.keyboard.press('Escape');
    }
    await page.evaluate(() => {
      const frame = window.shellsFixture.web;
      frame.shell.setNavigationPlacement('left');
      frame.shell.setHeaderVisible(false);
      frame.status.setBarVisible(false);
    });
    await settle();
    assert.equal(await footer.isVisible(), false);
    assert.equal(await header.isVisible(), false);
    assert(await nav.isVisible());
    assert.deepEqual(errors, []);
    console.log(
      'Shell placement: header/left/right, full-width regions, retained body/header state, collapse and narrow zoomed portals passed'
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
