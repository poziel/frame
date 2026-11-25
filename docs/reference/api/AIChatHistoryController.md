# AIChatHistoryController

Public type declared in packages/core/src/modules/chat/controllers/aiChatHistory.ts.

## Usage

Import AIChatHistoryController from @frame/core/modules/chat. The definition below is the source contract; optional fields may be omitted.

```typescript
export type AIChatHistoryController = Pick<
  ChatHistoryController,
  keyof ChatHistoryController
>;
```

## Reference

<!-- frame:generated type="AIChatHistoryController" -->

```ts
export type AIChatHistoryController = Pick<
  ChatHistoryController,
  Exclude<
    keyof ChatHistoryController,
    'adopt' | 'replaceChat' | 'clearSelection'
  >
>;
```

No declared entries.

<!-- /frame:generated -->

## Notes
