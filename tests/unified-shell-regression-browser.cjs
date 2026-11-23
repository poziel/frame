const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

async function verify(page) {
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  const check = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  const dragBefore = async (source, target) => {
    const start = await source.boundingBox();
    const end = await target.boundingBox();
    check(start && end, 'Missing drag source or target');
    await page.mouse.move(
      start.x + start.width / 2,
      start.y + start.height / 2
    );
    await page.mouse.down();
    await page.mouse.move(end.x + end.width * 0.2, end.y + end.height / 2, {
      steps: 12,
    });
    await page.mouse.up();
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
  check(
    (await page.locator('.frame-root > header.frame-header').count()) === 1,
    'Missing shell header'
  );
  check(
    (await page
      .locator('.frame-root > .frame-middle > .frame-body.frame-layout-area')
      .count()) === 1,
    'Missing body/layout area'
  );
  check(
    (await page.locator('.frame-root > footer.frame-footer').count()) === 1,
    'Missing shell footer'
  );
  await toolbar
    .getByRole('button', {name: 'Output', exact: true})
    .click({button: 'right'});
  check(
    await page
      .getByRole('menuitem', {name: 'Move Earlier', exact: true})
      .isEnabled(),
    'Second item cannot move earlier'
  );
  check(
    !(await page
      .getByRole('menuitem', {name: 'Move Later', exact: true})
      .isEnabled()),
    'Last item can move later'
  );
  await page.getByRole('menuitem', {name: 'Move Earlier', exact: true}).click();
  check(
    (
      await page.evaluate(() =>
        window.shellFixture.bottom.items.value.map((item) => item.id)
      )
    ).join(',') === 'output,terminal',
    'UI reorder failed'
  );
  await toolbar
    .getByRole('button', {name: 'Terminal', exact: true})
    .click({button: 'right'});
  check(
    await page
      .getByRole('menuitem', {name: 'Move Earlier', exact: true})
      .isEnabled(),
    'Reordered second item cannot move earlier'
  );
  check(
    !(await page
      .getByRole('menuitem', {name: 'Move Later', exact: true})
      .isEnabled()),
    'Reordered last item can move later'
  );
  await page.getByRole('menuitem', {name: 'Move Earlier', exact: true}).click();

  await dragBefore(
    toolbar.getByRole('button', {name: 'Output', exact: true}),
    toolbar.getByRole('button', {name: 'Terminal', exact: true})
  );
  await page.waitForFunction(
    () =>
      window.shellFixture.bottom.items.value
        .map((item) => item.id)
        .join(',') === 'output,terminal'
  );
  await dragBefore(
    toolbar.getByRole('button', {name: 'Terminal', exact: true}),
    toolbar.getByRole('button', {name: 'Output', exact: true})
  );
  await page.waitForFunction(
    () =>
      window.shellFixture.bottom.items.value
        .map((item) => item.id)
        .join(',') === 'terminal,output'
  );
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
      const layout = await page.locator('.frame-body').boundingBox();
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
  await dragBefore(
    navigation.getByRole('button', {name: 'Beta', exact: true}),
    navigation.getByRole('button', {name: 'Alpha', exact: true})
  );
  await page.waitForFunction(
    () => window.shellFixture.navigation.items.value[0].id === 'Beta'
  );
  await dragBefore(
    navigation.getByRole('button', {name: 'Alpha', exact: true}),
    navigation.getByRole('button', {name: 'Beta', exact: true})
  );
  await page.waitForFunction(
    () => window.shellFixture.navigation.items.value[0].id === 'Alpha'
  );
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
  await page.getByRole('menuitem', {name: 'Nested', exact: true}).click();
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
    const thickness = await navigation.evaluate((element) => {
      const content = element.getBoundingClientRect();
      const leaf = element
        .closest('.unified-layout-leaf')
        .getBoundingClientRect();
      const vertical = getComputedStyle(element).flexDirection === 'column';
      return vertical
        ? Math.abs(content.width - leaf.width)
        : Math.abs(content.height - leaf.height);
    });
    check(thickness < 1, `Navigation ${edge} has unused resizable thickness`);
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
  const setting = (id) =>
    page.locator('[data-quick-menu-item="navigation:main:' + id + '"]');
  const choose = async (id) => {
    await setting(id.split(':')[0]).click();
    await setting(id).click();
    await page.getByRole('button', {name: 'Back', exact: true}).click();
  };
  await choose('display:both');
  await choose('size:compact');
  await choose('orientation:vertical');
  await choose('alignment:right');
  const collapsed = setting('collapse');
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
  await choose('display:text');
  check(await collapsed.isDisabled(), 'Text-only navigation allowed collapse');
  await choose('display:both');
  await choose('orientation:horizontal');
  check(await collapsed.isDisabled(), 'Horizontal navigation allowed collapse');
  await page.evaluate(() => window.shellFixture.navigation.disable());
  for (const id of ['display', 'size', 'orientation', 'alignment', 'collapse'])
    check(
      await setting(id).isDisabled(),
      'Unavailable choice remained enabled'
    );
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
  const checkInsets = async (expected) => {
    const insets = await page
      .locator('.frame-body')
      .first()
      .evaluate((element) => {
        const root = element.getBoundingClientRect();
        const leaves = [
          ...element.querySelectorAll(':scope > .unified-layout-leaf'),
        ]
          .map((leaf) => leaf.getBoundingClientRect())
          .filter((rect) => rect.width && rect.height);
        const status = element
          .closest('.frame-root')
          .querySelector(':scope > .frame-footer')
          .getBoundingClientRect();
        return [
          Math.min(...leaves.map((rect) => rect.left)) - root.left,
          root.right - Math.max(...leaves.map((rect) => rect.right)),
          Math.min(...leaves.map((rect) => rect.top)) - root.top,
          status.top - Math.max(...leaves.map((rect) => rect.bottom)),
        ];
      });
    check(
      insets.every(
        (inset, index) => Math.abs(inset - (index < 2 ? expected : 0)) < 0.75
      ),
      `Expected ${expected}px shell insets, got ${insets}`
    );
  };
  for (const density of ['default', 'compact']) {
    await page.evaluate(
      (density) => (window.unifiedFixture.frame.layout.density = density),
      density
    );
    await page
      .locator('.frame-body')
      .first()
      .screenshot({path: `.ai-workspace/browser/release-style-${density}.png`});
    await checkInsets(density === 'compact' ? 0 : 4);
    const bars = await page
      .locator('.frame-root')
      .first()
      .evaluate((element) => ({
        header: element
          .querySelector(':scope > .frame-header')
          .getBoundingClientRect().height,
        status: element.querySelector('.frame-footer').getBoundingClientRect()
          .height,
      }));
    check(
      Math.abs(bars.header - 34) < 0.5,
      `Header height changed in ${density} density`
    );
    check(
      Math.abs(bars.status - (density === 'compact' ? 24 : bars.header)) < 0.5,
      `Status height is incorrect in ${density} density`
    );
  }
  await page.evaluate(() => {
    const frame = window.unifiedFixture.frame;
    frame.layout.density = 'default';
    frame.theme.set({
      version: 1,
      id: 'bar-height-test',
      name: 'Bar height test',
      appearance: 'dark',
      tokens: {'--frame-titlebar-height': '40px'},
    });
  });
  const themedBars = await page
    .locator('.frame-root')
    .first()
    .evaluate((element) => ({
      header: element
        .querySelector(':scope > .frame-header')
        .getBoundingClientRect().height,
      status: element.querySelector('.frame-footer').getBoundingClientRect()
        .height,
    }));
  check(
    themedBars.header === 40 && themedBars.status === 40,
    'Normal bars do not share the themed header height'
  );
  await page.evaluate(() => {
    const frame = window.unifiedFixture.frame;
    frame.theme.set({
      version: 1,
      id: 'spacing-test',
      name: 'Spacing test',
      appearance: 'dark',
      tokens: {'--frame-spacing-small': '8px'},
    });
  });
  await checkInsets(8);
  await page.evaluate(() =>
    window.unifiedFixture.frame.theme.set({
      version: 1,
      id: 'gap-test',
      name: 'Gap test',
      appearance: 'dark',
      tokens: {
        '--frame-spacing-small': '8px',
        '--frame-workbench-body-gap': '7px',
      },
    })
  );
  await checkInsets(7);
  await page.evaluate(() => window.unifiedFixture.frame.theme.reset());
  await page.evaluate(() =>
    window.unifiedFixture.frame.theme.set({
      version: 1,
      id: 'selection-test',
      name: 'Selection test',
      appearance: 'dark',
      tokens: {
        '--frame-accent': '#7254ee',
        '--frame-accent-foreground': '#ffffff',
      },
    })
  );
  const selection = await page
    .getByLabel('workspace draft', {exact: true})
    .evaluate((element) => {
      element.select();
      const selected = getComputedStyle(element, '::selection');
      return {background: selected.backgroundColor, foreground: selected.color};
    });
  check(
    selection.background === 'rgb(114, 84, 238)' &&
      selection.foreground === 'rgb(255, 255, 255)',
    'Text selection does not follow the instance accent'
  );
  await page.evaluate(() =>
    window.unifiedFixture.frame.placement.place(
      {kind: 'navigationBar', id: 'main-nav'},
      {mode: 'floating', bounds: {x: 9999, y: 20, width: 900, height: 300}}
    )
  );
  const floatingNav = page.getByRole('navigation', {
    name: 'Main navigation',
    exact: true,
  });
  const floatBounds = await floatingNav.evaluate((element) => {
    const leaf = element.closest('.unified-layout-leaf');
    return {
      right: leaf.getBoundingClientRect().right,
      shellRight: leaf.closest('.frame-body').getBoundingClientRect().right,
      resize: leaf.querySelectorAll('.unified-floating-resize').length,
    };
  });
  check(
    Math.abs(floatBounds.right - floatBounds.shellRight) < 1 &&
      floatBounds.resize === 0,
    'Floating navigation retains unused sizing or a resize handle'
  );
  const leaf = floatingNav.locator('..');
  const beforeMove = await leaf.boundingBox();
  await leaf.focus();
  await leaf.press('ArrowLeft');
  const afterMove = await leaf.boundingBox();
  check(
    Math.abs(beforeMove.x - afterMove.x - 10) < 1,
    'Intrinsic floating navigation cannot move from its visible edge'
  );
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
