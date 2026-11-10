async function playgroundAppearance(page) {
  const check = (value, message) => {
    if (!value) throw Error(message);
  };
  await page.setViewportSize({width: 1920, height: 1080});
  await page.goto('http://127.0.0.1:15897/#/layouts/unified-layout');
  const demo = page.locator('.docs-frame-preview .frame-root').first();
  await demo.waitFor();
  const draft = demo.getByRole('textbox', {name: 'Canvas draft', exact: true});
  await draft.fill('Live appearance draft');
  const outerHeader = await page
    .locator('.frame-root')
    .first()
    .locator(':scope > .frame-titlebar')
    .boundingBox();
  await page
    .getByRole('button', {name: 'Customize this example', exact: true})
    .click();
  const menu = page.getByRole('dialog', {
    name: 'Customize Layout',
    exact: true,
  });
  await menu.locator('[data-quick-menu-item="density:comfortable"]').click();
  await menu.locator('[data-quick-menu-item="zoom:1.25"]').click();
  await page.keyboard.press('Escape');
  const header = await demo.locator(':scope > .frame-titlebar').boundingBox();
  check(
    Math.abs(header.height - 42 * 1.25) < 1,
    'The example did not apply Comfortable and zoom together'
  );
  const afterOuter = await page
    .locator('.frame-root')
    .first()
    .locator(':scope > .frame-titlebar')
    .boundingBox();
  check(
    Math.abs(outerHeader.height - afterOuter.height) < 1,
    'Example appearance changed the documentation shell'
  );
  check(
    (await draft.inputValue()) === 'Live appearance draft',
    'Live appearance changes lost the workspace draft'
  );
  await page
    .getByRole('button', {name: 'Export snapshot', exact: true})
    .click();
  const snapshot = JSON.parse(
    await page
      .getByRole('textbox', {name: 'Host-owned snapshot JSON'})
      .inputValue()
  );
  check(
    snapshot.version === 2 &&
      snapshot.appearance.density === 'comfortable' &&
      snapshot.appearance.zoom === 1.25,
    'Snapshot did not capture appearance'
  );
  await page
    .getByRole('button', {name: '125% · Reset zoom', exact: true})
    .click();
  const resetHeader = await demo
    .locator(':scope > .frame-titlebar')
    .boundingBox();
  check(
    Math.abs(resetHeader.height - 42) < 1,
    'Resetting zoom also reset density'
  );
  await page
    .getByRole('button', {name: 'Reset host defaults', exact: true})
    .click();
  const normalHeader = await demo
    .locator(':scope > .frame-titlebar')
    .boundingBox();
  check(
    Math.abs(normalHeader.height - 34) < 1,
    'Host defaults did not restore the initial appearance'
  );
  return 'Live customization, independent example zoom, retained drafts, version 2 snapshots, and independent resets passed.';
}
