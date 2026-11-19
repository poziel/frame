async (page, fixtureUrl) => {
  await page.goto(fixtureUrl);
  const mode = page.getByRole('combobox', {name: 'Agent permissions'});
  if ((await mode.count()) !== 0)
    throw new Error('Unexpected selector in legacy chat.');
  await page.goto(fixtureUrl + '?permissions');
  await mode.waitFor();
  if ((await mode.textContent()) !== 'Ask')
    throw new Error('Expected the session approval mode.');
  const prompt = page.getByRole('textbox', {name: 'Message', exact: true});
  await prompt.fill('Keep my draft');
  await mode.press('Enter');
  await page.getByRole('option', {name: 'Allow editing'}).click();
  await page.getByText('Updating permissions…').waitFor();
  if (!(await prompt.isDisabled()))
    throw new Error('Composer must wait for backend confirmation.');
  await page.evaluate(() => window.richChatFixture.confirmMode());
  await mode.waitFor();
  if (
    (await mode.textContent()) !== 'Allow editing' ||
    (await prompt.inputValue()) !== 'Keep my draft'
  )
    throw new Error(
      'Confirmed mode or preserved draft did not reach the composer.'
    );
  return 'The selector sent an explicit session permission request and applied the confirmed mode.';
};
