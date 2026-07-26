import { z } from 'zod'
import { PROVIDER_IDS } from './provider-ids'
import type { AppSettings, ProviderSettings } from './types'

export const ProviderIdSchema = z.enum(PROVIDER_IDS)

export const ProviderSettingsSchema = z.object({
  id: ProviderIdSchema,
  enabled: z.boolean(),
  baseUrl: z.string().url(),
  llmModel: z.string().trim().min(1).optional(),
  transcriptionModel: z.string().trim().min(1).optional(),
  timeoutMs: z.number().int().min(1_000).max(120_000)
})

export const OverlaySettingsSchema = z.object({
  visible: z.boolean(),
  clickThrough: z.boolean(),
  captureProtection: z.boolean(),
  anchor: z.enum(['top', 'bottom']),
  opacity: z.number().min(0.35).max(1)
})

export const PrivacySettingsSchema = z.object({
  cloudAudioOptIn: z.boolean(),
  storeTranscripts: z.boolean(),
  redactBeforeCloud: z.boolean()
})

export const PrivacyPatchSchema = PrivacySettingsSchema.partial()

export const SetupSettingsSchema = z.object({
  completed: z.boolean(),
  completedAt: z.string().datetime().optional()
})

export const AppSettingsSchema = z
  .object({
    schemaVersion: z.literal(1),
    selectedLlmProvider: ProviderIdSchema,
    selectedTranscriptionProvider: ProviderIdSchema,
    providers: z.record(ProviderIdSchema, ProviderSettingsSchema),
    overlay: OverlaySettingsSchema,
    privacy: PrivacySettingsSchema,
    setup: SetupSettingsSchema
  })
  .superRefine((settings, context) => {
    for (const providerId of PROVIDER_IDS) {
      if (!settings.providers[providerId]) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['providers', providerId],
          message: `Missing provider settings for ${providerId}`
        })
      }
    }
  })

export const ProviderSettingsUpdateSchema = ProviderSettingsSchema

export const SelectedProviderUpdateSchema = z.object({
  capability: z.enum(['llm', 'transcription']),
  providerId: ProviderIdSchema
})

export const SecretUpdateSchema = z.object({
  providerId: ProviderIdSchema,
  apiKey: z.string().trim().min(1).max(16_384)
})

export const SecretDeleteSchema = z.object({
  providerId: ProviderIdSchema
})

export const ProviderRequestSchema = z.object({
  providerId: ProviderIdSchema
})

export const OverlayPatchSchema = OverlaySettingsSchema.partial()

export const parseAppSettings = (value: unknown): AppSettings =>
  AppSettingsSchema.parse(value) as AppSettings

export const parseProviderSettings = (value: unknown): ProviderSettings =>
  ProviderSettingsSchema.parse(value) as ProviderSettings
