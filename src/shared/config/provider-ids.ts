export const PROVIDER_IDS = [
  'openai',
  'openrouter',
  'anthropic',
  'google',
  'xai',
  'groq',
  'cerebras',
  'ollama',
  'lmstudio',
  'llamacpp',
  'deepgram',
  'whispercpp'
] as const

export type ProviderId = (typeof PROVIDER_IDS)[number]

export const isProviderId = (value: string): value is ProviderId =>
  PROVIDER_IDS.includes(value as ProviderId)
