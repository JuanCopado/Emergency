import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import copy from '../pages/preferencesCopy.locales.json';
import { isLang } from '../i18n';
import { exportPreferences, importPreferences } from '../lib/preferences';
import { useSettings } from '../state/settings';

type Copy = (typeof copy)['en'];

/** Export/import of device preferences so they survive moving to another installer version. No patient data is involved. */
export function PreferencesTransfer() {
  const { i18n } = useTranslation();
  const c = (copy as Record<string, Copy>)[i18n.resolvedLanguage ?? 'en'] ?? copy.en;
  const settings = useSettings();
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);

  const download = () => {
    const blob = new Blob([JSON.stringify(exportPreferences(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'emergency-preferences.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  const load = async (file: File | undefined) => {
    if (!file) return;
    const result = importPreferences(await file.text());
    if (input.current) input.current.value = '';
    if (!result.ok) { setMessage((c as Record<string, string>)[result.reason] ?? c['invalid-file']); return; }
    // The import wrote the validated values; mirror them into the live settings so the screen follows.
    const written = exportPreferences();
    if (written.theme) settings.setTheme(written.theme);
    if (written.micro) settings.setMicro(written.micro);
    if (written.lang && isLang(written.lang)) settings.setLang(written.lang);
    setMessage(result.applied.length === 0 ? c.none : c.ok.replace('{n}', String(result.applied.length)));
  };

  return (
    <section className="card p-4 sm:p-5" aria-labelledby="preferences-transfer-title" data-testid="preferences-transfer">
      <h2 id="preferences-transfer-title" className="mb-1 text-base font-bold">{c.title}</h2>
      <p className="mb-3 text-xs text-muted">{c.help}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-ghost min-h-[44px]" onClick={download}>{c.export}</button>
        <button type="button" className="btn-ghost min-h-[44px]" onClick={() => input.current?.click()}>{c.import}</button>
        <input ref={input} type="file" accept="application/json,.json" className="sr-only" tabIndex={-1} aria-label={c.import} data-testid="preferences-file" onChange={event => void load(event.target.files?.[0])} />
      </div>
      {message && <p role="status" className="mt-3 text-sm">{message}</p>}
    </section>
  );
}
