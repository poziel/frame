const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({channel: 'chrome', headless: true});
  try {
    const page = await browser.newPage({viewport: {width: 1280, height: 900}}),
      errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(
      `${process.env.FRAME_TEST_URL || 'http://127.0.0.1:15903'}/tests/fixtures/shell-menu/`
    );
    const metrics = (element) => {
      const s = getComputedStyle(element);
      return [
        s.minHeight,
        s.fontSize,
        s.padding,
        s.gap,
        s.gridTemplateColumns.split(' ')[0],
        s.gridTemplateColumns.split(' ').at(-1),
        getComputedStyle(element.querySelector('.menu-check')).width,
      ];
    };
    let baseline;
    for (const family of ['dropdown', 'context', 'menubar']) {
      const trigger =
        family === 'menubar'
          ? page
              .getByRole('menubar', {name: 'Reusable menubar 0', exact: true})
              .getByRole('menuitem', {name: 'File', exact: true})
          : page.getByRole('button', {
              name: family === 'dropdown' ? 'Dropdown 0' : 'Context 0',
              exact: true,
            });
      if (family === 'context') await trigger.click({button: 'right'});
      else await trigger.click();
      const menu = page.getByRole('menu', {
        name: family === 'menubar' ? 'File' : `Reusable ${family} 0`,
        exact: true,
      });
      await menu.waitFor();
      assert(
        await menu.evaluate((element) =>
          element.classList.contains('frame-menu-popup')
        )
      );
      const alpha = menu.getByRole('menuitem', {name: 'Alpha', exact: false});
      const actual = await alpha.evaluate(metrics);
      if (!baseline) baseline = actual;
      else assert.deepEqual(actual, baseline);
      assert.equal(await alpha.locator('.menu-popup-icon').count(), 1);
      assert.equal(
        await menu
          .getByRole('menuitem', {name: 'Zulu', exact: true})
          .locator('.menu-check')
          .count(),
        1
      );
      assert(
        await menu
          .getByRole('menuitem', {name: 'Blocked', exact: true})
          .evaluate((e) => e.getAttribute('data-disabled') !== null)
      );
      const options = menu.getByRole('menuitem', {
        name: 'Options',
        exact: true,
      });
      assert.deepEqual(await options.evaluate(metrics), baseline);
      await options.focus();
      await page.keyboard.press('ArrowRight');
      const sub = page.getByRole('menu', {name: 'Options', exact: true});
      await sub.waitFor();
      const advanced = sub.getByRole('menuitem', {
        name: 'Advanced',
        exact: true,
      });
      assert.deepEqual(await advanced.evaluate(metrics), baseline);
      await advanced.hover();
      const deep = page.getByRole('menuitem', {
        name: 'Deep action',
        exact: true,
      });
      await deep.waitFor();
      const target = await deep.boundingBox();
      await page.mouse.move(
        target.x + target.width / 2,
        target.y + target.height / 2,
        {steps: 20}
      );
      await deep.click();
      if (family !== 'menubar')
        assert.equal(
          await page.locator('#selected').textContent(),
          'deep-child'
        );
      await page.keyboard.press('Escape');
    }
    await page.getByRole('button', {name: 'Dropdown 1', exact: true}).click();
    const second = page.getByRole('menu', {
      name: 'Reusable dropdown 1',
      exact: true,
    });
    await second.waitFor();
    await page.keyboard.press('z');
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('#selected').textContent(), 'zulu');
    assert.equal(
      await page.evaluate(() => document.activeElement?.textContent?.trim()),
      'Dropdown 1'
    );
    assert.deepEqual(errors, []);
    console.log(
      'PASS shared dropdown/context/menubar popup surfaces, uniform rows, icon columns, nested mouse/keyboard, typeahead and focus return'
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
