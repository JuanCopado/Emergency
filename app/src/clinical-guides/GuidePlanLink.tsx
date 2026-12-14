import {Link, useMatch} from 'react-router-dom';
import type {GuideKey} from './guidePlanKeys';

const labels:Record<string,string> = {
  es: 'Abrir plan de referencia para adultos · Simulación',
  en: 'Open adult reference plan · Simulation',
  pt: 'Abrir plano de referência para adultos · Simulação',
  zh: '打开成人参考方案 · 模拟',
  fr: 'Ouvrir le plan de référence pour adultes · Simulation',
  de: 'Referenzplan für Erwachsene öffnen · Simulation',
  it: 'Apri il piano di riferimento per adulti · Simulazione',
  ru: 'Открыть справочный план для взрослых · Симуляция',
  ja: '成人用の参考プランを開く · シミュレーション',
  ko: '성인 참고 계획 열기 · 시뮬레이션',
  hi: 'वयस्कों के लिए संदर्भ योजना खोलें · सिमुलेशन',
  tr: 'Yetişkin referans planını aç · Simülasyon',
  id: 'Buka rencana acuan dewasa · Simulasi',
  ar: 'فتح الخطة المرجعية للبالغين · محاكاة',
};

/** Mounted by the guide reader only in a development router. */
export function GuidePlanLink({id,lang}:{id:GuideKey;lang:string}) {
  const onPlan = useMatch('/treatment-plans/*');
  const code = lang.split('-')[0] ?? '';
  const label = labels[code];
  if (onPlan || !label) return null;
  return <Link className="btn-ghost no-print my-2 min-h-11 max-w-full whitespace-normal text-start"
    lang={code} dir="auto" to={'/treatment-plans?guide='+id}>{label}</Link>;
}
