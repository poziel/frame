async function appearance(page) {
  const check = (value, message) => {
    if (!value) throw Error(message);
  };
  await page.setViewportSize({width: 1440, height: 900});
  await page.goto('http://127.0.0.1:15903/tests/fixtures/appearance/');
  const left = page.locator('.frame-root').nth(0),
    right = page.locator('.frame-root').nth(1);
  const baseline = await left.boundingBox(),
    other = await right.boundingBox();
  const action = left
    .getByRole('button', {name: 'Workspace action', exact: true})
    .last();
  const normal = await action.boundingBox();
  const select = left
    .getByRole('combobox', {name: 'Choices', exact: true})
    .last();
  const normalSelect = await select.boundingBox();
  const font = await action.evaluate(
    (element) => getComputedStyle(element).fontSize
  );
  await page.evaluate(
    () => (window.appearanceFixture.left.layout.density = 'comfortable')
  );
  const roomy = await action.boundingBox();
  const roomySelect = await select.boundingBox();
  check(
    roomySelect.height > normalSelect.height,
    'Comfortable did not enlarge the select target'
  );
  check(
    roomy.height > normal.height &&
      (await action.evaluate(
        (element) => getComputedStyle(element).fontSize
      )) === font,
    'Comfortable did not add room without increasing text'
  );
  await page.evaluate(
    () => (window.appearanceFixture.left.layout.density = 'default')
  );
  const input = left.getByRole('textbox', {name: 'Workspace draft'}).last();
  await input.fill('Zoom retained');
  await left.getByRole('button', {name: 'Options', exact: true}).click();
  const basePopup = await page
    .getByRole('menuitem', {name: 'Nested action', exact: true})
    .boundingBox();
  await page.keyboard.press('Escape');
  for (const zoom of [0.8, 0.9, 1, 1.1, 1.25, 1.5]) {
    await page.evaluate(
      (value) => (window.appearanceFixture.left.layout.zoom = value),
      zoom
    );
    const rect = await left.boundingBox(),
      header = await left.locator(':scope > .frame-titlebar').boundingBox();
    check(
      Math.abs(rect.width - baseline.width) < 1 &&
        Math.abs(rect.height - baseline.height) < 1,
      `Zoom ${zoom} changed the viewport allocation`
    );
    check(
      Math.abs(header.height - 34 * zoom) < 1,
      `Zoom ${zoom} did not scale shell chrome`
    );
    const unchanged = await right.boundingBox();
    check(
      Math.abs(unchanged.x - other.x) < 1 &&
        Math.abs(unchanged.width - other.width) < 1,
      'Zoom changed another Frame'
    );
    check(
      (await input.inputValue()) === 'Zoom retained',
      'Zoom remounted workspace content'
    );
    await page.evaluate(() =>
      window.appearanceFixture.left.openLayoutCustomizer()
    );
    const menu = page.getByRole('dialog', {
      name: 'Customize Layout',
      exact: true,
    });
    await menu.waitFor();
    const menuBox = await menu.boundingBox();
    check(
      menuBox.x >= rect.x - 1 &&
        menuBox.x + menuBox.width <= rect.x + rect.width + 1 &&
        menuBox.y + menuBox.height <= rect.y + rect.height + 1,
      `Zoom ${zoom} misplaced the quick menu`
    );
    const results = menu.locator('.palette-results');
    await results.hover();
    const scrollbar = page.locator('.frame-overlay-scrollbar.y').last();
    await scrollbar.waitFor({state: 'visible'});
    const scrollBox = await scrollbar.boundingBox(),
      resultsBox = await results.boundingBox();
    check(
      Math.abs(
        scrollBox.x + scrollBox.width - resultsBox.x - resultsBox.width
      ) < 2 && Math.abs(scrollBox.height - resultsBox.height) < 2,
      `Zoom ${zoom} misplaced the scrollbar track`
    );
    check(
      Math.abs(scrollBox.width - 12 * zoom) < 1,
      `Zoom ${zoom} did not scale scrollbar thickness`
    );
    const thumb = await scrollbar.locator('.frame-overlay-thumb').boundingBox();
    await page.mouse.move(
      thumb.x + thumb.width / 2,
      thumb.y + thumb.height / 2
    );
    await page.mouse.down();
    await page.mouse.move(
      thumb.x + thumb.width / 2,
      scrollBox.y + scrollBox.height - 8,
      {steps: 5}
    );
    await page.mouse.up();
    check(
      (await results.evaluate((element) => element.scrollTop)) > 0,
      `Zoom ${zoom} broke scrollbar dragging`
    );
    await page.keyboard.press('Escape');
    await left.getByRole('button', {name: 'Options', exact: true}).click();
    const nested = page.getByRole('menuitem', {
      name: 'Nested action',
      exact: true,
    });
    await nested.waitFor();
    const popup = await nested.boundingBox();
    check(
      Math.abs(popup.height - basePopup.height * zoom) < 1.5,
      `Zoom ${zoom} did not scale the dropdown rows`
    );
    check(
      popup.x >= rect.x - 1 && popup.x + popup.width <= rect.x + rect.width + 1,
      `Zoom ${zoom} misplaced a dropdown`
    );
    await nested.click();
    await left
      .getByRole('combobox', {name: 'Choices', exact: true})
      .last()
      .click();
    const selectPopup = page.getByRole('listbox');
    await selectPopup.waitFor();
    const selectBox = await selectPopup.boundingBox();
    check(
      selectBox.x >= rect.x - 1 &&
        selectBox.x + selectBox.width <= rect.x + rect.width + 1 &&
        selectBox.y + selectBox.height <= rect.y + rect.height + 1,
      `Zoom ${zoom} let a long select escape its Frame`
    );
    await selectPopup.hover();
    const selectBar = page.locator('.frame-overlay-scrollbar.y').last();
    await selectBar.waitFor({state: 'visible'});
    const selectBarBox = await selectBar.boundingBox();
    check(
      Math.abs(
        selectBarBox.x + selectBarBox.width - selectBox.x - selectBox.width
      ) < 3,
      `Zoom ${zoom} misplaced a transformed popup scrollbar`
    );
    await selectPopup.evaluate((element) => {
      element.style.setProperty('backdrop-filter', 'none', 'important');
      element.style.setProperty('filter', 'none', 'important');
    });
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve))
        )
    );
    const unfilteredBar = await selectBar.boundingBox();
    check(
      Math.abs(
        unfilteredBar.x + unfilteredBar.width - selectBox.x - selectBox.width
      ) < 3 && Math.abs(unfilteredBar.width - 12 * zoom) < 1,
      `Zoom ${zoom} misplaced a popup scrollbar without backdrop filtering`
    );
    await page.keyboard.press('Escape');
    await page.evaluate(() => window.appearanceFixture.openDialog());
    const dialog = page.getByRole('dialog', {
      name: 'Appearance dialog',
      exact: true,
    });
    await dialog.waitFor();
    const box = await dialog.boundingBox();
    check(
      box.x >= rect.x - 1 &&
        box.x + box.width <= rect.x + rect.width + 1 &&
        box.y + box.height <= rect.y + rect.height + 1,
      `Zoom ${zoom} misplaced a dialog`
    );
    const handle = dialog.locator('.frame-modal-header');
    const handleBox = await handle.boundingBox();
    await page.mouse.move(
      handleBox.x + handleBox.width / 2,
      handleBox.y + handleBox.height / 2
    );
    await page.mouse.down();
    await page.mouse.move(
      handleBox.x + handleBox.width / 2 + 30,
      handleBox.y + handleBox.height / 2 + 20,
      {steps: 4}
    );
    await page.mouse.up();
    const moved = await dialog.boundingBox();
    check(
      Math.abs(moved.x - box.x - 30) < 2 && Math.abs(moved.y - box.y - 20) < 2,
      `Zoom ${zoom} changed dialog drag distance`
    );
    await page.keyboard.press('Escape');
  }
  await page.evaluate(() => (window.appearanceFixture.bordered.value = true));
  const borderedViewport = await page
    .locator('.frame-root')
    .first()
    .evaluate((element) => ({
      width: element.getBoundingClientRect().width,
      height: element.getBoundingClientRect().height,
      parentWidth: element.parentElement.getBoundingClientRect().width,
      parentHeight: element.parentElement.getBoundingClientRect().height,
    }));
  check(
    Math.abs(borderedViewport.width - borderedViewport.parentWidth) < 1 &&
      Math.abs(borderedViewport.height - borderedViewport.parentHeight) < 1,
    'Host border or padding escaped the Frame allocation'
  );
  await page.evaluate(() => (window.appearanceFixture.bordered.value = false));
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve))
      )
  );
  const panel = left.getByRole('group', {name: 'Tools', exact: true});
  const beforePanel = await panel.boundingBox();
  const sash = left
    .getByRole('separator', {name: 'Resize adjacent regions', exact: true})
    .first();
  const sashBox = await sash.boundingBox();
  await page.mouse.move(
    sashBox.x + sashBox.width / 2,
    sashBox.y + sashBox.height / 2
  );
  await page.mouse.down();
  await page.mouse.move(
    sashBox.x + sashBox.width / 2 + 45,
    sashBox.y + sashBox.height / 2,
    {steps: 4}
  );
  await page.mouse.up();
  const afterPanel = await panel.boundingBox();
  check(
    Math.abs(afterPanel.width - beforePanel.width - 45) < 2,
    `UI zoom changed panel resize distance: ${beforePanel.width} -> ${afterPanel.width}`
  );
  await page.evaluate(() => {
    window.appearanceFixture.showNested.value = true;
    window.appearanceFixture.nested.layout.zoom = 0.8;
  });
  const nested = left.locator('.frame-root').first();
  const nestedHeader = await nested
    .locator(':scope > .frame-titlebar')
    .boundingBox();
  check(
    Math.abs(nestedHeader.height - 34 * 1.5 * 0.8) < 1,
    'Nested zoom did not compose independently'
  );
  await page.evaluate(() =>
    window.appearanceFixture.nested.openLayoutCustomizer()
  );
  const nestedMenu = page.getByRole('dialog', {
    name: 'Customize Layout',
    exact: true,
  });
  await nestedMenu.waitFor();
  const nestedBox = await nested.boundingBox(),
    nestedMenuBox = await nestedMenu.boundingBox();
  check(
    nestedMenuBox.x >= nestedBox.x - 1 &&
      nestedMenuBox.x + nestedMenuBox.width <=
        nestedBox.x + nestedBox.width + 1 &&
      nestedMenuBox.y + nestedMenuBox.height <=
        nestedBox.y + nestedBox.height + 1,
    'Nested portal zoom escaped its own Frame'
  );
  await page.keyboard.press('Escape');
  await page.screenshot({path: '.ai-workspace/appearance-150.png'});
  return 'Comfortable typography, all zoom levels, state retention, independent instances, quick menus, dropdowns, and draggable dialogs passed.';
}
