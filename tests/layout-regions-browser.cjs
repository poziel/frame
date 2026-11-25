const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({channel: 'chrome', headless: true});
  try {
    const page = await browser.newPage({viewport: {width: 1280, height: 900}});
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(
      `${process.env.FRAME_TEST_URL || 'http://127.0.0.1:15903'}/tests/fixtures/unified-layout/`
    );
    const workspace = page.locator(
      '.frame-body > .frame-layout-region.frame-workspace'
    );
    await workspace.waitFor();
    assert.equal(await workspace.count(), 1);
    assert(
      await workspace.evaluate((el) =>
        el.classList.contains('fixture-workspace')
      )
    );
    assert.equal(await workspace.locator(':scope > main.workspace').count(), 1);
    assert.equal(await workspace.locator('.frame-workspace').count(), 0);
    assert.equal(
      await workspace.evaluate((el) =>
        el.classList.contains('frame-draggable')
      ),
      false
    );
    assert.equal(
      await page.locator('.frame-draggable:not([data-surface-kind])').count(),
      0
    );
    assert.equal(await page.locator('.frame-content-boundary').count(), 0);
    assert.deepEqual(
      await page.evaluate(() =>
        Array.from(document.querySelectorAll('[class]')).flatMap((el) =>
          Array.from(el.classList).filter((name) => name.startsWith('unified-'))
        )
      ),
      []
    );
    const input = page.getByLabel('workspace draft', {exact: true});
    await input.fill('Retain workspace draft');
    await page.evaluate(() => {
      const frame = window.unifiedFixture.frame;
      window.regionBefore = document.querySelector('.frame-workspace');
      window.workspaceBefore = document.querySelector(
        '.frame-workspace > main'
      );
      window.inputBefore = document.querySelector(
        'input[aria-label="workspace draft"]'
      );
      frame.placement.configure({
        regionClass: (region) => [`app-${region.kind}`, 'app-region'],
      });
    });
    await page.waitForFunction(() =>
      document
        .querySelector('.frame-workspace')
        ?.classList.contains('app-workspace')
    );
    assert(await workspace.evaluate((el) => el === window.regionBefore));
    assert.equal(
      await workspace.evaluate((el) =>
        el.classList.contains('fixture-workspace')
      ),
      false
    );
    await page.evaluate(() =>
      window.unifiedFixture.frame.features.disable('workspace')
    );
    await workspace.waitFor({state: 'detached'});
    assert.equal(await input.isVisible(), false);
    await page.evaluate(() =>
      window.unifiedFixture.frame.features.enable('workspace')
    );
    await workspace.waitFor();
    assert.equal(await input.inputValue(), 'Retain workspace draft');
    assert(
      await page.evaluate(
        () =>
          document.querySelector('.frame-workspace > main') ===
            window.workspaceBefore &&
          document.querySelector('input[aria-label="workspace draft"]') ===
            window.inputBefore &&
          window.unifiedFixture.mounts.workspace === 1
      )
    );
    const bodyBounds = await page.locator('.frame-body').boundingBox();
    const overlayBounds = await page.locator('.frame-overlays').boundingBox();
    for (const property of ['x', 'y', 'width', 'height']) {
      assert(Math.abs(bodyBounds[property] - overlayBounds[property]) < 1);
    }
    assert.deepEqual(errors, []);
    console.log(
      'PASS namespaced regions, direct workspace content, custom classes, retained state and body overlay bounds'
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
