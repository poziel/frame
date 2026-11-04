async function quickSurface(page) {
  const check = (value, message) => {
    if (!value) throw new Error(message);
  };
  await page.goto(
    'http://127.0.0.1:1489/tests/fixtures/unified-layout/index.html'
  );
  await page.evaluate(() => window.unifiedFixture.frame.openLayoutCustomizer());
  let dialog = page.getByRole('dialog', {
    name: 'Customize layout',
    exact: true,
  });
  await dialog.waitFor();
  check(
    (await dialog.getByRole('textbox').count()) === 0,
    'Layout choices expose a search input'
  );
  const bounds = await dialog.boundingBox();
  await dialog.getByRole('option', {name: /^Menu bar/}).click();
  await dialog.getByRole('option', {name: /^Menu bar/}).click();
  check(
    await page.evaluate(
      () => window.unifiedFixture.frame.layout.menuBarVisible
    ),
    'Repeated toggle selection stopped responding'
  );
  await dialog
    .getByRole('option', {name: 'Layout density', exact: true})
    .click();
  await page
    .getByRole('dialog', {name: 'Layout density', exact: true})
    .getByRole('option', {name: 'Compact', exact: true})
    .click();
  check(
    (await page.evaluate(() => window.unifiedFixture.frame.layout.density)) ===
      'compact',
    'Density did not change'
  );
  await page.getByRole('button', {name: 'Back', exact: true}).click();
  await page.getByRole('option', {name: 'Parameters', exact: true}).click();
  await page
    .getByRole('option', {name: 'Move this panel', exact: true})
    .click();
  await page.getByRole('option', {name: 'Workspace', exact: true}).click();
  await page.getByRole('option', {name: 'Left', exact: true}).click();
  check(
    (await page.evaluate(
      () => window.unifiedFixture.frame.placement.exportSnapshot().root.kind
    )) === 'split',
    'Movement did not use the layout'
  );
  await page.keyboard.press('ArrowLeft');
  check(
    (await page
      .getByRole('dialog', {name: 'Move this panel', exact: true})
      .count()) === 1,
    'ArrowLeft did not navigate back'
  );
  await page.evaluate(() => window.unifiedFixture.frame.openQuickInput());
  await page.getByRole('dialog', {name: 'Quick pick', exact: true}).waitFor();
  check(
    (await page.getByRole('dialog').count()) === 1,
    'Quick search stacked over layout choices'
  );
  const searchBounds = await page.getByRole('dialog').boundingBox();
  check(
    Math.abs(bounds.x - searchBounds.x) < 1 &&
      Math.abs(bounds.y - searchBounds.y) < 1 &&
      Math.abs(bounds.width - searchBounds.width) < 1,
    'Quick variants do not share placement and width'
  );
  check(
    await page
      .getByRole('combobox', {name: 'Quick pick', exact: true})
      .evaluate((element) => element === document.activeElement),
    'Replacement picker lost input focus'
  );
  await page.evaluate(() => window.unifiedFixture.frame.openLayoutCustomizer());
  dialog = page.getByRole('dialog', {name: 'Customize layout', exact: true});
  await dialog.waitFor();
  check(
    (await page.getByRole('dialog').count()) === 1,
    'Layout choices stacked over quick search'
  );
  await page.keyboard.press('Escape');
  check(
    (await page.getByRole('dialog').count()) === 0,
    'Escape did not dismiss layout choices'
  );
  await page.evaluate(() => {
    window.unifiedFixture.frame.layout.quickInputPosition = 'center';
    window.unifiedFixture.frame.openLayoutCustomizer();
  });
  const centered = await page.getByRole('dialog').boundingBox();
  const viewport = page.viewportSize();
  check(
    Math.abs(centered.y + centered.height / 2 - viewport.height / 2) < 25,
    'Centered layout choices did not use shared placement'
  );
  await page.screenshot({path: '.ai-workspace/quick-surface.png'});
  await page.getByRole('option', {name: 'Parameters', exact: true}).click();
  await page.evaluate(() =>
    window.unifiedFixture.frame.panels.remove('parameters', {parkItems: true})
  );
  await page
    .getByRole('dialog', {name: 'Customize layout', exact: true})
    .waitFor();
  await page.getByRole('option', {name: 'Layout density', exact: true}).click();
  await page
    .getByRole('dialog', {name: 'Layout density', exact: true})
    .waitFor();
  return {
    ok: true,
    checks: [
      'searchless nested choices',
      'density',
      'shared movement actions',
      'Back and ArrowLeft',
      'exclusive replacement both directions',
      'shared width and top position',
      'focus',
      'Escape',
      'center position',
    ],
  };
}
