# Live Frame agent chat example

This interactive terminal example uses the same session controller as Frame's AI chat and connects to the Rust server over JSONL. Install dependencies with `bun install --frozen-lockfile`.

Install or build `frame-agent-server` and prepare a local config that sets `applicationId` and includes your disposable test project in `allowedRoots`. Use the provider authentication and configuration instructions for your installed version. [Frame Server connector guide](https://github.com/poziel/frame-server/tree/main/packages/agents-rust)

| Provider argument | Host setup                                                                                                                         |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `codex`           | Install and authenticate the Codex CLI with `app-server` support.                                                                  |
| `claude`          | Install the Claude Agent SDK helper requirements. Configure `connectors.claude.python` and `helper` and set up SDK authentication. |
| `gemini`          | Install and authenticate the Gemini CLI with ACP support.                                                                          |
| `copilot`         | Install and authenticate the Copilot CLI version compatible with the Rust connector's SDK.                                         |
| `opencode`        | Configure a model in OpenCode, start `opencode serve`, and configure `connectors.opencode.endpoint`.                               |

Supply absolute paths for the executable, config, and test project:

```sh
bun packages/docs/examples/agent-chat/main.ts <server> <config> <provider> <cwd> <application-id> [model]
```

Use `/models` to list available models where the selected backend supports it. Pass the model ID as the final argument to override the provider default.

The browser demo uses the ordered choices in [presets.ts](presets.ts) when it creates its `AgentConfiguration`. Each list is a suggested Faster–Smarter ordering for the example. Frame skips entries that the backend catalog does not offer. Copilot uses three Auto effort levels when the signed-in catalog offers Auto alone.

1. Run the example once per provider. Record the CLI or SDK version and check that the session connects.
2. Enter `Reply with the words "Frame live test". Do not use tools.` Check that the answer streams and the turn completes.
3. Ask for a longer reply. Enter `/stop` before it finishes and verify you can send another prompt.
4. If tool approval is supported, request a disposable file edit that requires approval under the configured policy. Enter `/deny` and confirm the file is absent. Repeat with `/allow` and check the result. Record when the installed connector or policy cannot exercise this flow.
5. Enter `/quit` to close the session and server.
