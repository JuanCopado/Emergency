import {useTranslation} from 'react-i18next';
export function EvidenceStatusPill({ status }: { status: 'green' | 'yellow' | 'red' }) {
  const lang=useTranslation().i18n.resolvedLanguage;
  const label=lang==='fr'?{green:'Vert',yellow:'Jaune',red:'Rouge'}:lang==='es'?{green:'Verde',yellow:'Amarillo',red:'Rojo'}:lang==='pt'?{green:'Verde',yellow:'Amarelo',red:'Vermelho'}:null;
  const color = status === 'green' ? 'bg-green-100 text-green-800' : status === 'red' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-900';
  return <span className={`evidence-status-pill ${color}`}>{label?.[status]??status}</span>;
}
