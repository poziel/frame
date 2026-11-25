// Run against the Frame fixture on the active Vite server.
async (page, fixtureUrl) => {
  await page.goto(fixtureUrl);
  const composer = page.getByRole('textbox', {name: 'Message', exact: true});
  const source =
    '# Prompt\n\n- **Bold** and `inline`\n\n```ts\n  const value = 1;\n```\n';
  await composer.fill(source);
  await composer.press('Enter');
  const user = page.locator('.frame-chat-message.user');
  await user.getByRole('heading', {name: 'Prompt'}).waitFor();
  if (
    (await user.locator('li strong').textContent()) !== 'Bold' ||
    (await user.locator('li code').textContent()) !== 'inline' ||
    (await user.locator('pre code').textContent()) !== '  const value = 1;\n'
  ) {
    throw new Error('Sent Markdown or fenced whitespace was lost.');
  }
  const id = await page.evaluate(() =>
    window.richChatFixture.writer.message('**Stream')
  );
  await page.evaluate(
    (id) => window.richChatFixture.writer.append(id, 'ed**\n\n``'),
    id
  );
  await page.evaluate(
    (id) => window.richChatFixture.writer.append(id, '`ts\n  let x = 1;\n```'),
    id
  );
  const assistant = page.locator('.frame-chat-message.assistant');
  if (
    (await assistant.locator('strong').textContent()) !== 'Streamed' ||
    (await assistant.locator('pre code').textContent()) !== '  let x = 1;\n'
  ) {
    throw new Error('Streamed Markdown was split across rendering boundaries.');
  }
  await page.evaluate(() => window.richChatFixture.chat.stop());
  await user.hover();
  await user.getByRole('button', {name: 'Rewind to this message'}).click();
  if ((await composer.inputValue()) !== source) {
    throw new Error('Rewind failed to restore the original Markdown.');
  }
  return 'Sent and streamed Markdown rendered with exact code whitespace and rewind preserved its source.';
};
