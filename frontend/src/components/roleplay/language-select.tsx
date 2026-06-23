'use client';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  ENABLED_ROLEPLAY_LANGUAGES,
  type EnabledRolePlayLanguageCode,
} from '@/lib/roleplay/languages';

interface LanguageSelectProps {
  value: string;
  onChange: (code: EnabledRolePlayLanguageCode) => void;
}

export function LanguageSelect({ value, onChange }: LanguageSelectProps) {
  return (
    <Select
      value={value}
      onValueChange={(v) => onChange((v ?? 'en-IN') as EnabledRolePlayLanguageCode)}
    >
      <SelectTrigger className="w-full">
        <SelectValue placeholder="Select language…" />
      </SelectTrigger>
      <SelectContent>
        {ENABLED_ROLEPLAY_LANGUAGES.map(({ code, label, nativeLabel }) => (
          <SelectItem key={code} value={code}>
            {label === nativeLabel ? label : `${label} — ${nativeLabel}`}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
