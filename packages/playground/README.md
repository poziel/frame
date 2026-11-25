# Frame Playground

The playground is a private Frame app for trying features in the real workspace shell. The **AI Chat** page uses the same chat and Settings components available to host apps. Settings persist in this browser for the playground origin.

Build the Frame Server agent executable separately. Point the playground at a Frame Server configuration containing an `applicationId`, the connectors to enable, and an allowed test workspace. Keep credentials and the host configuration outside the served project, or under the repository's ignored `.ai-workspace` directory. Start any provider-owned services declared by the config before connecting.

```powershell
$env:FRAME_PLAYGROUND_SERVER = 'D:/path/to/frame-agent-server.exe'
$env:FRAME_PLAYGROUND_CONFIG = 'D:/path/to/host.json'
$env:FRAME_PLAYGROUND_WORKSPACE = 'D:/path/to/test-workspace'
bun run --cwd packages/playground dev
```

Open **http://127.0.0.1:1422/**. The workspace starts blank. Choose **AI Chat** from the **Playground** menu to connect to Frame Server automatically. Press **Ctrl+,** to open Settings. In **AI**, change chat defaults or open a provider's subsection to edit model visibility and slider steps. The local bridge is available in development mode.

### Chat history

Regular chats, attachments, and branches restore when you reopen AI Chat.
The JSON file is stored under `.ai-workspace/playground/history` in a folder
specific to the configured application and workspace. Set
`FRAME_PLAYGROUND_HISTORY` to use a different storage directory. Ephemeral
chats stay in memory until you refresh or close Playground.

New Playground chats use the normal connector profiles and their existing
sign-ins. Regular chats may therefore appear in the provider's desktop history.
Archive, restore, and delete in Playground affect the Playground history.
Existing chats created in private profiles keep those profiles when reopened.

The provider picker lists every configured provider. Leave each
provider's `models` allowlist unset for its full catalog. Playground requests the
workspace catalog when connecting so model choices are available before the
first prompt. Applications can supply explicit model allowlists and choose
which settings or chat controls to expose.

Use the **Playground** menu in the top bar to switch pages. **Universal File Viewer** works without Frame Server. Open a sample thumbnail or use **Add local files** to try your own files. The gallery includes PDF, DOCX, PPTX, XLSX, CSV, and ZIP samples. Use the mode icons to switch SVG or CSV between its preview and source.
