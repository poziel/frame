async function quickSurface(page) {
  const check = (value, message) => {
    if (!value) throw Error(message);
  };
  await page.goto(
    'http://127.0.0.1:1489/tests/fixtures/unified-layout/index.html'
  );
  await page.evaluate(() => window.unifiedFixture.frame.openLayoutCustomizer());
  const root = () =>
    page.getByRole('dialog', {name: 'Customize Layout', exact: true});
  await root().waitFor();
  const item = (id) => page.locator(`[data-quick-menu-item="${id}"]`);
  check(
    (await root().getByRole('combobox').count()) === 0,
    'Layout has a search field'
  );
  check(
    (await root().locator('.picker-heading').count()) === 0,
    'Layout has separate section headings'
  );
  check(
    (await root().getByRole('button', {name: 'Reset layout'}).count()) === 1,
    'Reset is missing from title row'
  );
  check(
    (await item('menuBarVisible')
      .getByText('Visibility', {exact: true})
      .count()) === 1,
    'First group caption missing'
  );
  await item('menuBarVisible').hover();
  await item('menuBarVisible')
    .getByRole('button', {name: 'Hide Menu bar'})
    .click();
  check(
    await page.evaluate(
      () => !window.unifiedFixture.frame.layout.menuBarVisible
    ),
    'Eye action did not hide menu'
  );
  await item('menuBarVisible')
    .getByRole('button', {name: 'Show Menu bar'})
    .click();
  check(
    await page.evaluate(
      () => window.unifiedFixture.frame.layout.menuBarVisible
    ),
    'Repeated eye action did not restore menu'
  );
  const bounds = await root().boundingBox();
  const panelVisibility = item('panel:parameters:visibility');
  const barVisibility = item('bar:parameters:main:visible');
  check(
    (await panelVisibility.locator('.quick-menu-trailing svg').count()) === 1,
    'Visibility unexpectedly has a submenu indicator'
  );
  await panelVisibility.click();
  check((await root().count()) === 1, 'Panel visibility opened a submenu');
  await panelVisibility.click();
  await barVisibility.click();
  check((await root().count()) === 1, 'Panel bar visibility opened a submenu');
  await barVisibility.click();
  for (const name of ['Parameters', 'Layers', 'Tools', 'Main navigation'])
    check(
      (await root()
        .locator('.picker-section')
        .getByText(name, {exact: true})
        .count()) === 1,
      `Expected exactly one section for ${name}`
    );
  await item('bar:parameters:main:display').click();
  await item('bar:parameters:main:display:both').click();
  check(
    await page.evaluate(
      () =>
        window.unifiedFixture.frame.panels.get('parameters').bars.get('main')
          .display.value === 'both'
    ),
    'Panel display submenu failed'
  );
  await page.getByRole('button', {name: 'Back', exact: true}).click();
  await item('density:compact').click();
  check(
    (await page.evaluate(() => window.unifiedFixture.frame.layout.density)) ===
      'compact',
    'Flat density choice failed'
  );
  check(
    (await root().count()) === 1,
    'Flat preference navigated to another page'
  );
  await page
    .getByRole('option', {name: /^Move this panel/})
    .first()
    .click();
  await page.getByRole('option', {name: 'Workspace', exact: true}).click();
  await page.getByRole('option', {name: 'Left', exact: true}).click();
  await page.keyboard.press('ArrowLeft');
  check(
    (await page
      .getByRole('dialog', {name: 'Move this panel', exact: true})
      .count()) === 1,
    'Movement Back navigation failed'
  );
  await page.evaluate(() => window.unifiedFixture.frame.openQuickInput());
  const search = page.getByRole('dialog', {name: 'Quick pick', exact: true});
  await search.waitFor();
  check(
    (await page.getByRole('dialog').count()) === 1,
    'Quick search stacked over customization'
  );
  const searchBounds = await search.boundingBox();
  check(
    Math.abs(bounds.x - searchBounds.x) < 1 &&
      Math.abs(bounds.y - searchBounds.y) < 1 &&
      Math.abs(bounds.width - searchBounds.width) < 1,
    'Variants do not share geometry'
  );
  check(
    await search
      .getByRole('combobox')
      .evaluate((e) => e === document.activeElement),
    'Replacement input lost focus'
  );
  await page.evaluate(() => window.unifiedFixture.frame.openLayoutCustomizer());
  await root().waitFor();
  check(
    (await page.getByRole('dialog').count()) === 1,
    'Customization stacked over search'
  );
  await item('quick-position:center').click();
  const centered = await root().boundingBox(),
    viewport = page.viewportSize();
  check(
    Math.abs(centered.y + centered.height / 2 - viewport.height / 2) < 25,
    'Position choice did not center menu'
  );
  await page.screenshot({path: '.ai-workspace/quick-menu-customization.png'});
  await page
    .getByRole('option', {name: /^Move this panel/})
    .first()
    .click();
  await page.getByRole('option', {name: 'Workspace', exact: true}).click();
  await page.evaluate(() =>
    window.unifiedFixture.frame.panels.remove('parameters', {parkItems: true})
  );
  await root().waitFor();
  await item('density:default').click();
  check(
    (await page.evaluate(() => window.unifiedFixture.frame.layout.density)) ===
      'default',
    'Removed submenu broke flat choices'
  );
  await root().getByRole('button', {name: 'Reset layout'}).click();
  await root().waitFor();
  await page.keyboard.press('Escape');
  check((await page.getByRole('dialog').count()) === 0, 'Escape failed');
  return {
    ok: true,
    checks: [
      'flat icon rows and right captions',
      'independent eye toggles',
      'header reset',
      'inline density and position',
      'shared movement destinations',
      'exclusive replacement and geometry',
      'focus',
      'dynamic removal',
      'Escape',
    ],
  };
}
