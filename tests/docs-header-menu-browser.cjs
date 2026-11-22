const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const {chooseLayout} = require('./docs-layout-helpers.cjs');
const {revealHeaderControl} = require('./header-overflow-helpers.cjs');

(async () => {
  const browser = await chromium.launch({channel: 'chrome', headless: true});
  try {
    const page = await browser.newPage({viewport: {width: 1440, height: 950}});
    const errors = [];
    let portraitRequests = 0;
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('https://i.pravatar.cc/**', (route) => {
      portraitRequests++;
      return route.abort();
    });
    await page.goto(process.env.FRAME_DOCS_URL || 'http://127.0.0.1:15904');
    await page.locator('header.frame-header').waitFor({timeout: 60000});
    const desktopMenus = page.getByRole('menubar', {
      name: 'Application menus',
      exact: true,
    });
    await desktopMenus
      .getByRole('menuitem', {name: 'View', exact: true})
      .click();
    const desktopCategory = page.getByRole('menuitem', {
      name: 'Examples',
      exact: true,
    });
    await desktopCategory.focus();
    await page.keyboard.press('ArrowRight');
    await page.getByRole('menu', {name: 'Examples', exact: true}).waitFor();
    await page.screenshot({path: '.ai-workspace/docs-desktop-menu-popup.png'});
    await page.keyboard.press('Escape');
    assert.equal(
      await page
        .getByRole('button', {name: 'Open example user menu', exact: true})
        .count(),
      0
    );
    await chooseLayout(page, 'shell-mode', 'web');
    const trailing = page.getByRole('group', {
      name: 'Trailing header menu',
      exact: true,
    });
    const portrait = page.getByRole('img', {
      name: 'Demo account portrait',
      exact: true,
    });
    await portrait.waitFor();
    await page.waitForFunction(
      () =>
        document.querySelector('img[alt="Demo account portrait"]')
          ?.naturalWidth > 0
    );
    assert(
      (await portrait.getAttribute('src')).endsWith('/demo/profile-avatar.jpg')
    );
    const rowMetrics = (element) => {
      const style = getComputedStyle(element),
        label = element.querySelector('.menu-label'),
        column = element.querySelector('.menu-check');
      return {
        height: style.minHeight,
        font: style.fontSize,
        gap: style.gap,
        padding: style.padding,
        column: getComputedStyle(column).width,
        labelOffset: Math.round(
          label.getBoundingClientRect().x - element.getBoundingClientRect().x
        ),
      };
    };
    await trailing
      .getByRole('button', {name: 'Open example user menu', exact: true})
      .click();
    const profile = page.getByRole('menuitem', {name: 'Profile', exact: true});
    const popupBaseline = await profile.evaluate(rowMetrics);
    const surfaceMetrics = (element) => {
      const style = getComputedStyle(element.closest('.frame-menu-popup'));
      return [
        style.backgroundColor,
        style.borderColor,
        style.borderRadius,
        style.padding,
        style.boxShadow,
      ];
    };
    const surfaceBaseline = await profile.evaluate(surfaceMetrics);
    await page.keyboard.press('Escape');
    await trailing.getByRole('button', {name: 'Create', exact: true}).click();
    const workspace = trailing.getByRole('button', {
      name: 'Workspace',
      exact: true,
    });
    await workspace.click();
    await page
      .getByRole('menuitem', {name: 'Customize Layout', exact: true})
      .click();
    const settings = page.getByRole('dialog', {
      name: 'Customize Layout',
      exact: true,
    });
    await settings.waitFor();
    await page.keyboard.press('Escape');
    await settings.waitFor({state: 'hidden'});
    await workspace.click();
    const team = page.getByRole('menuitem', {name: 'Team', exact: true});
    await team.waitFor();
    for (const item of [
      team,
      page.getByRole('menuitem', {name: 'New project (demo)', exact: true}),
      page.getByRole('menuitem', {name: 'Getting Started', exact: true}),
    ]) {
      assert.deepEqual(await item.evaluate(rowMetrics), popupBaseline);
      assert.deepEqual(await item.evaluate(surfaceMetrics), surfaceBaseline);
    }
    assert.equal(await team.locator('.menu-check .menu-popup-icon').count(), 1);
    assert.equal(await team.locator('.menu-chevron').count(), 1);
    assert.equal(
      await team.evaluate((element) => getComputedStyle(element).gap),
      '6px'
    );
    const workspaceSeparator = page.locator(
      '[data-menu-item="docs.workspace.separator"]'
    );
    assert.deepEqual(
      await workspaceSeparator.evaluate((element) => {
        const style = getComputedStyle(element);
        return [style.marginLeft, style.marginRight];
      }),
      ['4px', '4px']
    );
    await team.focus();
    await page.keyboard.press('ArrowRight');
    await page
      .getByRole('menuitem', {name: 'Invite member (demo)', exact: true})
      .waitFor();
    await page.screenshot({path: '.ai-workspace/docs-workspace-category.png'});
    await page
      .getByRole('menuitem', {name: 'Invite member (demo)', exact: true})
      .click();
    await trailing
      .getByRole('button', {name: 'Open example user menu', exact: true})
      .click();
    await page.getByRole('menuitem', {name: 'Profile', exact: true}).waitFor();
    await page.keyboard.press('Escape');
    await page.screenshot({
      path: '.ai-workspace/docs-header-examples-wide.png',
    });
    for (const placement of ['header', 'left', 'right']) {
      await chooseLayout(page, 'shell-placement', placement);
      await page.setViewportSize({width: 390, height: 850});
      await page.waitForTimeout(150);
      await (
        await revealHeaderControl(page, trailing, 'Open example user menu')
      ).click();
      await page
        .getByRole('menuitem', {name: 'Settings', exact: true})
        .waitFor();
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
      const geometry = await page
        .locator('.frame-web-header')
        .evaluate((element) => [element.clientWidth, element.scrollWidth]);
      assert(geometry[1] <= geometry[0] + 1);
    }
    await page.screenshot({
      path: '.ai-workspace/docs-header-examples-narrow.png',
    });
    await chooseLayout(page, 'shell-mode', 'desktop');
    assert.equal(await portrait.isVisible(), false);
    await chooseLayout(page, 'shell-mode', 'web');
    await page.waitForTimeout(150);
    await (
      await revealHeaderControl(page, trailing, 'Open example user menu')
    ).click();
    await portrait.waitFor();
    assert.equal(
      portraitRequests,
      1,
      'Root custom component is retained through overflow, placement and shell changes'
    );
    assert.deepEqual(errors, []);
    console.log(
      'PASS Docs header action/link/group/custom examples, portrait fallback and retained account instance'
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
