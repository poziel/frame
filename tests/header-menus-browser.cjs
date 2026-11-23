const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({channel: 'chrome', headless: true});
  try {
    const page = await browser.newPage({viewport: {width: 1920, height: 900}});
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(
      `${process.env.FRAME_TEST_URL || 'http://127.0.0.1:15903'}/tests/fixtures/header-menus/`
    );
    const leading = page.getByRole('group', {
      name: 'Leading header menu',
      exact: true,
    });
    const trailing = page.getByRole('group', {
      name: 'Trailing header menu',
      exact: true,
    });
    await leading.waitFor();
    const draft = page.getByRole('textbox', {
      name: 'Leading draft',
      exact: true,
    });
    await draft.fill('retain custom state');
    const legacyTrailing = page.getByRole('textbox', {
      name: 'Legacy trailing',
      exact: true,
    });
    await legacyTrailing.fill('retained legacy trailing');
    await legacyTrailing.evaluate(
      (element) => (window.legacyTrailingNode = element)
    );
    assert.deepEqual(
      await page
        .getByRole('button', {name: 'Leading draft control', exact: true})
        .evaluate((element) => {
          const style = getComputedStyle(element);
          return [
            style.display,
            style.padding,
            style.borderWidth,
            style.borderRadius,
          ];
        }),
      ['grid', '0px', '0px', '50%']
    );
    await leading.getByRole('button', {name: 'Create', exact: true}).click();
    assert.equal(
      await page.evaluate(() => window.headerMenusFixture.calls.value),
      1
    );
    await leading
      .getByRole('button', {name: 'Header tools', exact: true})
      .focus();
    await page.keyboard.press('Enter');
    const nested = page.getByRole('textbox', {
      name: 'Nested draft',
      exact: true,
    });
    await nested.waitFor();
    await page.waitForFunction(
      () =>
        document.activeElement?.getAttribute('aria-label') === 'Nested draft'
    );
    await page.keyboard.type('typing remains in custom input');
    await page.keyboard.press('Enter');
    assert.equal(await nested.inputValue(), 'typing remains in custom input');
    assert.equal(await page.locator('.menu-dropdown:visible').count(), 1);
    await page.keyboard.press('Tab');
    assert.equal(
      await page.evaluate(() =>
        document.activeElement?.getAttribute('aria-label')
      ),
      'Nested draft control'
    );
    await page.keyboard.press('Space');
    assert.equal(
      await page.evaluate(() => window.headerMenusFixture.calls.value),
      2
    );
    assert.equal(await page.locator('.menu-dropdown:visible').count(), 1);
    await page.keyboard.press('Escape');
    await page.locator('.menu-dropdown:visible').waitFor({state: 'hidden'});
    for (const placement of ['header', 'right', 'left']) {
      await page.evaluate(
        (edge) =>
          window.headerMenusFixture.frame.shell.setNavigationPlacement(edge),
        placement
      );
      assert.equal(await leading.isVisible(), placement !== 'header');
      assert(await trailing.isVisible());
      await page
        .getByRole('button', {name: 'Legacy leading', exact: true})
        .waitFor();
      const legacy = page.getByRole('button', {
        name: 'Legacy leading',
        exact: true,
      });
      await legacy.focus();
      assert(
        await legacy.evaluate((element) => element === document.activeElement)
      );
    }
    assert.equal(await draft.inputValue(), 'retain custom state');
    await page.evaluate(() =>
      window.headerMenusFixture.frame.shell.setHeaderVisible(false)
    );
    assert.equal(await draft.isVisible(), false);
    await page.evaluate(() =>
      window.headerMenusFixture.frame.shell.setHeaderVisible(true)
    );
    assert.equal(await draft.inputValue(), 'retain custom state');
    await page.evaluate(() =>
      window.headerMenusFixture.frame.shell.setMode('desktop')
    );
    assert.equal(await draft.isVisible(), false);
    assert.equal(await trailing.isVisible(), false);
    await page.evaluate(() =>
      window.headerMenusFixture.frame.shell.setMode('web')
    );
    assert.equal(await draft.inputValue(), 'retain custom state');
    assert.equal(
      await page.evaluate(
        () => window.headerMenusFixture.mounts['Leading draft']
      ),
      1
    );
    assert.equal(
      await page.evaluate(
        () => window.headerMenusFixture.unmounts['Leading draft'] ?? 0
      ),
      0
    );
    const constrained = await leading.boundingBox();
    await page.evaluate(() => {
      window.headerMenusFixture.centerVisible.value = false;
    });
    await page
      .getByRole('textbox', {name: 'Center control', exact: true})
      .waitFor({state: 'hidden'});
    const expanded = await leading.boundingBox();
    assert(
      expanded.width > constrained.width,
      'No center control leaves room for the menus'
    );
    for (const zoom of [1, 1.25])
      for (const collapsed of [false, true]) {
        await page.evaluate(
          ({zoom, collapsed}) => {
            const frame = window.headerMenusFixture.frame;
            frame.layout.zoom = zoom;
            frame.shell.setNavigationCollapsed(collapsed);
          },
          {zoom, collapsed}
        );
        await page.waitForFunction(() => {
          const logo = document
            .querySelector('.frame-web-app-mark')
            .getBoundingClientRect();
          const icon = document
            .querySelector('.frame-shell-navigation .bar-icon-slot')
            .getBoundingClientRect();
          return (
            Math.abs(logo.x + logo.width / 2 - icon.x - icon.width / 2) < 0.6
          );
        });
        const gutters = await page
          .locator('.frame-web-header')
          .evaluate((element) => {
            const style = getComputedStyle(element);
            return [style.paddingLeft, style.paddingRight];
          });
        assert.equal(gutters[0], gutters[1]);
      }
    await page
      .locator('.frame-root')
      .evaluate((element) =>
        element.style.setProperty('--frame-web-header-padding-inline', '20px')
      );
    assert.deepEqual(
      await page.locator('.frame-web-header').evaluate((element) => {
        const style = getComputedStyle(element);
        return [style.paddingLeft, style.paddingRight];
      }),
      ['20px', '20px']
    );
    await page.setViewportSize({width: 360, height: 900});
    await trailing
      .getByRole('button', {name: 'More trailing header menu', exact: true})
      .click();
    const trailingDraft = page.getByRole('textbox', {
      name: 'Trailing draft',
      exact: true,
    });
    await trailingDraft.focus();
    await trailingDraft.click();
    await trailingDraft.fill('narrow custom input');
    assert.equal(await trailingDraft.inputValue(), 'narrow custom input');
    await legacyTrailing.waitFor();
    assert.equal(await legacyTrailing.inputValue(), 'retained legacy trailing');
    assert(
      await legacyTrailing.evaluate(
        (element) => element === window.legacyTrailingNode
      )
    );
    assert.deepEqual(errors, []);
    console.log(
      'PASS shared header menus, custom keyboard content, retained root state, no-center expansion and symmetric branding alignment'
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
