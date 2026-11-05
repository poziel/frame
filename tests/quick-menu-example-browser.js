async function quickMenuExample(page) {
  const check = (value, message) => {
    if (!value) throw Error(message);
  };
  await page.setViewportSize({width: 1920, height: 1080});
  await page.goto('http://127.0.0.1:15897/#/layouts/unified-layout');
  const comparison = page.getByRole('region', {name: 'Quick Menu comparison'});
  const documentWidth = await page.locator('.markdown-document').boundingBox();
  const workspaceWidth = await page
    .locator('.markdown-document')
    .evaluate((element) => element.parentElement.getBoundingClientRect().width);
  check(
    Math.abs(documentWidth.width - workspaceWidth) < 2,
    'Documentation does not fill its workspace host'
  );
  await comparison.scrollIntoViewIfNeeded();
  const search = comparison.locator('article').nth(0);
  const titled = comparison.locator('article').nth(1);
  for (const variant of [search, titled]) {
    const centers = await variant
      .locator('[data-quick-menu-item="canvas"] .quick-menu-label-area')
      .evaluate((element) =>
        [...element.children].map((child) => {
          const range = document.createRange();
          range.selectNodeContents(child);
          const rect = range.getBoundingClientRect();
          return rect.y + rect.height / 2;
        })
      );
    check(
      Math.max(...centers) - Math.min(...centers) < 0.5,
      'Supporting text is not vertically centered with the label'
    );
  }
  check(
    (await search.getByRole('combobox').count()) === 1,
    'Search variant has no input'
  );
  check(
    (await titled.getByRole('combobox').count()) === 0,
    'Title-only variant has an input'
  );
  const a = await search.boundingBox(),
    b = await titled.boundingBox();
  check(a.x + a.width <= b.x, 'Variants are not side by side');
  await search.getByRole('combobox').fill('Notes');
  check(
    (await search.getByRole('option').count()) === 1,
    'Search did not filter'
  );
  await search.getByRole('combobox').press('Enter');
  check(
    (await search.getByRole('status').textContent()).includes('notes'),
    'Keyboard search acceptance failed'
  );
  await search.getByRole('combobox').fill('');
  check(
    (await search
      .locator('[data-quick-menu-item="appearance"] .quick-menu-trailing svg')
      .count()) === 1,
    'Submenu chevron is not an icon'
  );
  await search.locator('[data-quick-menu-item="appearance"]').click();
  await search.locator('[data-quick-menu-item="compact"]').click();
  check(
    (await search
      .locator('[data-quick-menu-item="compact"]')
      .getByText('✓')
      .count()) === 1,
    'Searchable nested selection check did not update'
  );
  await search.getByRole('button', {name: 'Back', exact: true}).click();
  check(
    await titled.locator('[data-quick-menu-item="unavailable"]').isDisabled(),
    'Disabled example is enabled'
  );
  await titled.locator('[data-quick-menu-item="canvas"]').hover();
  await titled.getByRole('button', {name: 'Toggle Canvas visibility'}).click();
  check(
    (await titled.getByRole('status').textContent()).includes(
      'without accepting'
    ),
    'Independent action accepted its row'
  );
  await titled.locator('[data-quick-menu-item="appearance"]').click();
  await titled.locator('[data-quick-menu-item="compact"]').click();
  check(
    (await titled.getByRole('status').textContent()).includes('compact'),
    'Nested choice failed'
  );
  await titled.getByRole('button', {name: 'Back', exact: true}).click();
  for (const option of [
    'icons',
    'details',
    'shortcuts',
    'actions',
    'sections',
    'separators',
  ])
    await comparison
      .getByRole('checkbox', {name: option, exact: true})
      .uncheck();
  check(
    (await comparison.locator('kbd').count()) === 0,
    'Shortcut toggle failed'
  );
  check(
    (await comparison.locator('.quick-input-icon').count()) === 0,
    'Icon toggle failed'
  );
  check(
    (await comparison.locator('[role="separator"]').count()) === 0,
    'Separator toggle failed'
  );
  check(
    (await comparison
      .getByRole('button', {name: 'Toggle Canvas visibility'})
      .count()) === 0,
    'Action toggle failed'
  );
  for (const option of [
    'icons',
    'details',
    'shortcuts',
    'actions',
    'sections',
    'separators',
  ])
    await comparison.getByRole('checkbox', {name: option, exact: true}).check();
  await comparison.screenshot({
    path: '.ai-workspace/quick-menu-comparison.png',
  });
  await titled.getByRole('button', {name: 'Close panel', exact: true}).click();
  await titled.getByRole('button', {name: 'Reopen title-only menu'}).click();
  check(
    (await titled.locator('[data-quick-menu-item="canvas"]').count()) === 1,
    'Reopening failed'
  );
  return 'Both variants, item controls, keyboard acceptance, submenus, independent actions, and reopening passed.';
}
