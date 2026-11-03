async function dragConsistency(page) {
  const assert = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  await page.mouse.up();
  await page.goto(
    'http://127.0.0.1:1489/tests/fixtures/workspace-tabs/index.html'
  );
  const alpha = page
    .locator('#first')
    .getByRole('tab', {name: 'Alpha', exact: true});
  const beta = page
    .locator('#first')
    .getByRole('tab', {name: 'Beta', exact: true});
  const from = await alpha.boundingBox();
  const to = await beta.boundingBox();
  await page.mouse.move(from.x + 10, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width - 8, to.y + to.height / 2, {steps: 12});
  assert(
    (await page.locator('[data-frame-drag-shield]').count()) === 1,
    'Workspace tabs bypass shared interaction blocking'
  );
  assert(
    (await page.locator('.unified-drag-preview').textContent()).includes(
      'Alpha'
    ),
    'Workspace tabs bypass the shared source preview'
  );
  await page.mouse.up();
  assert(
    await page.evaluate(
      () => window.__workspaceFrame.workspace.tabs.value[1].id === 'alpha'
    ),
    'Workspace tab reorder failed'
  );
  assert(
    (await page.locator('[data-frame-drag-shield]').count()) === 0,
    'Workspace drop retained interaction lock'
  );
  await page.evaluate(() =>
    window.__workspaceFrame.placement.configure({
      dragPreview: (source) => ({
        component: {
          props: ['source'],
          render() {
            return `Custom ${this.source.kind} ${this.source.label}`;
          },
        },
      }),
    })
  );
  const current = await alpha.boundingBox();
  await page.mouse.move(current.x + 10, current.y + current.height / 2);
  await page.mouse.down();
  await page.mouse.move(current.x + 30, current.y + current.height / 2, {
    steps: 4,
  });
  assert(
    (await page.locator('.unified-drag-preview').textContent()).includes(
      'Custom workspaceTab Alpha'
    ),
    'Workspace tab custom preview was not used'
  );
  await page.keyboard.press('Escape');
  await page.mouse.up();
  const destination = await page.evaluate(() => {
    const w = window.__workspaceFrame.workspace;
    w.configure({newPaneMode: 'tabs'});
    const paneId = w.split('right', 'pane-1');
    w.configurePaneTabs(paneId, {showSingleTab: true});
    w.registerTab(paneId, {id: 'gamma', title: 'Gamma'});
    return paneId;
  });
  const sourceBox = await alpha.boundingBox();
  const gamma = await page
    .locator('#first')
    .getByRole('tab', {name: 'Gamma', exact: true})
    .boundingBox();
  const mounts = await page.evaluate(() => window.__workspaceMounts());
  await page.mouse.move(sourceBox.x + 10, sourceBox.y + sourceBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(gamma.x + 10, gamma.y + gamma.height / 2, {steps: 12});
  await page.mouse.up();
  assert(
    await page.evaluate(
      (paneId) =>
        window.__workspaceFrame.workspace.tabs.value.find(
          (tab) => tab.id === 'alpha'
        ).paneId === paneId,
      destination
    ),
    'Cross-pane pointer transfer failed'
  );
  assert(
    await page.evaluate(
      (before) =>
        JSON.stringify(window.__workspaceMounts()) === JSON.stringify(before),
      mounts
    ),
    'Pointer transfer remounted tab content'
  );

  const movedAlpha = await alpha.boundingBox();
  await page.evaluate(() =>
    window.__otherFrame.workspace.configurePaneTabs('pane-1', {
      showSingleTab: true,
      allowMove: true,
    })
  );
  const other = page
    .locator('#second')
    .getByRole('tab', {name: 'Other', exact: true});
  const otherBox = await other.boundingBox();
  await page.mouse.move(
    movedAlpha.x + 10,
    movedAlpha.y + movedAlpha.height / 2
  );
  await page.mouse.down();
  await page.mouse.move(otherBox.x + 10, otherBox.y + otherBox.height / 2, {
    steps: 12,
  });
  assert(
    await other.evaluate((el) => !el.matches(':hover')),
    'Workspace drag hovers a different Frame instance'
  );
  await page.mouse.up();
  assert(
    await page.evaluate(
      (paneId) =>
        window.__workspaceFrame.workspace.tabs.value.find(
          (tab) => tab.id === 'alpha'
        ).paneId === paneId,
      destination
    ),
    'Workspace tab crossed Frame instances'
  );
  const workspaceSash = page
    .locator('#first')
    .getByRole('separator', {name: 'Resize workspace columns', exact: true});
  const sashBox = await workspaceSash.boundingBox();
  const ratio = await page.evaluate(
    () => window.__workspaceFrame.workspace.root.value.ratio
  );
  await page.mouse.move(
    sashBox.x + sashBox.width / 2,
    sashBox.y + sashBox.height / 2
  );
  await page.mouse.down();
  await page.mouse.move(sashBox.x + 35, sashBox.y + sashBox.height / 2, {
    steps: 8,
  });
  assert(
    (await page.locator('[data-frame-drag-shield]').count()) === 1,
    'Workspace divider bypasses interaction blocking'
  );
  await page.keyboard.press('Escape');
  await page.mouse.up();
  assert(
    await page.evaluate(
      (before) => window.__workspaceFrame.workspace.root.value.ratio === before,
      ratio
    ),
    'Divider cancellation lost preferred geometry'
  );
  await page.goto(
    'http://127.0.0.1:1489/tests/fixtures/unified-layout/index.html'
  );
  await page.evaluate(() => {
    window.unifiedFixture.frame.placement.configure({
      dragPreview: (source) => ({label: `${source.kind}: ${source.label}`}),
    });
    const probe = document.createElement('button');
    probe.id = 'drag-audit-probe';
    probe.textContent = 'Background';
    probe.style.cssText =
      'position:fixed;left:400px;top:300px;width:100px;height:40px;z-index:1000';
    document.body.append(probe);
  });
  const panel = page.getByRole('region', {name: 'Parameters', exact: true});
  const sources = [
    ['panel', panel.locator('.unified-item-header'), false],
    ['dock', page.getByRole('group', {name: 'Tools', exact: true}), false],
    [
      'navigationBar',
      page.getByRole('group', {name: 'Main navigation', exact: true}),
      true,
    ],
    [
      'panelItem',
      panel.getByRole('button', {name: 'Parameters', exact: true}),
      false,
    ],
    [
      'navigationItem',
      page.getByRole('button', {name: 'Run action', exact: true}),
      false,
    ],
  ];
  for (const [kind, locator, right] of sources) {
    const box = await locator.boundingBox();
    const x = right ? box.x + box.width - 8 : box.x + 5,
      y = box.y + 5;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 16, y + 16, {steps: 5});
    assert(
      (await page.locator('.unified-drag-preview').textContent()).startsWith(
        `${kind}:`
      ),
      `${kind} bypassed custom preview policy`
    );
    await page.mouse.move(450, 320, {steps: 10});
    assert(
      (await page.locator('[data-frame-drag-shield]').count()) === 1,
      `${kind} bypassed interaction blocking`
    );
    assert(
      await page
        .locator('#drag-audit-probe')
        .evaluate((el) => !el.matches(':hover')),
      `${kind} still hovers background controls`
    );
    await page.keyboard.press('Escape');
    await page.mouse.up();
    assert(
      (await page.locator('[data-frame-drag-shield]').count()) === 0,
      `${kind} leaked the shared shield`
    );
  }
  await page.evaluate(() =>
    window.unifiedFixture.frame.openModal({
      id: 'drag-audit',
      title: 'Audit dialog',
      component: {render: () => null},
      width: 400,
      height: 260,
      maximized: false,
    })
  );
  const modal = page.getByRole('dialog', {name: 'Audit dialog', exact: true});
  const modalHeader = await modal.locator('.frame-modal-header').boundingBox();
  const beforeModal = await modal.boundingBox();
  await page.mouse.move(modalHeader.x + 20, modalHeader.y + 15);
  await page.mouse.down();
  await page.mouse.move(modalHeader.x + 65, modalHeader.y + 45, {steps: 8});
  assert(
    (await page.locator('[data-frame-drag-shield]').count()) === 1,
    'Dialog movement bypasses interaction blocking'
  );
  assert(
    (await page.locator('.frame-modal-drag-preview').textContent()).includes(
      'Audit dialog'
    ),
    'Dialog movement has no preview'
  );
  await page.keyboard.press('Escape');
  await page.mouse.up();
  assert(
    Math.abs((await modal.boundingBox()).x - beforeModal.x) < 1,
    'Escape did not restore dialog geometry'
  );
  await page.evaluate(() =>
    window.unifiedFixture.frame.closeModal('drag-audit')
  );

  await page.goto(
    'http://127.0.0.1:1489/tests/fixtures/reorder-list/index.html'
  );
  const list = page.getByRole('group', {name: 'First', exact: true});
  await list.getByRole('button', {name: 'a', exact: true}).click();
  await list
    .getByRole('button', {name: 'c', exact: true})
    .click({modifiers: ['Shift']});
  assert(
    (await page.locator('#selected').textContent()) === 'a,b,c',
    'Range selection changed during drag unification'
  );
  await list
    .getByRole('button', {name: 'c', exact: true})
    .press('Alt+ArrowDown');
  const selectionSource = await list
    .getByRole('button', {name: 'a', exact: true})
    .boundingBox();
  const selectionTarget = await list
    .getByRole('button', {name: 'd', exact: true})
    .boundingBox();
  await page.mouse.move(selectionSource.x + 10, selectionSource.y + 10);
  await page.mouse.down();
  await page.mouse.move(selectionTarget.x + 10, selectionTarget.y + 3, {
    steps: 10,
  });
  assert(
    (await page.locator('[data-test-preview]').textContent()).includes(
      'Moving 3: a,b,c'
    ),
    'Multi-item custom preview was lost'
  );
  await page.mouse.up();
  assert(
    (await page.locator('#order').textContent()) === 'a,b,c,d',
    'Pointer move lost selected-group ordering'
  );
  const row = await list
    .getByRole('button', {name: 'a', exact: true})
    .boundingBox();
  await page.mouse.move(row.x + 10, row.y + 10);
  await page.mouse.down();
  await page.mouse.move(row.x + 10, row.y + 70, {steps: 8});
  assert(
    (await page.locator('[data-frame-drag-shield]').count()) === 1,
    'Reorder lists bypass interaction blocking'
  );
  assert(
    await page.locator('.frame-reorder-preview').isVisible(),
    'Reorder lists have no source preview'
  );
  await page.keyboard.press('Escape');
  await page.mouse.up();
  assert(
    (await page.locator('[data-frame-drag-shield]').count()) === 0,
    'Reorder cancellation retained interaction blocking'
  );
  return {
    ok: true,
    checks: [
      'all named shell surfaces and items',
      'custom previews for every shell drag type',
      'background blocked for every shell drag type',
      'workspace reorder and cross-pane retention',
      'workspace custom preview',
      'dialog preview, blocking and Escape restore',
      'standalone reorder preview and blocking',
    ],
  };
}
