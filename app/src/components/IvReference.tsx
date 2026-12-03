import {useTranslation} from 'react-i18next';
import {useState} from 'react';

export function IvReference({id,compact=false}:{id:string;compact?:boolean}) {
  const {i18n}=useTranslation();
  const [group,setGroup]=useState('');
  const lang=i18n.resolvedLanguage;
  if(!import.meta.env.DEV || !['fentanyl','morphine','midazolam'].includes(id) || (lang!=='es'&&lang!=='pt')) return null;
  const t=(es:string,pt:string)=>lang==='pt'?pt:es;
  const mid=id==='midazolam', fent=id==='fentanyl';
  const title=mid?t('Sedación consciente · EV lenta y fraccionada','Sedação consciente · IV lenta e fracionada'):t('Analgesia · dosis EV puntual','Analgesia · dose IV pontual');
  if(compact) return <span className="font-semibold text-sm text-primary">{title} →</span>;
  const older=group==='older';
  const dose=mid?(older?'0,5–1 mg':'2–2,5 mg'):fent?(older?'25 microgramos':'50 microgramos'):(older?'2,5 mg':'5 mg');
  return <details className="my-3 rounded-xl border border-sky-400 bg-surface p-4 text-sm" data-testid="iv-reference">
    <summary className="cursor-pointer font-bold text-primary">{title} · {t('Adultos','Adultos')}</summary>
    <p className="my-2 font-semibold">{t('Simulación pendiente de validación local. No se transfiere a la bomba.','Simulação por validar localmente. Não se transfere para a bomba.')}</p>
    <p>{mid?t('Procedimiento diagnóstico o quirúrgico. No administrar en bolo único ni rápido. La carga de UCI es otra pauta.','Procedimento diagnóstico ou cirúrgico. Não administrar em bólus único ou rápido. A carga em UCI é outro esquema.'):t('Heridas menores con dolor intenso (7–10/10). Protocolo australiano ECAT. Elegir un solo opioide.','Feridas ligeiras com dor intensa (7–10/10). Protocolo australiano ECAT. Escolher apenas um opioide.')}</p>
    <p className="my-3 border-l-4 border-amber-500 pl-3">{t('Riesgo de apnea, especialmente al combinar opioides y benzodiacepinas. Revisar dosis previas, fragilidad, función renal y hepática. Requiere monitorización y capacidad de ventilación y reanimación.','Risco de apneia, sobretudo ao associar opioides e benzodiazepinas. Rever doses anteriores, fragilidade e função renal e hepática. Exige monitorização e meios de ventilação e reanimação.')}</p>
    <label>{t('Consultar referencia por perfil','Consultar referência por perfil')}
      <select className="input" value={group} onChange={e=>setGroup(e.target.value)}>
        <option value="">{t('Elegir perfil adulto','Selecionar perfil adulto')}</option>
        <option value="adult">{mid?t('18–59 años sin fragilidad ni enfermedad crónica','18–59 anos sem fragilidade nem doença crónica'):t('18–64 años','18–64 anos')}</option>
        <option value="older">{mid?t('Más de 60 años, debilidad o enfermedad crónica','Mais de 60 anos, debilidade ou doença crónica'):t('65 años o más','65 anos ou mais')}</option>
      </select>
    </label>
    {group && <div role="status" className="my-3 rounded-lg bg-surface-2 p-3">
      <b>{t('Dosis inicial EV','Dose inicial IV')} · {lang==='pt'?dose.replace('microgramos','microgramas'):dose}</b>
      <p>{mid?t('Administración lenta, aproximadamente 1 mg cada 30 s. Esperar el efecto máximo antes de valorar otro incremento (puede tardar 5–10 min o más).','Administração lenta, cerca de 1 mg a cada 30 s. Aguardar o efeito máximo antes de ponderar novo incremento (pode demorar 5–10 min ou mais).'):t('Reevaluar dolor, consciencia, respiración y presión arterial. ECAT permite una sola repetición a los 5 min si sigue indicada. Límite acumulado del protocolo','Reavaliar dor, consciência, respiração e pressão arterial. ECAT permite apenas uma repetição após 5 min se ainda indicada. Limite acumulado do protocolo')+' · '+(fent?(older?'50':'100')+t(' microgramos',' microgramas'):older?'5 mg':'10 mg')}</p>
    </div>}
    <a className="block mt-3 underline" target="_blank" rel="noreferrer" href={mid?'https://cima.aemps.es/cima/dochtml/ft/68903/FT_68903.html':'https://aci.health.nsw.gov.au/ecat/adult/minor-wounds'}>{mid?'AEMPS · CIMA § 4.2 (ES)':t('NSW · ECAT · Heridas menores (EN)','NSW · ECAT · Feridas ligeiras (EN)')}</a>
  </details>;
}
