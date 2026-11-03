async function panelPresentation(page) {
  const assert = (value, message) => {
    if (!value) throw new Error(message);
  };
  await page.goto(
    'http://127.0.0.1:1489/tests/fixtures/unified-layout/index.html'
  );
  const panel = page.locator(
    '[data-unified-panel-id="parameters"].unified-panel'
  );
  await panel.waitFor();
  assert(
    await panel.evaluate(
      (element) => parseFloat(getComputedStyle(element).borderRadius) > 0
    ),
    'Default panel lost rounded container'
  );
  assert(
    (await panel.locator('.unified-panel-title').count()) === 0,
    'Panel registration name is rendered as an extra title'
  );
  const bar = panel.locator('.unified-panel-bar').first();
  assert(
    (await bar.locator('.unified-item-drag-handle').count()) === 0,
    'View items gained separate drag handles'
  );
  const sash = page
    .locator('.unified-layout-sash[aria-orientation="vertical"]')
    .filter({visible: true})
    .last();
  const box = await sash.boundingBox();
  const before = await panel.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 35, box.y + box.height / 2, {
    steps: 8,
  });
  assert(
    (await panel.boundingBox()).width !== before.width,
    'Resize has no live feedback'
  );
  await page.keyboard.press('Escape');
  await page.mouse.up();
  assert(
    Math.abs((await panel.boundingBox()).width - before.width) < 1,
    'Cancelled resize changed geometry'
  );
  const snapshot = await page.evaluate(() =>
    window.unifiedFixture.frame.exportLayout()
  );
  const styles = [];
  for (const edge of ['left', 'right', 'bottom']) {
    await page.evaluate((edge) => {
      const frame = window.unifiedFixture.frame;
      frame.placement.place({kind: 'panel', id: 'parameters'}, {edge});
    }, edge);
    styles.push(
      await panel.evaluate((element) => {
        const style = getComputedStyle(element);
        return [style.borderRadius, style.borderWidth, style.backgroundColor];
      })
    );
  }
  assert(
    styles.every(
      (style) => JSON.stringify(style) === JSON.stringify(styles[0])
    ),
    'Panel appearance differs by placement'
  );
  await page.evaluate(
    (snapshot) => window.unifiedFixture.frame.restoreLayout(snapshot),
    snapshot
  );
  for (const edge of ['left', 'top', 'right', 'bottom']) {
    await page.evaluate(
      (edge) =>
        window.unifiedFixture.frame.panels
          .get('parameters')
          .bars.get('main')
          .setEdge(edge),
      edge
    );
    const axis = await bar.getAttribute('aria-orientation');
    assert(
      axis === (['left', 'right'].includes(edge) ? 'vertical' : 'horizontal'),
      'View bar orientation does not match its edge'
    );
    const barBox = await bar.boundingBox();
    const panelBox = await panel.boundingBox();
    assert(
      barBox.x >= panelBox.x &&
        barBox.y >= panelBox.y &&
        barBox.x + barBox.width <= panelBox.x + panelBox.width + 1,
      'View bar escapes rounded panel'
    );
  }
  await page.evaluate(() => {
    window.unifiedFixture.frame.layout.density = 'compact';
  });
  assert(
    await panel.evaluate(
      (element) => getComputedStyle(element).borderRadius === '0px'
    ),
    'Compact mode must remain edge-to-edge'
  );
  await page.evaluate(() => {
    window.unifiedFixture.frame.layout.density = 'default';
  });
  assert(
    await panel.evaluate(
      (element) => parseFloat(getComputedStyle(element).borderRadius) > 0
    ),
    'Default container style did not return'
  );
  await page.evaluate(() => {
    const frame = window.unifiedFixture.frame;
    const panel = frame.panels.get('parameters');
    panel.bars.get('main').setEdge('top');
    for (let index = 0; index < 10; index++)
      panel.registerItem({
        id: `extra-${index}`,
        label: `Additional view ${index}`,
        component: frame.panels.getItem('parameters-view').component,
      });
  });
  const more = panel.getByRole('button', {
    name: 'More panel items',
    exact: true,
  });
  await more.click();
  await page.getByText('Additional view 9', {exact: true}).last().click();
  assert(
    (await panel.locator('.side-title').textContent()) === 'Additional view 9',
    'Overflow selection did not update the view header'
  );
  const selected = panel.locator('.rail-button[aria-pressed="true"]').first();
  await selected.click({button: 'right'});
  assert(
    await page.getByText('Panel Bar Position', {exact: true}).isVisible(),
    'View bar customization menu is missing'
  );
  await page.keyboard.press('Escape');
  await page.evaluate(() =>
    window.unifiedFixture.frame.placement.configure({user: {resize: false}})
  );
  assert(
    (await page
      .getByRole('separator', {name: 'Resize adjacent regions'})
      .count()) === 0,
    'Locked layout still exposes resize controls'
  );
  await page.goto('http://127.0.0.1:15897/#/layouts/unified-layout');
  const docsPanel = page.locator(
    '.unified-panel[data-unified-panel-id="docs.navigation"]'
  );
  const docsBefore = await docsPanel.boundingBox();
  const docsSash = page
    .locator('.unified-layout')
    .first()
    .locator(':scope > .unified-layout-sash[aria-orientation="vertical"]');
  const docsHandle = await docsSash.boundingBox();
  assert(
    docsBefore.x > 0,
    'Docs panel is flush against the shell edge at default density'
  );
  await page.mouse.move(
    docsHandle.x + docsHandle.width / 2,
    docsHandle.y + docsHandle.height / 2
  );
  await page.mouse.down();
  await page.mouse.move(
    docsHandle.x + docsHandle.width / 2 + 40,
    docsHandle.y + docsHandle.height / 2,
    {steps: 8}
  );
  await page.mouse.up();
  assert(
    (await docsPanel.boundingBox()).width > docsBefore.width,
    'Live Docs panel resize is disabled'
  );
  console.log(
    'Panel presentation passed: containers on every edge, view headers, direct drag targets, live resize/cancellation, bar orientation, compact mode, overflow and customization'
  );
}
