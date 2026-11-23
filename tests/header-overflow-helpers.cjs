/** Finds a root control in its original region or in that region's More popup. */
async function revealHeaderControl(page, region, name) {
  const button = region.getByRole('button', {name, exact: true});
  if (await button.isVisible()) return button;
  const more = region.getByRole('button', {name: /^More /});
  if ((await more.getAttribute('aria-expanded')) !== 'true') await more.click();
  const popupButton = page
    .locator('.menu-dropdown:visible')
    .getByRole('button', {name, exact: true});
  if (await popupButton.count()) return popupButton;
  return page.getByRole('menuitem', {name, exact: true});
}
module.exports = {revealHeaderControl};
