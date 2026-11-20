const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const {revealHeaderControl} = require('./header-overflow-helpers.cjs');

(async () => {
  const browser = await chromium.launch({channel: 'chrome', headless: true});
  try {
    const page = await browser.newPage({viewport: {width: 1440, height: 950}});
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(process.env.FRAME_DOCS_URL || 'http://127.0.0.1:15904');
    const mode = page.getByRole('combobox', {
      name: 'Application shell',
      exact: true,
    });
    await mode.waitFor({timeout: 60000});
    const header = page.locator('header.frame-header');
    assert.equal(
      await header
        .getByRole('button', {name: 'Open example user menu', exact: true})
        .count(),
      0
    );
    await mode.selectOption('web');
    await page.getByText('Shell options', {exact: true}).click();
    const placement = page.getByRole('combobox', {
      name: 'Navigation placement',
      exact: true,
    });
    const command = header.getByRole('button', {
      name: 'Open command center',
      exact: true,
    });
    const heights = [];
    for (const edge of ['header', 'left', 'right']) {
      await placement.selectOption(edge);
      for (const collapsed of edge === 'header' ? [false] : [false, true]) {
        if (edge !== 'header')
          await page
            .getByRole('checkbox', {name: 'Collapsed navigation', exact: true})
            .setChecked(collapsed);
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
      }
    }
    assert.equal(new Set(heights).size, 1);
    await page.setViewportSize({width: 390, height: 844});
    await placement.selectOption('left');
    await page
      .getByRole('checkbox', {name: 'Collapsed navigation', exact: true})
      .uncheck();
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
    await mode.selectOption('desktop');
    assert.equal(
      await header
        .getByRole('button', {name: 'Open example user menu', exact: true})
        .count(),
      0
    );
    await mode.selectOption('web');
    const trailing = page.getByRole('group', {
      name: 'Trailing header menu',
      exact: true,
    });
    await (
      await revealHeaderControl(page, trailing, 'Open example user menu')
    ).waitFor();
    await page.keyboard.press('Escape');
    await page.setViewportSize({width: 1440, height: 950});
    const centerToggle = page.getByRole('checkbox', {
      name: 'Command Center',
      exact: true,
    });
    await centerToggle.setChecked(false);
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
    await centerToggle.setChecked(true);
    await command.waitFor();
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
