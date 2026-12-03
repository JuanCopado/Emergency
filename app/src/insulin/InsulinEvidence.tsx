import {useTranslation} from 'react-i18next';
import {PROTOCOL} from './protocol';

export function InsulinEvidence(){
 const pt=useTranslation().i18n.resolvedLanguage==='pt';
 const t=(es:string,portuguese:string)=>pt?portuguese:es;
 const sources=[
  ['ADA 2026 · 16.4a / 16.5a',PROTOCOL.guideline,t('Mayoría de adultos críticos','Maioria dos adultos em cuidados intensivos'),
   t('Iniciar o intensificar insulina con glucemia persistente ≥180 mg/dL, confirmada en dos mediciones en 24 h.','Iniciar ou intensificar insulina com glicemia persistente ≥180 mg/dL, confirmada em duas medições em 24 h.'),
   t('Objetivo habitual tras iniciar el tratamiento','Objetivo habitual após iniciar o tratamento'),'140–180 mg/dL'],
  ['ESPEN 2023 · R53–54','https://2www.espen.org/files/ESPEN-Guidelines/ESPEN_practical_and_partially_revised_guideline_Clinical_nutrition_in_the_intensive_care_unit.pdf#page=14',t('Nutrición clínica en UCI','Nutrição clínica em UCI'),
   t('Medir la glucemia al ingreso o al iniciar nutrición artificial. El control general cada 4 h como mínimo durante las primeras 48 h no determina la frecuencia de control de una perfusión IV.','Medir a glicemia na admissão ou no início da nutrição artificial. A vigilância geral pelo menos de 4 em 4 h nas primeiras 48 h não define a frequência de controlo da perfusão IV.'),
   t('Umbral para administrar insulina','Limiar para administrar insulina'),'>10 mmol/L'],
  ['EACTS 2024 · §11','https://academic.oup.com/ejcts/article/67/1/ezae355/7815986',t('UCI tras cirugía cardíaca','UCI após cirurgia cardíaca'),
   t('Con o sin diabetes previa. Usar perfusión IV continua de insulina si es necesaria para mantener el objetivo posoperatorio.','Com ou sem diabetes prévia. Usar perfusão IV contínua de insulina se necessária para manter o objetivo pós-operatório.'),
   t('Objetivo posoperatorio','Objetivo pós-operatório'),'<180 mg/dL']
 ] as const;
 return <section className="card p-5 space-y-3" data-testid="insulin-evidence">
  <h2 className="font-bold text-xl">{t('Insulina en UCI · ADA y guías europeas','Insulina em UCI · ADA e orientações europeias')}</h2>
  <div className="grid gap-3 lg:grid-cols-3">{sources.map(([name,url,scope,description,label,value])=>
   <article key={name} className="rounded-xl bg-surface-2 p-4 space-y-2">
    <a href={url} target="_blank" rel="noopener noreferrer" className="underline font-semibold text-primary">{name} ↗ (EN)</a>
    <h3 className="font-bold">{scope}</h3>
    <p className="text-sm">{label}<strong className="block text-xl">{value}</strong></p>
    <p className="text-sm">{description}</p>
   </article>)}</div>
  <p className="border-l-4 border-amber-500 ps-3">{t('El umbral de inicio y el objetivo durante el tratamiento son decisiones distintas. La simulación usa el protocolo local para calcular ritmos, ajustes, reinicios y transición. El bolo requiere prescripción previa.','O limiar de início e o objetivo durante o tratamento são decisões distintas. A simulação utiliza o protocolo local para calcular ritmos, ajustes, reinícios e transição. O bólus exige prescrição prévia.')}</p>
 </section>;
}
