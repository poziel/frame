const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({channel: 'chrome', headless: true});
  try {
    const page = await browser.newPage({viewport: {width: 1440, height: 950}});
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(
      `${process.env.FRAME_TEST_URL || 'http://127.0.0.1:15903'}/tests/fixtures/header-menus/?shell=desktop`
    );
    await page.waitForFunction(() => !!window.headerMenusFixture);
    await page.evaluate(() => {
      const {frame, custom} = window.headerMenusFixture;
      const panels = {};
      for (const edge of ['left', 'right']) {
        const panel = frame.panels.register({
          id: `polish.${edge}`,
          label: `Polish ${edge}`,
          placement: {edge},
          bars: [{id: 'main', edge, display: 'both'}],
        }).controller;
        for (const [id, label] of [
          ['one', 'First tool'],
          ['two', 'Two'],
          ['three', 'Third view'],
        ])
          panel.registerItem({
            id: `${edge}.${id}`,
            label,
            component: custom,
            props: {label: `${edge} ${label}`},
            icon: frame.shell.navigation.find('home').icon,
          });
        panel.open(`${edge}.one`);
        panels[edge] = panel;
      }
      window.polishPanels = panels;
    });
    for (const edge of ['left', 'right']) {
      const bar = page.getByRole('toolbar', {
        name: `Polish ${edge} items`,
        exact: true,
      });
      const first = bar.getByRole('button', {name: 'First tool', exact: true});
      await first.waitFor();
      const input = page.getByRole('textbox', {
        name: `${edge} First tool`,
        exact: true,
      });
      await input.fill('retained panel draft');
      await first.click();
      await input.waitFor({state: 'hidden'});
      assert.equal(await first.getAttribute('aria-pressed'), 'false');
      await first.click();
      await input.waitFor();
      assert.equal(await input.inputValue(), 'retained panel draft');
      await first.focus();
      await page.keyboard.press('Home');
      assert(
        await input.isVisible(),
        'Directional selection does not toggle the current item closed'
      );
      let bothFont;
      for (const display of ['both', 'text']) {
        await page.evaluate(
          ({edge, display}) =>
            window.polishPanels[edge].bars.get('main').setDisplay(display),
          {edge, display}
        );
        const metrics = await first.evaluate((button) => {
          const style = getComputedStyle(button);
          const box = button.getBoundingClientRect();
          const label = button
            .querySelector('.bar-item-label')
            .getBoundingClientRect();
          const track = button
            .closest('.panel-bar-items')
            .getBoundingClientRect();
          const icon = button
            .querySelector('.bar-icon-slot')
            ?.getBoundingClientRect();
          return {
            width: box.width,
            trackWidth: track.width,
            font: style.fontSize,
            labelFont: getComputedStyle(button.querySelector('.bar-item-label'))
              .fontSize,
            justify: style.justifyContent,
            padding: [
              style.paddingTop,
              style.paddingRight,
              style.paddingBottom,
              style.paddingLeft,
            ],
            gap: icon ? label.x - icon.right : undefined,
          };
        });
        assert(
          Math.abs(metrics.width - metrics.trackWidth) < 1,
          'Selection fills the vertical track'
        );
        assert.equal(
          metrics.justify,
          edge === 'left' ? 'flex-start' : 'flex-end'
        );
        assert.deepEqual(metrics.padding, ['4px', '4px', '4px', '4px']);
        assert.equal(metrics.font, metrics.labelFont);
        if (display === 'both') {
          bothFont = metrics.font;
          assert(metrics.gap >= 7.5);
        } else assert.equal(metrics.font, bothFont);
      }
      await page.evaluate(
        (edge) =>
          window.polishPanels[edge].bars.get('main').setDisplay('icons'),
        edge
      );
      const square = await first.boundingBox();
      assert(Math.abs(square.width - square.height) < 1);
    }
    assert.equal(
      await page.evaluate(() =>
        window.headerMenusFixture.frame.shell.setHeaderVisible(false)
      ),
      false
    );
    assert(await page.locator('header.frame-header').isVisible());
    await page.goto(new URL('/tests/fixtures/header-menus/', page.url()).href);
    await page.waitForFunction(() => !!window.headerMenusFixture);
    await page.evaluate(() => {
      const frame = window.headerMenusFixture.frame;
      frame.shell.setNavigationPlacement('left');
      frame.shell.setHeaderVisible(false);
    });
    const nav = page.getByRole('navigation', {
      name: 'Application navigation',
      exact: true,
    });
    const logo = nav.getByRole('img', {name: 'Header fixture', exact: true});
    await logo.waitFor();
    for (const collapsed of [false, true]) {
      await page.evaluate(
        (collapsed) =>
          window.headerMenusFixture.frame.shell.setNavigationCollapsed(
            collapsed
          ),
        collapsed
      );
      assert(await logo.isVisible());
      const centers = await nav.evaluate((element) => {
        const brand = element
          .querySelector('.frame-navigation-brand .bar-icon-slot')
          .getBoundingClientRect();
        const item = element
          .querySelector('.frame-navigation-items .bar-icon-slot')
          .getBoundingClientRect();
        return [brand.x + brand.width / 2, item.x + item.width / 2];
      });
      assert(
        Math.abs(centers[0] - centers[1]) < 0.6,
        `Navigation brand/item alignment: ${JSON.stringify({collapsed, centers})}`
      );
    }
    await page.evaluate(() =>
      window.headerMenusFixture.frame.shell.setHeaderVisible(true)
    );
    assert.equal(await logo.count(), 0);
    assert.deepEqual(errors, []);
    console.log(
      'PASS panel toggle/retention, vertical labeled geometry, mandatory desktop header and headerless left branding'
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
