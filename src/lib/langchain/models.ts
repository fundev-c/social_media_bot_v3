/**
 * LangChain Model Configuration
 *
 * Centralized configuration for LangChain models used in the application.
 * Uses OpenRouter (OpenAI-compatible API) as the provider.
 */

import { ChatOpenAI } from '@langchain/openai'

// Check if OpenRouter API is configured
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY

const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1'
const DEFAULT_MODEL = 'google/gemini-2.0-flash-001'

/**
 * Check if LangChain models are configured
 */
export function isLangChainConfigured(): boolean {
  return !!OPENROUTER_API_KEY
}

/**
 * Create a chat model instance via OpenRouter
 * Default model: google/gemini-2.0-flash-001 for fast responses
 */
// ponytail: name kept as createGeminiChat to avoid touching callers; rename when convenient
export function createGeminiChat(options: {
  modelName?: string
  temperature?: number
  maxOutputTokens?: number
} = {}): ChatOpenAI {
  if (!OPENROUTER_API_KEY) {
    throw new Error('OPENROUTER_API_KEY is not configured')
  }

  const {
    modelName = DEFAULT_MODEL,
    temperature = 0.7,
    maxOutputTokens = 2048,
  } = options

  return new ChatOpenAI({
    model: modelName,
    apiKey: OPENROUTER_API_KEY,
    temperature,
    maxTokens: maxOutputTokens,
    configuration: {
      baseURL: OPENROUTER_BASE_URL,
    },
  })
}

/**
 * Pre-configured model for creative tasks (higher temperature)
 */
export function createCreativeModel(): ChatOpenAI {
  return createGeminiChat({
    temperature: 0.9,
    maxOutputTokens: 2048,
  })
}

/**
 * Pre-configured model for analytical tasks (lower temperature)
 */
export function createAnalyticalModel(): ChatOpenAI {
  return createGeminiChat({
    temperature: 0.3,
    maxOutputTokens: 2048,
  })
}

/**
 * Pre-configured model for prompt optimization
 */
export function createPromptOptimizerModel(): ChatOpenAI {
  return createGeminiChat({
    temperature: 0.6,
    maxOutputTokens: 1024,
  })
}

/**
 * Model configurations for different use cases
 */
export const MODEL_CONFIGS = {
  creative: {
    modelName: DEFAULT_MODEL,
    temperature: 0.9,
    maxOutputTokens: 2048,
    description: 'For creative content generation, brainstorming',
  },
  analytical: {
    modelName: DEFAULT_MODEL,
    temperature: 0.3,
    maxOutputTokens: 2048,
    description: 'For analysis, summarization, structured output',
  },
  prompt: {
    modelName: DEFAULT_MODEL,
    temperature: 0.6,
    maxOutputTokens: 1024,
    description: 'For prompt optimization and enhancement',
  },
  conversational: {
    modelName: DEFAULT_MODEL,
    temperature: 0.7,
    maxOutputTokens: 4096,
    description: 'For general conversation and Q&A',
  },
} as const

export type ModelConfigKey = keyof typeof MODEL_CONFIGS
