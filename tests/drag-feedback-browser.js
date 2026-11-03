async function dragFeedback(page) {
  const assert = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  await page.goto(
    'http://127.0.0.1:1489/tests/fixtures/unified-layout/index.html'
  );
  const panel = page.getByRole('region', {name: 'Parameters', exact: true});
  const header = panel.locator('.unified-item-header');
  const ghost = page.locator('.unified-drag-preview');
  async function begin(locator, edge = false) {
    const box = await locator.boundingBox();
    const x = edge ? box.x + box.width - 8 : box.x + 6;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 1, y + 1);
    assert(
      (await ghost.count()) === 0,
      'Source preview appeared before activation'
    );
    await page.mouse.move(x + 15, y + 15, {steps: 4});
  }
  async function cancel() {
    await page.keyboard.press('Escape');
    await page.mouse.up();
    assert((await ghost.count()) === 0, 'Escape retained source preview');
    assert(
      await page.evaluate(
        () => !document.querySelector('.frame-item-dragging')
      ),
      'Drag cursor remained after cancellation'
    );
  }
  const selectionStyle = await page
    .locator('main')
    .evaluate((el) => getComputedStyle(el).userSelect);
  await page.evaluate(() => {
    const range = document.createRange();
    range.selectNodeContents(document.querySelector('main'));
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  });
  await begin(header);
  assert(
    (await ghost.textContent()).includes('Parameters'),
    'Panel preview has no source identity'
  );
  assert(
    await page.evaluate(() => window.getSelection().toString() === ''),
    'Activation retained selected page content'
  );
  assert(
    await page
      .locator('input')
      .first()
      .evaluate((el) => getComputedStyle(el).userSelect === 'none'),
    'Drag allows text selection inside controls'
  );
  assert(
    await page.evaluate(() => {
      const event = new Event('selectstart', {bubbles: true, cancelable: true});
      document.body.dispatchEvent(event);
      return event.defaultPrevented;
    }),
    'Drag does not block selection events'
  );
  assert(
    await ghost.evaluate((el) => getComputedStyle(el).pointerEvents === 'none'),
    'Preview intercepts drop hit testing'
  );
  await page.mouse.move(1275, 10);
  assert(
    await ghost.isVisible(),
    'Invalid drop location hides source identity'
  );
  const card = await ghost.boundingBox();
  const bounds = await page.locator('.unified-layout').boundingBox();
  assert(
    card.x >= bounds.x - 1 &&
      card.y >= bounds.y - 1 &&
      card.x + card.width <= bounds.x + bounds.width + 1,
    'Preview escaped shell bounds'
  );
  await cancel();
  assert(
    await page
      .locator('main')
      .evaluate(
        (el, before) => getComputedStyle(el).userSelect === before,
        selectionStyle
      ),
    'Cancellation did not restore text selection'
  );

  await begin(page.getByRole('group', {name: 'Tools', exact: true}));
  assert(
    (await ghost.textContent()).includes('Tools'),
    'Dock preview has no identity'
  );
  await cancel();
  await begin(
    page.getByRole('group', {name: 'Main navigation', exact: true}),
    true
  );
  assert(
    (await ghost.textContent()).includes('Main navigation'),
    'Navigation surface preview missing'
  );
  await cancel();
  await begin(panel.getByRole('button', {name: 'Parameters', exact: true}));
  assert(
    (await ghost.textContent()).includes('Parameters'),
    'Panel item preview missing'
  );
  await page.mouse.move(600, 400);
  await page.mouse.up();
  assert((await ghost.count()) === 0, 'Drop retained source preview');
  await page.reload();

  await page.evaluate(() => {
    const panel = window.unifiedFixture.frame.panels.get('parameters');
    panel.bars.get('main').setEdge('left');
    panel.registerItem({
      id: 'second',
      label: 'Second',
      component: {render: () => null},
    });
    panel.registerItem({
      id: 'third',
      label: 'Third',
      component: {render: () => null},
    });
  });
  await begin(panel.getByRole('button', {name: 'Third', exact: true}));
  const firstItem = await panel
    .getByRole('button', {name: 'Parameters', exact: true})
    .boundingBox();
  await page.mouse.move(firstItem.x + 5, firstItem.y + 3, {steps: 5});
  await page.mouse.up();
  assert(
    await page.evaluate(
      () =>
        window.unifiedFixture.frame.panels.get('parameters').items.value[0]
          .id === 'third'
    ),
    'Item preview interfered with insertion target identity'
  );
  await page.reload();

  await page.evaluate(() => {
    window.unifiedFixture.frame.placement.configure({
      dragPreview: (source) => ({
        component: window.unifiedFixture.previewComponent,
        props: {caption: 'Custom'},
      }),
    });
  });
  await begin(page.getByRole('button', {name: 'Run action', exact: true}));
  assert(
    (await ghost.textContent()).includes(
      'Custom navigationItem Run action owned'
    ),
    'Custom preview did not receive props, source and Frame injection'
  );
  await page.evaluate(() =>
    window.unifiedFixture.frame.placement.configure({
      interactions: {drag: false},
    })
  );
  await page.mouse.up();
  assert(
    (await ghost.count()) === 0,
    'Policy cancellation retained custom preview'
  );
  assert(
    await page.evaluate(
      () => window.unifiedFixture.actions.previewUnmounts === 1
    ),
    'Custom preview did not unmount once'
  );
  await page.evaluate(() =>
    window.unifiedFixture.frame.placement.configure({
      interactions: {drag: true},
      dragPreview: () => false,
    })
  );
  await begin(header);
  assert((await ghost.count()) === 0, 'Host could not disable source preview');
  assert(
    await page
      .locator('main')
      .evaluate((el) => getComputedStyle(el).userSelect === 'none'),
    'Disabling preview also disabled selection protection'
  );
  await cancel();
  await page.evaluate(() => {
    const frame = window.unifiedFixture.frame;
    frame.placement.configure({dragPreview: undefined});
    frame.placement.place(
      {kind: 'panel', id: 'parameters'},
      {mode: 'floating', bounds: {x: 100, y: 100, width: 360, height: 300}}
    );
  });
  await begin(header);
  assert(
    (await ghost.textContent()).includes('Parameters'),
    'Floating move lacks source preview'
  );
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.mouse.up();
  assert((await ghost.count()) === 0, 'Window blur retained preview');
  assert(
    await page
      .locator('main')
      .evaluate(
        (el, before) => getComputedStyle(el).userSelect === before,
        selectionStyle
      ),
    'Window blur retained selection lock'
  );
  await page.goto('http://127.0.0.1:15897/#/layouts/unified-layout');
  const exampleHeader = page
    .locator(
      '.unified-panel[data-unified-panel-id="parameters"] .unified-item-header'
    )
    .first();
  await begin(exampleHeader);
  assert(
    (await ghost.textContent()).includes('Parameters'),
    'Live example default preview is missing'
  );
  await page.screenshot({path: 'output/playwright/drag-preview-live.png'});
  await cancel();
  await page
    .getByRole('button', {name: 'Drag preview: Default', exact: true})
    .click();
  await begin(exampleHeader);
  assert(
    (await ghost.textContent()).includes('Moving Parameters'),
    'Live example custom preview is missing'
  );
  await cancel();
  await page
    .getByRole('button', {name: 'Drag preview: Custom', exact: true})
    .click();
  await begin(exampleHeader);
  assert((await ghost.count()) === 0, 'Live example preview opt out failed');
  await cancel();
  await page
    .getByRole('button', {name: 'Drag preview: Off', exact: true})
    .click();
  return {
    ok: true,
    checks: [
      'threshold',
      'selection clearing and blocking',
      'selection restoration',
      'panel/dock/nav/item identity',
      'invalid targets',
      'bounded card',
      'noninteractive preview',
      'custom Vue content',
      'drop/Escape/blur/policy cleanup',
      'preview opt out',
      'floating source',
      'live example preview modes',
    ],
  };
}
