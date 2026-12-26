import { useTranslation } from 'react-i18next';
import { useId, useState } from 'react';
import reference from '../clinical-guides/iv-antihypertensive-reference.json';
import { useClinicalUi } from '../i18n/useClinicalUi';

const countries = ['US', 'ES', 'PT'] as const;
const countryLabels = { US: 'Estados Unidos', ES: 'España', PT: 'Portugal' } as const;
const sourceReviewLabels: Record<string, string> = {
  REUSED_FOCAL_PRIMARY_TEXT_READ: 'Texto primario focal reutilizado',
  NEW_FOCAL_OFFICIAL_HTML_READ_NO_PDF_ACQUISITION: 'Lectura oficial focal',
  ATTRIBUTED_CANONICAL_REGISTRY_METADATA_NOT_NEW_LABEL_REVIEW: 'Metadatos heredados: no es una nueva revisión íntegra de ficha',
};

type Profile={country:string;drug:string;change:(drug:string,country:string)=>void};
const names:Record<string,[string,string]>={
  nicardipine:['Nicardipino','Nicardipina'],labetalol:['Labetalol','Labetalol'],
  clevidipine:['Clevidipino','Clevidipina'],esmolol:['Esmolol','Esmolol'],
  nitroglycerin:['Nitroglicerina','Nitroglicerina'],hydralazine:['Hidralazina','Hidralazina'],
  nitroprusside:['Nitroprusiato sódico','Nitroprussiato de sódio'],
};
const positionEs:Record<string,[string,string]>={
  nicardipine:['Presentaciones neurológicas seleccionadas','Hipotensión o taquicardia'],
  labetalol:['Alternativa en casos seleccionados','Bradicardia, bloqueo AV, broncoespasmo o insuficiencia cardiaca descompensada'],
  clevidipine:['Alternativa arterial titulable','Estenosis aórtica grave y restricciones de emulsión lipídica'],
  esmolol:['Control del impulso aórtico','Bradicardia o hipotensión'],
  nitroglycerin:['Edema pulmonar hipertensivo y SCA seleccionado','Hipotensión, dependencia de precarga o inhibidores de PDE5'],
  hydralazine:['Circuito obstétrico específico','Respuesta hemodinámica variable'],
  nitroprusside:['Rescate seleccionado','Toxicidad y monitorización intensiva'],
};
function ReferenceSelector({profile}: {profile?:Profile}) {
  const {i18n}=useTranslation();
  const lang=profile?'es':i18n.resolvedLanguage?.split('-')[0];
  const ui = useClinicalUi();
  const labelId = useId();
  const [local,setLocal]=useState({drug:'',country:''});
  const {drug,country}=profile??local;
  const change=profile?.change??((drug:string,country:string)=>setLocal({drug,country}));
  const row = reference.referenceRows.find(item => item.drug === drug);
  const products = reference.productReferences.filter(item => item.drug === drug && item.country === country);
  const portugalDocuments = reference.portugalDocuments.filter(item => item.drug === drug);
  return (
    <section aria-labelledby={`${labelId}-title`} className="no-print mt-5 space-y-4 rounded-xl border border-border p-4">
      <h2 id={`${labelId}-title`} className="font-bold">{ui('Referencia informativa de antihipertensivos IV')}</h2>
      <p className="text-sm">{ui('CLINICALLY_PENDING · Selección manual de referencia; no selecciona diagnóstico, tratamiento ni pauta de administración.')}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="label">
          {ui('Fármaco de referencia')}
          <select className="input mt-1" value={drug} onChange={event => {
            const value = event.currentTarget.value;
            change(reference.referenceRows.some(item => item.drug === value) ? value : '',country);
          }}>
            <option value="">{ui('Selecciona un fármaco')}</option>
            {reference.referenceRows.map(item => <option key={item.drug} value={item.drug}>{(lang==='es'||lang==='pt')?names[item.drug]?.[lang==='es'?0:1]??item.drug:item.drug}</option>)}
          </select>
        </label>
        <label className="label">
          {ui('País de la ficha')}
          <select className="input mt-1" value={country} onChange={event => {
            const value = event.currentTarget.value;
            change(drug,countries.some(item => item === value) ? value : '');
          }}>
            <option value="">{ui('Selecciona un país')}</option>
            {countries.map(item => <option key={item} value={item}>{ui(countryLabels[item])}</option>)}
          </select>
        </label>
      </div>
      <p className="text-sm text-muted">{ui('Selecciona fármaco y país de forma explícita. El idioma no determina la jurisdicción.')}</p>
      {row && <dl className="space-y-2 text-sm" aria-label={ui('Posición de referencia aprobada')}>
        <dt className="font-bold">{ui('Posición de referencia aprobada')}</dt><dd>{lang==='es'?positionEs[drug]?.[0]??row.owner_role:row.owner_role}</dd>
        <dt className="font-bold">{ui('Precaución principal de referencia')}</dt><dd>{lang==='es'?positionEs[drug]?.[1]??row.owner_guard:row.owner_guard}</dd>
        {lang==='es' && positionEs[drug] && <dd>
          <details>
            <summary>Consultar posición y precaución originales en inglés</summary>
            <div lang="en">{row.owner_role} · {row.owner_guard}</div>
          </details>
        </dd>}
        <dd className="text-muted">{ui('Las precauciones mostradas no sustituyen la ficha completa del producto.')}</dd>
      </dl>}
      {row && country && <div className="space-y-3" aria-live="polite">
        <p className="text-sm"><strong>{ui('Perfil operativo')}: </strong>{ui('No habilitado: consulta informativa sin cálculos de administración.')}</p>
        {drug === 'labetalol' && <p className="text-sm">{ui('El producto original de labetalol de la fuente compuesta sigue sin identificar; no mezclar etiquetas ni asumir un error universal.')}</p>}
        {country === 'PT' ? <div className="space-y-2 text-sm">
          {portugalDocuments.length ? <>
            <p>{ui('Identidad documental portuguesa; no confirma un perfil operativo. Estado nacional vigente y existencias locales sin verificar.')}</p>
            {portugalDocuments.map(document => <article key={document.registration} className="space-y-2 rounded-lg border border-border p-3">
              <h3 className="font-bold">{document.product}</h3>
              <dl>
                <dt className="font-bold">{ui('Identidad del producto')}</dt><dd>PT · {document.registration}</dd>
                <dt className="font-bold">{ui('Verificación de la fuente')}</dt><dd>{ui(document.scope)}</dd>
                <dt className="font-bold">{ui('Procedencia y versión de la fuente')}</dt><dd>{document.version}</dd>
                <dd>{document.locator}</dd>
              </dl>
              {document.discrepancy && <p>{ui(document.discrepancy)}</p>}
              <a href={document.url} target="_blank" rel="noreferrer" className="inline-block break-all underline">{ui('Consultar fuente oficial')}</a>
            </article>)}
          </> : <p>{ui('Producto, RCM y disponibilidad local no establecidos; no demuestra ausencia ni existencias.')}</p>}
          <a href={reference.portugalLookup} target="_blank" rel="noreferrer" className="inline-block break-all underline">{ui('Consultar fuente oficial')}</a>
        </div> : products.length ? products.map(product => <article key={product.identity} className="space-y-2 rounded-lg border border-border p-3 text-sm">
          <h3 className="font-bold">{product.product}</h3>
          <dl className="space-y-1">
            <dt className="font-bold">{ui('Identidad del producto')}</dt><dd className="break-words">{product.identity}</dd>
            <dt className="font-bold">{ui('Verificación de la fuente')}</dt><dd>{ui(sourceReviewLabels[product.evidence] ?? 'Estado de revisión de la fuente no establecido')}</dd>
            <dt className="font-bold">{ui('Procedencia y versión de la fuente')}</dt><dd>{product.version}</dd>
            {product.locator && <dd>{product.locator}</dd>}
          </dl>
          <p>{product.summary}</p>
          <a href={product.url} target="_blank" rel="noreferrer" className="inline-block break-all underline">{ui('Consultar fuente oficial')}</a>
        </article>) : <p className="text-sm">{ui('Sin producto identificado para esta combinación en este expediente.')}</p>}
      </div>}
    </section>
  );
}

