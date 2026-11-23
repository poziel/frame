const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const {chooseLayout, openLayout} = require('./docs-layout-helpers.cjs');
const {revealHeaderControl} = require('./header-overflow-helpers.cjs');

(async () => {
  const browser = await chromium.launch({channel: 'chrome', headless: true});
  try {
    const page = await browser.newPage({viewport: {width: 1440, height: 950}});
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(process.env.FRAME_DOCS_URL || 'http://127.0.0.1:15904');
    await page.locator('header.frame-header').waitFor({timeout: 60000});
    const header = page.locator('header.frame-header');
    assert.equal(
      await header
        .getByRole('button', {name: 'Open example user menu', exact: true})
        .count(),
      0
    );
    await chooseLayout(page, 'shell-mode', 'web');
    const command = header.getByRole('button', {
      name: 'Open command center',
      exact: true,
    });
    const heights = [];
    for (const edge of ['header', 'left', 'right']) {
      await chooseLayout(page, 'shell-placement', edge);
      for (const collapsed of edge === 'header' ? [false] : [false, true]) {
        if (edge !== 'header')
          await chooseLayout(page, 'shellCollapsed', collapsed);
        const box = await header.boundingBox();
        heights.push(box.height);
        assert.equal(box.height, 44);
        const brand = header.getByRole('img', {name: 'Frame', exact: true});
        const brandBox = await brand.boundingBox();
        assert(brandBox.x >= box.x && brandBox.x + brandBox.width < box.x + 56);
        assert.equal(
          await brand.locator('svg[viewBox="0 0 600 600"]').count(),
          1
        );
        assert.equal(
          await header
            .getByRole('button', {name: 'Open example user menu', exact: true})
            .isVisible(),
          true
        );
        const control = await command.boundingBox();
        assert(
          Math.abs(control.y + control.height / 2 - box.y - box.height / 2) < 1
        );
        assert(
          Math.abs(control.x + control.width / 2 - box.x - box.width / 2) < 1
        );
        await command.click();
        const popup = page.locator('.palette-backdrop .palette');
        await popup.waitFor();
        await page.waitForFunction(() => {
          const root = document.querySelector('.frame-root');
          const popup = document.querySelector('.palette-backdrop .palette');
          const a = root.getBoundingClientRect(),
            b = popup.getBoundingClientRect();
          return Math.abs(a.x + a.width / 2 - b.x - b.width / 2) < 1;
        });
        const popupBox = await popup.boundingBox();
        assert(
          Math.abs(
            popupBox.x + popupBox.width / 2 - control.x - control.width / 2
          ) < 1
        );
        assert(popupBox.y >= box.y + box.height);
        await page.keyboard.press('Escape');
        await page.keyboard.press('Control+Alt+P');
        const customizer = page.getByRole('dialog', {
          name: 'Customize Layout',
          exact: true,
        });
        await customizer.waitFor();
        await page.waitForFunction(({x, width}) => {
          const box = document
            .querySelector('.palette[aria-label="Customize Layout"]')
            ?.getBoundingClientRect();
          return (
            box && Math.abs(box.x - x) < 1 && Math.abs(box.width - width) < 1
          );
        }, popupBox);
        await page.keyboard.press('Escape');
      }
    }
    assert.equal(new Set(heights).size, 1);
    await page.setViewportSize({width: 390, height: 844});
    await chooseLayout(page, 'shell-placement', 'left');
    await chooseLayout(page, 'shellCollapsed', false);
    await command.click();
    const popup = page.locator('.palette-backdrop .palette');
    await popup.waitFor();
    const popupBox = await popup.boundingBox();
    const bodyBox = await page
      .locator('.frame-root > .frame-middle > .frame-body')
      .boundingBox();
    assert(
      popupBox.x >= bodyBox.x &&
        popupBox.x + popupBox.width <= bodyBox.x + bodyBox.width + 1
    );
    await page.keyboard.press('Escape');
    const layout = await openLayout(page);
    const highlighted = () =>
      layout
        .locator('.command-result.active')
        .getAttribute('data-quick-menu-item');
    assert.equal(await highlighted(), 'shell-mode');
    await page.keyboard.press('ArrowDown');
    assert.notEqual(await highlighted(), 'shell-mode');
    const placement = layout.locator(
      '[data-quick-menu-item="shell-placement"]'
    );
    const previous = await placement.evaluate((row) => {
      let candidate = row.previousElementSibling;
      while (
        candidate &&
        (!candidate.matches('.command-result') ||
          candidate.getAttribute('aria-disabled') === 'true')
      ) {
        candidate = candidate.previousElementSibling;
      }
      return candidate?.getAttribute('data-quick-menu-item');
    });
    await placement.click();
    await page.keyboard.press('ArrowLeft');
    assert.equal(await highlighted(), 'shell-placement');
    await page.keyboard.press('ArrowUp');
    assert.equal(await highlighted(), previous);
    await page.keyboard.press('Escape');
    await chooseLayout(page, 'shell-mode', 'desktop');
    assert.equal(
      await header
        .getByRole('button', {name: 'Open example user menu', exact: true})
        .count(),
      0
    );
    await chooseLayout(page, 'shell-mode', 'web');
    const trailing = page.getByRole('group', {
      name: 'Trailing header menu',
      exact: true,
    });
    await (
      await revealHeaderControl(page, trailing, 'Open example user menu')
    ).waitFor();
    await page.keyboard.press('Escape');
    await page.setViewportSize({width: 1440, height: 950});
    await chooseLayout(page, 'commandCenterVisible', false);
    await command.waitFor({state: 'hidden'});
    await page.waitForFunction(
      () =>
        !document
          .querySelector('.frame-web-header')
          ?.classList.contains('frame-web-header-centered')
    );
    assert(
      await page
        .getByRole('group', {name: 'Trailing header menu', exact: true})
        .isVisible()
    );
    await chooseLayout(page, 'commandCenterVisible', true);
    await command.waitFor();
    for (const edge of ['header', 'left', 'right']) {
      await chooseLayout(page, 'shell-placement', edge);
      if (edge === 'header') await chooseLayout(page, 'shell-display', 'icons');
      else await chooseLayout(page, 'shellCollapsed', true);
      const guides = page
        .getByRole('navigation', {name: 'Documentation navigation'})
        .getByRole('button', {name: 'Guides', exact: true});
      const sizes = [];
      for (const density of ['compact', 'default', 'comfortable']) {
        await chooseLayout(page, `density:${density}`);
        const target = await guides.boundingBox();
        assert(
          Math.abs(target.width - target.height) < 1,
          `${edge} icons should be square`
        );
        sizes.push(target.width);
      }
      assert(
        sizes[0] < sizes[1] && sizes[1] < sizes[2],
        `${edge} density should resize icons`
      );
    }
    await chooseLayout(page, 'density:default');
    await page.keyboard.press('Control+Shift+P');
    await page.locator('.palette-input input').fill('change theme');
    const label = page.getByText('Change theme…', {exact: true});
    await label.waitFor();
    assert(
      await label.evaluate(
        (element) =>
          element.closest('.command-label').clientHeight >
          parseFloat(getComputedStyle(element).fontSize)
      )
    );
    await page.keyboard.press('Escape');
    assert.deepEqual(errors, []);
    console.log(
      'PASS web-only user menu, shared branding, consistent 44px header, equal gutters and Command Center alignment with narrow boundary clamping'
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
