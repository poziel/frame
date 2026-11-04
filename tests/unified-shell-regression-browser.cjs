const {chromium} = require('playwright');

async function verify(page) {
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  const check = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  const url = (name) =>
    `${process.env.FRAME_TEST_URL || 'http://127.0.0.1:15903'}/tests/fixtures/${name}/`;
  await page.goto(url('panel-controls'));
  const panel = page.getByRole('region', {name: 'Panel', exact: true});
  await panel
    .getByRole('textbox', {name: 'Panel draft'})
    .fill('Retained through placement');
  for (const edge of ['left', 'right', 'top', 'bottom']) {
    await page.evaluate(
      (edge) =>
        window.shellFixture.frame.placement.place(
          {kind: 'panel', id: 'bottom'},
          {edge}
        ),
      edge
    );
    await panel.getByRole('textbox', {name: 'Panel draft'}).waitFor();
    check(
      (await panel.getByRole('textbox', {name: 'Panel draft'}).inputValue()) ===
        'Retained through placement',
      `Draft lost after ${edge}`
    );
  }
  const toolbar = panel.getByRole('toolbar', {name: 'Panel items'});
  await toolbar
    .getByRole('button', {name: 'Terminal', exact: true})
    .click({button: 'right'});
  await page.getByRole('menuitem', {name: 'Move To', exact: true}).hover();
  await page
    .getByRole('menuitem', {name: 'Secondary Sidebar', exact: true})
    .click();
  const secondary = page.getByRole('region', {
    name: 'Secondary Sidebar',
    exact: true,
  });
  check(
    (await secondary
      .getByRole('textbox', {name: 'Panel draft'})
      .inputValue()) === 'Retained through placement',
    'UI transfer remounted draft'
  );
  await page.evaluate(() => {
    const f = window.shellFixture;
    f.frame.panels.moveItem('terminal', {panelId: 'bottom'});
    f.bottom.open('terminal');
  });
  await panel.getByRole('button', {name: 'Hide Panel', exact: true}).click();
  check(
    !(await panel.getByRole('textbox', {name: 'Panel draft'}).isVisible()),
    'Hide action kept content visible'
  );
  await page.evaluate(() => window.shellFixture.bottom.open('terminal'));
  check(
    (await panel.getByRole('textbox', {name: 'Panel draft'}).inputValue()) ===
      'Retained through placement',
    'Reopen lost content'
  );
  console.log(
    'Panel controls: 4 edge placements, UI item transfer, hide/reopen retained state passed'
  );
  await page.goto(url('panel-maximize'));
  for (const width of [1280, 420])
    for (const density of ['default', 'compact']) {
      await page.setViewportSize({width, height: 820});
      await page.evaluate((density) => {
        window.shellFixture.frame.layout.density = density;
        window.shellFixture.bottom.open('bottom');
      }, density);
      const region = page.getByRole('region', {name: 'Panel', exact: true});
      await region
        .getByRole('textbox', {name: 'Retained input'})
        .fill('Keep me');
      const original = await region.boundingBox();
      await region
        .getByRole('button', {name: 'Maximize panel', exact: true})
        .click();
      await region
        .getByRole('button', {name: 'Restore panel', exact: true})
        .waitFor();
      const box = await region.boundingBox();
      const layout = await page.locator('.unified-layout').boundingBox();
      check(
        box.width >= original.width && box.height >= original.height,
        'Maximization shrank panel'
      );
      check(
        box.x >= layout.x - 1 &&
          box.y >= layout.y - 1 &&
          box.x + box.width <= layout.x + layout.width + 1,
        'Maximized bounds exceed shell'
      );
      await region
        .getByRole('button', {name: 'Restore panel', exact: true})
        .click();
      check(
        (await region
          .getByRole('textbox', {name: 'Retained input'})
          .inputValue()) === 'Keep me',
        'Maximize lost draft'
      );
    }
  console.log(
    'Maximization: retained content at default/compact density and 1280/420px passed'
  );
  await page.goto(url('navigation-bar'));
  await page.setViewportSize({width: 1280, height: 800});
  const navigation = page.getByRole('navigation', {
    name: 'Navigation bar',
    exact: true,
  });
  await navigation.getByRole('button', {name: 'Beta', exact: true}).click();
  check(
    (await page.locator('output').textContent()) === 'Calls 1',
    'Navigation action did not execute'
  );
  check(
    await navigation
      .getByRole('button', {name: 'Disabled', exact: true})
      .isDisabled(),
    'Disabled navigation was enabled'
  );
  await navigation.getByRole('button', {name: 'Options', exact: true}).click();
  await page.getByRole('button', {name: 'Nested', exact: true}).click();
  await page.getByRole('menuitem', {name: 'Run nested', exact: true}).click();
  check(
    (await page.locator('output').textContent()) === 'Calls 2',
    'Nested navigation callback did not execute'
  );
  await page.keyboard.press('Escape');
  await navigation.getByRole('button', {name: 'Options', exact: true}).click();
  await page.getByRole('menuitem', {name: 'Menu link', exact: true}).click();
  check(
    (await page.locator('output').textContent()) === 'Calls 3',
    'Portaled navigation link did not execute'
  );
  await page.getByLabel('Retained input').first().fill('Navigation retained');
  const mounts = await page.evaluate(() => window.__navMounts());
  for (const edge of ['top', 'bottom', 'left', 'right']) {
    await page.getByRole('button', {name: `Dock ${edge}`, exact: true}).click();
    check(
      (await page.evaluate(() => window.__navMounts())) === mounts,
      'Navigation placement remounted view content'
    );
    check(
      (await page.getByLabel('Retained input').first().inputValue()) ===
        'Navigation retained',
      'Navigation placement lost content'
    );
    await navigation.waitFor();
  }
  for (const edge of ['top', 'left']) {
    await page.getByRole('button', {name: `Dock ${edge}`, exact: true}).click();
    for (const justification of ['left', 'center', 'right']) {
      await page.evaluate(
        (value) => window.shellFixture.navigation.setJustification(value),
        justification
      );
      const alignment = await navigation.evaluate((element) => ({
        horizontal: getComputedStyle(element).justifyContent,
        vertical: getComputedStyle(element.querySelector('button'))
          .justifyContent,
      }));
      const expected = {
        left: 'flex-start',
        center: 'center',
        right: 'flex-end',
      }[justification];
      check(
        alignment[edge === 'top' ? 'horizontal' : 'vertical'] === expected,
        `Navigation ${edge}/${justification} alignment failed`
      );
    }
  }
  console.log(
    'Navigation: action, disabled state, four edge placements and retained inputs passed'
  );
  await page
    .getByRole('button', {name: 'Customize layout', exact: true})
    .click();
  await page.getByRole('option', {name: 'Navigation bar', exact: true}).click();
  const choose = async (label, value) => {
    await page.getByRole('option', {name: label, exact: true}).click();
    await page
      .getByRole('option', {name: new RegExp(`^${value}(?: Selected)?$`)})
      .click();
    await page.getByRole('button', {name: 'Back', exact: true}).click();
  };
  await choose('Display', 'Icons and text');
  await choose('Size', 'Compact');
  await choose('Orientation', 'Vertical');
  await choose('Alignment', 'Right');
  const collapsed = page.getByRole('option', {
    name: /^Collapse to icons(?: Selected)?$/,
  });
  await collapsed.click();
  const presentation = await page.evaluate(() =>
    window.shellFixture.navigation.snapshot()
  );
  check(
    presentation.display === 'both' &&
      presentation.size === 'compact' &&
      presentation.orientation === 'vertical' &&
      presentation.justification === 'right' &&
      presentation.collapsed,
    'Navigation presentation choices did not update their controller'
  );
  await choose('Display', 'Text');
  check(await collapsed.isDisabled(), 'Text-only navigation allowed collapse');
  await choose('Display', 'Icons and text');
  await choose('Orientation', 'Horizontal');
  check(await collapsed.isDisabled(), 'Horizontal navigation allowed collapse');
  await page.evaluate(() => window.shellFixture.navigation.disable());
  for (const label of [
    'Display',
    'Size',
    'Orientation',
    'Alignment',
    'Collapse to icons',
  ]) {
    check(
      await page
        .getByRole('option', {name: new RegExp(`^${label}(?: Selected)?$`)})
        .isDisabled(),
      'Unavailable navigation choice remained enabled'
    );
  }
  console.log(
    'Navigation settings: UI setters, collapse guards and unavailable controls passed'
  );
  await page.goto(url('shell-toolbar'));
  await page.evaluate(() =>
    window.shellFixture.frame.toolbar.setActionVisible('primary', true)
  );
  await page.getByRole('button', {name: 'Custom action', exact: true}).click();
  check(
    (await page.locator('#runs').textContent()) === '1',
    'Toolbar callback did not execute'
  );
  await page.locator('#remount').click();
  await page.locator('#remount').click();
  await page.getByRole('button', {name: 'Custom action', exact: true}).click();
  check(
    (await page.locator('#runs').textContent()) === '2',
    'Toolbar remount duplicated callback'
  );
  console.log('Toolbar: callback and remount lifecycle passed');
  await page.goto(url('unified-layout'));
  await page.getByLabel('tools draft', {exact: true}).first().waitFor();
  for (const density of ['default', 'compact']) {
    await page.evaluate(
      (density) => (window.unifiedFixture.frame.layout.density = density),
      density
    );
    await page
      .locator('.unified-layout')
      .first()
      .screenshot({path: `.ai-workspace/browser/release-style-${density}.png`});
  }
  check(errors.length === 0, errors.join('\n'));
  console.log(
    'Unified navigation/dock/panel composition rendered in default and compact modes with no page errors'
  );
}

(async () => {
  const browser = await chromium.launch({channel: 'chrome'});
  try {
    const page = await browser.newPage({viewport: {width: 1280, height: 800}});
    await verify(page);
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
