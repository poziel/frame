import {expect, test} from 'bun:test';
import {createAIChat} from '../packages/core/src/modules/chat/controllers/aiChat';

test('prompt submission and rewind preserve the original Markdown source', async () => {
  const markdown = '    indented code\n\n```ts\n  const value = 1;\n```\n';
  let receivedPrompt: string | undefined;
  let receivedMessage: string | undefined;
  const chat = createAIChat({
    respond(request, writer) {
      receivedPrompt = request.prompt;
      receivedMessage = request.messages[0]?.parts[0]?.text;
      writer.message('Done');
    },
  });

  chat.state.draft = markdown;
  expect(await chat.send()).toBe(true);
  expect(receivedPrompt).toBe(markdown);
  expect(receivedMessage).toBe(markdown);
  const sent = chat.state.messages[0]!;
  expect(sent.parts[0]?.text).toBe(markdown);
  chat.rewind(sent.id);
  expect(chat.state.draft).toBe(markdown);
});
