async (page) => {
  const check = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.addInitScript(() => {
    const liveUrls = new Set();
    const liveWorkers = new Set();
    const create = URL.createObjectURL.bind(URL);
    const revoke = URL.revokeObjectURL.bind(URL);
    URL.createObjectURL = (blob) => {
      const url = create(blob);
      liveUrls.add(url);
      return url;
    };
    URL.revokeObjectURL = (url) => {
      liveUrls.delete(url);
      revoke(url);
    };
    const BrowserWorker = window.Worker;
    window.Worker = class extends BrowserWorker {

      constructor(...args) {
        super(...args);
        liveWorkers.add(this);
      }

      terminate() {
        liveWorkers.delete(this);
        super.terminate();
      }
    };
    window.viewerTracking = {liveUrls, liveWorkers};
  });
  await page.goto(
    `http://localhost:1420/@fs/${process.cwd().replaceAll('\\', '/')}/tests/fixtures/viewer-objects/index.html`
  );
  await page.waitForFunction(
    () => document.querySelector('#primary pre')?.textContent === 'Initial text'
  );
  check(
    await page.evaluate(() => viewerTracking.liveWorkers.size === 0),
    'Text viewing started a PDF worker'
  );
  await page.evaluate(() => viewerFixture.select('svg'));
  await page.waitForFunction(
    () => document.querySelector('#primary img')?.naturalWidth === 40
  );
  const image = page.locator('#primary .frame-viewer-image');
  const native = await image.boundingBox();
  check(native?.width === 40 && native.height === 40, 'SVG was upscaled');
  const center = {x: native.x + 20, y: native.y + 20};
  await page.mouse.move(center.x + 12, center.y);
  await page.mouse.wheel(0, -120);
  await page.waitForFunction(
    () =>
      document.querySelector('#primary img')?.getBoundingClientRect().width > 40
  );
  const zoomed = await image.boundingBox();
  check(
    Math.abs((center.x + 12 - zoomed.x) / zoomed.width - 0.8) < 0.01,
    'Wheel zoom did not retain the position under the cursor'
  );
  await page.mouse.move(center.x, center.y);
  await page.mouse.down();
  await page.mouse.move(center.x + 50, center.y + 30);
  await page.mouse.up();
  const moved = await image.boundingBox();
  check(Math.abs(moved.x - zoomed.x - 50) < 1, 'Drag did not pan the SVG');
  await page
    .locator('#primary')
    .getByRole('button', {name: 'Actual size'})
    .click();
  check(
    Math.abs((await image.boundingBox()).x - native.x) < 1,
    'Reset did not recenter'
  );
  await page
    .locator('#primary')
    .getByRole('button', {name: 'Show source', exact: true})
    .click();
  await page.waitForFunction(() =>
    document
      .querySelector('#primary .frame-viewer-code')
      ?.textContent.includes('<svg')
  );
  check(
    await page.evaluate(() => !window.viewerExecuted),
    'SVG source executed'
  );
  await page
    .locator('#primary')
    .getByRole('button', {name: 'Show image', exact: true})
    .click();
  await page.evaluate(() => viewerFixture.select('html'));
  await page.waitForFunction(() =>
    document
      .querySelector('#primary .frame-viewer-code')
      ?.textContent.includes('<script>')
  );
  check(
    await page.evaluate(() => !window.viewerExecuted),
    'HTML source executed'
  );
  const imageResponse = {
    contentType: 'image/svg+xml',
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"/>',
  };
  await page.route('https://viewer.invalid/*.png', (route) =>
    route.fulfill(imageResponse)
  );
  await page.evaluate(() => viewerFixture.select('markdown'));
  const markdown = page.locator('#primary');
  await markdown.getByRole('heading', {name: 'Release notes'}).waitFor();
  await markdown.getByRole('cell', {name: 'Preview'}).waitFor();
  check(
    (await markdown.locator('strong').innerText()) === 'Ready',
    'Markdown formatting was not applied'
  );
  await markdown.getByRole('img', {name: 'External image'}).waitFor();
  await markdown.getByRole('img', {name: 'HTML image'}).waitFor();
  await page.waitForFunction(() =>
    [...document.querySelectorAll('#primary .frame-markdown img')].every(
      (image) => image.naturalWidth === 4
    )
  );
  const centered = markdown.getByText('Centered HTML', {exact: true});
  check(
    (await centered.getAttribute('align')) === 'center',
    'Markdown dropped supported HTML alignment'
  );
  await markdown.getByText('Route notes', {exact: true}).click();
  await markdown.getByText('Bring water.', {exact: true}).waitFor();
  check(
    (await markdown.locator('script, [onclick], [onerror]').count()) === 0 &&
      !(await markdown.getByText('Unsafe link').getAttribute('href')),
    'Markdown retained active content'
  );
  const html = await page.evaluate(() =>
    viewerFixture.renderMarkdown(
      '# Generated HTML\n\n![Relative image](assets/logo.svg)',
      {
        baseUrl: 'https://viewer.invalid/docs/README.md',
        allowExternalImages: true,
      }
    )
  );
  check(
    html.includes('<h1>Generated HTML</h1>') &&
      html.includes('src="https://viewer.invalid/docs/assets/logo.svg"'),
    'Public Markdown renderer did not return HTML with a resolved image'
  );
  await page.evaluate(() => {
    viewerFixture.markdownText.value = '<h2>Standalone Markdown</h2>';
  });
  await page
    .locator('#standalone-markdown')
    .getByRole('heading', {name: 'Standalone Markdown'})
    .waitFor();
  await markdown
    .getByRole('button', {name: 'Show source', exact: true})
    .click();
  await markdown
    .locator('.frame-viewer-code')
    .getByText('# Release notes', {exact: true})
    .waitFor();
  await markdown
    .getByRole('button', {name: 'Show formatted Markdown', exact: true})
    .click();
  await markdown.getByRole('heading', {name: 'Release notes'}).waitFor();
  await page.evaluate(() => (viewerFixture.open.value = true));
  const markdownDialog = page.getByRole('dialog');
  await markdownDialog.getByRole('heading', {name: 'Release notes'}).waitFor();
  await markdownDialog
    .getByRole('button', {name: 'Show source', exact: true})
    .click();
  await markdownDialog.locator('.frame-viewer-code').waitFor();
  await page.keyboard.press('Escape');
  await markdownDialog.waitFor({state: 'hidden'});
  await page.route('**/viewer-docs/README.md', (route) =>
    route.fulfill({
      contentType: 'text/markdown',
      body: '![Relative logo](assets/logo.svg)',
    })
  );
  await page.route('**/viewer-docs/assets/logo.svg', (route) =>
    route.fulfill(imageResponse)
  );
  await page.evaluate(() => viewerFixture.select('markdown-url'));
  const logo = markdown.getByRole('img', {name: 'Relative logo'});
  check(
    (await logo.getAttribute('src')) ===
      new URL('/viewer-docs/assets/logo.svg', page.url()).href,
    'Relative image did not use the fetched document location'
  );
  await page.evaluate(() => viewerFixture.select('binary'));
  await page.waitForFunction(() =>
    document
      .querySelector('#primary')
      ?.textContent.includes('Preview is unavailable')
  );
  await page.evaluate(() => viewerFixture.select('pdf'));
  const primary = page.locator('#primary');
  const firstPaper = primary.locator('[data-page="0"]');
  const secondPaper = primary.locator('[data-page="1"]');
  const pageNavigation = primary.getByRole('navigation', {
    name: 'Page navigation',
  });
  await pageNavigation.getByText('Page 1 of 2', {exact: true}).waitFor();
  check(
    (await firstPaper.boundingBox()).width === 420,
    'PDF did not open at actual size'
  );
  check(
    (await secondPaper.boundingBox()).y > (await firstPaper.boundingBox()).y,
    'PDF was not arranged vertically'
  );
  await page.waitForFunction(() => {
    const canvas = document.querySelector('#primary canvas');
    if (!canvas) return false;
    const pixels = canvas
      .getContext('2d')
      .getImageData(0, 0, canvas.width, canvas.height).data;
    return (
      pixels.some((value, index) => index % 4 !== 3 && value < 100) &&
      pixels.some((value, index) => index % 4 === 3 && value === 255)
    );
  });
  check(
    await page.evaluate(() => viewerTracking.liveWorkers.size === 1),
    'PDF did not own a real worker'
  );
  const viewport = primary.getByRole('region', {name: 'Document pages'});
  await viewport.hover();
  await page.mouse.wheel(0, 450);
  await pageNavigation.getByText('Page 2 of 2', {exact: true}).waitFor();
  check(
    await primary.getByRole('button', {name: 'Next page'}).isDisabled(),
    'Last page navigation remained enabled'
  );
  await primary.getByRole('button', {name: 'Previous page'}).click();
  await primary.getByRole('button', {name: 'Zoom in', exact: true}).click();
  await primary.getByText('125%', {exact: true}).waitFor();
  check(
    (await firstPaper.boundingBox()).width === 525,
    'PDF zoom did not resize the page'
  );
  await primary.getByRole('button', {name: 'Fit page'}).click();
  await primary.getByRole('button', {name: 'Two pages'}).click();
  await pageNavigation.getByText('Page 1–2 of 2', {exact: true}).waitFor();
  check(
    (await secondPaper.boundingBox()).y === (await firstPaper.boundingBox()).y,
    'Two-page spread did not align'
  );
  await page.evaluate(() => viewerFixture.select('pdf'));
  await pageNavigation.getByText('Page 1 of 2', {exact: true}).waitFor();
  await primary.getByText('100%', {exact: true}).waitFor();
  await page.evaluate(() => {
    viewerFixture.select('pdf');
    queueMicrotask(() => viewerFixture.select('text'));
  });
  await page.waitForFunction(
    () =>
      document.querySelector('#primary pre')?.textContent === 'Updated text' &&
      viewerTracking.liveWorkers.size === 0
  );
  await page.evaluate(() => viewerFixture.select('large'));
  await page.waitForFunction(
    () =>
      document.querySelector('#primary [role="alert"]')?.textContent ===
      'File exceeds the viewer size limit.'
  );
  await page.evaluate(() => {
    viewerFixture.select('svg-viewbox');
    viewerFixture.open.value = true;
  });
  const dialog = page.getByRole('dialog');
  const dialogImage = dialog.locator('.frame-viewer-image');
  await dialogImage.waitFor({state: 'visible'});
  check(
    await dialogImage.evaluate(
      (img) => img.offsetWidth > 0 && img.offsetWidth === img.naturalWidth
    ),
    'A viewBox-only SVG did not use its natural size'
  );
  const dialogBounds = await dialog.boundingBox();
  const stageBounds = await dialog
    .locator('.frame-viewer-canvas')
    .boundingBox();
  check(
    stageBounds.y === dialogBounds.y,
    'Floating controls reserved a row above the artwork'
  );
  const mode = dialog.getByRole('button', {name: 'Show source', exact: true});
  const close = dialog.getByRole('button', {name: 'Close document viewer'});
  const zoomIn = dialog.getByRole('button', {name: 'Zoom in', exact: true});
  check(
    (await mode.boundingBox()).x < dialogBounds.width / 2,
    'Mode was not in the left group'
  );
  check(
    (await zoomIn.boundingBox()).x > dialogBounds.width / 2,
    'Zoom was not in the right group'
  );
  check(
    (await close.boundingBox()).x > (await zoomIn.boundingBox()).x,
    'Close was not the trailing action'
  );
  const header = dialog.locator('.frame-viewer-header');
  await zoomIn.hover();
  // Mark the pointer idle while it is over a control.
  await dialog.dispatchEvent('pointerleave', {pointerType: 'mouse'});
  check(
    (await header.evaluate((el) => getComputedStyle(el).opacity)) === '1',
    'Idle controls hid while hovered'
  );
  await page.mouse.move(dialogBounds.width / 2, dialogBounds.height / 2);
  await page.waitForFunction(
    () =>
      getComputedStyle(document.querySelector('.frame-viewer-header'))
        .opacity === '0'
  );
  check(
    (await zoomIn.evaluate((el) => getComputedStyle(el).pointerEvents)) ===
      'none',
    'Hidden controls still intercepted clicks'
  );
  await page.keyboard.press('Tab');
  await page.waitForFunction(
    () =>
      getComputedStyle(document.querySelector('.frame-viewer-header'))
        .opacity === '1'
  );
  await page.keyboard.press('Escape');
  await dialog.waitFor({state: 'hidden'});

  await page.evaluate(() => {
    viewerFixture.select('text');
    viewerFixture.open.value = true;
  });
  await page.getByRole('dialog').waitFor({state: 'visible'});
  await page.getByRole('button', {name: 'Close document viewer'}).click();
  await page.waitForFunction(() => !viewerFixture.open.value);
  await page.evaluate(() => (viewerFixture.open.value = true));
  await page.getByRole('dialog').waitFor({state: 'visible'});
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !viewerFixture.open.value);
  await page.evaluate(() => (viewerFixture.shown.value = false));
  await page.waitForFunction(() => !document.querySelector('#primary'));
  await page.evaluate(() => (viewerFixture.shown.value = true));
  await page.waitForFunction(
    () => document.querySelector('#primary pre')?.textContent === 'Updated text'
  );
  check(
    (await page.locator('#independent pre').innerText()) ===
      'Independent viewer',
    'Another viewer changed during replacement'
  );
  check(
    await page.evaluate(() => viewerFixture.errors.length === 1),
    'Unexpected viewer errors'
  );
  await page.evaluate(() => viewerFixture.unmount());
  await page.waitForFunction(
    () =>
      viewerTracking.liveWorkers.size === 0 &&
      viewerTracking.liveUrls.size === 0
  );
  check(errors.length === 0, errors.join('\n'));
  console.log(
    'Viewer browser checks passed: text, inert SVG/HTML source, binary fallback, real PDF worker, pages, zoom, replacement, limits, dialog close/Escape, remount, independent instances, and URL/worker cleanup.'
  );
};
