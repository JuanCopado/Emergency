import {useTranslation} from 'react-i18next';

const sources={
 'vasoactive-inotrope-infusions':['Vasoactivos e inotrópicos','Vasoativos e inotrópicos','SSC 2026','https://www.sccm.org/clinical-resources/guidelines/guidelines/surviving-sepsis-campaign-international-guidelines-for-management-of-sepsis-and-septic-shock-2026'],
 'icu-sedation-analgesia-infusions':['Sedoanalgesia en UCI','Sedoanalgesia em UCI','SCCM · PADIS 2025','https://www.sccm.org/clinical-resources/guidelines/guidelines/focused-update-padis-guideline'],
 'medication-selection-safety':['Seguridad de la medicación','Segurança da medicação','OMS · 2019','https://www.who.int/publications/i/item/WHO-UHC-SDS-2019.10']
} as const;
export function EvidenceReview({id}:{id:string}){
 const {i18n}=useTranslation();
 const pt=i18n.resolvedLanguage==='pt';
 const source=sources[id as keyof typeof sources];
 if(!source||!import.meta.env.DEV||(!pt&&i18n.resolvedLanguage!=='es'))return null;
 return <div className="my-2 text-sm"><b>{source[pt?1:0]}</b> · <a className="underline text-primary" href={source[3]} target="_blank" rel="noreferrer">{source[2]} ↗ (EN)</a>
 <p>{pt?'Consulta documental de 03/12/2026. Faltam validação clínica, verificação por produto e revisão local.':'Consulta documental del 03/12/2026. Faltan validación clínica, comprobación por producto y revisión local.'}</p></div>
}
export function DobutamineReview(){
 const pt=useTranslation().i18n.resolvedLanguage==='pt';
 if(!import.meta.env.DEV)return null;
 return <aside className="my-3 rounded-xl border border-amber-600 p-3 text-sm" data-testid="dobutamine-review"><b>{pt?'Diferença entre fontes · confirmar o produto':'Discrepancia entre fuentes · confirmar producto'}</b>
 <p>{pt?'Dobutamina Hikma 12,5 mg/mL em Espanha, adulto. Início de 2,5 µg/kg/min, intervalo habitual de 2,5–10 µg/kg/min e ajuste a cada 10–30 min. O simulador mantém a referência dos EUA. Não aplicar automaticamente ao produto espanhol.':'Dobutamina Hikma 12,5 mg/mL en España, adulto. Inicio de 2,5 µg/kg/min, rango habitual de 2,5–10 µg/kg/min y ajuste cada 10–30 min. El simulador conserva la referencia estadounidense. No aplicarla automáticamente al producto español.'}</p>
 <a className="underline" href="https://cima.aemps.es/cima/dochtml/ft/85914/FT_85914.html" target="_blank" rel="noreferrer">AEMPS · CIMA 85914 §4.2 · 03/12/2026 (ES)</a></aside>
}
