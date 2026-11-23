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
    const draft = page.getByRole('textbox', {
      name: 'Leading draft',
      exact: true,
    });
    await draft.fill('retained through overflow');
    await draft.evaluate((element) => (window.originalDraft = element));
    await page.setViewportSize({width: 390, height: 900});
    const leadingMore = page.getByRole('button', {
      name: 'More leading header menu',
      exact: true,
    });
    await leadingMore.waitFor();
    await leadingMore.focus();
    await page.keyboard.press('Enter');
    await draft.waitFor();
    assert.equal(await draft.inputValue(), 'retained through overflow');
    assert(await draft.evaluate((element) => element === window.originalDraft));
    const group = page.getByRole('menuitem', {
      name: 'Header tools',
      exact: true,
    });
    await group.focus();
    await page.keyboard.press('ArrowRight');
    const nested = page.getByRole('textbox', {
      name: 'Nested draft',
      exact: true,
    });
    await nested.waitFor();
    await nested.fill('nested keyboard content');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await page.waitForFunction(
      () =>
        document.activeElement?.getAttribute('aria-label') ===
        'More leading header menu'
    );
    await leadingMore.click();
    await page.setViewportSize({width: 1920, height: 900});
    await page.waitForFunction(
      () =>
        document.querySelector('[aria-label="Leading draft"] input') ===
          window.originalDraft ||
        window.originalDraft?.closest('.frame-shell-menu')
    );
    await draft.waitFor();
    assert.equal(await draft.inputValue(), 'retained through overflow');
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
    await page.setViewportSize({width: 2560, height: 900});
    await page.evaluate(() => {
      const fixture = window.headerMenusFixture;
      window.removeReusedCustom =
        fixture.frame.shell.headerMenus.leading.register({
          id: 'reuse-custom',
          type: 'custom',
          label: 'Reused custom',
          component: fixture.custom,
          props: {label: 'Reused custom'},
        });
    });
    await page
      .getByRole('textbox', {name: 'Reused custom', exact: true})
      .waitFor();
    await page.evaluate(() => window.removeReusedCustom());
    await page.waitForTimeout(50);
    await page.evaluate(() => {
      const fixture = window.headerMenusFixture;
      window.removeReusedCustom =
        fixture.frame.shell.headerMenus.leading.register({
          id: 'reuse-custom',
          type: 'custom',
          label: 'Reused custom',
          component: fixture.custom,
          props: {label: 'Reused custom'},
          visible: false,
        });
    });
    await page.waitForTimeout(50);
    assert.equal(
      await page.evaluate(
        () => window.headerMenusFixture.mounts['Reused custom']
      ),
      1,
      'Hidden replacement must not mount'
    );
    await page.evaluate(() =>
      window.headerMenusFixture.frame.shell.headerMenus.leading.update(
        'reuse-custom',
        {visible: true}
      )
    );
    await page
      .getByRole('textbox', {name: 'Reused custom', exact: true})
      .waitFor();
    assert.equal(
      await page.evaluate(
        () => window.headerMenusFixture.mounts['Reused custom']
      ),
      2
    );
    await page.evaluate(() => window.removeReusedCustom());
    await page.evaluate(() => {
      const frame = window.headerMenusFixture.frame;
      for (let i = 0; i < 20; i++)
        frame.shell.navigation.register({
          id: `overflow-${i}`,
          type: 'dropdown',
          label: `Section ${i}`,
          items: [
            {
              id: `child-${i}`,
              type: 'action',
              label: `Open section ${i}`,
              run: () => frame.record(`Section ${i}`),
            },
          ],
        });
      frame.shell.setNavigationPlacement('header');
    });
    for (const zoom of [1, 1.25]) {
      await page.evaluate(
        (zoom) => (window.headerMenusFixture.frame.layout.zoom = zoom),
        zoom
      );
      await page.setViewportSize({width: 390, height: 900});
      const more = page.getByRole('button', {
        name: 'More application navigation',
        exact: true,
      });
      await more.waitFor();
      await more.click();
      await page
        .getByRole('menuitem', {name: 'Section 19', exact: true})
        .focus();
      await page.keyboard.press('ArrowRight');
      await page
        .getByRole('menuitem', {name: 'Open section 19', exact: true})
        .click();
      await page.waitForTimeout(150);
      const geometry = await page
        .locator('.frame-web-header')
        .evaluate((header) => ({
          width: header.clientWidth,
          scroll: header.scrollWidth,
          menus: [...header.querySelectorAll('.frame-menu-overflow')].map(
            (menu) => ({
              width: menu.clientWidth,
              scroll: menu.scrollWidth,
              overflow: getComputedStyle(menu).overflowX,
            })
          ),
        }));
      assert(geometry.scroll <= geometry.width + 1, JSON.stringify(geometry));
      for (const menu of geometry.menus) {
        assert.equal(menu.overflow, 'hidden');
        assert(menu.scroll <= menu.width + 1, JSON.stringify(geometry));
      }
    }
    await page.evaluate(() => {
      const frame = window.headerMenusFixture.frame;
      frame.shell.setNavigationPlacement('left');
      frame.layout.zoom = 1;
    });
    const rail = page.locator('.frame-shell-navigation-items');
    assert(
      await rail.evaluate(
        (element) =>
          element.scrollHeight > element.clientHeight &&
          getComputedStyle(element).overflowY === 'auto'
      )
    );
    await page.evaluate(() =>
      window.headerMenusFixture.frame.shell.setNavigationPlacement('header')
    );
    await page.setViewportSize({width: 360, height: 900});
    for (const density of ['default', 'compact', 'comfortable']) {
      await page.evaluate((density) => {
        const frame = window.headerMenusFixture.frame;
        frame.layout.density = density;
        frame.layout.zoom = 1.5;
      }, density);
      await page.waitForTimeout(100);
      const geometry = await page
        .locator('.frame-web-header')
        .evaluate((header) => {
          const box = header.getBoundingClientRect();
          return [
            ...header.querySelectorAll(
              '.frame-menu-overflow > .frame-menu-more'
            ),
          ]
            .filter((button) => button.getClientRects().length)
            .map((button) => {
              const rect = button.getBoundingClientRect();
              const parent = button.parentElement.getBoundingClientRect();
              return {
                left: rect.left,
                right: rect.right,
                parentLeft: parent.left,
                parentRight: parent.right,
                headerLeft: box.left,
                headerRight: box.right,
              };
            });
        });
      for (const box of geometry)
        assert(
          box.left >= box.parentLeft - 1 &&
            box.right <= box.parentRight + 1 &&
            box.left >= box.headerLeft - 1 &&
            box.right <= box.headerRight + 1,
          JSON.stringify({density, box})
        );
    }
    await page.screenshot({path: '.ai-workspace/header-overflow-side.png'});
    assert.deepEqual(errors, []);
    console.log(
      'PASS header More, nested keyboard menus, retained custom identity, zoom, no header scrolling and retained side scrolling'
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
