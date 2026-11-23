const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({channel: 'chrome', headless: true});
  try {
    const page = await browser.newPage({viewport: {width: 1440, height: 950}});
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(
      `${process.env.FRAME_TEST_URL || 'http://127.0.0.1:15903'}/tests/fixtures/header-menus/`
    );
    const metrics = (element) => {
      const style = getComputedStyle(element);
      const icon =
        element.querySelector('.menu-popup-icon') ??
        element.querySelector('.bar-icon-slot');
      return {
        font: style.fontSize,
        gap: style.gap,
        padding: style.padding,
        icon: getComputedStyle(icon).width,
        height: style.minBlockSize,
      };
    };
    const baseline = {
      font: '12px',
      gap: '6px',
      padding: '2px 6px',
      icon: '16px',
      height: '24px',
    };
    await page.evaluate(() => {
      const {frame} = window.headerMenusFixture;
      const icon = frame.shell.navigation.find('pages').icon;
      frame.shell.navigation.register({
        id: 'category-root',
        type: 'dropdown',
        label: 'Category root',
        icon,
        items: [
          {
            id: 'category-nested',
            type: 'dropdown',
            label: 'Nested category',
            icon,
            items: [
              {
                id: 'category-deep',
                type: 'dropdown',
                label: 'Deep category',
                icon,
                items: [
                  {
                    id: 'category-title',
                    type: 'title',
                    label: 'Category title',
                  },
                  {
                    id: 'category-action',
                    type: 'action',
                    label: 'Active action',
                    active: false,
                    run: () => window.headerMenusFixture.calls.value++,
                  },
                  {id: 'category-divider', type: 'separator'},
                  {
                    id: 'category-link',
                    type: 'link',
                    label: 'Active link',
                    href: '#chosen',
                    active: true,
                  },
                ],
              },
            ],
          },
        ],
      });
      frame.shell.setNavigationPlacement('header');
    });
    await page.setViewportSize({width: 390, height: 950});
    const more = page.getByRole('button', {
      name: 'More application navigation',
      exact: true,
    });
    await more.waitFor();
    assert(
      await more.evaluate((element) =>
        element.classList.contains('menu-item-active')
      )
    );
    await more.click();
    for (const label of ['Category root', 'Nested category', 'Deep category']) {
      const row = page.getByRole('menuitem', {name: label, exact: true});
      await row.waitFor();
      assert.deepEqual(await row.evaluate(metrics), baseline);
      assert(
        await row.evaluate((element) =>
          element.classList.contains('menu-item-active')
        )
      );
      assert(
        await row.evaluate((element) => {
          const popup = element.closest('.menu-dropdown');
          const style = getComputedStyle(popup);
          return (
            Math.abs(
              element.getBoundingClientRect().width -
                (popup.clientWidth -
                  parseFloat(style.paddingLeft) -
                  parseFloat(style.paddingRight))
            ) < 1
          );
        })
      );
      assert.equal(await row.locator('.menu-chevron').count(), 1);
      await row.focus();
      await page.keyboard.press('ArrowRight');
    }
    await page
      .getByRole('menuitem', {name: 'Active link', exact: true})
      .waitFor();
    const separator = page.locator('[data-menu-item="category-divider"]');
    assert.deepEqual(
      await separator.evaluate((element) => {
        const style = getComputedStyle(element);
        return [
          style.marginLeft,
          style.marginRight,
          style.marginTop,
          style.marginBottom,
        ];
      }),
      ['4px', '4px', '5px', '5px']
    );
    await page.evaluate(() => {
      const menu = window.headerMenusFixture.frame.shell.navigation;
      menu.setItemActive('category-link', false);
      menu.setItemActive('category-action', true);
    });
    assert(
      await page
        .getByRole('menuitem', {name: 'Category root', exact: true})
        .evaluate((element) => element.classList.contains('menu-item-active'))
    );
    await page.screenshot({
      path: '.ai-workspace/category-recursive-active.png',
    });
    await page
      .getByRole('menuitem', {name: 'Active action', exact: true})
      .click();
    assert.equal(
      await page.evaluate(() => window.headerMenusFixture.calls.value),
      1
    );
    await page.evaluate(() =>
      window.headerMenusFixture.frame.shell.navigation.setItemVisible(
        'category-action',
        false
      )
    );
    await page.waitForFunction(
      () =>
        !document
          .querySelector('.frame-shell-navigation .frame-menu-more')
          ?.classList.contains('menu-item-active')
    );
    await more.click();
    const root = page.getByRole('menuitem', {
      name: 'Category root',
      exact: true,
    });
    await root.hover();
    await page
      .getByRole('menuitem', {name: 'Nested category', exact: true})
      .waitFor();
    assert(
      await root.evaluate((element) => {
        const popup = element.closest('.menu-dropdown');
        return (
          getComputedStyle(element).backgroundColor ===
            getComputedStyle(popup)
              .getPropertyValue('--frame-menu-hover')
              .trim() || element.hasAttribute('data-highlighted')
        );
      })
    );
    await page.keyboard.press('Escape');
    assert.deepEqual(errors, []);
    for (const token of [
      '--frame-view-labeled-icon-size',
      '--frame-activity-labeled-icon-size',
    ]) {
      await page.setViewportSize({width: 1440, height: 950});
      await page.evaluate((token) => {
        const frame = window.headerMenusFixture.frame;
        frame.layout.zoom = 1.25;
        frame.shell.setNavigationPlacement('left');
        frame.theme.set({
          version: 1,
          id: 'category-sizing',
          name: 'Category sizing',
          appearance: 'dark',
          tokens: {[token]: '40px'},
        });
      }, token);
      const themed = await page
        .getByRole('button', {name: 'Category root', exact: true})
        .evaluate(metrics);
      assert.equal(themed.icon, '40px');
      await page.evaluate(() =>
        window.headerMenusFixture.frame.shell.setNavigationPlacement('header')
      );
      await page.setViewportSize({width: 390, height: 950});
      await more.click();
      const category = page.getByRole('menuitem', {
        name: 'Category root',
        exact: true,
      });
      assert.deepEqual(await category.evaluate(metrics), baseline);
      await page.keyboard.press('Escape');
      await page.evaluate(() =>
        window.headerMenusFixture.frame.theme.set({
          version: 1,
          id: 'category-default',
          name: 'Category default',
          appearance: 'dark',
          tokens: {},
        })
      );
    }
    await page.setViewportSize({width: 1440, height: 950});
    await page.evaluate(() => {
      const frame = window.headerMenusFixture.frame;
      frame.layout.zoom = 1;
      frame.shell.setNavigationPlacement('header');
      frame.shell.setNavigationDisplay('text');
    });
    await page
      .getByRole('button', {name: 'Category root', exact: true})
      .click();
    const textCategory = page.getByRole('menuitem', {
      name: 'Nested category',
      exact: true,
    });
    assert.equal(await textCategory.locator('.bar-icon-slot').count(), 0);
    assert.equal(await textCategory.innerText(), 'Nested category');
    await page.keyboard.press('Escape');
    assert.deepEqual(errors, []);
    console.log(
      'PASS recursive category geometry, full-row styling, active descendants, separators and pointer/keyboard traversal'
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
