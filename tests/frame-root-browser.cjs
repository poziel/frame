const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({channel: 'chrome', headless: true});
  try {
    const page = await browser.newPage({viewport: {width: 1440, height: 900}});
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(
      `${process.env.FRAME_TEST_URL || 'http://127.0.0.1:15903'}/tests/fixtures/appearance/`
    );
    await page
      .getByRole('textbox', {name: 'Workspace draft'})
      .first()
      .waitFor();
    assert(
      await page.evaluate(async () => {
        const core = await import('/packages/core/src/index.ts');
        return !!core.FrameRoot && !core.FrameShell;
      }),
      'Core should export FrameRoot under the approved name'
    );
    const roots = page.locator('.frame-root');
    assert.equal(await roots.count(), 2);
    assert.equal(
      await page
        .locator(
          '.frame-viewport, .workbench, .unified-frame-shell, .unified-layout'
        )
        .count(),
      0
    );
    for (const root of await roots.all()) {
      assert.equal(await root.locator(':scope > .frame-header').count(), 1);
      assert.equal(
        await root.locator(':scope > .frame-middle > .frame-body').count(),
        1
      );
      assert.equal(await root.locator(':scope > .frame-footer').count(), 1);
      assert.equal(await root.locator(':scope > .frame-skip-link').count(), 1);
      const link = root.locator(':scope > .frame-skip-link');
      assert.notEqual(
        await link.evaluate((element) => getComputedStyle(element).clipPath),
        'none'
      );
      const bounds = await root.boundingBox();
      await link.focus();
      assert.equal(
        await link.evaluate((element) => getComputedStyle(element).clipPath),
        'none'
      );
      const linkBounds = await link.boundingBox();
      assert(linkBounds.x >= bounds.x && linkBounds.y >= bounds.y);
      await link.press('Enter');
      assert(
        await root
          .getByRole('main', {name: 'Workspace', exact: true})
          .evaluate((element) => element === document.activeElement)
      );
    }
    const targets = await roots
      .locator(':scope > .frame-skip-link')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href')));
    assert.equal(
      new Set(targets).size,
      2,
      'Skip links must target their own instance'
    );
    const left = roots.nth(0),
      right = roots.nth(1);
    const base = await left.boundingBox();
    const other = await right.boundingBox();
    for (const zoom of [0.8, 1, 1.25, 1.5]) {
      await page.evaluate(
        (zoom) => (window.appearanceFixture.left.layout.zoom = zoom),
        zoom
      );
      await page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve))
          )
      );
      const box = await left.boundingBox();
      const sibling = await right.boundingBox();
      assert(
        Math.abs(box.width - base.width) < 1 &&
          Math.abs(box.height - base.height) < 1,
        'Zoom must preserve host allocation'
      );
      assert(
        Math.abs(sibling.width - other.width) < 1 &&
          Math.abs(sibling.x - other.x) < 1
      );
      const header = await left.locator(':scope > .frame-header').boundingBox();
      assert(Math.abs(header.height - 34 * zoom) < 1);
    }
    assert.deepEqual(errors, []);
    console.log(
      'FrameRoot export, single root, namespaced structure, focus-only skip links, unique targets, host sizing and per-instance zoom passed.'
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
