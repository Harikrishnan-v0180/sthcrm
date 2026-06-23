/**
 * Full map of all historically-supported role-play languages.
 * Used for display in history, evaluation reports, and downloaded PDFs.
 * Do NOT remove entries — historical ta-IN sessions must remain readable.
 */
export const ROLEPLAY_LANGUAGES = {
  'en-IN': { label: 'English', nativeLabel: 'English' },
  'ta-IN': { label: 'Tamil', nativeLabel: 'தமிழ்' },
  'te-IN': { label: 'Telugu', nativeLabel: 'తెలుగు' },
  'hi-IN': { label: 'Hindi', nativeLabel: 'हिन्दी' },
} as const;

export type RolePlayLanguageCode = keyof typeof ROLEPLAY_LANGUAGES;

/**
 * Languages available for creating NEW role-play sessions.
 * Tamil (ta-IN) is excluded from new sessions but remains in ROLEPLAY_LANGUAGES
 * for historical display.
 */
export const ENABLED_ROLEPLAY_LANGUAGES = [
  { code: 'en-IN' as const, label: 'English', nativeLabel: 'English' },
  { code: 'te-IN' as const, label: 'Telugu', nativeLabel: 'తెలుగు' },
  { code: 'hi-IN' as const, label: 'Hindi', nativeLabel: 'हिन्दी' },
] as const;

export type EnabledRolePlayLanguageCode =
  (typeof ENABLED_ROLEPLAY_LANGUAGES)[number]['code'];

/** Returns true if the language code can be used for new sessions. */
export function isEnabledLanguage(code: string): code is EnabledRolePlayLanguageCode {
  return ENABLED_ROLEPLAY_LANGUAGES.some((l) => l.code === code);
}

/**
 * Returns "Telugu — తెలుగు" for te-IN, "English" for en-IN, or the raw code
 * as a fallback for unknown codes (preserves historical language display).
 */
export function getRolePlayLanguageLabel(code: string): string {
  const lang = ROLEPLAY_LANGUAGES[code as RolePlayLanguageCode];
  if (!lang) return code;
  if (lang.label === lang.nativeLabel) return lang.label;
  return `${lang.label} — ${lang.nativeLabel}`;
}

/**
 * Returns true for Indian regional languages that require backend TTS/STT.
 */
export function isIndianRegionalLanguage(code: string): boolean {
  return (
    code === 'te-IN' ||
    code === 'ta-IN' ||
    code === 'hi-IN' ||
    code === 'kn-IN' ||
    code === 'ml-IN' ||
    code === 'mr-IN' ||
    code === 'gu-IN' ||
    code === 'pa-IN' ||
    code === 'bn-IN'
  );
}
