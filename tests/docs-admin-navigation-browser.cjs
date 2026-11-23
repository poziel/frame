const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const {chooseLayout} = require('./docs-layout-helpers.cjs');
const {revealHeaderControl} = require('./header-overflow-helpers.cjs');

(async () => {
  const browser = await chromium.launch({channel: 'chrome', headless: true});
  try {
    const page = await browser.newPage({viewport: {width: 1440, height: 950}});
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(process.env.FRAME_DOCS_URL || 'http://127.0.0.1:15904');
    await page.locator('header.frame-header').waitFor({timeout: 60000});
    await chooseLayout(page, 'shell-mode', 'web');
    const nav = page.getByRole('navigation', {
      name: 'Documentation navigation',
      exact: true,
    });
    const header = page.locator('header.frame-header');
    const command = header.getByRole('button', {
      name: 'Open command center',
      exact: true,
    });
    const user = header.getByRole('button', {
      name: 'Open example user menu',
      exact: true,
    });
    assert.equal(await command.locator('kbd').count(), 0);
    assert.equal(await command.locator('svg').count(), 2);
    const chevronInset = await command.evaluate((element) => {
      const chevron = element
        .querySelector('.docs-command-chevron')
        .getBoundingClientRect();
      const style = getComputedStyle(element);
      return {
        actual: element.getBoundingClientRect().right - chevron.right,
        expected:
          parseFloat(style.paddingRight) + parseFloat(style.borderRightWidth),
      };
    });
    assert(
      Math.abs(chevronInset.actual - chevronInset.expected) < 1,
      'Chevron stays at the trailing edge'
    );
    const commandStyle = () =>
      command.evaluate((element) => {
        const style = getComputedStyle(element);
        return {
          background: style.backgroundColor,
          border: style.borderColor,
          radius: parseFloat(style.borderRadius),
          color: style.color,
          icons: Array.from(
            element.querySelectorAll('svg'),
            (icon) => getComputedStyle(icon).color
          ),
        };
      });
    const beforeHover = await commandStyle();
    assert(beforeHover.radius >= 6, 'Command Center retains rounded corners');
    assert(beforeHover.icons.every((color) => color === beforeHover.color));
    await command.hover();
    await page
      .getByRole('tooltip', {name: 'Command Center Ctrl+P', exact: true})
      .waitFor();
    const afterHover = await commandStyle();
    assert.equal(afterHover.background, beforeHover.background);
    assert.notEqual(afterHover.border, beforeHover.border);
    await command.click();
    await page.locator('.palette-backdrop').waitFor();
    await page.keyboard.press('Escape');
    await user.focus();
    await page.keyboard.press('Enter');
    const userMenu = page.getByRole('menu', {
      name: 'Example user menu',
      exact: true,
    });
    await userMenu.waitFor();
    assert.equal(
      await userMenu
        .getByRole('menuitem', {name: 'Settings', exact: true})
        .count(),
      1
    );
    await userMenu
      .getByRole('menuitem', {name: 'Profile', exact: true})
      .click();
    await userMenu.waitFor({state: 'hidden'});
    await chooseLayout(page, 'shell-placement', 'left');
    await chooseLayout(page, 'shellCollapsed', true);
    for (const name of ['Modules', 'Expand navigation']) {
      const control = nav.getByRole('button', {name, exact: true});
      assert.equal(await control.getAttribute('title'), null);
      await control.hover();
      await page.getByRole('tooltip', {name, exact: true}).waitFor();
    }
    await page.mouse.move(500, 200);
    for (const width of [1440, 390]) {
      await page.setViewportSize({width, height: 950});
      for (const edge of ['left', 'right']) {
        await chooseLayout(page, 'shell-placement', edge);
        for (const compact of [false, true]) {
          await chooseLayout(page, 'shellCollapsed', compact);
          await page.waitForFunction((edge) => {
            const row = document
              .querySelector(
                '.frame-shell-navigation [data-menu-item="guides"]'
              )
              ?.getBoundingClientRect();
            const workspace = document
              .querySelector('.frame-body .unified-workspace')
              ?.getBoundingClientRect();
            const root = document
              .querySelector('.frame-root')
              ?.getBoundingClientRect();
            if (!row || !workspace || !root) return false;
            const outer =
              edge === 'left' ? row.x - root.x : root.right - row.right;
            const inner =
              edge === 'left'
                ? workspace.x - row.right
                : row.x - workspace.right;
            return Math.abs(outer - inner) < 1;
          }, edge);
          const navBox = await nav.boundingBox();
          const rowBox = await nav
            .getByRole('button', {name: 'Guides', exact: true})
            .boundingBox();
          const workspaceBox = await page
            .locator('.frame-body .unified-workspace')
            .first()
            .boundingBox();
          const rootBox = await page.locator('.frame-root').boundingBox();
          const outerInset =
            edge === 'left'
              ? rowBox.x - rootBox.x
              : rootBox.x + rootBox.width - rowBox.x - rowBox.width;
          const innerInset =
            edge === 'left'
              ? workspaceBox.x - rowBox.x - rowBox.width
              : rowBox.x - workspaceBox.x - workspaceBox.width;
          assert(
            Math.abs(outerInset - innerInset) < 1,
            'Visible navigation gutters are balanced against the workspace'
          );
          if (compact) {
            const ink = await nav
              .getByRole('button', {name: 'Expand navigation', exact: true})
              .evaluate((button) => {
                const path = button.querySelector('svg path');
                const rect = path.getBBox();
                const matrix = path.getScreenCTM();
                const a = new DOMPoint(rect.x, rect.y).matrixTransform(matrix);
                const b = new DOMPoint(
                  rect.x + rect.width,
                  rect.y + rect.height
                ).matrixTransform(matrix);
                return (a.x + b.x) / 2;
              });
            assert(
              Math.abs(ink - navBox.x - navBox.width / 2) < 0.6,
              'Chevron ink is centered in the collapsed rail'
            );
          } else {
            const gap = await nav
              .getByRole('button', {name: 'Guides', exact: true})
              .evaluate((button) => {
                const icon = button
                  .querySelector('.bar-icon-slot')
                  .getBoundingClientRect();
                const label = button
                  .querySelector('.bar-item-label')
                  .getBoundingClientRect();
                return label.x - icon.right;
              });
            assert(gap >= 7, 'Root menu icons and labels have breathing room');
          }
          await nav
            .getByRole('button', {name: 'Components', exact: true})
            .click();
          const popup = page.locator('.menu-dropdown:visible');
          await popup.waitFor();
          await popup
            .getByRole('menuitem', {name: 'Accordion', exact: true})
            .hover();
          assert.equal(
            await page
              .locator('.frame-shell-navigation [data-menu-item="components"]')
              .evaluate((element) => getComputedStyle(element).backgroundColor),
            await page
              .locator('.frame-shell-navigation')
              .evaluate((element) => {
                const probe = document.createElement('span');
                probe.style.backgroundColor = 'var(--frame-menu-hover)';
                element.append(probe);
                const color = getComputedStyle(probe).backgroundColor;
                probe.remove();
                return color;
              })
          );
          const box = await popup.boundingBox();
          assert.equal(
            await popup.getAttribute('data-side'),
            edge === 'left' ? 'right' : 'left'
          );
          assert(
            edge === 'left'
              ? box.x >= navBox.x + navBox.width
              : box.x + box.width <= navBox.x,
            'Side popups remain outside the entire navigation rail'
          );
          assert.equal(
            await popup.evaluate(
              (element) => getComputedStyle(element).scrollbarWidth
            ),
            'none'
          );
          await popup.hover();
          const track = popup.locator('.frame-overlay-scrollbar.y');
          await track.waitFor();
          if (width === 1440 && edge === 'left' && !compact) {
            const before = await popup.evaluate((element) => element.scrollTop);
            const bar = await track.boundingBox();
            await page.mouse.move(bar.x + bar.width / 2, bar.y + 20);
            await page.mouse.down();
            await page.mouse.move(
              bar.x + bar.width / 2,
              bar.y + bar.height / 2,
              {steps: 5}
            );
            await page.mouse.up();
            assert(
              (await popup.evaluate((element) => element.scrollTop)) > before,
              'Frame scrollbar drags the long menu'
            );
            assert.equal(await popup.isVisible(), true);
          }
          await page.keyboard.press('Escape');
          await popup.waitFor({state: 'hidden'});
          const commandBox = await command.boundingBox();
          const headerBox = await header.boundingBox();
          assert(
            Math.abs(
              commandBox.x +
                commandBox.width / 2 -
                headerBox.x -
                headerBox.width / 2
            ) < 1
          );
          const trailing = page.getByRole('group', {
            name: 'Trailing header menu',
            exact: true,
          });
          assert.equal(
            await (
              await revealHeaderControl(
                page,
                trailing,
                'Open example user menu'
              )
            ).isVisible(),
            true
          );
          await page.keyboard.press('Escape');
        }
      }
      await chooseLayout(page, 'shell-placement', 'header');
      await page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve))
          )
      );
      const guides = nav.getByRole('button', {name: 'Guides', exact: true});
      const trigger = (await guides.isVisible())
        ? guides
        : nav.getByRole('button', {
            name: 'More documentation navigation',
            exact: true,
          });
      await trigger.click();
      const popup = page.locator('.menu-dropdown:visible');
      await popup.waitFor();
      assert.equal(await popup.getAttribute('data-side'), 'bottom');
      await page.waitForFunction(() => {
        const popup = document.querySelector(
          '.menu-dropdown[data-state="open"]'
        );
        const trigger = document.getElementById(
          popup?.getAttribute('aria-labelledby') ?? ''
        );
        return (
          !!trigger &&
          !!popup &&
          popup.getBoundingClientRect().top >=
            trigger.getBoundingClientRect().bottom - 0.5
        );
      });
      await page.keyboard.press('Escape');
    }
    await page.setViewportSize({width: 1440, height: 950});
    for (const edge of ['left', 'right']) {
      await chooseLayout(page, 'shell-placement', edge);
      await chooseLayout(page, 'shellCollapsed', false);
      await chooseLayout(page, 'shell-submenu', 'inline');
      await chooseLayout(page, 'shell-submenu-trigger', 'click');
      const guides = nav.getByRole('button', {name: 'Guides', exact: true});
      await guides.click();
      const child = nav.getByRole('link', {
        name: 'Getting Started',
        exact: true,
      });
      await child.waitFor();
      const rootBox = await guides.boundingBox();
      const inlineBox = await child.boundingBox();
      assert(inlineBox.y > rootBox.y + rootBox.height);
      assert(inlineBox.x > rootBox.x);
      assert(inlineBox.height < rootBox.height);
      assert.equal(await child.locator('.menu-popup-dot').count(), 1);
      assert.equal(await page.locator('.menu-dropdown:visible').count(), 0);
      await guides.click();
      await nav
        .getByRole('link', {name: 'Getting Started', exact: true})
        .waitFor({state: 'hidden'});
      await chooseLayout(page, 'shell-submenu-trigger', 'hover');
      await guides.hover();
      await page.waitForTimeout(250);
      assert.equal(await guides.getAttribute('aria-expanded'), 'false');
      await guides.click();
      await child.waitFor();
      await chooseLayout(page, 'shellCollapsed', true);
      await page.mouse.move(700, 450);
      await guides.hover();
      const popup = page.getByRole('menu', {name: 'Guides', exact: true});
      await popup.waitFor();
      const popupChild = popup.getByRole('menuitem', {
        name: 'Getting Started',
        exact: true,
      });
      await popupChild.hover();
      assert.equal((await popupChild.boundingBox()).height, inlineBox.height);
      await page.waitForTimeout(300);
      assert(await popup.isVisible());
      await page.mouse.move(700, 450);
      await popup.waitFor({state: 'hidden'});
      await chooseLayout(page, 'shellCollapsed', false);
      await guides.hover();
      await page.waitForTimeout(250);
      assert.equal(await guides.getAttribute('aria-expanded'), 'false');
      await guides.click();
      await child.waitFor();
      await guides.click();
      await chooseLayout(page, 'shell-submenu', 'popup');
      await guides.hover();
      await popup.waitFor();
      await page.mouse.move(700, 450);
      await popup.waitFor({state: 'hidden'});
    }
    assert.deepEqual(errors, []);
    console.log(
      'PASS side-edge popups, Frame scrollbar drag, optical toggle centering, root gap and admin header command/user controls'
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
