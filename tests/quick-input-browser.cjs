const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({channel: 'chrome'});
  try {
    const page = await browser.newPage({viewport: {width: 1280, height: 900}});
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', (e) => {
      errors.push(String(e));
      console.error('PAGE', e.stack ?? String(e));
    });
    await page.goto(
      `${process.env.FRAME_TEST_URL || 'http://localhost:1420'}/@fs/${path.join(__dirname, 'fixtures/quick-input/index.html').replaceAll('\\', '/')}`
    );
    await page.getByLabel('first content', {exact: true}).waitFor();
    const input = () => page.getByRole('combobox');
    for (const focus of [
      () => page.getByLabel('first content', {exact: true}).click(),
      () =>
        page.getByRole('button', {name: 'first status', exact: true}).click(),
      () => page.getByLabel('first inspector', {exact: true}).click(),
      () => page.getByRole('menuitem', {name: 'View', exact: true}).click(),
    ]) {
      await focus();
      await page.keyboard.press('Control+p');
      await input().waitFor();
      assert.equal(
        await page
          .getByRole('option', {name: 'Find document', exact: false})
          .count(),
        1
      );
      assert.equal(
        await page
          .getByRole('option', {
            name: 'Layout: Toggle primary sidebar',
            exact: false,
          })
          .count(),
        0
      );
      await page.keyboard.press('Escape');
    }
    await page.getByLabel('first content', {exact: true}).click();
    await page.keyboard.press('Control+Shift+p');
    await page.locator('.quick-input-operator').waitFor();
    await input().fill('Extension: Preferences');
    await page.keyboard.press('Enter');
    await page.waitForFunction(
      () => fixture.calls.value === 'first:preferences'
    );
    await page.keyboard.press('Control+p');
    await input().fill('>');
    await page.keyboard.press('Tab');
    await page.locator('.quick-input-operator').waitFor();
    await page.keyboard.press('Backspace');
    await page.waitForFunction(
      () => !document.querySelector('.quick-input-operator')
    );
    await input().fill('> ');
    await page.locator('.quick-input-operator').waitFor();
    assert.equal(await input().inputValue(), '');
    await input().fill('Change theme');
    await page.keyboard.press('ArrowRight');
    await page.getByText('Frame default', {exact: true}).waitFor();
    await page
      .getByRole('dialog', {name: 'Change theme…', exact: true})
      .locator('header')
      .click({position: {x: 100, y: 10}});
    await page.keyboard.press('ArrowDown');
    assert.equal(
      await page
        .locator('.command-result.active')
        .getAttribute('data-quick-menu-item'),
      'frame.theme.select.fixture-light'
    );
    await page.keyboard.press('ArrowLeft');
    assert.equal(await input().inputValue(), 'Change theme');
    await page.keyboard.press('ArrowRight');
    await page.getByText('Frame default', {exact: true}).waitFor();
    await page.keyboard.press('Backspace');
    assert.equal(await input().inputValue(), 'Change theme');
    await page.keyboard.press('Enter');
    await input().fill('fixture');
    await page.keyboard.press('Enter');
    await page.waitForFunction(
      () => fixture.first.theme.current.value?.id === 'fixture-light'
    );
    await page
      .locator('[data-quick-menu-item="frame.theme.select.fixture-light"]')
      .getByLabel('Selected', {exact: true})
      .waitFor();
    await input().fill('');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowRight');
    assert.equal(
      await page
        .locator('.command-result.active')
        .getAttribute('data-quick-menu-item'),
      'frame.theme.select.fixture-light'
    );
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Enter');
    await page.waitForFunction(
      () => fixture.first.theme.current.value === null
    );
    await page.keyboard.press('Escape');
    await page.keyboard.press('Control+p');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => fixture.calls.value === 'first:zebra');
    await page.keyboard.press('Control+p');
    await page.keyboard.press('Control+Shift+y');
    await page.waitForFunction(
      () => fixture.calls.value === 'first:preferences'
    );
    await page.keyboard.press('Escape');
    await page.evaluate(() => {
      fixture.first.workspace.configure({
        tabs: {allowCreate: true, lastTab: 'allow-empty'},
      });
      fixture.first.workspace.setPaneMode(
        fixture.first.splitWorkspace('right'),
        'tabs'
      );
    });
    await page.getByRole('button', {name: 'first status', exact: true}).click();
    await page.keyboard.press('Control+t');
    await page.waitForFunction(
      () => fixture.first.workspace.tabs.value.length === 1
    );
    await page.evaluate(() => {
      fixture.pick = fixture.first.showQuickPick([
        {id: 'choose', label: '> Literal choice', shortcut: 'Ctrl+Alt+L'},
      ]);
      fixture.pick.then((value) => (fixture.picked = value?.id));
    });
    await input().waitFor();
    await input().fill('> ');
    assert.equal(await page.locator('.quick-input-operator').count(), 0);
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => fixture.picked === 'choose');
    await page.evaluate(() => (fixture.showSecond.value = true));
    await page.getByLabel('second content', {exact: true}).click();
    await page.keyboard.press('Control+k');
    await page.waitForFunction(() => fixture.calls.value === 'second:find');
    await page.getByLabel('first content', {exact: true}).click();
    await page.keyboard.press('Control+k');
    await page.waitForFunction(() => fixture.calls.value === 'first:find');
    await page
      .locator('.frame-root')
      .nth(1)
      .locator('.frame-footer')
      .click({position: {x: 300, y: 10}});
    await page.keyboard.press('Control+Shift+y');
    await page.waitForFunction(
      () => fixture.calls.value === 'second:preferences'
    );
    await page.evaluate(() => (fixture.showSecond.value = false));
    await page.keyboard.press('Control+Shift+p');
    await input().waitFor();
    await page.keyboard.press('Escape');
    await page.getByRole('button', {name: 'first status', exact: true}).click();
    await page.keyboard.press('Control+Shift+p');
    await input().fill('outline');
    const options = page.getByRole('option');
    assert.equal(await options.count(), 2);
    assert.deepEqual(await options.allTextContents(), [
      'View: Outline (Primary / nested-outline)',
      'View: Outline (Secondary / secondary-outline)',
    ]);
    assert.equal(
      await options.nth(0).locator('[data-fixture-icon=nested]').count(),
      1
    );
    assert.equal(
      await options.nth(1).locator('[data-fixture-icon=secondary]').count(),
      1
    );
    const style = (option) =>
      option
        .locator('.command-label strong')
        .first()
        .evaluate((el) => ({
          color: getComputedStyle(el).color,
          weight: getComputedStyle(el).fontWeight,
          parent: getComputedStyle(el.parentElement).color,
        }));
    const active = await style(options.nth(0));
    assert.equal(active.color, active.parent);
    assert.equal(active.weight, '700');
    const idle = await style(options.nth(1));
    assert.notEqual(idle.color, idle.parent);
    assert.equal(idle.weight, '700');
    await options.nth(1).hover();
    const hovered = await style(options.nth(1));
    assert.equal(hovered.color, hovered.parent);
    await page.keyboard.press('Enter');
    await page.waitForFunction(
      () =>
        fixture.first.panels.get('secondary')?.selectedItemId.value ===
        'secondary-outline'
    );
    await page.keyboard.press('Control+Shift+p');
    await input().fill('OUTLINE');
    await page.keyboard.press('ArrowDown');
    assert.equal(
      await options
        .nth(0)
        .locator('.command-label strong')
        .first()
        .textContent(),
      'Outline'
    );
    await page.keyboard.press('Escape');
    await page.evaluate(() => {
      void fixture.first.showQuickPick([
        {id: 'literal', label: 'a.b a.b <tag>', detail: 'a.b detail'},
        {id: 'other', label: 'a.b second'},
      ]);
    });
    await input().fill('a.b');
    assert.equal(await page.locator('.quick-input-match').count(), 4);
    assert.equal(await page.locator('.command-result tag').count(), 0);
    await page.keyboard.press('Escape');
    assert.deepEqual(errors, []);
    console.log(
      'Quick picks passed: shell surfaces, menu portal, operator Tab/Space/removal, Enter/arrows, disabled skip, themes, extension shortcuts, multiple instances, bold/accent matching, hover/keyboard contrast, literal matching, view icons and duplicate view selection.'
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
