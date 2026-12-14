import { t, type Locale } from '../i18n';

export type PromptTargetFormat = 'markdown' | 'json';

export function generateAiPrompt(format: PromptTargetFormat, locale?: Locale): string {
  return format === 'markdown'
    ? t('promptGenerator.markdown', undefined, locale)
    : t('promptGenerator.json', undefined, locale);
}
