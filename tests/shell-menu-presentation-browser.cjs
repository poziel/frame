const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({channel: 'chrome', headless: true});
  try {
    const page = await browser.newPage({viewport: {width: 1440, height: 1000}});
    await page.goto(
      `${process.env.FRAME_TEST_URL || 'http://127.0.0.1:15903'}/tests/fixtures/application-shell/`
    );
    const web = page.getByRole('region', {
      name: 'Web application',
      exact: true,
    });
    const nav = web.getByRole('navigation', {
      name: 'Application navigation',
      exact: true,
    });
    await nav.waitFor();
    await page.evaluate(() => {
      const frame = window.shellsFixture.web;
      frame.shell.setNavigationPlacement('left');
      window.shellsFixture.menuComparison = frame.surfaces.menus.register({
        id: 'menu-comparison',
        label: 'Movable comparison menu',
        placement: {edge: 'right'},
        orientation: 'vertical',
        display: 'both',
        items: frame.shell.navigation.items.value,
      });
    });
    const movable = web.getByRole('navigation', {
      name: 'Movable comparison menu',
      exact: true,
    });
    const home = nav.getByRole('link', {name: 'Home', exact: true});
    await movable.waitFor();
    const appearance = (element) => {
      const style = getComputedStyle(element);
      const icon = element.querySelector('.bar-icon-slot');
      const rect = element.getBoundingClientRect();
      return {
        display: style.display,
        padding: style.padding,
        gap: style.gap,
        fontSize: style.fontSize,
        radius: style.borderRadius,
        iconWidth: icon.getBoundingClientRect().width,
        label: element.textContent.trim(),
        height: rect.height,
      };
    };
    assert.deepEqual(
      await home.evaluate(appearance),
      await movable
        .getByRole('link', {name: 'Home', exact: true})
        .evaluate(appearance)
    );
    assert.equal(await home.locator('svg').count(), 1);
    const geometry = await home.evaluate(appearance);
    assert.equal(geometry.iconWidth, 28);
    assert.equal(geometry.fontSize, '14px');
    const selection = (element) => {
      const swatch = document.createElement('span');
      swatch.style.backgroundColor = 'var(--frame-accent)';
      swatch.style.color = 'var(--frame-accent-foreground)';
      element.append(swatch);
      const expected = getComputedStyle(swatch);
      const actual = getComputedStyle(element);
      const result = {
        actual: [actual.backgroundColor, actual.color],
        expected: [expected.backgroundColor, expected.color],
      };
      swatch.remove();
      return result;
    };
    let selected = await home.evaluate(selection);
    assert.deepEqual(selected.actual, selected.expected);
    await home.hover();
    selected = await home.evaluate(selection);
    assert.deepEqual(selected.actual, selected.expected);
    const items = nav.locator('.frame-shell-navigation-items');
    const first = await home.boundingBox();
    const list = await items.boundingBox();
    assert(
      first.width > list.width * 0.85,
      'Expanded menu rows fill the shared vertical menu'
    );
    await nav
      .getByRole('button', {name: 'Collapse navigation', exact: true})
      .click();
    assert.equal((await home.innerText()).trim(), '');
    assert.equal(await home.locator('svg').count(), 1);
    const tools = nav.getByRole('button', {name: 'Tools', exact: true});
    assert.equal((await tools.innerText()).trim(), '');
    await tools.focus();
    await page.keyboard.press('Enter');
    const settings = page.getByRole('menuitem', {
      name: 'Settings page',
      exact: true,
    });
    await settings.waitFor();
    assert.equal((await settings.innerText()).trim(), 'Settings page');
    assert.equal(await settings.locator('svg').count(), 1);
    await settings.focus();
    await page.keyboard.press('Enter');
    await page.waitForURL('**/?page=settings');
    await nav
      .getByRole('button', {name: 'Expand navigation', exact: true})
      .click();
    assert.equal((await home.innerText()).trim(), 'Home');
    await page.evaluate(() => {
      window.shellsFixture.menuComparison();
      window.shellsFixture.web.shell.setNavigationPlacement('header');
    });
    assert.equal(await nav.locator('.menu-horizontal').count(), 1);
    assert.equal((await home.innerText()).trim(), 'Home');
    console.log(
      'PASS protected/movable menu style parity, icon+title rows, collapsed icons, readable icon-bearing popups and keyboard routing'
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
