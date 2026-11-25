const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');

(async () => {
  const browser = await chromium.launch({channel: 'chrome', headless: true});
  try {
    const page = await browser.newPage({viewport: {width: 1280, height: 900}});
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const url = `${process.env.FRAME_TEST_URL || 'http://127.0.0.1:15903'}/tests/fixtures/unified-layout/`;
    const settle = () =>
      page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve))
          )
      );
    const leaf = (surface) =>
      page.locator(
        `[data-layout-node='attached:${JSON.stringify([surface.kind, surface.id])}']`
      );
    const surfaces = [
      {kind: 'dock', id: 'tools', draft: 'tools'},
      {kind: 'panel', id: 'layers', draft: 'layers'},
      {kind: 'navigationBar', id: 'main-nav'},
    ];
    for (const density of ['default', 'compact', 'comfortable']) {
      for (const zoom of [0.8, 1, 1.5]) {
        await page.goto(url);
        await page.getByLabel('tools draft', {exact: true}).waitFor();
        await page.evaluate(
          ({density, zoom}) => {
            const frame = window.unifiedFixture.frame;
            frame.layout.density = density;
            frame.layout.zoom = zoom;
          },
          {density, zoom}
        );
        await settle();
        assert(
          await page.locator('.frame-root').evaluate((shell) => {
            const header = shell.querySelector(':scope > header');
            const body = shell.querySelector(':scope > .frame-body');
            const footer = shell.querySelector(':scope > footer');
            return !!header && !!body && !!footer && !body.contains(footer);
          })
        );
        for (const surface of surfaces) {
          for (const target of ['titleBar', 'statusBar']) {
            const input =
              surface.draft &&
              page.getByLabel(`${surface.draft} draft`, {exact: true});
            if (input) await input.fill('Keep draft');
            const before = await page.evaluate(() => ({
              ...window.unifiedFixture.mounts,
            }));
            assert(
              await page.evaluate(
                ({surface, target}) =>
                  window.unifiedFixture.frame.placement.place(
                    {kind: surface.kind, id: surface.id},
                    {
                      mode: 'attached',
                      target: {kind: target},
                      edge: target === 'titleBar' ? 'bottom' : 'top',
                      placement: 'outside',
                    }
                  ).ok,
                {surface, target}
              )
            );
            await leaf(surface).waitFor();
            await settle();
            const bounds = await leaf(surface).boundingBox();
            const layout = await page.locator('.frame-body').boundingBox();
            assert(
              Math.abs(bounds.x - layout.x) < 1,
              'Lane left edge must span beyond side panels'
            );
            assert(
              Math.abs(bounds.width - layout.width) < 1,
              'Lane width must equal layout width'
            );
            const overlays = await page
              .locator('.frame-overlays')
              .boundingBox();
            const contentTop =
              target === 'titleBar' ? bounds.y + bounds.height : layout.y;
            const contentBottom =
              target === 'statusBar' ? bounds.y : layout.y + layout.height;
            assert(
              Math.abs(overlays.y - contentTop) < 1,
              'Overlay bounds must exclude the header lane'
            );
            assert(
              Math.abs(overlays.y + overlays.height - contentBottom) < 1,
              'Overlay bounds must exclude the footer lane'
            );
            assert(
              Math.abs(
                target === 'titleBar'
                  ? bounds.y - layout.y
                  : bounds.y + bounds.height - layout.y - layout.height
              ) < 1,
              'Lane must meet inward shell boundary'
            );
            const workspace = await page
              .locator('.frame-workspace')
              .boundingBox();
            assert(
              target === 'titleBar'
                ? workspace.y >= bounds.y + bounds.height - 1
                : workspace.y + workspace.height <= bounds.y + 1,
              JSON.stringify({
                message: 'Workspace must reserve boundary lane',
                density,
                zoom,
                surface,
                target,
                workspace,
                bounds,
                layout,
              })
            );
            if (input) assert.equal(await input.inputValue(), 'Keep draft');
            assert.deepEqual(
              await page.evaluate(() => ({...window.unifiedFixture.mounts})),
              before
            );
            if (target === 'statusBar') {
              await page.evaluate(() =>
                window.unifiedFixture.frame.status.setBarVisible(false)
              );
              await leaf(surface).waitFor({state: 'detached'});
              assert.equal(
                await page.locator('.frame-root > footer').isVisible(),
                false
              );
              await page.evaluate(() =>
                window.unifiedFixture.frame.status.setBarVisible(true)
              );
              await leaf(surface).waitFor();
              if (input) assert.equal(await input.inputValue(), 'Keep draft');
            }
            await page.evaluate(
              (surface) =>
                window.unifiedFixture.frame.placement.place(
                  {kind: surface.kind, id: surface.id},
                  {edge: 'left'}
                ),
              surface
            );
            await settle();
          }
        }
      }
    }
    await page.goto(url);
    await page.getByLabel('tools draft', {exact: true}).waitFor();
    const tools = page.locator('[data-layout-node="tools-node"]');
    await tools.click({button: 'right', position: {x: 5, y: 5}});
    await page
      .getByRole('menuitem', {name: 'Move this dock', exact: true})
      .hover();
    await page
      .getByRole('menuitem', {name: 'Below title bar', exact: true})
      .click();
    await leaf(surfaces[0]).waitFor();
    await page.evaluate(() =>
      window.unifiedFixture.frame.placement.place(
        {kind: 'dock', id: 'tools'},
        {edge: 'left'}
      )
    );
    await settle();
    const dragged = page
      .locator('[data-layout-node]')
      .filter({has: page.getByLabel('tools draft', {exact: true})});
    const from = await dragged.boundingBox();
    const layout = await page.locator('.frame-body').boundingBox();
    await page.mouse.move(from.x + 3, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      layout.x + layout.width / 2,
      layout.y + layout.height - 5,
      {steps: 15}
    );
    await page.locator('.frame-drop-preview').waitFor();
    const preview = await page.locator('.frame-drop-preview').boundingBox();
    await page.mouse.up();
    await leaf(surfaces[0]).waitFor();
    await settle();
    const committed = await leaf(surfaces[0]).boundingBox();
    for (const dimension of ['x', 'y', 'width', 'height'])
      assert(
        Math.abs(preview[dimension] - committed[dimension]) < 1,
        `Preview mismatch: ${dimension}`
      );
    await page
      .getByLabel('tools draft', {exact: true})
      .fill('Retained at footer');
    await page.evaluate(() => {
      const fixture = window.unifiedFixture;
      fixture.savedBoundarySnapshot = fixture.frame.placement.exportSnapshot();
      fixture.frame.placement.reset();
      fixture.frame.placement.restore(fixture.savedBoundarySnapshot);
    });
    await leaf(surfaces[0]).waitFor();
    assert.equal(
      await page.getByLabel('tools draft', {exact: true}).inputValue(),
      'Retained at footer'
    );
    await page.evaluate(() => {
      const frame = window.unifiedFixture.frame;
      frame.placement.place(
        {kind: 'panel', id: 'layers'},
        {
          mode: 'attached',
          target: {kind: 'titleBar'},
          edge: 'bottom',
          placement: 'outside',
        }
      );
      frame.placement.place(
        {kind: 'navigationBar', id: 'main-nav'},
        {
          mode: 'attached',
          target: {kind: 'titleBar'},
          edge: 'bottom',
          placement: 'outside',
          order: 1,
        }
      );
    });
    await settle();
    const panelLane = await leaf(surfaces[1]).boundingBox();
    const navLane = await leaf(surfaces[2]).boundingBox();
    assert(
      Math.abs(panelLane.y + panelLane.height - navLane.y) < 1,
      'Lanes must stack inward in order'
    );
    const inner = await page.locator('.frame-workspace').boundingBox();
    assert(
      inner.y >= navLane.y + navLane.height - 1,
      'Content must reserve stacked lanes'
    );
    // Parameters has a maximizable item; move it into a boundary lane too.
    await page.evaluate(() =>
      window.unifiedFixture.frame.placement.place(
        {kind: 'panel', id: 'parameters'},
        {
          mode: 'attached',
          target: {kind: 'statusBar'},
          edge: 'top',
          placement: 'outside',
          order: 1,
        }
      )
    );
    const parameters = page.getByRole('region', {
      name: 'Parameters',
      exact: true,
    });
    await parameters
      .getByRole('button', {name: 'Maximize panel', exact: true})
      .click();
    await settle();
    const maximized = await parameters.locator('..').boundingBox();
    const contentBounds = await page.locator('.frame-body').boundingBox();
    assert(
      Math.abs(maximized.height - contentBounds.height) < 1,
      JSON.stringify({
        message: 'Attached panel must maximize into content area',
        maximized,
        contentBounds,
        id: await page.evaluate(
          () => window.unifiedFixture.frame.panels.maximizedPanelId.value
        ),
      })
    );
    await parameters
      .getByRole('button', {name: 'Restore panel', exact: true})
      .click();
    await settle();
    await page.evaluate(() =>
      window.unifiedFixture.frame.surfaces.docks.get('tools').disable()
    );
    await leaf(surfaces[0]).waitFor({state: 'detached'});
    await page.evaluate(() => {
      const dock = window.unifiedFixture.frame.surfaces.docks.get('tools');
      dock.enable();
      dock.show();
    });
    await leaf(surfaces[0]).waitFor();
    assert.equal(
      await page.getByLabel('tools draft', {exact: true}).inputValue(),
      'Retained at footer'
    );
    assert.equal(
      await page.evaluate(
        () => window.unifiedFixture.second.placement.attachments.value.length
      ),
      0
    );
    fs.mkdirSync('.ai-workspace/browser', {recursive: true});
    await page.screenshot({path: '.ai-workspace/browser/shell-boundaries.png'});
    assert.deepEqual(errors, []);
    console.log(
      'Shell boundary DOM, full-width lanes for all surface types, 3 densities, 3 zoom levels, visibility, state retention, menu, drag preview and snapshot restore passed.'
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
