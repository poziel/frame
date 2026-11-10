async function zoomShortcuts(page) {
  const check = (value, message) => {
    if (!value) throw Error(message);
  };
  await page.goto('http://127.0.0.1:15903/tests/fixtures/appearance/');
  const left = page.locator('.frame-root').nth(0);
  const right = page.locator('.frame-root').nth(1);
  const draft = left
    .getByRole('textbox', {name: 'Workspace draft', exact: true})
    .last();
  const state = () =>
    page.evaluate(() => ({
      left: window.appearanceFixture.left.layout.zoom,
      right: window.appearanceFixture.right.layout.zoom,
      density: window.appearanceFixture.left.layout.density,
    }));
  await draft.fill('Shortcut draft');
  await page.keyboard.press('Control+Shift+Equal');
  check(
    (await state()).left === 1.1 && (await state()).right === 1,
    'Zoom in escaped the active Frame'
  );
  await page.keyboard.press('Control+Shift+Minus');
  check((await state()).left === 1, 'Shifted minus did not zoom out');
  await page.evaluate(() => {
    window.appearanceFixture.left.layout.zoom = 1.5;
    window.appearanceFixture.left.layout.density = 'comfortable';
  });
  await page.keyboard.press('Control+Digit0');
  check(
    (await state()).left === 1 && (await state()).density === 'comfortable',
    'Reset changed density or failed'
  );
  check(
    (await draft.inputValue()) === 'Shortcut draft',
    'Shortcuts changed the focused input'
  );
  await right
    .getByRole('textbox', {name: 'Workspace draft', exact: true})
    .last()
    .focus();
  await page.keyboard.press('Control+Shift+Equal');
  check(
    (await state()).right === 1.1 && (await state()).left === 1,
    'Sibling Frame shortcut ownership failed'
  );
  await page.evaluate(() =>
    window.appearanceFixture.left.openLayoutCustomizer()
  );
  const menu = page.getByRole('dialog', {
    name: 'Customize Layout',
    exact: true,
  });
  await menu.waitFor();
  await page.keyboard.press('Control+Shift+Equal');
  check(
    (await state()).left === 1.1 && (await state()).right === 1.1,
    'Portaled menu shortcut ownership failed'
  );
  check(await menu.isVisible(), 'Zoom closed Customize Layout');
  await page.keyboard.press('Escape');
  console.log(
    'PASS: real zoom shortcuts, input retention, density independence, sibling Frames and portaled menu ownership'
  );
}
