async function unifiedLayoutBrowser(page) {
  const assert = (value, reason) => {
    if (!value) throw new Error(reason);
  };
  await page.goto(
    'http://127.0.0.1:1489/tests/fixtures/unified-layout/index.html'
  );
  await page
    .getByRole('textbox', {name: 'layers draft', exact: true})
    .waitFor();
  await page
    .getByRole('textbox', {name: 'layers draft', exact: true})
    .fill('retained-layer-draft');
  await page.getByRole('button', {name: 'layers counter', exact: true}).click();
  const baseline = await page.evaluate(() => ({
    mounts: {...window.unifiedFixture.mounts},
    snapshot: window.unifiedFixture.frame.exportLayout(),
  }));
  const changed = await page.evaluate(() =>
    window.unifiedFixture.frame.panels.get('layers').move('workspace', 'below')
  );
  assert(changed.ok, 'Panel relative move must succeed');
  await page
    .getByRole('textbox', {name: 'layers draft', exact: true})
    .waitFor();
  assert(
    (await page
      .getByRole('textbox', {name: 'layers draft', exact: true})
      .inputValue()) === 'retained-layer-draft',
    'Panel move lost local input state'
  );
  assert(
    (await page
      .getByRole('button', {name: 'layers counter', exact: true})
      .textContent()) === 'Count 1',
    'Panel move lost local counter'
  );
  await page.evaluate(() => {
    const p = window.unifiedFixture.frame.panels.get('layers');
    p.close();
    p.open();
  });
  assert(
    (await page
      .getByRole('textbox', {name: 'layers draft', exact: true})
      .inputValue()) === 'retained-layer-draft',
    'Closing content lost local input'
  );
  await page.evaluate(() =>
    window.unifiedFixture.frame.panels.moveView('layers-view', {
      panelId: 'parameters',
    })
  );
  await page
    .getByRole('textbox', {name: 'layers draft', exact: true})
    .waitFor();
  assert(
    (await page
      .getByRole('textbox', {name: 'layers draft', exact: true})
      .inputValue()) === 'retained-layer-draft',
    'View transfer lost local input'
  );
  await page.getByRole('button', {name: 'Run action', exact: true}).click();
  assert(
    (await page.evaluate(() => window.unifiedFixture.actions.count)) === 1,
    'Navigation action failed'
  );
  const restored = await page.evaluate(
    (snapshot) => window.unifiedFixture.frame.restoreLayout(snapshot),
    baseline.snapshot
  );
  assert(restored.ok, 'Full layout restore failed');
  await page
    .getByRole('textbox', {name: 'layers draft', exact: true})
    .waitFor();
  assert(
    (await page
      .getByRole('textbox', {name: 'layers draft', exact: true})
      .inputValue()) === 'retained-layer-draft',
    'Restore lost retained view state'
  );
  const mounts = await page.evaluate(() => ({...window.unifiedFixture.mounts}));
  for (const id of Object.keys(baseline.mounts))
    assert(mounts[id] === baseline.mounts[id], `Unexpected ${id} remount`);
  const floated = await page.evaluate(() =>
    window.unifiedFixture.frame.placement.place(
      {kind: 'panel', id: 'layers'},
      {mode: 'floating', bounds: {x: 10000, y: 10000, width: 280, height: 250}}
    )
  );
  assert(floated.ok, 'Float placement failed');
  await page
    .getByRole('textbox', {name: 'layers draft', exact: true})
    .waitFor();
  const box = await page
    .getByRole('region', {name: 'Layers', exact: true})
    .boundingBox();
  const viewport = page.viewportSize() ?? {width: 1280, height: 720};
  assert(
    box &&
      box.x >= 0 &&
      box.y >= 0 &&
      box.x + box.width <= viewport.width + 1 &&
      box.y + box.height <= viewport.height + 1,
    'Floating surface escaped shell bounds'
  );
  await page.evaluate(
    (snapshot) => window.unifiedFixture.frame.restoreLayout(snapshot),
    baseline.snapshot
  );
  const locked = await page.evaluate(() => {
    const f = window.unifiedFixture.frame;
    f.placement.configure({
      user: {
        move: false,
        resize: false,
        float: false,
        moveViews: false,
        reorder: false,
        hide: false,
        close: false,
      },
    });
    const before = JSON.stringify(f.placement.exportSnapshot());
    const result = f.placement.request({
      kind: 'move',
      sourceId: 'layers-node',
      targetId: 'workspace',
      side: 'below',
    });
    return (
      !result.ok &&
      before === JSON.stringify(f.placement.exportSnapshot()) &&
      !f.panels.requestViewMove('layers-view', {panelId: 'parameters'})
    );
  });
  assert(locked, 'Fixed layout user policies changed state');
  assert(
    (await page.evaluate(
      () => window.unifiedFixture.second.panels.get('layers').views.value[0].id
    )) === 'layers-view',
    'Another Frame was mutated'
  );
  return {
    ok: true,
    checks: [
      'panel move retention',
      'hide retention',
      'view transfer retention',
      'navigation action',
      'snapshot retention',
      'floating bounds',
      'fixed user layout',
      'Frame isolation',
    ],
  };
}
