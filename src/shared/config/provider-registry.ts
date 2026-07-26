import type { ProviderDefinition } from './types'
import type { ProviderId } from './provider-ids'

/**
 * Curated fallback catalog, reviewed against official provider documentation on
 * 2026-07-26. Runtime discovery should be preferred whenever the provider
 * exposes a models endpoint.
 */
export const PROVIDER_REGISTRY: Record<ProviderId, ProviderDefinition> = {
  openai: {
    id: 'openai',
    name: 'OpenAI',
    description: 'Responses, realtime transcription, and diarization.',
    capabilities: ['llm', 'transcription'],
    auth: 'bearer',
    apiKeyEnv: 'OPENAI_API_KEY',
    baseUrlEnv: 'OPENAI_BASE_URL',
    defaultBaseUrl: 'https://api.openai.com/v1',
    modelsPath: '/models',
    responseShape: 'openai',
    docsUrl: 'https://developers.openai.com/api/docs/models/all',
    models: [
      {
        id: 'gpt-5.6-terra',
        label: 'GPT-5.6 Terra',
        capability: 'llm',
        stability: 'production',
        note: 'Balanced quality, latency, and cost.'
      },
      {
        id: 'gpt-5.6-sol',
        label: 'GPT-5.6 Sol',
        capability: 'llm',
        stability: 'production',
        note: 'Frontier quality.'
      },
      {
        id: 'gpt-5.6-luna',
        label: 'GPT-5.6 Luna',
        capability: 'llm',
        stability: 'production',
        note: 'Efficient, high-volume workloads.'
      },
      {
        id: 'gpt-realtime-whisper',
        label: 'GPT Realtime Whisper',
        capability: 'transcription',
        stability: 'production',
        note: 'Streaming speech-to-text.'
      },
      {
        id: 'gpt-4o-transcribe-diarize',
        label: 'GPT-4o Transcribe Diarize',
        capability: 'transcription',
        stability: 'production',
        note: 'Meeting transcription with speaker attribution.'
      },
      {
        id: 'gpt-4o-transcribe',
        label: 'GPT-4o Transcribe',
        capability: 'transcription',
        stability: 'production'
      }
    ]
  },
  openrouter: {
    id: 'openrouter',
    name: 'OpenRouter',
    description: 'A unified OpenAI-compatible route to hundreds of models.',
    capabilities: ['llm'],
    auth: 'bearer',
    apiKeyEnv: 'OPENROUTER_API_KEY',
    baseUrlEnv: 'OPENROUTER_BASE_URL',
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    modelsPath: '/models',
    responseShape: 'openai',
    docsUrl: 'https://openrouter.ai/docs/quickstart',
    models: [
      {
        id: '~openai/gpt-latest',
        label: 'OpenAI GPT Latest',
        capability: 'llm',
        stability: 'alias',
        note: 'Evergreen OpenRouter alias for the latest OpenAI flagship.'
      },
      {
        id: '~anthropic/claude-sonnet-latest',
        label: 'Claude Sonnet Latest',
        capability: 'llm',
        stability: 'alias'
      },
      {
        id: 'x-ai/grok-4.5',
        label: 'Grok 4.5',
        capability: 'llm',
        stability: 'production'
      }
    ]
  },
  anthropic: {
    id: 'anthropic',
    name: 'Anthropic',
    description: 'Claude models for nuanced summaries and long context.',
    capabilities: ['llm'],
    auth: 'anthropic',
    apiKeyEnv: 'ANTHROPIC_API_KEY',
    baseUrlEnv: 'ANTHROPIC_BASE_URL',
    defaultBaseUrl: 'https://api.anthropic.com/v1',
    modelsPath: '/models',
    responseShape: 'openai',
    docsUrl: 'https://platform.claude.com/docs/en/about-claude/models/overview',
    models: [
      {
        id: 'claude-sonnet-5',
        label: 'Claude Sonnet 5',
        capability: 'llm',
        stability: 'production',
        note: 'Best speed/intelligence balance.'
      },
      {
        id: 'claude-opus-5',
        label: 'Claude Opus 5',
        capability: 'llm',
        stability: 'production'
      },
      {
        id: 'claude-fable-5',
        label: 'Claude Fable 5',
        capability: 'llm',
        stability: 'production',
        note: 'Most capable widely released Claude model.'
      },
      {
        id: 'claude-haiku-4-5',
        label: 'Claude Haiku 4.5',
        capability: 'llm',
        stability: 'production'
      }
    ]
  },
  google: {
    id: 'google',
    name: 'Google Gemini',
    description: 'Fast multimodal models with long context.',
    capabilities: ['llm'],
    auth: 'google',
    apiKeyEnv: 'GEMINI_API_KEY',
    baseUrlEnv: 'GEMINI_BASE_URL',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    modelsPath: '/models',
    responseShape: 'google',
    docsUrl: 'https://ai.google.dev/gemini-api/docs/models',
    models: [
      {
        id: 'gemini-3.6-flash',
        label: 'Gemini 3.6 Flash',
        capability: 'llm',
        stability: 'production',
        note: 'Latest production balance of speed and intelligence.'
      },
      {
        id: 'gemini-3.5-flash',
        label: 'Gemini 3.5 Flash',
        capability: 'llm',
        stability: 'production'
      },
      {
        id: 'gemini-3.5-flash-lite',
        label: 'Gemini 3.5 Flash-Lite',
        capability: 'llm',
        stability: 'production'
      }
    ]
  },
  xai: {
    id: 'xai',
    name: 'xAI',
    description: 'Grok models through an OpenAI-compatible endpoint.',
    capabilities: ['llm'],
    auth: 'bearer',
    apiKeyEnv: 'XAI_API_KEY',
    baseUrlEnv: 'XAI_BASE_URL',
    defaultBaseUrl: 'https://api.x.ai/v1',
    modelsPath: '/models',
    responseShape: 'openai',
    docsUrl: 'https://docs.x.ai/developers/models',
    models: [
      {
        id: 'grok-4.5',
        label: 'Grok 4.5',
        capability: 'llm',
        stability: 'production',
        note: 'Current xAI flagship for code and general workloads.'
      }
    ]
  },
  groq: {
    id: 'groq',
    name: 'Groq',
    description: 'Very low-latency LLM and Whisper inference.',
    capabilities: ['llm', 'transcription'],
    auth: 'bearer',
    apiKeyEnv: 'GROQ_API_KEY',
    baseUrlEnv: 'GROQ_BASE_URL',
    defaultBaseUrl: 'https://api.groq.com/openai/v1',
    modelsPath: '/models',
    responseShape: 'openai',
    docsUrl: 'https://console.groq.com/docs/models',
    models: [
      {
        id: 'openai/gpt-oss-120b',
        label: 'GPT-OSS 120B',
        capability: 'llm',
        stability: 'production'
      },
      {
        id: 'openai/gpt-oss-20b',
        label: 'GPT-OSS 20B',
        capability: 'llm',
        stability: 'production'
      },
      {
        id: 'llama-3.3-70b-versatile',
        label: 'Llama 3.3 70B Versatile',
        capability: 'llm',
        stability: 'production'
      },
      {
        id: 'whisper-large-v3-turbo',
        label: 'Whisper Large V3 Turbo',
        capability: 'transcription',
        stability: 'production',
        note: 'Low-latency transcription.'
      },
      {
        id: 'whisper-large-v3',
        label: 'Whisper Large V3',
        capability: 'transcription',
        stability: 'production'
      }
    ]
  },
  cerebras: {
    id: 'cerebras',
    name: 'Cerebras',
    description: 'High-throughput inference for real-time answer generation.',
    capabilities: ['llm'],
    auth: 'bearer',
    apiKeyEnv: 'CEREBRAS_API_KEY',
    baseUrlEnv: 'CEREBRAS_BASE_URL',
    defaultBaseUrl: 'https://api.cerebras.ai/v1',
    modelsPath: '/models',
    responseShape: 'openai',
    docsUrl: 'https://inference-docs.cerebras.ai/models/overview',
    models: [
      {
        id: 'gpt-oss-120b',
        label: 'GPT-OSS 120B',
        capability: 'llm',
        stability: 'production',
        note: 'Current production-quality public model.'
      },
      {
        id: 'zai-glm-4.7',
        label: 'GLM 4.7',
        capability: 'llm',
        stability: 'preview'
      }
    ]
  },
  ollama: {
    id: 'ollama',
    name: 'Ollama',
    description: 'Private local inference with automatic model discovery.',
    capabilities: ['llm'],
    auth: 'none',
    baseUrlEnv: 'OLLAMA_BASE_URL',
    defaultBaseUrl: 'http://127.0.0.1:11434',
    modelsPath: '/api/tags',
    responseShape: 'ollama',
    docsUrl: 'https://ollama.com/library/gpt-oss',
    models: [
      {
        id: 'gpt-oss:20b',
        label: 'GPT-OSS 20B',
        capability: 'llm',
        stability: 'local',
        note: 'Practical local default; requires roughly 14 GB for the Ollama build.'
      },
      {
        id: 'gpt-oss:120b',
        label: 'GPT-OSS 120B',
        capability: 'llm',
        stability: 'local'
      }
    ]
  },
  lmstudio: {
    id: 'lmstudio',
    name: 'LM Studio',
    description: 'Private local inference through the native v1 REST API.',
    capabilities: ['llm'],
    auth: 'none',
    apiKeyEnv: 'LMSTUDIO_API_KEY',
    baseUrlEnv: 'LMSTUDIO_BASE_URL',
    defaultBaseUrl: 'http://127.0.0.1:1234',
    modelsPath: '/api/v1/models',
    responseShape: 'lmstudio',
    docsUrl: 'https://lmstudio.ai/docs/developer/rest',
    models: [
      {
        id: 'openai/gpt-oss-20b',
        label: 'GPT-OSS 20B',
        capability: 'llm',
        stability: 'local'
      },
      {
        id: 'ibm/granite-4-micro',
        label: 'Granite 4 Micro',
        capability: 'llm',
        stability: 'local'
      }
    ]
  },
  llamacpp: {
    id: 'llamacpp',
    name: 'llama.cpp',
    description: 'Local OpenAI-compatible llama-server endpoint.',
    capabilities: ['llm'],
    auth: 'none',
    baseUrlEnv: 'LLAMACPP_BASE_URL',
    defaultBaseUrl: 'http://127.0.0.1:8080/v1',
    modelsPath: '/models',
    responseShape: 'openai',
    docsUrl: 'https://github.com/ggml-org/llama.cpp',
    models: [
      {
        id: 'local-model',
        label: 'Loaded local model',
        capability: 'llm',
        stability: 'local'
      }
    ]
  },
  deepgram: {
    id: 'deepgram',
    name: 'Deepgram',
    description: 'Streaming and batch speech-to-text tuned for meetings.',
    capabilities: ['transcription'],
    auth: 'deepgram',
    apiKeyEnv: 'DEEPGRAM_API_KEY',
    baseUrlEnv: 'DEEPGRAM_BASE_URL',
    defaultBaseUrl: 'https://api.deepgram.com',
    validationPath: '/v1/projects',
    docsUrl: 'https://developers.deepgram.com/docs/models-languages-overview',
    models: [
      {
        id: 'nova-3',
        label: 'Nova-3',
        capability: 'transcription',
        stability: 'production',
        note: 'Recommended for meetings, multilingual, and far-field audio.'
      },
      {
        id: 'flux-general-multi',
        label: 'Flux General Multilingual',
        capability: 'transcription',
        stability: 'production',
        note: 'Streaming model with integrated end-of-turn detection.'
      }
    ]
  },
  whispercpp: {
    id: 'whispercpp',
    name: 'whisper.cpp',
    description: 'Fully local speech-to-text through whisper-server.',
    capabilities: ['transcription'],
    auth: 'none',
    baseUrlEnv: 'WHISPERCPP_BASE_URL',
    defaultBaseUrl: 'http://127.0.0.1:8178',
    validationPath: '/health',
    docsUrl: 'https://github.com/ggml-org/whisper.cpp',
    models: [
      {
        id: 'ggml-large-v3-turbo.bin',
        label: 'Whisper Large V3 Turbo (GGML)',
        capability: 'transcription',
        stability: 'local'
      },
      {
        id: 'ggml-large-v3.bin',
        label: 'Whisper Large V3 (GGML)',
        capability: 'transcription',
        stability: 'local'
      }
    ]
  }
}

export const getProviderDefinition = (id: ProviderId): ProviderDefinition =>
  PROVIDER_REGISTRY[id]
