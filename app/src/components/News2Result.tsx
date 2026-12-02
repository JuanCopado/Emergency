import { useClinicalUi } from '../i18n/useClinicalUi';
import ClinicalValue from './ClinicalValue';

type News2 = {
  components?: Record<string, number>;
  total?: number;
  single_parameter_score_3?: boolean;
  trigger_band?: string;
  spo2_scale?: number;
  warning?: string;
};

/** Band names come from the calculator contract (`trigger_band`); no band, threshold or action is added here. */
export default function News2Result({ result }: { result: News2 }) {
  const ui = useClinicalUi();
  const bands: Record<string, string> = {
    low_0_4: ui('Riesgo bajo (0–4)'),
    low_medium_single_parameter_3: ui('Riesgo bajo-medio (un parámetro con 3 puntos)'),
    medium_5_6: ui('Riesgo medio (5–6)'),
    high_7_or_more: ui('Riesgo alto (7 o más)'),
  };
  const names: Record<string, string> = {
    respiratory_rate: ui('Frecuencia respiratoria'),
    spo2: ui('SpO₂'),
    supplemental_oxygen: ui('Oxígeno suplementario'),
    systolic_bp: ui('Presión arterial sistólica (TAS)'),
    pulse: ui('Pulso'),
    consciousness: ui('Conciencia'),
    temperature: ui('Temperatura'),
  };
  const warning = result.warning === 'NEWS2 supports detection of deterioration; it does not diagnose sepsis and must not delay clinical escalation.'
    ? ui('NEWS2 ayuda a detectar el deterioro; no diagnostica sepsis y no debe retrasar la escalada clínica.')
    : result.warning;
  const band = result.trigger_band ? bands[result.trigger_band] ?? result.trigger_band : null;
  return (
    <div className="space-y-3" data-testid="news2-result">
      <div className="space-y-3" data-testid="news2-summary">
      {band && <p className="text-lg font-semibold">{band}</p>}
      {result.single_parameter_score_3 && <p>{ui('Hay al menos un parámetro con 3 puntos.')}</p>}
      {result.spo2_scale != null && <p className="text-sm text-muted">{ui('Escala de SpO₂ utilizada: {{scale}}', { scale: result.spo2_scale })}</p>}
      {result.components && (
        <table className="w-full text-sm">
          <thead><tr><th scope="col" className="text-start">{ui('Parámetro')}</th><th scope="col" className="text-end">{ui('Puntos')}</th></tr></thead>
          <tbody>{Object.entries(result.components).map(([key, points]) => (
            <tr key={key}><th scope="row" className="text-start font-normal">{names[key] ?? key.replaceAll('_', ' ')}</th><td className="text-end">{points}</td></tr>
          ))}</tbody>
        </table>
      )}
      {warning && <p className="text-sm">{warning}</p>}
      <p className="text-sm text-muted">{ui('La acción de escalada se decide según el protocolo local; esta calculadora no define acciones por banda.')}</p>
      </div>
      <details open>
        <summary className="min-h-11 cursor-pointer font-semibold">{ui('Datos canónicos completos (técnico)')}</summary>
        <ClinicalValue value={result} sourceLanguage="es" />
      </details>
    </div>
  );
}
