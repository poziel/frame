async function dragInteraction(page) {
  const assert = (value, message) => {
    if (!value) throw new Error(message);
  };
  await page.goto(
    'http://127.0.0.1:1489/tests/fixtures/unified-layout/index.html'
  );
  await page.evaluate(() => {
    window.backgroundEvents = {
      enter: 0,
      move: 0,
      click: 0,
      context: 0,
      wheel: 0,
    };
    const button = document.createElement('button');
    button.id = 'background-probe';
    button.textContent = 'Background action';
    button.style.cssText =
      'position:fixed;left:400px;top:200px;width:180px;height:50px;z-index:1000';
    for (const [type, key] of [
      ['pointerenter', 'enter'],
      ['pointermove', 'move'],
      ['click', 'click'],
      ['contextmenu', 'context'],
      ['wheel', 'wheel'],
    ])
      button.addEventListener(type, () => window.backgroundEvents[key]++);
    document.body.append(button);
    button.focus();
  });
  const header = page
    .getByRole('region', {name: 'Parameters', exact: true})
    .locator('.unified-item-header');
  const box = await header.boundingBox();
  await page.mouse.move(box.x + 6, box.y + 10);
  await page.mouse.down();
  await page.mouse.move(box.x + 20, box.y + 20, {steps: 4});
  await page.mouse.move(480, 225, {steps: 10});
  assert(
    await page.evaluate(
      () => !document.querySelector('#background-probe').matches(':hover')
    ),
    'Background control still receives CSS hover during drag'
  );
  assert(
    await page.evaluate(
      () =>
        window.backgroundEvents.enter === 0 &&
        window.backgroundEvents.move === 0
    ),
    'Background control still receives pointer events during drag'
  );
  await page.evaluate(() =>
    document.querySelector('#background-probe').focus()
  );
  await page.keyboard.press('Space');
  assert(
    await page.evaluate(() => window.backgroundEvents.click === 0),
    'Focused background control activated during drag'
  );
  await page.mouse.click(480, 225, {button: 'right'});
  await page.mouse.wheel(0, 200);
  assert(
    await page.evaluate(
      () =>
        window.backgroundEvents.context === 0 &&
        window.backgroundEvents.wheel === 0
    ),
    'Background control received context-menu or wheel input'
  );
  await page.keyboard.press('Escape');
  await page.mouse.up();
  assert(
    (await page.locator('[data-frame-drag-shield]').count()) === 0,
    'Cancellation retained the interaction shield'
  );
  await page.mouse.move(700, 200);
  await page.mouse.move(480, 225);
  assert(
    await page.evaluate(() =>
      document.querySelector('#background-probe').matches(':hover')
    ),
    'Hover did not resume after drag'
  );
  await page
    .getByRole('button', {name: 'Background action', exact: true})
    .click();
  assert(
    await page.evaluate(() => window.backgroundEvents.click === 1),
    'Interaction did not resume after drag'
  );
  await page.evaluate(() =>
    document.querySelector('#background-probe').remove()
  );

  for (const finish of ['pointercancel', 'blur']) {
    const current = await header.boundingBox();
    await page.mouse.move(current.x + 6, current.y + 10);
    await page.mouse.down();
    await page.mouse.move(current.x + 20, current.y + 20);
    assert(
      (await page.locator('[data-frame-drag-shield]').count()) === 1,
      'Active drag has no shield'
    );
    await page.evaluate((finish) => {
      if (finish === 'blur') window.dispatchEvent(new Event('blur'));
      else
        document
          .querySelector('[data-frame-drag-shield]')
          .dispatchEvent(
            new PointerEvent('pointercancel', {pointerId: 1, bubbles: true})
          );
    }, finish);
    await page.mouse.up();
    assert(
      (await page.locator('[data-frame-drag-shield]').count()) === 0,
      `${finish} retained the shield`
    );
  }

  const source = page
    .getByRole('region', {name: 'Layers', exact: true})
    .getByRole('button', {name: 'Layers', exact: true})
    .first();
  const from = await source.boundingBox();
  const to = await page
    .getByRole('region', {name: 'Parameters', exact: true})
    .boundingBox();
  await page.mouse.move(from.x + 8, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height - 12, {
    steps: 15,
  });
  assert(
    await page.locator('.unified-item-preview').isVisible(),
    'Shield blocked panel item drop-zone detection'
  );
  await page.mouse.up();
  assert(
    await page.evaluate(
      () =>
        window.unifiedFixture.frame.panels.getItemPanel('layers-view').id ===
        'parameters'
    ),
    'Drop failed through the shield'
  );
  assert(
    (await page.locator('[data-frame-drag-shield]').count()) === 0,
    'Drop retained the interaction shield'
  );
  await page.goto('http://127.0.0.1:15897/#/layouts/unified-layout');
  const nestedHeader = page
    .locator(
      '.unified-panel[data-unified-panel-id="parameters"] .unified-item-header'
    )
    .first();
  const nestedBox = await nestedHeader.boundingBox();
  const outerItem = page
    .locator(
      '.unified-panel[data-unified-panel-id="docs.navigation"] .rail-button'
    )
    .first();
  const outerBox = await outerItem.boundingBox();
  await page.mouse.move(nestedBox.x + 6, nestedBox.y + 10);
  await page.mouse.down();
  await page.mouse.move(nestedBox.x + 20, nestedBox.y + 20, {steps: 4});
  await page.mouse.move(
    outerBox.x + outerBox.width / 2,
    outerBox.y + outerBox.height / 2,
    {steps: 15}
  );
  assert(
    await outerItem.evaluate((el) => !el.matches(':hover')),
    'Dragging inside the example still hovers the outer sidebar'
  );
  assert(
    await page.locator('.unified-drag-preview').isVisible(),
    'Cross-shell isolation removed source preview'
  );
  await page.keyboard.press('Escape');
  await page.mouse.up();
  assert(
    (await page.locator('[data-frame-drag-shield]').count()) === 0,
    'Nested shell cancellation retained the document shield'
  );
  return {
    ok: true,
    checks: [
      'no background CSS hover',
      'no background pointer events',
      'no background keyboard activation',
      'interaction restored',
      'drop detection and transfer through shield',
      'drop and Escape cleanup',
      'outer sidebar isolated during nested-shell drag',
    ],
  };
}
