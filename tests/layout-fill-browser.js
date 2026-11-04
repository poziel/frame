async function layoutFill(page) {
  const assert = (value, message) => {
    if (!value) throw new Error(message);
  };
  await page.setViewportSize({width: 1280, height: 950});
  await page.goto('http://127.0.0.1:15897/#/layouts/unified-layout');
  const document = page.getByRole('region', {
    name: 'Canvas document',
    exact: true,
  });
  const panel = page.getByRole('tabpanel', {name: 'Canvas', exact: true});
  const contentBox = await document.boundingBox();
  const allocated = await page
    .locator('.docs-frame-preview .unified-workspace')
    .boundingBox();
  const strip = await page
    .locator('.docs-frame-preview .workspace-tab-bar')
    .boundingBox();
  assert(
    contentBox.height >= allocated.height - strip.height - 2,
    'Workspace tab content leaves unused height below its component'
  );
  await document.evaluate((element) => {
    const block = window.document.createElement('div');
    block.style.height = '1800px';
    element.append(block);
  });
  assert(
    await panel.evaluate((element) => {
      element.scrollTop = 200;
      return (
        element.scrollHeight > element.clientHeight && element.scrollTop > 0
      );
    }),
    'Tall tab content does not scroll inside its pane'
  );

  await page.goto(
    'http://127.0.0.1:1489/tests/fixtures/unified-layout/index.html'
  );
  await page.evaluate(() =>
    window.unifiedFixture.frame.placement.resize('body', 1, 300)
  );
  const region = page.getByRole('region', {name: 'Parameters', exact: true});
  const root = page.locator('.unified-layout');
  const before = await region.boundingBox(),
    bounds = await root.boundingBox();
  const inset = await root.evaluate(
    (element) =>
      parseFloat(
        getComputedStyle(element).getPropertyValue('--frame-workbench-body-gap')
      ) || 6
  );
  assert(
    Math.abs(before.x + before.width - (bounds.x + bounds.width - inset)) < 1,
    'Pixel-preferred layout leaves a right-edge gap'
  );
  const sash = page
    .locator('.unified-layout-sash[aria-orientation="vertical"]')
    .last();
  const handle = await sash.boundingBox();
  await page.mouse.move(
    handle.x + handle.width / 2,
    handle.y + handle.height / 2
  );
  await page.mouse.down();
  await page.mouse.move(
    handle.x + handle.width / 2 - 60,
    handle.y + handle.height / 2,
    {steps: 10}
  );
  const live = await region.boundingBox();
  assert(
    live.width > before.width + 50,
    'Dragging the panel boundary does not expand the adjacent panel'
  );
  assert(
    Math.abs(live.x + live.width - (before.x + before.width)) < 1,
    'Live resizing detached the panel from its outer edge'
  );
  await page.mouse.up();
  await page.setViewportSize({width: 1480, height: 950});
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve))
      )
  );
  const grown = await region.boundingBox(),
    grownRoot = await root.boundingBox();
  assert(
    Math.abs(grown.x + grown.width - (grownRoot.x + grownRoot.width - inset)) <
      1,
    'Growing the shell exposed unused space after resizing'
  );
  await page.evaluate(() =>
    window.unifiedFixture.frame.placement.place(
      {kind: 'panel', id: 'parameters'},
      {edge: 'left'}
    )
  );
  const left = await region.boundingBox();
  const handles = await page
    .locator('.unified-layout-sash[aria-orientation="vertical"]')
    .evaluateAll((elements) =>
      elements.map((element, index) => {
        const box = element.getBoundingClientRect();
        return {index, x: box.x + box.width / 2};
      })
    );
  const nearest = handles.sort(
    (a, b) =>
      Math.abs(a.x - left.x - left.width) - Math.abs(b.x - left.x - left.width)
  )[0];
  const leftSash = await page
    .locator('.unified-layout-sash[aria-orientation="vertical"]')
    .nth(nearest.index)
    .boundingBox();
  await page.mouse.move(
    leftSash.x + leftSash.width / 2,
    leftSash.y + leftSash.height / 2
  );
  await page.mouse.down();
  await page.mouse.move(
    leftSash.x + leftSash.width / 2 + 45,
    leftSash.y + leftSash.height / 2,
    {steps: 8}
  );
  const expanded = await region.boundingBox();
  assert(
    Math.abs(expanded.x - left.x) < 1 && expanded.width > left.width + 35,
    'Expanding a left panel moved its outside edge'
  );
  await page.mouse.up();
  return {
    ok: true,
    checks: [
      'tab content fills minimum height',
      'tall content scrolls',
      'pixel-only layouts fill shell',
      'paired resize keeps right edge anchored',
      'viewport growth fills available space',
      'left panel remains anchored',
    ],
  };
}
