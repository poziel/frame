const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');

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
    await mode.selectOption('web');
    const nav = page.getByRole('navigation', {
      name: 'Documentation navigation',
      exact: true,
    });
    const header = page.locator('header.frame-header');
    const command = header.getByRole('button', {
      name: 'Open command center',
      exact: true,
    });
    const user = header.getByRole('button', {
      name: 'Open example user menu',
      exact: true,
    });
    await command.click();
    await page.locator('.palette-backdrop').waitFor();
    await page.keyboard.press('Escape');
    await user.focus();
    await page.keyboard.press('Enter');
    const userMenu = page.getByRole('menu', {
      name: 'Example user menu',
      exact: true,
    });
    await userMenu.waitFor();
    assert.equal(
      await userMenu
        .getByRole('menuitem', {name: 'Settings', exact: true})
        .count(),
      1
    );
    await userMenu
      .getByRole('menuitem', {name: 'Profile', exact: true})
      .click();
    await userMenu.waitFor({state: 'hidden'});
    await page.getByText('Shell options', {exact: true}).click();
    const placement = page.getByRole('combobox', {
      name: 'Navigation placement',
      exact: true,
    });
    const collapsed = page.getByRole('checkbox', {
      name: 'Collapsed navigation',
      exact: true,
    });
    for (const width of [1440, 390]) {
      await page.setViewportSize({width, height: 950});
      for (const edge of ['left', 'right']) {
        await placement.selectOption(edge);
        for (const compact of [false, true]) {
          await collapsed.setChecked(compact);
          const navBox = await nav.boundingBox();
          if (compact) {
            const ink = await nav
              .getByRole('button', {name: 'Expand navigation', exact: true})
              .evaluate((button) => {
                const path = button.querySelector('svg path');
                const rect = path.getBBox();
                const matrix = path.getScreenCTM();
                const a = new DOMPoint(rect.x, rect.y).matrixTransform(matrix);
                const b = new DOMPoint(
                  rect.x + rect.width,
                  rect.y + rect.height
                ).matrixTransform(matrix);
                return (a.x + b.x) / 2;
              });
            assert(
              Math.abs(ink - navBox.x - navBox.width / 2) < 0.6,
              'Chevron ink is centered in the collapsed rail'
            );
          } else {
            const gap = await nav
              .getByRole('button', {name: 'Guides', exact: true})
              .evaluate((button) => {
                const icon = button
                  .querySelector('.bar-icon-slot')
                  .getBoundingClientRect();
                const label = button
                  .querySelector('.bar-item-label')
                  .getBoundingClientRect();
                return label.x - icon.right;
              });
            assert(gap >= 7, 'Root menu icons and labels have breathing room');
          }
          await nav
            .getByRole('button', {name: 'Components', exact: true})
            .click();
          const popup = page.locator('.menu-dropdown:visible');
          await popup.waitFor();
          const box = await popup.boundingBox();
          assert.equal(
            await popup.getAttribute('data-side'),
            edge === 'left' ? 'right' : 'left'
          );
          assert(
            edge === 'left'
              ? box.x >= navBox.x + navBox.width
              : box.x + box.width <= navBox.x,
            'Side popups remain outside the entire navigation rail'
          );
          assert.equal(
            await popup.evaluate(
              (element) => getComputedStyle(element).scrollbarWidth
            ),
            'none'
          );
          await popup.hover();
          const track = popup.locator('.frame-overlay-scrollbar.y');
          await track.waitFor();
          if (width === 1440 && edge === 'left' && !compact) {
            const before = await popup.evaluate((element) => element.scrollTop);
            const bar = await track.boundingBox();
            await page.mouse.move(bar.x + bar.width / 2, bar.y + 20);
            await page.mouse.down();
            await page.mouse.move(
              bar.x + bar.width / 2,
              bar.y + bar.height / 2,
              {steps: 5}
            );
            await page.mouse.up();
            assert(
              (await popup.evaluate((element) => element.scrollTop)) > before,
              'Frame scrollbar drags the long menu'
            );
            assert.equal(await popup.isVisible(), true);
          }
          await page.keyboard.press('Escape');
          await popup.waitFor({state: 'hidden'});
          const commandBox = await command.boundingBox();
          const headerBox = await header.boundingBox();
          assert(
            Math.abs(
              commandBox.x +
                commandBox.width / 2 -
                headerBox.x -
                headerBox.width / 2
            ) < 1
          );
          assert.equal(await user.isVisible(), true);
        }
      }
      await placement.selectOption('header');
      const trigger = nav.getByRole('button', {name: 'Guides', exact: true});
      await trigger.click();
      const popup = page.locator('.menu-dropdown:visible');
      await popup.waitFor();
      assert.equal(await popup.getAttribute('data-side'), 'bottom');
      const triggerBox = await trigger.boundingBox();
      assert((await popup.boundingBox()).y >= triggerBox.y + triggerBox.height);
      await page.keyboard.press('Escape');
    }
    assert.deepEqual(errors, []);
    console.log(
      'PASS side-edge popups, Frame scrollbar drag, optical toggle centering, root gap and admin header command/user controls'
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
