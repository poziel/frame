const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({channel: 'chrome', headless: true});
  try {
    const page = await browser.newPage({viewport: {width: 1440, height: 900}});
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(
      `${process.env.FRAME_TEST_URL || 'http://127.0.0.1:15903'}/tests/fixtures/appearance/`
    );
    await page
      .getByRole('textbox', {name: 'Workspace draft'})
      .first()
      .waitFor();
    const roots = page.locator('.frame-root');
    assert.equal(
      await page.locator('.frame-overlay-host, .frame-shell-label').count(),
      0
    );
    assert.equal(await page.locator('.frame-overlays').count(), 2);
    assert.deepEqual(
      await roots.nth(0).evaluate((element) => [...element.style]),
      ['--_frame-local-zoom']
    );
    assert.deepEqual(
      (
        await page
          .locator('.frame-overlays')
          .first()
          .evaluate((element) => [...element.style])
      ).sort(),
      [
        '--_frame-overlays-left',
        '--_frame-overlays-top',
        '--_frame-overlays-width',
        '--_frame-overlays-height',
        '--_frame-ui-zoom',
      ].sort()
    );
    assert.equal(
      await page
        .locator('.frame-unselectable')
        .first()
        .evaluate((element) => getComputedStyle(element).userSelect),
      'none'
    );
    await page.evaluate(() => {
      const fixture = window.appearanceFixture;
      fixture.left.theme.set({
        version: 1,
        id: 'same-name',
        name: 'Left',
        appearance: 'light',
        tokens: {
          '--frame-accent': '#123456',
          '--frame-text': '#112233',
          '--frame-font-size-body': '14px',
        },
      });
      fixture.right.theme.set({
        version: 1,
        id: 'same-name',
        name: 'Right',
        appearance: 'dark',
        tokens: {
          '--frame-accent': '#abcdef',
          '--frame-text': '#445566',
          '--frame-font-size-body': '16px',
        },
      });
    });
    assert.equal(
      await page.locator('style[data-frame-theme-styles]').count(),
      2
    );
    const scopes = await page.evaluate(() =>
      [...document.querySelectorAll('.frame-root')].map((root) => {
        const overlay = document.getElementById(root.dataset.frameOverlayHost);
        return {
          scope: root.dataset.frameThemeScope,
          overlayScope: overlay.dataset.frameThemeScope,
          accent: getComputedStyle(root)
            .getPropertyValue('--frame-accent')
            .trim(),
          overlayAccent: getComputedStyle(overlay)
            .getPropertyValue('--frame-accent')
            .trim(),
          font: getComputedStyle(root).fontSize,
          overlayFont: getComputedStyle(overlay).fontSize,
          color: getComputedStyle(root).color,
          overlayColor: getComputedStyle(overlay).color,
          scheme: getComputedStyle(root).colorScheme,
          inline: [...root.style, ...overlay.style].filter(
            (name) => !name.startsWith('--_frame-')
          ),
        };
      })
    );
    assert.notEqual(scopes[0].scope, scopes[1].scope);
    for (const [index, scope] of scopes.entries()) {
      assert.equal(scope.scope, scope.overlayScope);
      assert.equal(scope.accent, index ? '#abcdef' : '#123456');
      assert.equal(scope.accent, scope.overlayAccent);
      assert.equal(scope.font, index ? '16px' : '14px');
      assert.equal(scope.font, scope.overlayFont);
      assert.equal(scope.color, scope.overlayColor);
      assert.equal(scope.scheme, index ? 'dark' : 'light');
      assert.deepEqual(scope.inline, []);
    }
    await page.evaluate(() => {
      const fixture = window.appearanceFixture;
      fixture.nested.theme.set({
        version: 1,
        id: 'nested',
        name: 'Nested',
        appearance: 'dark',
        tokens: {'--frame-accent': '#987654'},
      });
      fixture.showNested.value = true;
    });
    await page.waitForFunction(
      () => document.querySelectorAll('.frame-root').length === 3
    );
    assert.equal(
      await page.locator('style[data-frame-theme-styles]').count(),
      3
    );
    await page.evaluate(
      () => (window.appearanceFixture.showNested.value = false)
    );
    await page.waitForFunction(
      () => document.querySelectorAll('.frame-root').length === 2
    );
    assert.equal(
      await page.locator('style[data-frame-theme-styles]').count(),
      2
    );
    await roots
      .first()
      .getByRole('button', {name: 'Options', exact: true})
      .click();
    const popup = page.getByRole('menuitem', {
      name: 'Nested action',
      exact: true,
    });
    await popup.waitFor();
    assert.equal(
      await popup.evaluate((element) =>
        getComputedStyle(element).getPropertyValue('--frame-accent').trim()
      ),
      '#123456'
    );
    await page.keyboard.press('Escape');
    const extra = await page.evaluate(() => {
      const fixture = window.appearanceFixture;
      const host = document.createElement('div');
      host.style.setProperty('--frame-accent', '#777777', 'important');
      host.style.margin = '7px';
      host.dataset.frameThemeScope = 'host';
      document.body.append(host);
      const detach = fixture.left.theme.attach(host);
      const initial = getComputedStyle(host)
        .getPropertyValue('--frame-accent')
        .trim();
      host.style.setProperty('--frame-accent', '#888888');
      fixture.left.theme.set(fixture.left.theme.current.value);
      const reselected = getComputedStyle(host)
        .getPropertyValue('--frame-accent')
        .trim();
      detach();
      detach();
      const restored = {
        accent: host.style.getPropertyValue('--frame-accent'),
        margin: host.style.margin,
        scope: host.dataset.frameThemeScope,
      };
      host.remove();
      const shadowHost = document.createElement('div');
      document.body.append(shadowHost);
      const shadow = shadowHost.attachShadow({mode: 'open'});
      const target = document.createElement('div');
      shadow.append(target);
      const detachShadow = fixture.left.theme.attach(target);
      const shadowResult = {
        accent: getComputedStyle(target)
          .getPropertyValue('--frame-accent')
          .trim(),
        rules: shadow.querySelectorAll('style[data-frame-theme-styles]').length,
      };
      detachShadow();
      shadowResult.remaining = shadow.querySelectorAll(
        'style[data-frame-theme-styles]'
      ).length;
      shadowHost.remove();
      const iframe = document.createElement('iframe');
      document.body.append(iframe);
      const external = iframe.contentDocument.createElement('div');
      iframe.contentDocument.body.append(external);
      const detachExternal = fixture.left.theme.attach(external);
      const externalResult = {
        accent: iframe.contentWindow
          .getComputedStyle(external)
          .getPropertyValue('--frame-accent')
          .trim(),
        rules: iframe.contentDocument.querySelectorAll(
          'style[data-frame-theme-styles]'
        ).length,
      };
      detachExternal();
      externalResult.remaining = iframe.contentDocument.querySelectorAll(
        'style[data-frame-theme-styles]'
      ).length;
      iframe.remove();
      return {initial, reselected, restored, shadowResult, externalResult};
    });
    assert.equal(extra.initial, '#123456');
    assert.equal(extra.reselected, '#123456');
    assert.deepEqual(extra.restored, {
      accent: '#888888',
      margin: '7px',
      scope: 'host',
    });
    assert.deepEqual(extra.shadowResult, {
      accent: '#123456',
      rules: 1,
      remaining: 0,
    });
    assert.deepEqual(extra.externalResult, {
      accent: '#123456',
      rules: 1,
      remaining: 0,
    });
    await page.evaluate(() => window.appearanceFixture.left.theme.reset());
    assert.equal(
      await page.locator('style[data-frame-theme-styles]').count(),
      1
    );
    assert.equal(
      await roots
        .nth(1)
        .evaluate((element) =>
          getComputedStyle(element).getPropertyValue('--frame-accent').trim()
        ),
      '#abcdef'
    );
    await page.evaluate(() => {
      window.appearanceFixture.left.dispose();
      window.appearanceFixture.right.dispose();
    });
    assert.equal(
      await page.locator('style[data-frame-theme-styles]').count(),
      0
    );
    assert.deepEqual(errors, []);
    console.log(
      'Scoped themes: no inline presentation/tokens, static typography, unique shared scopes, isolation, portals, host overrides, shadow roots, documents, reset and disposal passed.'
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
