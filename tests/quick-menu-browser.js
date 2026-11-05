async function quickMenuRows(page) {
  const check = (value, message) => {
    if (!value) throw Error(message);
  };
  await page.goto('http://127.0.0.1:1489/tests/fixtures/quick-menu/index.html');
  const dialog = page.getByRole('dialog', {name: 'Reusable menu', exact: true});
  await dialog.waitFor();
  check(
    (await dialog.getByRole('combobox').count()) === 0,
    'Title variant contains search'
  );
  const alpha = dialog.locator('[data-quick-menu-item="alpha"]');
  const beta = dialog.locator('[data-quick-menu-item="beta"]');
  check(
    (await beta.locator('.quick-input-icon').count()) === 0,
    'Iconless row reserves an icon column'
  );
  const plainLabel = await beta.locator('.command-label').boundingBox();
  const iconLabel = await alpha.locator('.command-label').boundingBox();
  check(
    plainLabel.x < iconLabel.x,
    'Iconless label is indented like an icon row'
  );
  await alpha.hover();
  check(
    (await alpha.locator('.quick-input-icon svg').count()) > 0,
    'Leading icon is missing'
  );
  check(
    (await alpha.getByText('Visibility', {exact: true}).count()) === 1,
    'Section caption missing'
  );
  check(
    (await alpha.locator('kbd').textContent()) === 'Ctrl+K',
    'Shortcut missing beside caption'
  );
  const caption = await alpha.locator('.picker-section').boundingBox(),
    key = await alpha.locator('kbd').boundingBox(),
    eye = await alpha.getByRole('button').boundingBox();
  check(
    eye.x + eye.width <= key.x + 1 && key.x + key.width <= caption.x + 1,
    'Metadata overlaps action or shortcut'
  );
  await alpha.getByRole('button', {name: 'Toggle Alpha visibility'}).click();
  check(
    await page.evaluate(
      () =>
        window.quickMenuFixture.actions === 1 &&
        window.quickMenuFixture.accepted === 0
    ),
    'Secondary action accepted row'
  );
  await alpha.getByRole('button').focus();
  await page.keyboard.press('Enter');
  check(
    await page.evaluate(
      () =>
        window.quickMenuFixture.actions === 2 &&
        window.quickMenuFixture.accepted === 0
    ),
    'Keyboard action accepted row'
  );
  check(
    (await dialog.getByRole('separator').count()) === 1,
    'Row separator missing'
  );
  await dialog.getByRole('button', {name: 'Reset choices'}).click();
  check(
    (await page.evaluate(() => window.quickMenuFixture.resets)) === 1,
    'Configured header action missing'
  );
  await page.screenshot({path: '.ai-workspace/quick-menu-rows.png'});
  await page.evaluate(() => {
    window.quickMenuFixture.searchable = true;
  });
  const input = dialog.getByRole('combobox');
  await input.fill('Beta');
  check(
    (await dialog.getByRole('option').count()) === 1,
    'Search variant did not filter same rows'
  );
  await page.keyboard.press('Enter');
  check(
    (await page.evaluate(() => window.quickMenuFixture.accepted)) === 1,
    'Search keyboard acceptance failed'
  );
  return {
    ok: true,
    checks: [
      'standalone title and search configurations',
      'leading icons',
      'right captions plus shortcuts and actions',
      'row separators',
      'independent pointer and keyboard actions',
      'header actions',
      'search and acceptance',
    ],
  };
}
