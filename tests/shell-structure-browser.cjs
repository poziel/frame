const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({channel: 'chrome', headless: true});
  try {
    const page = await browser.newPage({viewport: {width: 1280, height: 900}});
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(
      `${process.env.FRAME_TEST_URL || 'http://127.0.0.1:15903'}/tests/fixtures/application-shell/`
    );
    await page.locator('.frame-navigation').waitFor();
    const web = page.locator('[aria-label="Web application"] .frame-root');
    const desktop = page.locator(
      '[aria-label="Desktop application"] .frame-root'
    );
    assert.equal(await desktop.locator('nav').count(), 0);
    assert.equal(await desktop.locator('.frame-shell-menu').count(), 0);
    assert.equal(
      await page
        .locator('.frame-middle, .frame-header-parking, .frame-side-navigation')
        .count(),
      0
    );
    for (const root of [web, desktop]) {
      assert.equal(
        await root.locator(':scope > header.frame-header').count(),
        1
      );
      assert.equal(await root.locator(':scope > .frame-body').count(), 1);
      assert.equal(
        await root.locator(':scope > footer.frame-footer').count(),
        1
      );
    }
    await page.evaluate(() => {
      window.retainedNavigation = document.querySelector('.frame-navigation');
    });
    for (const zoom of [0.8, 1, 1.5]) {
      for (const placement of ['left', 'right', 'header', 'left']) {
        await page.evaluate(
          ({placement, zoom}) => {
            const frame = window.shellsFixture.web;
            frame.layout.zoom = zoom;
            frame.shell.setHeaderVisible(true);
            frame.shell.setNavigationPlacement(placement);
            frame.status.setBarVisible(true);
          },
          {placement, zoom}
        );
        await page.evaluate(
          () =>
            new Promise((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(resolve))
            )
        );
        assert(
          await web
            .locator('.frame-navigation')
            .evaluate((nav) => nav === window.retainedNavigation)
        );
        const bounds = await web.boundingBox();
        const header = await web.locator('header.frame-header').boundingBox();
        const footer = await web.locator('footer.frame-footer').boundingBox();
        const body = await web.locator('.frame-body').boundingBox();
        const nav = await web.locator('.frame-navigation').boundingBox();
        assert(Math.abs(header.width - bounds.width) < 1);
        assert(Math.abs(footer.width - bounds.width) < 1);
        if (placement === 'header') {
          assert.equal(
            await web.locator(':scope > nav.frame-navigation').count(),
            0
          );
          assert.equal(
            await web.locator('header nav.frame-navigation').count(),
            1
          );
          assert(Math.abs(body.width - bounds.width) < 1);
        } else {
          assert.equal(
            await web.locator(':scope > nav.frame-navigation').count(),
            1
          );
          assert(Math.abs(nav.y - body.y) < 1);
          assert(Math.abs(nav.height - body.height) < 1);
          assert(nav.width <= bounds.width * 0.4 + 1);
          const margin = await web
            .locator('.frame-navigation')
            .evaluate((el) => {
              const style = getComputedStyle(el);
              return (
                parseFloat(style.marginLeft) + parseFloat(style.marginRight)
              );
            });
          assert(
            Math.abs(nav.width + margin * zoom + body.width - bounds.width) < 1
          );
          if (placement === 'left') assert(nav.x + nav.width <= body.x + 1);
          else assert(body.x + body.width <= nav.x + 1);
          await page.evaluate(() =>
            window.shellsFixture.web.shell.setHeaderVisible(false)
          );
          assert(
            (await web
              .locator('header.frame-header')
              .getAttribute('hidden')) !== null
          );
          assert.equal(
            await web
              .locator('header.frame-header')
              .evaluate((el) => el.style.display),
            ''
          );
          assert.equal(
            await web.locator('header.frame-header').isVisible(),
            false
          );
        }
      }
    }
    const helpers = await page.evaluate(() => {
      const results = [];
      for (const [property, expected, names] of [
        [
          'userSelect',
          'none',
          [
            'unselectable',
            '-unselectable',
            'frame-unselectable',
            '[unselectable]',
            '[frame-unselectable]',
          ],
        ],
        [
          'display',
          'none',
          ['hidden', '-hidden', 'frame-hidden', '[hidden]', '[frame-hidden]'],
        ],
        [
          'visibility',
          'hidden',
          [
            'invisible',
            '-invisible',
            'frame-invisible',
            '[invisible]',
            '[frame-invisible]',
          ],
        ],
        [
          'opacity',
          '0',
          [
            'transparent',
            '-transparent',
            'frame-transparent',
            '[transparent]',
            '[frame-transparent]',
          ],
        ],
      ]) {
        for (const name of names) {
          const element = document.createElement('div');
          element.className = 'frame-root';
          if (name.startsWith('[')) element.setAttribute(name.slice(1, -1), '');
          else element.classList.add(name);
          document.body.append(element);
          results.push([name, getComputedStyle(element)[property], expected]);
          element.remove();
        }
      }
      return results;
    });
    for (const [name, actual, expected] of helpers)
      assert.equal(actual, expected, name);
    assert.deepEqual(errors, []);
    console.log(
      'PASS fixed shell DOM, root grid, retained navigation, zoom and visibility helpers'
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
