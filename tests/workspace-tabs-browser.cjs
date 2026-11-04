const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({channel: 'chrome'});
  try {
    const page = await browser.newPage({viewport: {width: 1280, height: 1000}});
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(
      `${process.env.FRAME_TEST_URL || 'http://localhost:1455'}/@fs/${path.join(__dirname, 'fixtures/workspace-tabs/index.html').replaceAll('\\', '/')}`
    );
    const first = page.locator('#first'),
      second = page.locator('#second');
    await first.getByRole('tab', {name: 'Alpha', exact: true}).waitFor();
    await page.mouse.move(1200, 950);
    assert.equal(
      await first
        .getByRole('button', {name: 'Close Alpha', exact: true})
        .evaluate((el) => getComputedStyle(el).opacity),
      '1'
    );
    assert.equal(
      await first
        .getByRole('button', {name: 'Close Alpha', exact: true})
        .evaluate((el) => el.classList.contains('frame-icon-button')),
      true
    );
    await first.getByRole('tab', {name: 'Alpha', exact: true}).hover();
    assert.equal(
      await first
        .getByRole('button', {name: 'Close Alpha', exact: true})
        .evaluate((el) => getComputedStyle(el).opacity),
      '1'
    );
    assert.equal(
      await first
        .locator('.workspace-tab-bar')
        .evaluate((el) => getComputedStyle(el).borderBottomWidth),
      '0px'
    );
    assert.equal(
      await first
        .locator('.workspace-tab-item.selected')
        .evaluate((el) => getComputedStyle(el).backgroundColor),
      await first
        .locator('.workspace-pane')
        .evaluate((el) => getComputedStyle(el).backgroundColor)
    );
    assert(
      parseFloat(
        await first
          .locator('.workspace-pane')
          .evaluate((el) => getComputedStyle(el).borderTopLeftRadius)
      ) > 0
    );
    await page.evaluate(() =>
      window.__workspaceFrame.workspace.configurePaneTabs('pane-1', {
        display: 'icons',
      })
    );
    assert.equal(
      await first.locator('.workspace-tab-list .workspace-tab-title').count(),
      0
    );
    const iconBox = await first.locator('[data-tab-id="alpha"]').boundingBox();
    const iconCloseBox = await first
      .getByRole('button', {name: 'Close Alpha', exact: true})
      .boundingBox();
    assert(
      Math.abs(
        iconBox.x + iconBox.width / 2 - iconCloseBox.x - iconCloseBox.width / 2
      ) < 1
    );
    await page.evaluate(() =>
      window.__workspaceFrame.workspace.activateTab('beta')
    );
    await page.mouse.move(1200, 950);
    const inactiveIconBox = await first
      .locator('[data-tab-id="alpha"]')
      .boundingBox();
    assert.equal(iconBox.width, inactiveIconBox.width);
    assert.equal(
      await first
        .getByRole('button', {name: 'Close Alpha', exact: true})
        .evaluate((el) => getComputedStyle(el).opacity),
      '0'
    );
    await page.evaluate(() =>
      window.__workspaceFrame.workspace.activateTab('alpha')
    );
    assert.equal(
      await first.getByRole('tab', {name: 'Alpha', exact: true}).count(),
      1
    );
    await page.evaluate(() =>
      window.__workspaceFrame.workspace.configurePaneTabs('pane-1', {
        display: 'text',
      })
    );
    assert.equal(
      await first
        .locator('.workspace-tab-list .workspace-tab-trigger .frame-icon')
        .count(),
      0
    );
    await page.evaluate(() =>
      window.__workspaceFrame.workspace.configurePaneTabs('pane-1', {
        display: 'both',
      })
    );
    await page.evaluate(() => {
      const w = window.__workspaceFrame.workspace;
      const data = new DataTransfer();
      data.setData(w.dragMime, w.tabDragData('alpha'));
      document.querySelector('[data-tab-id="beta"]').dispatchEvent(
        new DragEvent('dragover', {
          bubbles: true,
          cancelable: true,
          dataTransfer: data,
        })
      );
    });
    await first.locator('[data-tab-id="beta"].drop-before').waitFor();
    await page.evaluate(() => window.__workspaceFrame.workspace.endTabDrag());
    await page.evaluate(() => {
      const w = window.__workspaceFrame.workspace;
      w.setTabPinned('beta', true);
      const data = new DataTransfer();
      data.setData(w.dragMime, w.tabDragData('alpha'));
      document.querySelector('[data-tab-id="beta"]').dispatchEvent(
        new DragEvent('dragover', {
          bubbles: true,
          cancelable: true,
          dataTransfer: data,
        })
      );
    });
    await first.locator('.workspace-tab-drop-end').waitFor();
    await page.evaluate(() => {
      const w = window.__workspaceFrame.workspace;
      w.endTabDrag();
      w.setTabPinned('beta', false);
    });
    await first.getByRole('button', {name: 'Counter', exact: true}).click();
    await first.getByRole('tab', {name: 'Beta', exact: true}).click();
    await first.getByRole('tab', {name: 'Alpha', exact: true}).click();
    await first
      .getByRole('tab', {name: 'Alpha', exact: true})
      .press('ArrowRight');
    assert.equal(
      await first
        .getByRole('tab', {name: 'Beta', exact: true})
        .getAttribute('aria-selected'),
      'true'
    );
    await first
      .getByRole('tab', {name: 'Beta', exact: true})
      .press('ArrowLeft');
    assert.equal(
      await first
        .getByRole('tab', {name: 'Alpha', exact: true})
        .getAttribute('aria-selected'),
      'true'
    );
    assert.equal(
      await first
        .getByRole('button', {name: 'Counter', exact: true})
        .textContent(),
      'Count 1'
    );
    assert.deepEqual(await page.evaluate(() => window.__workspaceMounts()), {
      mounts: 1,
      unmounts: 0,
    });
    const added = await page.evaluate(() =>
      window.__workspaceFrame.splitWorkspace('right')
    );
    assert.equal(await first.getByRole('tablist').count(), 1);
    assert.equal(
      await page.evaluate(
        () =>
          window.__workspaceFrame.workspace.tabs.value.find(
            (t) => t.id === 'alpha'
          ).paneId
      ),
      'pane-1'
    );
    await page.evaluate(
      (id) => window.__workspaceFrame.workspace.moveTab('alpha', id),
      added
    );
    assert.equal(await first.getByRole('tablist').count(), 2);
    assert.equal(await first.locator('.pane-close').count(), 0);
    assert.equal(
      await first
        .getByRole('button', {name: 'Counter', exact: true})
        .textContent(),
      'Count 1'
    );
    assert.deepEqual(await page.evaluate(() => window.__workspaceMounts()), {
      mounts: 1,
      unmounts: 0,
    });
    await page.evaluate(() =>
      window.__workspaceFrame.workspace.configure({tabs: {allowMove: false}})
    );
    await first
      .getByRole('tab', {name: 'Alpha', exact: true})
      .dragTo(
        first.locator('[data-pane-id="pane-1"] .workspace-tab-content-host')
      );
    assert.equal(
      await page.evaluate(
        () =>
          window.__workspaceFrame.workspace.tabs.value.find(
            (t) => t.id === 'alpha'
          ).paneId
      ),
      added
    );
    await page.evaluate(() =>
      window.__workspaceFrame.workspace.configure({tabs: {allowMove: true}})
    );
    await first
      .getByRole('tab', {name: 'Alpha', exact: true})
      .dragTo(
        first.locator('[data-pane-id="pane-1"] .workspace-tab-content-host')
      );
    await page.waitForFunction(
      () =>
        window.__workspaceFrame.workspace.tabs.value.find(
          (t) => t.id === 'alpha'
        ).paneId === 'pane-1'
    );
    assert.equal(
      await first
        .getByRole('button', {name: 'Counter', exact: true})
        .textContent(),
      'Count 1'
    );
    await page.evaluate(
      (id) => window.__workspaceFrame.workspace.moveTab('alpha', id),
      added
    );
    await first
      .getByRole('tablist')
      .first()
      .dblclick({position: {x: 350, y: 15}});
    await page.waitForFunction(
      () => window.__workspaceFrame.workspace.tabs.value.length === 3
    );
    await first
      .locator('[data-tab-content="tab-1"] .pane-placeholder img')
      .waitFor();
    const emptyTab = await first
      .locator('[data-tab-content="tab-1"]')
      .boundingBox();
    const emptyLogo = await first
      .locator('[data-tab-content="tab-1"] .pane-placeholder img')
      .boundingBox();
    assert(
      Math.abs(
        emptyTab.y + emptyTab.height / 2 - emptyLogo.y - emptyLogo.height / 2
      ) < 2,
      'new-tab logo must be centered'
    );
    await first
      .getByRole('button', {name: 'Close New tab', exact: true})
      .click();
    await page.waitForFunction(
      () => window.__workspaceFrame.workspace.tabs.value.length === 2
    );
    await second.getByRole('tab', {name: 'Other', exact: true}).click();
    await page.keyboard.press('Control+t');
    assert.equal(await second.getByRole('tab').count(), 2);
    assert.equal(await first.getByRole('tab').count(), 2);
    await page.keyboard.press('Control+w');
    assert.equal(await second.getByRole('tab').count(), 1);
    await page.keyboard.press('Control+w');
    await second
      .getByRole('tab', {name: 'Other', exact: true})
      .waitFor({state: 'detached'});
    assert.equal(await second.getByRole('tablist').count(), 0);
    await second.locator('.pane-placeholder img').waitFor();
    assert.equal(
      await second
        .locator('.pane-placeholder img')
        .evaluate((el) => getComputedStyle(el).userSelect),
      'none'
    );
    await page.evaluate(() =>
      window.__otherFrame.workspace.configure({tabs: {allowCreate: false}})
    );
    await second
      .locator('.pane-placeholder')
      .dblclick({position: {x: 30, y: 30}});
    assert.equal(await second.getByRole('tab').count(), 0);
    await page.evaluate(() =>
      window.__otherFrame.workspace.configure({tabs: {allowCreate: true}})
    );
    await second
      .locator('.pane-placeholder')
      .dblclick({position: {x: 30, y: 30}});
    await second.getByRole('tab', {name: 'New tab', exact: true}).waitFor();
    await first
      .getByRole('tab', {name: 'Alpha', exact: true})
      .click({button: 'right'});
    await page.getByRole('menuitem', {name: 'Pin', exact: true}).click();
    assert.equal(
      await first
        .getByRole('button', {name: 'Unpin Alpha', exact: true})
        .count(),
      1
    );
    await first
      .getByRole('tab', {name: 'Alpha', exact: true})
      .click({button: 'middle'});
    assert.equal(
      await first.getByRole('tab', {name: 'Alpha', exact: true}).count(),
      1
    );
    await first.getByRole('button', {name: 'Unpin Alpha', exact: true}).click();
    await first
      .getByRole('tab', {name: 'Alpha', exact: true})
      .click({button: 'middle'});
    await first
      .getByRole('tab', {name: 'Alpha', exact: true})
      .waitFor({state: 'detached'});
    assert.equal(
      await first.getByRole('tab', {name: 'Alpha', exact: true}).count(),
      0
    );
    assert.equal(
      await page.evaluate(() => window.__workspaceMounts().unmounts),
      1
    );
    await page.evaluate(() => {
      const w = window.__workspaceFrame.workspace;
      for (let i = 0; i < 50; i++)
        w.registerTab('pane-1', {id: `many-${i}`, title: `Document ${i}`});
      w.activateTab('many-49');
    });
    const scroll = first.locator(
      '[data-pane-id="pane-1"] .workspace-tab-scroll'
    );
    await first.getByRole('button', {name: 'More Tabs', exact: true}).waitFor();
    assert(await scroll.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
    await first.getByRole('button', {name: 'More Tabs', exact: true}).click();
    await page
      .getByRole('menuitemcheckbox', {name: 'Document 31', exact: true})
      .hover();
    const overflowRow = page
      .getByRole('menuitemcheckbox', {name: 'Document 31', exact: true})
      .locator('..');
    const rowBox = await overflowRow.boundingBox();
    const labelBox = await page
      .getByRole('menuitemcheckbox', {name: 'Document 31', exact: true})
      .boundingBox();
    const closeBox = await page
      .getByRole('button', {name: 'Close Document 31', exact: true})
      .boundingBox();
    assert(
      Math.abs(rowBox.width - labelBox.width) < 1,
      'label and close must share the full-width row'
    );
    assert(
      closeBox.x >= labelBox.x &&
        closeBox.x + closeBox.width <= labelBox.x + labelBox.width
    );
    await page
      .getByRole('button', {name: 'Close Document 31', exact: true})
      .click();
    await page.waitForFunction(
      () =>
        !window.__workspaceFrame.workspace.tabs.value.some(
          (t) => t.id === 'many-31'
        )
    );
    assert.equal(
      await page.evaluate(
        () => window.__workspaceFrame.workspace.activeTabs.value['pane-1']
      ),
      'many-49'
    );
    await page.getByRole('menu', {name: 'More Tabs', exact: true}).waitFor();
    await page
      .getByRole('menuitemcheckbox', {name: 'Document 30', exact: true})
      .click();
    await first.getByRole('tab', {name: 'Document 30', exact: true}).waitFor();
    await page.evaluate(() =>
      document.documentElement.style.setProperty(
        '--frame-workspace-tab-strip',
        'rgb(30, 50, 70)'
      )
    );
    assert.equal(
      await first
        .locator('.workspace-tab-bar')
        .first()
        .evaluate((el) => getComputedStyle(el).backgroundColor),
      'rgb(30, 50, 70)'
    );
    await page.evaluate(() => {
      const w = window.__workspaceFrame.workspace;
      w.configure({newPaneMode: 'tabs'});
      const pane = w.split('right');
      w.registerTab(pane, {id: 'last-in-pane', title: 'Last in pane'});
    });
    await first.getByRole('tab', {name: 'Last in pane', exact: true}).click();
    await page.keyboard.press('Control+w');
    await first
      .getByRole('tab', {name: 'Last in pane', exact: true})
      .waitFor({state: 'detached'});
    assert.equal(
      await page.evaluate(
        () => document.activeElement.closest('#first') !== null
      ),
      true
    );
    await page.evaluate(() => {
      const w = window.__workspaceFrame.workspace;
      w.configure({newPaneMode: 'plain'});
      w.updateTab('many-30', {
        title: 'A very long active document title that must fit',
      });
      w.activateTab('many-30');
      const tree = w.root.value;
      if (tree.type === 'split') w.resize(tree.id, 0.1);
    });
    await first
      .getByRole('tab', {
        name: 'A very long active document title that must fit',
        exact: true,
      })
      .waitFor();
    await page.evaluate(() => {
      window.__workspaceNamedSlot.value = true;
    });
    await page.evaluate(() => new Promise(requestAnimationFrame));
    const ownership = await page.evaluate(() => {
      const w = window.__workspaceFrame.workspace;
      const pane = w.split('right');
      return w.moveTab('beta', pane);
    });
    assert.equal(
      ownership.ok,
      false,
      'named-slot ownership must apply in the same tick as splitting'
    );
    await first.getByLabel('Host pane content').waitFor();
    assert.deepEqual(errors, []);
    await page.screenshot({
      path: '.ai-workspace/workspace-tabs.png',
      fullPage: true,
    });
    console.log('Workspace tab browser checks passed');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
