async function layoutMovementMenus(page) {
  const assert = (value, message) => {
    if (!value) throw new Error(message);
  };
  await page.goto(
    'http://127.0.0.1:1489/tests/fixtures/unified-layout/index.html'
  );
  const layers = page.getByRole('region', {name: 'Layers', exact: true});
  const header = layers.locator('.unified-item-header');
  assert(
    (await page
      .locator(
        '.unified-surface-handle,.unified-panel-move,.unified-item-drag-handle,.unified-layout-chooser'
      )
      .count()) === 0,
    'Old movement controls are still rendered'
  );
  async function destination(trigger, type, target, direction, behavior) {
    async function hover(item) {
      await item.waitFor({state: 'visible'});
      const box = await item.boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, {
        steps: 12,
      });
    }
    await trigger.click({button: 'right'});
    await hover(
      page.getByRole('menuitem', {name: `Move this ${type}`, exact: true})
    );
    await hover(page.getByRole('menuitem', {name: target, exact: true}));
    const edge = page.getByRole('menuitem', {name: direction, exact: true});
    if (behavior) {
      await hover(edge);
      const option = page.getByRole('menuitem', {name: behavior, exact: true});
      await hover(option);
      await option.click();
    } else {
      await hover(edge);
      await edge.click();
    }
  }
  const before = await page.evaluate(
    () => window.unifiedFixture.frame.placement.revision
  );
  await destination(header, 'panel', 'Workspace', 'Left');
  assert(
    (await page.evaluate(
      () => window.unifiedFixture.frame.placement.revision
    )) > before,
    'Pointer menu did not move panel'
  );
  const tools = page.getByRole('textbox', {name: 'tools draft', exact: true});
  for (const [behavior, mode] of [
    ['Attach inside content', 'inside'],
    ['Attach outside content', 'outside'],
    ['Bound overlay', 'overlay'],
  ]) {
    await destination(tools, 'dock', 'Workspace', 'Top', behavior);
    assert(
      await page.evaluate(
        (mode) =>
          window.unifiedFixture.frame.placement.attachments.value.some(
            (entry) =>
              entry.surface.id === 'tools' &&
              entry.target.kind === 'workspace' &&
              entry.edge === 'top' &&
              entry.placement === mode
          ),
        mode
      ),
      `Dock ${mode} menu failed`
    );
  }
  await destination(
    tools,
    'dock',
    'Workspace',
    'Left',
    'Split beside a region'
  );
  assert(
    await page.evaluate(
      () =>
        !!window.unifiedFixture.frame.placement.nodeFor({
          kind: 'dock',
          id: 'tools',
        })
    ),
    'Dock split menu failed'
  );
  await page.evaluate(() =>
    window.unifiedFixture.frame.placement.configure({
      interactions: {drag: true, contextMenu: false},
    })
  );
  await header.click({button: 'right'});
  assert(
    (await page
      .getByRole('menuitem', {name: 'Move this panel', exact: true})
      .count()) === 0,
    'Drag-only policy still offers movement menus'
  );
  await page.keyboard.press('Escape');
  async function dragPanel() {
    const source = await header.boundingBox();
    const target = await page
      .getByRole('main', {name: 'Workspace', exact: true})
      .boundingBox();
    await page.mouse.move(
      source.x + source.width / 2,
      source.y + source.height / 2
    );
    await page.mouse.down();
    await page.mouse.move(
      target.x + target.width - 15,
      target.y + target.height / 2,
      {steps: 12}
    );
    await page.mouse.up();
  }
  let revision = await page.evaluate(
    () => window.unifiedFixture.frame.placement.revision
  );
  await dragPanel();
  assert(
    (await page.evaluate(
      () => window.unifiedFixture.frame.placement.revision
    )) > revision,
    'Drag-only surface movement failed'
  );
  await page.evaluate(() =>
    window.unifiedFixture.frame.placement.configure({
      interactions: {drag: false, contextMenu: true},
    })
  );
  revision = await page.evaluate(
    () => window.unifiedFixture.frame.placement.revision
  );
  await dragPanel();
  assert(
    (await page.evaluate(
      () => window.unifiedFixture.frame.placement.revision
    )) === revision,
    'Menu-only layout allowed dragging'
  );
  await destination(header, 'panel', 'Workspace', 'Bottom');
  assert(
    (await page.evaluate(
      () => window.unifiedFixture.frame.placement.revision
    )) > revision,
    'Menu-only movement failed'
  );
  await page.evaluate(() =>
    window.unifiedFixture.frame.placement.configure({
      interactions: {drag: false, contextMenu: false},
    })
  );
  await header.click({button: 'right'});
  assert(
    (await page
      .getByRole('menuitem', {name: 'Move this panel', exact: true})
      .count()) === 0,
    'Disabled movement menus still appear'
  );
  await page.keyboard.press('Escape');
  revision = await page.evaluate(
    () => window.unifiedFixture.frame.placement.revision
  );
  await dragPanel();
  assert(
    (await page.evaluate(
      () => window.unifiedFixture.frame.placement.revision
    )) === revision,
    'Disabled surface dragging changed geometry'
  );
  await page.evaluate(() =>
    window.unifiedFixture.frame.placement.configure({
      interactions: {drag: true, contextMenu: true},
    })
  );
  await destination(
    page.getByRole('navigation', {name: 'Main navigation', exact: true}),
    'nav bar',
    'Workspace',
    'Top'
  );
  await destination(
    tools,
    'dock',
    'Main navigation',
    'Bottom',
    'Bound overlay'
  );
  assert(
    await page.evaluate(() =>
      window.unifiedFixture.frame.placement.attachments.value.some(
        (entry) =>
          entry.surface.id === 'tools' &&
          entry.target.kind === 'navigationBar' &&
          entry.target.id === 'main-nav'
      )
    ),
    'Typed nav bar destination failed'
  );
  await page.goto('http://127.0.0.1:15897/#/layouts/unified-layout');
  await page.getByRole('button', {name: 'Eraser', exact: true}).click();
  await page.getByRole('button', {name: 'Current tool', exact: true}).click();
  assert(
    await page.getByText('Eraser selected', {exact: true}).isVisible(),
    'Independent nav bar action did not read the dock tool state'
  );
  await page
    .getByRole('button', {name: 'Movement menus: On', exact: true})
    .click();
  await page.getByText('Tools · Dock', {exact: true}).click({button: 'right'});
  assert(
    (await page
      .getByRole('menuitem', {name: 'Move this dock', exact: true})
      .count()) === 0,
    'Example menu switch did not disable movement menus'
  );
  await page
    .getByRole('button', {name: 'Drag and drop: On', exact: true})
    .click();
  await page
    .getByRole('button', {name: 'Movement menus: Off', exact: true})
    .click();
  await page.getByText('Tools · Dock', {exact: true}).click({button: 'right'});
  assert(
    await page
      .getByRole('menuitem', {name: 'Move this dock', exact: true})
      .isVisible(),
    'Example menu-only mode is unavailable'
  );
  await page.keyboard.press('Escape');
  return {
    ok: true,
    checks: [
      'no chooser or move icons',
      'pointer panel menu',
      'dock inside',
      'dock outside',
      'dock overlay',
      'dock split',
      'drag only',
      'menu only',
      'neither method',
      'nav bar movement',
      'typed nav bar anchor',
      'example dock/nav distinction',
      'example method switches',
    ],
  };
}
