async function unifiedLayoutInteractions(page) {
  const assert = (value, reason) => {
    if (!value) throw new Error(reason);
  };
  await page.goto(
    'http://127.0.0.1:1489/tests/fixtures/unified-layout/index.html'
  );
  await page.getByRole('button', {name: 'Move Layers', exact: true}).click();
  await page
    .getByRole('button', {name: 'Below Workspace', exact: true})
    .click();
  assert(
    (await page.evaluate(
      () => window.unifiedFixture.frame.placement.root.value.kind
    )) === 'split',
    'Keyboard destination did not commit'
  );
  const separator = page
    .getByRole('separator', {name: 'Resize adjacent regions'})
    .first();
  const revision = await page.evaluate(
    () => window.unifiedFixture.frame.placement.revision
  );
  await separator.press(
    (await separator.getAttribute('aria-orientation')) === 'vertical'
      ? 'ArrowRight'
      : 'ArrowDown'
  );
  assert(
    (await page.evaluate(
      () => window.unifiedFixture.frame.placement.revision
    )) > revision,
    'Keyboard resize did not commit'
  );
  await page.getByRole('button', {name: 'Options', exact: true}).click();
  await page
    .getByRole('menuitem', {name: 'Nested action', exact: true})
    .click();
  assert(
    (await page.evaluate(() => window.unifiedFixture.actions.count)) === 1,
    'Portalled dropdown action failed'
  );
  const before = await page.evaluate(() =>
    JSON.stringify(window.unifiedFixture.frame.placement.exportSnapshot())
  );
  const source = await page
    .getByRole('button', {name: 'Move Layers', exact: true})
    .boundingBox();
  const workspace = await page
    .getByRole('main', {name: 'Workspace', exact: true})
    .boundingBox();
  await page.mouse.move(
    source.x + source.width / 2,
    source.y + source.height / 2
  );
  await page.mouse.down();
  await page.mouse.move(workspace.x + 10, workspace.y + workspace.height / 2, {
    steps: 12,
  });
  await page.keyboard.press('Escape');
  await page.mouse.up();
  assert(
    (await page.evaluate(() =>
      JSON.stringify(window.unifiedFixture.frame.placement.exportSnapshot())
    )) === before,
    'Escape committed a cancelled drag'
  );
  const closeOptions = page.getByRole('button', {
    name: 'Close move options',
    exact: true,
  });
  if (await closeOptions.count()) await closeOptions.click();
  const viewHandle = await page
    .getByRole('button', {name: 'Layers', exact: true})
    .first()
    .boundingBox();
  const panel = await page
    .getByRole('region', {name: 'Parameters', exact: true})
    .boundingBox();
  await page.mouse.move(
    viewHandle.x + viewHandle.width / 2,
    viewHandle.y + viewHandle.height / 2
  );
  await page.mouse.down();
  await page.mouse.move(
    panel.x + panel.width / 2,
    panel.y + panel.height - 20,
    {steps: 12}
  );
  await page.mouse.up();
  assert(
    (await page.evaluate(
      () => window.unifiedFixture.frame.panels.getViewPanel('layers-view')?.id
    )) === 'parameters',
    'Pointer view transfer failed'
  );
  const navHandle = page.getByRole('button', {
    name: 'Move Run action; use arrow keys to reorder',
    exact: true,
  });
  await navHandle.press('ArrowRight');
  assert(
    (await page.evaluate(
      () =>
        window.unifiedFixture.frame.surfaces.navigationBars.get('main-nav')
          .items.value[1].id
    )) === 'action',
    'Keyboard navigation ordering failed'
  );
  await page.getByRole('button', {name: 'Move tools', exact: true}).click();
  await page
    .getByRole('combobox', {name: 'Dock drop behavior', exact: true})
    .selectOption('overlay');
  const anchor = page
    .getByRole('dialog', {name: 'Move region', exact: true})
    .locator('div')
    .filter({has: page.locator('span').filter({hasText: /^Workspace$/})})
    .first();
  await anchor.getByRole('button', {name: 'bottom', exact: true}).click();
  assert(
    await page.evaluate(() =>
      window.unifiedFixture.frame.placement.attachments.value.some(
        (item) => item.surface.id === 'tools' && item.placement === 'overlay'
      )
    ),
    'Dock attachment chooser failed'
  );
  await page.evaluate(() => {
    document.querySelector('.unified-frame-shell').style.zoom = '0.8';
  });
  await page
    .getByRole('textbox', {name: 'layers draft', exact: true})
    .fill('scaled-retained');
  assert(
    (await page
      .getByRole('textbox', {name: 'layers draft', exact: true})
      .inputValue()) === 'scaled-retained',
    'Scaled shell content became inaccessible'
  );
  return {
    ok: true,
    checks: [
      'keyboard placement',
      'keyboard resizing',
      'portalled dropdown',
      'Escape drag cancellation',
      'pointer view transfer',
      'navigation reorder',
      'dock overlay attachment',
      'scaled shell input',
    ],
  };
}
