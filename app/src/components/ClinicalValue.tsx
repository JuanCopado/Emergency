import { useClinicalUi } from '../i18n/useClinicalUi';
import { useFormat } from '../lib/useFormat';
import { formatCanonicalNumber } from '../lib/format';
import MiniMarkdown from './MiniMarkdown';
import { hasMarkdown } from '../lib/hasMarkdown';
type Concentration = { value: number; unit: string; role?: string };
const isConcentration = (v: unknown): v is Concentration => typeof v === 'object' && v !== null && !Array.isArray(v) &&
  typeof (v as Concentration).value === 'number' && typeof (v as Concentration).unit === 'string' && Object.keys(v).every(k => ['value', 'unit', 'role'].includes(k));
// Render canonical results without inferring missing fields or computing clinical values.
export default function ClinicalValue({ value, sourceLanguage }: { value: unknown; sourceLanguage?: string }) {
  const ui = useClinicalUi();
  const f = useFormat();
  if (typeof value === 'number') return <span>{formatCanonicalNumber(value, f.locale)}</span>;
  if (value == null) return <span>{ui("No registrado")}</span>;
  if (isConcentration(value)) return <span>{formatCanonicalNumber(value.value, f.locale)} {value.unit}{value.role ? ` · ${value.role}` : ''}</span>;
  if (Array.isArray(value)) return <ul className="space-y-2">{value.map((v,i)=><li key={i}><ClinicalValue value={v} sourceLanguage={sourceLanguage}/></li>)}</ul>;
  if (typeof value === 'object') return <dl className="space-y-2">{Object.entries(value).map(([key,v])=><div key={key} className="min-w-0 border-s border-border ps-3"><dt className="font-semibold">{key.replaceAll('_',' ')}</dt><dd className="break-words"><ClinicalValue value={v} sourceLanguage={sourceLanguage}/></dd></div>)}</dl>;
  if (typeof value === 'boolean') return <span>{value ? ui("Sí") : ui("No")}</span>;
  if (typeof value === 'string' && /^https?:\/\//.test(value)) return <a className="underline break-all" href={value} target="_blank" rel="noreferrer">{value}</a>;
  if (typeof value === 'string' && hasMarkdown(value)) return <MiniMarkdown text={value} lang={sourceLanguage} />;
  return <span lang={sourceLanguage}>{String(value)}</span>;
}
