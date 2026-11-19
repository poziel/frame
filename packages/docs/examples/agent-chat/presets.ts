import type {AgentConfigurationOptions} from '../../../core/src/modules/chat/types/agentConfiguration';

/** Example Faster–Smarter ordering for the live documentation chat. */
export const demoAgentPresets = {
  codex: [
    {model: 'gpt-5.6-luna', effort: 'high'},
    {model: 'gpt-6.1-terra', effort: 'medium'},
    {model: 'gpt-6.1-sol', effort: 'low'},
    {model: 'gpt-6.1-sol', effort: 'high'},
    {model: 'gpt-6-astra', effort: 'medium'},
  ],
  claude: [
    {model: 'haiku', effort: 'low'},
    {model: 'sonnet', effort: 'low'},
    {model: 'sonnet', effort: 'high'},
    {model: 'opus', effort: 'high'},
  ],
  gemini: [
    {model: 'gemini-4-hydrogen', effort: 'low'},
    {model: 'gemini-4-argon', effort: 'low'},
    {model: 'gemini-4-neon', effort: 'medium'},
    {model: 'gemini-4-neon', effort: 'high'},
    {model: 'gemini-4-neon', effort: 'xhigh'},
  ],
  copilot: [
    {model: 'auto', effort: 'low'},
    {model: 'auto', effort: 'medium'},
    {model: 'auto', effort: 'high'},
    {model: 'claude-haiku-5.5'},
    {model: 'claude-sonnet-5.5', effort: 'high'},
    {model: 'gpt-6-astra', effort: 'high'},
  ],
  opencode: [
    {model: 'opencode/nemotron-3.5-lightning-free'},
    {model: 'opencode/deepseek-v4.1-flash-free', effort: 'low'},
    {model: 'opencode/beam-free', effort: 'medium'},
    {model: 'opencode/beam-free', effort: 'high'},
    {model: 'opencode/beam-free', effort: 'max'},
  ],
} satisfies NonNullable<AgentConfigurationOptions['presets']>;
