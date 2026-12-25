import { rememberFastText } from '../lib/caseMemory';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import i18n from '../i18n';
import { dictateOnce, localSpeechAvailable } from '../lib/localSpeech';
import Fast from '../pages/Fast';

type Handlers = { onresult: ((e: { results: { transcript: string }[][] }) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null };
function install(mode: 'ok' | 'language' | 'silent', local = true) {
  const instances: { lang?: string; processLocally?: boolean }[] = [];
  class Fake implements Handlers {
    onresult: Handlers['onresult'] = null; onerror: Handlers['onerror'] = null; onend: Handlers['onend'] = null;
    lang = ''; interimResults = true; continuous = true; maxAlternatives = 0; processLocally?: boolean;
    constructor() { instances.push(this); }
    start() {
      queueMicrotask(() => {
        if (mode === 'language') this.onerror?.({ error: 'language-not-supported' });
        else { if (mode === 'ok') this.onresult?.({ results: [[{ transcript: '70 kg, perfusión de noradrenalina' }]] }); this.onend?.(); }
      });
    }
    stop() { this.onend?.(); }
  }
  if (local) Object.defineProperty(Fake.prototype, 'processLocally', { value: false, writable: true, configurable: true });
  vi.stubGlobal('webkitSpeechRecognition', Fake);
  return instances;
}
async function open(path = '/fast') {
  rememberFastText('');
  await i18n.changeLanguage('es');
  return render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/fast" element={<Fast />} /></Routes></MemoryRouter>);
}
afterEach(() => vi.unstubAllGlobals());

describe('local dictation', () => {
  it('is unavailable without on-device recognition and says no external service is used', async () => {
    install('ok', false);
    expect(localSpeechAvailable()).toBe(false);
    expect(await dictateOnce('es').result).toEqual({ error: 'unavailable' });
    await open();
    expect(screen.queryByTestId('fast-dictate')).toBeNull();
    expect(screen.getByTestId('fast-voice-unavailable').textContent).toMatch(/No se usa ningún servicio de voz externo/);
  });

  it('forces on-device processing and the interface language', async () => {
    const instances = install('ok');
    expect(await dictateOnce('pt').result).toEqual({ transcript: '70 kg, perfusión de noradrenalina' });
    expect(instances[0]).toMatchObject({ processLocally: true, lang: 'pt-PT' });
  });

  it('requires confirmation of the transcription before the same resolver runs', async () => {
    install('ok');
    const user = userEvent.setup();
    await open();
    await user.click(screen.getByTestId('fast-dictate'));
    expect((await screen.findByTestId('fast-voice-review'))).toBeTruthy();
    expect((screen.getByTestId('fast-input') as HTMLInputElement).value).toContain('70 kg');
    const submit = screen.getByRole('button', { name: 'Interpretar' }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
    await user.click(screen.getByRole('checkbox'));
    expect(submit.disabled).toBe(false);
    await user.click(submit);
    expect(await screen.findByTestId('fast-result')).toBeTruthy();
    expect(screen.getByTestId('fast-weight-confirm-70')).toBeTruthy();
    expect(screen.queryByText('70 kg')).toBeNull();
    expect(screen.queryByTestId('fast-voice-review')).toBeNull();
  });

  it('reports a missing local model and silence without inventing text', async () => {
    install('language');
    const user = userEvent.setup();
    await open();
    await user.click(screen.getByTestId('fast-dictate'));
    expect((await screen.findByRole('alert')).textContent).toMatch(/modelo de voz local/);
    expect((screen.getByTestId('fast-input') as HTMLInputElement).value).toBe('');
    vi.unstubAllGlobals();
    install('silent');
    expect(await dictateOnce('es').result).toEqual({ error: 'empty' });
  });
});
