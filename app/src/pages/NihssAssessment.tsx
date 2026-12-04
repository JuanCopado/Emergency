import { useId } from 'react';
import type { ScoreField } from '../lib/clinicalScoresApi';
import { nihssBooklet, type NihssItemHelp } from './nihss-assessment';

export function NihssAssessmentIntro() {
  return (
    <div className="space-y-1 text-sm" lang="es">
      <p className="font-semibold">Ayuda de exploración NIHSS en español · pendiente de revisión médica</p>
      <p>Material para revisión y simulación, basado en el cuadernillo NINDS de marzo de 2025 (en inglés). El cálculo conserva la referencia de su ficha.</p>
      <p>Explora en el orden del instrumento y registra lo observado en cada apartado. Según el campo, UN indica una excepción del instrumento o una abstención técnica de la aplicación. Cualquier UN deja el cálculo sin total.</p>
    </div>
  );
}

type Props = {
  field: ScoreField;
  help: NihssItemHelp;
  label: string;
  labelLanguage: string;
  unrecorded: string;
  value: string;
  onChange: (value: string) => void;
  requirement?: string;
  invalid?: boolean;
  testId?: string;
};

export function NihssAssessmentField({ field, help, label, labelLanguage, unrecorded, value, onChange, requirement, invalid, testId }: Props) {
  const id = useId();
  const guidanceId = `${id}-guidance`;
  const options = field.options?.map(option => {
    const anchor = typeof option.value === 'number' ? help.anchors[String(option.value)] : undefined;
    const description = option.value === 'UN'
      ? (help.untestable ? 'UN · No evaluable según el instrumento (sin total)' : 'UN · Abstención técnica (sin total)')
      : (anchor ? `${option.value} · ${anchor}` : undefined);
    return { value: JSON.stringify(option.value), label: option.label, description };
  });

  return (
    <div className="min-w-0 space-y-1 rounded-xl border border-border p-3">
      <label htmlFor={id} className="label" lang={labelLanguage}>{label}</label>
      <div id={guidanceId} className="space-y-1 text-sm" lang="es">
        <p><strong>Qué explorar</strong> · {help.domain}</p>
        <p><strong>Cómo</strong> · {help.examination}</p>
        {help.untestable && <p><strong>UN en el instrumento</strong> · {help.untestable}</p>}
      </div>
      <select id={id} data-field={field.key} data-testid={testId} className="input min-w-0"
        value={value} onChange={event => onChange(event.target.value)} aria-describedby={guidanceId} aria-invalid={invalid}>
        <option value="">{unrecorded}</option>
        {options?.map(option => (
          <option key={option.value} value={option.value} lang={option.description ? 'es' : undefined}>
            {option.description ?? option.label}
          </option>
        ))}
      </select>
      {requirement && <p className="text-xs text-muted">{requirement}</p>}
      <details className="space-y-1 text-sm" lang="es">
        <summary className="min-h-11 cursor-pointer py-3 underline">Ver todos los criterios y la fuente</summary>
        <ul className="list-disc space-y-1 ps-5">
          {options?.filter(option => option.description).map(option => <li key={option.value}>{option.description}</li>)}
        </ul>
        <p>{help.caveat}</p>
        <a className="inline-flex min-h-11 items-center underline" href={`${nihssBooklet}#page=${help.page}`}
          hrefLang="en" target="_blank" rel="noreferrer">NINDS · instrucciones en inglés, página {help.page}</a>
        {help.materialsPage && (
          <a className="flex min-h-11 items-center underline" href={`${nihssBooklet}#page=${help.materialsPage}`}
            hrefLang="en" target="_blank" rel="noreferrer">Material oficial para la prueba, desde página {help.materialsPage} (inglés)</a>
        )}
      </details>
    </div>
  );
}