const respiratoryLabels = {
  es: {
    check: 'La ausencia de broncoespasmo activo no garantiza que pueda usarse labetalol. Consulte la ficha del producto exacto.',
    onesource: 'Contraindicado en asma bronquial. No debe usarse si hay antecedentes de obstrucción de las vías respiratorias.',
    hikma: 'Contraindicado en asma bronquial o enfermedad obstructiva de las vías respiratorias.',
    trandate: 'No usar en caso de asma o antecedentes de obstrucción de las vías respiratorias.',
  },
  pt: {
    check: 'A ausência de broncospasmo ativo não garante que o labetalol possa ser utilizado. Consulte a informação do produto específico.',
    onesource: 'Contraindicado na asma brônquica. Não deve ser utilizado em caso de antecedentes de obstrução das vias respiratórias.',
    hikma: 'Contraindicado na asma brônquica ou doença obstrutiva das vias respiratórias.',
    trandate: 'Não utilizar em caso de asma ou antecedentes de obstrução das vias respiratórias.',
  },
  en: {
    check: 'Absence of active bronchospasm does not establish eligibility. Check the exact product label.',
    onesource: 'Contraindicated in bronchial asthma. Should not be used in patients with a history of obstructive airway disease.',
    hikma: 'Contraindicated in bronchial asthma or obstructive airway disease.',
    trandate: 'Do not use in patients with asthma or a history of airway obstruction.',
  },
} as const;

function LabetalolLabelNotice() {
  const { i18n } = useTranslation();
  const language = i18n.resolvedLanguage?.split('-')[0];
  const lang = language === 'es' || language === 'pt' ? language : 'en';
  const copy = respiratoryLabels[lang];
  return (
    <aside lang={lang} aria-label="Labetalol IV" className="mt-5 space-y-2 rounded-xl border border-warn bg-warn-bg p-4 text-sm">
      <p><strong>Labetalol IV</strong> · {copy.check}</p>
      <ul className="list-disc space-y-1 pl-5">
        <li><a className="underline" href="https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=6cb2c117-584c-4440-acfb-e4b1af4dc509" target="_blank" rel="noreferrer">US · DailyMed · Onesource</a> — {copy.onesource}</li>
        <li><a className="underline" href="https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=99a715a0-4579-410c-b102-7ef6fab8db55" target="_blank" rel="noreferrer">US · DailyMed · Hikma §4</a> — {copy.hikma}</li>
        <li><a className="underline" href="https://cima.aemps.es/cima/dochtml/ft/55318/FT_55318.html" target="_blank" rel="noreferrer">ES · CIMA · Trandate 55318 §4.3</a> — {copy.trandate}</li>
      </ul>
    </aside>
  );
}

/** Reference display only: no case inputs, dose fields, calculations or operational profiles. */
export function IvAntihypertensiveReference({ moduleId,profile }: { moduleId: string;profile?:Profile }) {
  if (moduleId !== 'iv-antihypertensive-selection') return null;
  return <>
    <LabetalolLabelNotice />
    <ReferenceSelector profile={profile} />
  </>;
}
