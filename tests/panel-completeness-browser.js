async function panelCompleteness(page) {
  const assert = (value, message) => {
    if (!value) throw new Error(message);
  };
  await page.goto(
    'http://127.0.0.1:1489/tests/fixtures/unified-layout/index.html'
  );
  const panel = page.getByRole('region', {name: 'Parameters', exact: true});
  const main = page.getByRole('textbox', {
    name: 'parameters draft',
    exact: true,
  });
  await main.fill('retained-main');
  for (const edge of ['top', 'bottom', 'left', 'right']) {
    await page
      .getByRole('textbox', {name: `fixed-${edge} draft`, exact: true})
      .fill(`saved-${edge}`);
    await page
      .getByRole('button', {name: `fixed-${edge} counter`, exact: true})
      .click();
  }
  await page.getByRole('button', {name: 'Header action', exact: true}).click();
  assert(
    (await page.evaluate(() => window.unifiedFixture.actions.count)) === 1,
    'Header action did not use the shared action control'
  );
  const state = await page.evaluate(() => ({
    snapshot: window.unifiedFixture.frame.exportLayout(),
    mounts: {...window.unifiedFixture.mounts},
  }));
  const original = await panel.boundingBox();
  await page.getByRole('button', {name: 'Maximize panel', exact: true}).click();
  const maximized = await panel.boundingBox();
  const body = await page.locator('.unified-layout').boundingBox();
  const status = await page
    .getByRole('contentinfo', {name: 'Status bar'})
    .boundingBox();
  assert(
    Math.abs(maximized.x - body.x) < 1 &&
      Math.abs(maximized.y - body.y) < 1 &&
      Math.abs(maximized.width - body.width) < 1 &&
      Math.abs(maximized.y + maximized.height - status.y) < 1,
    'Maximized panel does not cover the area between title and status'
  );
  assert(
    (await page
      .locator('[data-surface-kind="navigationBar"]')
      .getAttribute('inert')) !== null,
    'Covered nav bar remains keyboard interactive'
  );
  assert(
    await page.evaluate(
      (snapshot) =>
        JSON.stringify(window.unifiedFixture.frame.exportLayout()) ===
        JSON.stringify(snapshot),
      state.snapshot
    ),
    'Maximize rewrote preferred geometry or presentation'
  );
  await page.getByRole('button', {name: 'Restore panel', exact: true}).click();
  assert(
    Math.abs((await panel.boundingBox()).width - original.width) < 1,
    'Restore lost panel size'
  );
  await page
    .getByRole('button', {name: 'Hide Parameters', exact: true})
    .click();
  assert((await main.count()) === 0, 'Closing left the content accessible');
  const toolbar = page.getByRole('toolbar', {
    name: 'Parameters items',
    exact: true,
  });
  assert(await toolbar.isVisible(), 'Closing removed the panel bar');
  const item = toolbar.getByRole('button', {name: 'Parameters', exact: true});
  if (await item.count()) await item.click();
  else {
    await toolbar
      .getByRole('button', {name: 'More panel items', exact: true})
      .click();
    await page
      .locator('.frame-menu')
      .getByText('Parameters', {exact: true})
      .click();
  }
  assert(
    (await main.inputValue()) === 'retained-main',
    'Collapse/reopen remounted main content'
  );
  for (const edge of ['top', 'bottom', 'left', 'right'])
    assert(
      (await page
        .getByRole('textbox', {name: `fixed-${edge} draft`, exact: true})
        .inputValue()) === `saved-${edge}`,
      `Collapse lost fixed ${edge} state`
    );
  await page.evaluate(() =>
    window.unifiedFixture.frame.panels.moveItem('parameters-view', {
      panelId: 'layers',
    })
  );
  assert(
    (await main.inputValue()) === 'retained-main',
    'Transfer remounted main content'
  );
  for (const edge of ['top', 'bottom', 'left', 'right'])
    assert(
      (await page
        .getByRole('textbox', {name: `fixed-${edge} draft`, exact: true})
        .inputValue()) === `saved-${edge}`,
      `Transfer lost fixed ${edge} state`
    );
  await page.evaluate(
    (snapshot) => window.unifiedFixture.frame.restoreLayout(snapshot),
    state.snapshot
  );
  for (const edge of ['left', 'right', 'top', 'bottom']) {
    await page.evaluate((edge) => {
      const panel = window.unifiedFixture.frame.panels.get('parameters');
      panel.bars.get('main').setEdge(edge);
      panel.close();
    }, edge);
    const bar = page.getByRole('toolbar', {
      name: 'Parameters items',
      exact: true,
    });
    assert(await bar.isVisible(), `Collapsed ${edge} bar disappeared`);
    const direct = bar.getByRole('button', {name: 'Parameters', exact: true});
    if (await direct.count()) await direct.click();
    else {
      await bar
        .getByRole('button', {name: 'More panel items', exact: true})
        .click();
      await page
        .locator('.frame-menu')
        .getByText('Parameters', {exact: true})
        .click();
    }
    assert(
      (await main.inputValue()) === 'retained-main',
      `Reopening ${edge} bar lost item state`
    );
  }
  await page.evaluate(() =>
    window.unifiedFixture.frame.panels.get('parameters').bars.register({
      id: 'locked',
      edge: 'bottom',
      allowSizeChange: false,
      allowDisplayChange: true,
    })
  );
  await panel.locator('[data-panel-bar-id="locked"]').click({button: 'right'});
  assert(
    await page
      .getByRole('menuitem', {name: 'Panel Bar Size', exact: true})
      .isDisabled(),
    'Locked bar size is still offered'
  );
  assert(
    !(await page
      .getByRole('menuitem', {name: 'Panel Bar Display', exact: true})
      .isDisabled()),
    'Independent bar display was incorrectly locked'
  );
  await page.keyboard.press('Escape');
  await page.evaluate(() =>
    window.unifiedFixture.frame.panels
      .get('parameters')
      .bars.get('locked')
      .setSize('compact')
  );
  assert(
    (await panel
      .locator('[data-panel-bar-id="locked"]')
      .getAttribute('data-size')) === 'compact',
    'User lock blocked trusted host setter'
  );
  assert(
    await page.evaluate(
      (mounts) =>
        Object.entries(mounts).every(
          ([id, count]) => window.unifiedFixture.mounts[id] === count
        ),
      state.mounts
    ),
    'Presentation changes remounted a contributed component'
  );
  await page.evaluate((snapshot) => {
    const frame = window.unifiedFixture.frame;
    frame.restoreLayout(snapshot);
    frame.placement.place(
      {kind: 'panel', id: 'parameters'},
      {mode: 'floating', bounds: {x: 100, y: 100, width: 360, height: 300}}
    );
  }, state.snapshot);
  const floatBefore = await panel.boundingBox();
  const floatSnapshot = await page.evaluate(() =>
    JSON.stringify(window.unifiedFixture.frame.placement.exportSnapshot())
  );
  await page.getByRole('button', {name: 'Maximize panel', exact: true}).click();
  assert(
    (await page.locator('.unified-floating-resize').count()) === 0,
    'Maximized floating panel still exposes resize handles'
  );
  await page.getByRole('button', {name: 'Restore panel', exact: true}).click();
  await page.evaluate(() =>
    window.unifiedFixture.frame.panels.get('parameters').close()
  );
  assert(
    (await panel.boundingBox()).height < floatBefore.height / 2,
    'Closed floating panel retained an empty content rectangle'
  );
  assert(
    (await page.evaluate(() =>
      JSON.stringify(window.unifiedFixture.frame.placement.exportSnapshot())
    )) === floatSnapshot,
    'Floating collapse or maximize rewrote preferred bounds'
  );
  await page.evaluate(() =>
    window.unifiedFixture.frame.panels.get('parameters').open()
  );
  assert(
    Math.abs((await panel.boundingBox()).height - floatBefore.height) < 1,
    'Floating reopen lost preferred bounds'
  );
  await page.evaluate(() => {
    const panel = window.unifiedFixture.frame.panels.get('parameters');
    panel.registerItem({
      id: 'headerless',
      label: 'Headerless',
      showHeader: false,
      maximizable: true,
      component: {render: () => 'Headerless content'},
      fixed: {
        top: window.unifiedFixture.frame.panels.getItem('parameters-view').fixed
          .top,
      },
    });
    panel.open('headerless');
  });
  assert(
    (await panel.locator('.unified-item-header').count()) === 0,
    'showHeader=false still renders the title row'
  );
  assert(
    await page
      .getByRole('textbox', {name: 'fixed-top draft', exact: true})
      .isVisible(),
    'Hiding header removed fixed top content'
  );
  await page
    .getByText('Headerless content', {exact: true})
    .click({button: 'right'});
  await page
    .getByRole('menuitem', {name: 'Maximize panel', exact: true})
    .click();
  assert(
    await page.evaluate(
      () => window.unifiedFixture.frame.panels.get('parameters').maximized.value
    ),
    'Headerless item cannot maximize from its panel menu'
  );
  await page.evaluate(() =>
    window.unifiedFixture.frame.panels.get('parameters').disable()
  );
  assert(
    (await page.evaluate(
      () => window.unifiedFixture.frame.panels.maximizedPanelId.value
    )) === null,
    'Disabling a maximized panel trapped the shell'
  );
  return {
    ok: true,
    checks: [
      'four fixed regions',
      'header actions',
      'full-boundary maximize',
      'restore geometry',
      'covered chrome inert',
      'collapse to bar',
      'retained main and fixed state',
      'item transfer',
      'headerless content',
      'headerless menu maximize',
      'disable repair',
      'four collapse edges',
      'independent bar locks',
      'floating collapse and maximize',
    ],
  };
}
