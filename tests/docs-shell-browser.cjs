const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const {openLayout, chooseLayout} = require('./docs-layout-helpers.cjs');
const {revealHeaderControl} = require('./header-overflow-helpers.cjs');

(async () => {
  const browser = await chromium.launch({channel: 'chrome', headless: true});
  try {
    const page = await browser.newPage({viewport: {width: 1440, height: 950}});
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(process.env.FRAME_DOCS_URL || 'http://127.0.0.1:15904');
    const nav = page.getByRole('navigation', {
      name: 'Documentation navigation',
      exact: true,
    });
    await page.locator('header.frame-header').waitFor({timeout: 60000});
    const layout = await openLayout(page);
    assert.equal(
      await page.getByRole('region', {name: 'Shell demonstration'}).count(),
      0
    );
    assert.equal(
      await layout
        .locator('[data-quick-menu-item="shellHeaderVisible"]')
        .getAttribute('aria-disabled'),
      'true'
    );
    for (const id of ['shell-placement', 'shell-display']) {
      assert.equal(
        await layout
          .locator(`[data-quick-menu-item="${id}"]`)
          .getAttribute('aria-disabled'),
        'true'
      );
    }
    assert(
      await layout
        .locator(
          '[data-quick-menu-item="shellHeaderVisible"] + [data-quick-menu-item="statusBarVisible"]'
        )
        .count()
    );
    await page.keyboard.press('Escape');
    await page
      .locator('.frame-footer')
      .getByRole('button', {name: 'Manage', exact: true})
      .click();
    const manageLayout = page.getByRole('menuitem', {name: /Customize layout/});
    assert.equal(await manageLayout.locator('kbd').count(), 0);
    await manageLayout.click();
    await layout.waitFor();
    await page.keyboard.press('Escape');
    assert.equal(
      await page
        .locator('header.frame-header')
        .getByText('Frame Docs', {exact: true})
        .count(),
      0
    );
    assert.equal(
      await page
        .locator('header.frame-header')
        .getByRole('button', {name: 'Notifications', exact: true})
        .count(),
      0
    );
    const filter = page.getByRole('searchbox', {
      name: 'Filter guides',
      exact: true,
    });
    await filter.fill('Frame');
    await page.evaluate(() => {
      window.docsRetainedFilter = document.querySelector(
        'input[aria-label="Filter guides"]'
      );
      window.docsRetainedArticle = document.querySelector('.frame-guide-page');
    });
    for (let round = 0; round < 3; round++) {
      await chooseLayout(page, 'shell-mode', 'web');
      await nav.waitFor();
      assert.equal(await filter.isVisible(), false);
      assert.equal(
        await page
          .locator('[data-frame-panel-id="docs.navigation"]:visible')
          .count(),
        0
      );
      await chooseLayout(page, 'shell-mode', 'desktop');
      await page.waitForFunction(
        () => document.querySelector('.frame-root')?.dataset.shell === 'desktop'
      );
      assert.equal(await filter.isVisible(), true);
    }
    assert.equal(await filter.inputValue(), 'Frame');
    assert.equal(
      await page.evaluate(
        () =>
          window.docsRetainedFilter ===
            document.querySelector('input[aria-label="Filter guides"]') &&
          window.docsRetainedArticle ===
            document.querySelector('.frame-guide-page')
      ),
      true
    );
    await chooseLayout(page, 'shell-mode', 'web');
    const guides = nav.getByRole('button', {name: 'Guides', exact: true});
    const rootItems = nav.locator(
      '.frame-shell-navigation-items > [data-menu-item]:not([data-menu-item^="frame-menu-slot-"])'
    );
    const inlineCount = await rootItems.count();
    assert(inlineCount > 0 && inlineCount <= 5);
    if (inlineCount < 5) {
      const more = nav.getByRole('button', {
        name: 'More documentation navigation',
        exact: true,
      });
      await more.click();
      assert.equal(
        inlineCount +
          (await page
            .locator(
              '.menu-dropdown:visible > [data-menu-item]:not([data-menu-item^="frame-menu-slot-"])'
            )
            .count()),
        5
      );
      await page.keyboard.press('Escape');
    }
    for (const item of await rootItems.all()) {
      assert.equal(await item.locator('.bar-icon-slot svg').count(), 1);
      assert((await item.innerText()).trim().length > 0);
    }
    await guides.focus();
    await page.keyboard.press('Enter');
    await page.getByRole('menu').waitFor();
    const gettingStarted = page.getByRole('menuitem', {
      name: 'Getting Started',
      exact: true,
    });
    await gettingStarted.focus();
    await page.keyboard.press('Enter');
    await page.waitForURL('**/#/guide/getting-started');
    await page.goBack();
    await page
      .getByRole('heading', {name: 'What is Frame?', exact: true})
      .waitFor();
    await page.goForward();
    await page.waitForURL('**/#/guide/getting-started');
    await guides.click();
    assert.equal(
      await page
        .getByRole('menuitem', {name: 'Getting Started', exact: true})
        .getAttribute('aria-current'),
      'page'
    );
    await page.keyboard.press('Escape');
    for (const edge of ['left', 'right']) {
      await chooseLayout(page, 'shell-placement', edge);
      const expandedToggle = await nav
        .getByRole('button', {name: 'Collapse navigation', exact: true})
        .boundingBox();
      const expandedNavigation = await nav.boundingBox();
      assert(
        Math.abs(
          expandedNavigation.x +
            expandedNavigation.width -
            expandedToggle.x -
            expandedToggle.width
        ) <= 8
      );
      assert(
        Math.abs(
          expandedNavigation.y +
            expandedNavigation.height -
            expandedToggle.y -
            expandedToggle.height
        ) <= 8
      );
      if (edge === 'left') {
        await chooseLayout(page, 'shellHeaderVisible', false);
      } else {
        const options = await openLayout(page);
        assert.equal(
          await options
            .locator('[data-quick-menu-item="shellHeaderVisible"]')
            .getAttribute('aria-disabled'),
          'true'
        );
        await page.keyboard.press('Escape');
        assert(await page.locator('header.frame-header').isVisible());
      }
      await chooseLayout(page, 'statusBarVisible', true);
      await chooseLayout(page, 'shellCollapsed', true);
      for (const item of await rootItems.all()) {
        assert.equal(await item.locator('.bar-icon-slot svg').count(), 1);
        const itemBox = await item.boundingBox();
        assert(Math.abs(itemBox.width - itemBox.height) < 1);
        assert.equal((await item.innerText()).trim(), '');
        assert((await item.getAttribute('aria-label')).length > 0);
      }
      const collapsedToggle = await nav
        .getByRole('button', {name: 'Expand navigation', exact: true})
        .boundingBox();
      const collapsedNavigation = await nav.boundingBox();
      assert(Math.abs(collapsedToggle.width - collapsedToggle.height) < 1);
      assert(
        Math.abs(
          collapsedNavigation.x +
            collapsedNavigation.width / 2 -
            collapsedToggle.x -
            collapsedToggle.width / 2
        ) < 1
      );
      assert(
        Math.abs(
          collapsedNavigation.y +
            collapsedNavigation.height -
            collapsedToggle.y -
            collapsedToggle.height
        ) <= 8
      );
      await page.setViewportSize({width: 390, height: 844});
      await guides.click();
      await page
        .getByRole('menuitem', {name: 'Application shells', exact: true})
        .click();
      await page
        .getByRole('heading', {
          name: 'Desktop and web application shells',
          exact: true,
        })
        .waitFor();
      assert.equal(
        await nav.evaluate(
          (element) => element.closest('.frame-body') === null
        ),
        true
      );
      await chooseLayout(page, 'statusBarVisible', false);
      await page.setViewportSize({width: 1440, height: 950});
      await chooseLayout(page, 'shellCollapsed', false);
    }
    await chooseLayout(page, 'shell-placement', 'header');
    for (const value of ['icons', 'text', 'both']) {
      await chooseLayout(page, 'shell-display', value);
      for (const item of await rootItems.all()) {
        assert.equal(
          await item.locator('.bar-icon-slot svg').count(),
          value === 'text' ? 0 : 1
        );
        assert.equal(
          (await item.innerText()).trim().length > 0,
          value !== 'icons'
        );
      }
    }
    assert.equal(await page.locator('header.frame-header').isVisible(), true);
    assert.equal(
      await page
        .locator('header.frame-header')
        .getByText('Frame Docs', {exact: true})
        .count(),
      0
    );
    assert.equal(
      await page
        .locator('header.frame-header')
        .getByRole('button', {name: 'Notifications', exact: true})
        .count(),
      0
    );
    await openLayout(page);
    assert.equal(
      await page
        .locator('[data-quick-menu-item="shellHeaderVisible"]')
        .getAttribute('aria-disabled'),
      'true'
    );
    await page.keyboard.press('Escape');
    await guides.click();
    await page
      .getByRole('menuitem', {name: 'What Is Frame?', exact: true})
      .click();
    await page.waitForURL('**/#/guide/overview');
    await page.goBack();
    await page
      .getByRole('heading', {
        name: 'Desktop and web application shells',
        exact: true,
      })
      .waitFor();
    for (const [path, group, label] of [
      ['guides/getting-started.md', 'Guides', 'Getting Started'],
      ['reference/api/MenuItem.md', 'API', 'MenuItem'],
    ]) {
      await page.evaluate((path) => {
        location.hash = `#/docs/${encodeURIComponent(path)}`;
      }, path);
      const trigger = await revealHeaderControl(page, nav, group);
      await trigger.click();
      await page.waitForFunction(
        (label) =>
          Array.from(
            document.querySelectorAll('[role="menuitem"][aria-current="page"]')
          ).some((item) => item.getAttribute('aria-label') === label),
        label
      );
      await page.keyboard.press('Escape');
    }
    await chooseLayout(page, 'shell-mode', 'desktop');
    assert.equal(await filter.inputValue(), 'Frame');
    assert.equal(await nav.count(), 0);
    assert.deepEqual(errors, []);
    console.log(
      'PASS Docs shell selector, retained page/catalog state, keyboard destinations, active route, side/header regions, narrow collapse, history and desktop'
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
