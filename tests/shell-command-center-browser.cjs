const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({channel: 'chrome', headless: true});
  try {
    const page = await browser.newPage({viewport: {width: 1600, height: 950}});
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(
      `${process.env.FRAME_TEST_URL || 'http://127.0.0.1:15903'}/tests/fixtures/application-shell/`
    );
    const web = page.locator('[aria-label="Web application"] .frame-root');
    const desktop = page.locator(
      '[aria-label="Desktop application"] .frame-root'
    );
    await web.waitFor();
    await web.evaluate((element) => {
      element.style.width = '1200px';
      element.style.marginLeft = '80px';
    });
    await page.evaluate(() => {
      const {web} = window.shellsFixture;
      web.shell.setNavigationPlacement('left');
      web.openQuickInput();
    });
    const popup = page.locator('.palette-backdrop .palette');
    await popup.waitFor();
    const settle = () =>
      page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve))
          )
      );
    const assertPlacement = async (root, centered) => {
      await settle();
      const bounds = await page.locator('.palette-backdrop').boundingBox();
      const palette = await popup.boundingBox();
      const owner = await root.boundingBox();
      assert(
        palette.x >= bounds.x + 7 &&
          palette.x + palette.width <= bounds.x + bounds.width - 7,
        'Root quick input remains inside its body overlay boundary'
      );
      if (centered)
        assert(
          Math.abs(palette.x + palette.width / 2 - owner.x - owner.width / 2) <
            1,
          'The popup follows its own Frame center'
        );
      else
        assert(
          Math.abs(palette.x - bounds.x - 8) < 1 ||
            Math.abs(palette.x + palette.width - bounds.x - bounds.width + 8) <
              1,
          'Unavailable center positions clamp to the nearest body gutter'
        );
    };
    await assertPlacement(web, true);
    await page.evaluate(() => {
      window.shellsFixture.web.layout.zoom = 1.25;
    });
    await page.waitForFunction(
      () =>
        Math.abs(
          document
            .querySelector('.palette-backdrop .palette')
            .getBoundingClientRect().width - 750
        ) < 1
    );
    await assertPlacement(web, false);
    await page.evaluate(() =>
      window.shellsFixture.web.theme.set({
        version: 1,
        id: 'palette-width',
        name: 'Palette width',
        appearance: 'dark',
        tokens: {'--frame-palette-width': '400px'},
      })
    );
    await page.waitForFunction(
      () =>
        Math.abs(
          document
            .querySelector('.palette-backdrop .palette')
            .getBoundingClientRect().width - 500
        ) < 1
    );
    await assertPlacement(web, true);
    await page.evaluate(() => window.shellsFixture.web.theme.reset());
    await page.waitForFunction(
      () =>
        Math.abs(
          document
            .querySelector('.palette-backdrop .palette')
            .getBoundingClientRect().width - 750
        ) < 1
    );
    await assertPlacement(web, false);
    await web.evaluate((element) => {
      element.style.width = '1400px';
    });
    await assertPlacement(web, true);
    await page.evaluate(() => {
      window.shellsFixture.web.shell.setNavigationPlacement('right');
    });
    await assertPlacement(web, true);
    await page.keyboard.press('Escape');
    await desktop.evaluate((element) => {
      element.style.width = '900px';
      element.style.marginLeft = '280px';
    });
    await desktop.scrollIntoViewIfNeeded();
    await page.evaluate(() => {
      window.shellsFixture.desktop.openQuickInput();
    });
    await popup.waitFor();
    await assertPlacement(desktop, true);
    await page.keyboard.press('Escape');
    assert.deepEqual(errors, []);
    console.log(
      'PASS command center live zoom/width/resize clamping and independently offset Frame instances'
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
