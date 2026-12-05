import { useState, type ReactNode } from 'react';
import CompleteAcutePlan from '../treatment-plans/CompleteAcutePlan';
import { adultSources, adultSourceFor, adultProposal, adultReviewSnapshot, branchLabels, branchName,
  emptyAdultSelection, medicationId, objectArray, sourceOptions, sourceStrata, updateAdultSelection,
  type AdultObject, type AdultSelection, type AdultValue } from '../treatment-plans/adultPlanModel';

const labels: Record<string, string> = {
  regimen: 'Pauta de la fuente', condition: 'Condición de aplicación', eligibility: 'Aplicabilidad',
  critical_guards: 'Precauciones críticas', preparation_guards: 'Preparación y seguridad',
  preparation_and_admin: 'Preparación y administración', preparation_and_guards: 'Preparación y precauciones',
  preparation_and_rate_es_pt: 'Preparación y velocidad · referencias ES/PT',
  preparation_and_line_safety_es_pt: 'Preparación y línea · referencias ES/PT',
  preparation_and_line_safety_es: 'Preparación y línea · referencia ES',
  critical_vial_confusion_guard: 'Presentación y riesgo de confusión de vial',
  critical_salt_base_2x_guard: 'Riesgo crítico de confusión entre sal y base',
  source_note: 'Procedencia del fragmento', monitoring: 'Monitorización', reassessment: 'Reevaluación',
  disposition: 'Destino y escalada', initial_measures: 'Medidas iniciales',
  duration_and_clinical_stability_rule: 'Duración y estabilidad clínica',
  levofloxacin_exact_renal_table_cima_69386: 'Ajuste renal de levofloxacino · ficha citada',
  practical_oral_switch_and_discharge_safety_check: 'Cambio a vía oral y comprobaciones de alta',
};
const drugLabels: Record<string, string> = {
  furosemide_iv: 'Furosemida IV', nitroglycerin_iv: 'Nitroglicerina IV',
  norepinephrine_and_or_dobutamine: 'Soporte vasoactivo · solo si se cumple la condición',
  apixaban_po: 'Apixabán oral', rivaroxaban_po: 'Rivaroxabán oral', enoxaparin_sc_vte: 'Enoxaparina SC',
  fondaparinux_sc_vte: 'Fondaparinux SC', ufh_iv_vte: 'Heparina no fraccionada IV',
  ufh_iv_with_reperfusion: 'Heparina no fraccionada · contexto de reperfusión', alteplase_actilyse_iv: 'Alteplasa IV',
  broad_spectrum_beta_lactam_by_source_and_mdr: 'Antimicrobiano según foco y riesgo de resistencia',
  mrsa_coverage_conditional_vancomycin: 'Vancomicina · únicamente si está indicada la cobertura SARM',
  norepinephrine_first_line_vasopressor: 'Noradrenalina · soporte hemodinámico',
  vasopressin_second_line_adjunct: 'Vasopresina · adyuvante condicionado',
  hydrocortisone_iv_refractory_shock: 'Hidrocortisona · shock con necesidad persistente de vasopresores',
  atropine_iv_first_line: 'Atropina · marco AHA seleccionado',
  transcutaneous_pacing_and_isoprenaline_fixed_mcgmin: 'Marcapasos y/o isoprenalina · rama condicionada',
  tenecteplase_ais_0_25_mg_kg: 'Tenecteplasa · alternativa seleccionada',
  alteplase_ais_0_9_mg_kg: 'Alteplasa · alternativa seleccionada',
  aspirin_or_short_dapt_non_ivt: 'Estrategia antitrombótica sin trombólisis IV',
};
const human = (key: string) => labels[key] ?? key.replaceAll('_', ' ').replaceAll('-', ' ');
function safeUrl(value: string) { try { const url = new URL(value); return url.protocol === 'https:' ? url.href : null; } catch { return null; } }

/** Display source formatting without executing HTML or changing any numeric text. */
function SourceText({ text }: { text: string }) {
  const inline = (line: string) => line.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https:\/\/[^)]+\))/g).map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('`') && part.endsWith('`')) return <span key={index} className="font-medium">{part.slice(1, -1)}</span>;
    const link = /^\[([^\]]+)\]\((https:\/\/[^)]+)\)$/.exec(part);
    const href = link?.[2] ? safeUrl(link[2]) : null;
    return link && href ? <a key={index} className="underline" href={href} target="_blank" rel="noreferrer">{link[1]}</a> : <span key={index}>{part}</span>;
  });
  return <div className="space-y-2 leading-relaxed [overflow-wrap:anywhere]">{text.split(/\n+/).filter(Boolean).map((line, index) =>
    <p key={index}>{inline(line.replace(/^[-*] /, ''))}</p>)}</div>;
}
function SourceValue({ value, depth = 0 }: { value?: AdultValue; depth?: number }): ReactNode {
  if (value == null) return null;
  if (typeof value === 'string') return <SourceText text={value} />;
  if (typeof value === 'number' || typeof value === 'boolean') return <p>{String(value)}</p>;
  if (Array.isArray(value)) return <ul className="list-disc space-y-3 ps-5">{value.map((item, index) => <li key={index}><SourceValue value={item} depth={depth + 1} /></li>)}</ul>;
  return <dl className="space-y-3">{Object.entries(value).filter(([key]) => !['drug', 'med_id', 'stratum_id'].includes(key)).map(([key, item]) =>
    <div key={key} className={depth ? '' : 'border-s-2 border-border ps-3'}><dt className="mb-1 font-semibold">{human(key)}</dt>
      <dd><SourceValue value={item} depth={depth + 1} /></dd></div>)}</dl>;
}
function Medicine({ value }: { value: AdultObject }) {
  const id = String(value.drug ?? value.med_id ?? 'Tratamiento de la fuente');
  return <article className="rounded-xl border border-border p-3 sm:p-4">
    <h3 className="mb-3 text-base font-bold">{drugLabels[id] ?? human(id)}</h3>
    {value.condition && <div className="mb-3 rounded-lg border border-warn p-2"><strong>Solo si se cumple la condición de la fuente:</strong><SourceValue value={value.condition} /></div>}
    <SourceValue value={Object.fromEntries(Object.entries(value).filter(([key]) => key !== 'condition'))} />
  </article>;
}

export default function AdultTreatmentPlans() {
  const [selection, setSelection] = useState<AdultSelection>({ ...emptyAdultSelection });
  const [review, setReview] = useState<{ snapshot: string; version: number; source: string } | null>(null);
  const source = adultSourceFor(selection.condition);
  const proposal = source ? adultProposal(source, selection) : null;
  const currentSnapshot = source ? adultReviewSnapshot(source, selection) : '';
  const reviewed = !!review && review.snapshot === currentSnapshot;
  function change(patch: Partial<AdultSelection>) {
    setReview(null);
    setSelection(old => updateAdultSelection(old, patch));
  }
  function choose(condition: string) {
    setReview(null);
    setSelection(old => ({ ...emptyAdultSelection, condition, caseText: old.caseText, version: old.version + 1 }));
  }
  const stratum = source && sourceStrata(source).find(item => item.stratum_id === selection.branch);
  const options = sourceOptions(stratum);
  const alternatives = options.length ? options : source?.key === 'ictus-isquemico' && selection.branch === 'ais-iv-thrombolysis-eligible'
    ? objectArray(stratum?.medications) : [];
  const extraTreatment = source && Object.fromEntries(Object.entries(source.treatment).filter(([key]) =>
    !['initial_measures', 'medications', 'regimen_strata_mutually_exclusive'].includes(key)));
  if(source && ['sepsis-shock','edema-agudo-pulmon'].includes(source.key)) return <CompleteAcutePlan key={source.key} source={source}
    caseText={selection.caseText} onCaseChange={caseText=>change({caseText})} onConditionChange={choose}/>;
  return <div className="mx-auto max-w-5xl space-y-5 pb-8" data-testid="adult-treatment-plans">
    <header className="space-y-2">
      <h1 className="text-2xl font-bold">Plan de urgencias del adulto por patología</h1>
      <p>Acciones, tratamientos, precauciones y seguimiento juntos para revisar una propuesta concreta.</p>
      <p className="rounded-xl border border-warn bg-surface p-3 font-semibold" role="note">
        BORRADOR DOCUMENTAL · Solo evaluación sintética. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE.
        No calcula dosis individualizadas ni habilita una orden médica o un perfil clínico.</p>
    </header>
    <section className="card space-y-4 p-4" aria-label="Caso y patología">
      <label className="block space-y-1"><span className="font-semibold">Patología del adulto</span>
        <select className="input" value={selection.condition} onChange={event => choose(event.target.value)}>
          <option value="">Seleccionar patología</option>{adultSources.map(item => <option key={item.key} value={item.key}>{item.title}</option>)}
        </select></label>
      <label className="block space-y-1"><span className="font-semibold">Caso de evaluación · entrada libre</span>
        <textarea className="input min-h-28" value={selection.caseText} onChange={event => change({ caseText: event.target.value })}
          placeholder="Solo datos ficticios: edad, peso si corresponde, alergias, medicación, situación y pruebas disponibles." />
      </label>
      <p className="text-sm text-muted">El texto se conserva únicamente en memoria y no se envía a un proveedor de IA. Los datos no se interpretan ni se dan por comprobados automáticamente.</p>
      {source && <>
        <details className="rounded-lg border border-border p-3"><summary className="cursor-pointer font-semibold">Datos imprescindibles a cotejar para esta patología ({source.requiredInputs.length})</summary>
          <div className="mt-3"><SourceValue value={source.requiredInputs} /></div></details>
        {source.key === 'bradicardia' ? <label className="block space-y-1"><span className="font-semibold">Marco de bradicardia</span>
          <select aria-label="Marco de bradicardia" className="input" value={selection.framework} onChange={event => change({ framework: event.target.value })}>
            <option value="">Elegir un marco</option><option value="erc">ERC/RCUK 2025 · módulo canónico</option><option value="aha">AHA · rama de la ficha candidata</option>
          </select><span className="block text-sm">No se mezclan las variantes de atropina. No se incluyen las ramas de taquicardia.</span></label>
          : source.key === 'edema-agudo-pulmon' ? <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1"><span className="font-semibold">Versión de referencia EAP</span><select className="input" value={selection.sourceVersion} onChange={event => change({ sourceVersion: event.target.value })}>
              <option value="">Elegir fuente</option><option value="profile2021">Ficha candidata dosificada · referencia ESC 2021</option><option value="esc2026">Módulo actual · ESC 2026 (cotejo dosificado pendiente)</option>
            </select></label>
            <label className="block space-y-1"><span className="font-semibold">Fenotipo EAP</span><select className="input" value={selection.branch} onChange={event => change({ branch: event.target.value })}>
              <option value="">Seleccionar contexto</option>{['eap-congestion', 'eap-hypertensive', 'eap-shock'].map(key => <option key={key} value={key}>{branchLabels[key]}</option>)}
            </select></label>
          </div> : <label className="block space-y-1"><span className="font-semibold">Rama o estrato aplicable</span>
            <select className="input" value={selection.branch} onChange={event => change({ branch: event.target.value, option: '', individualization: '' })}>
              <option value="">Seleccionar rama</option>{sourceStrata(source).map(item => <option key={branchName(item)} value={branchName(item)}>{branchLabels[branchName(item)] ?? branchName(item)}</option>)}
            </select></label>}
        {alternatives.length > 0 && <fieldset className="space-y-2"><legend className="mb-2 font-semibold">Alternativa de tratamiento · elegir una</legend>
          {alternatives.map(item => <label key={medicationId(item)} className="flex min-h-11 items-center gap-3 rounded-lg border border-border p-3">
            <input type="radio" name="adult-treatment-option" value={medicationId(item)} checked={selection.option === medicationId(item)} onChange={() => change({ option: medicationId(item), individualization: '' })} />
            <span>{drugLabels[medicationId(item)] ?? human(medicationId(item))}</span></label>)}
        </fieldset>}
        {source.key === 'sepsis-shock' && <label className="block space-y-1"><span className="font-semibold">Foco infeccioso y contexto microbiológico del caso</span><input className="input" value={selection.focus} onChange={event => change({ focus: event.target.value })} /></label>}
        {(source.key === 'sepsis-shock' || source.key === 'neumonia-grave' || (source.key === 'ictus-isquemico' && selection.branch === 'ais-no-ivt-antiplatelet-and-support')) &&
          <label className="block space-y-1"><span className="font-semibold">Individualización pendiente de la opción · elección concreta, dosis, vía y frecuencia</span>
            <textarea className="input min-h-20" value={selection.individualization} onChange={event => change({ individualization: event.target.value })} />
            <span className="block text-sm text-muted">Texto del médico para resolver alternativas de la fuente; el visor no comprueba ni calcula esta pauta.</span></label>}
      </>}
    </section>
    {source && proposal && <>
      <section className="card space-y-3 p-4" aria-label="Procedencia y alcance">
        <h2 className="text-lg font-bold">Propuesta vinculada a su fuente</h2>
        <p>{source.title} · {source.profileVersion} · candidato no admitido para uso clínico.</p>
        <p className="text-sm">Las referencias territoriales de producto conservan su propio alcance. El idioma no selecciona país, producto ni disponibilidad.</p>
        <details><summary className="cursor-pointer underline">Identidad y límites de la fuente</summary><div className="mt-2 space-y-2 text-sm">
          <p className="[overflow-wrap:anywhere]">{source.source.path}</p><p className="[overflow-wrap:anywhere]">SHA-256: {source.source.sha256}</p>
          <p>Runtime clínico: deshabilitado. Admisión: {source.admissionStatus}.</p><SourceValue value={source.externalGates} />
        </div></details>
        {source.key === 'edema-agudo-pulmon' && <p className="font-semibold text-warn">La ficha dosificada conserva referencias ESC 2021; el módulo actual remite a ESC 2026. La selección de versión no actualiza la pauta ni cierra el cotejo pendiente.</p>}
      </section>
      <section className="card space-y-3 p-4" aria-label="Acciones iniciales"><h2 className="text-lg font-bold">1. Acciones iniciales</h2><SourceValue value={proposal.initial} /></section>
      <section className="card space-y-4 p-4" aria-label="Medicamentos de la propuesta"><h2 className="text-lg font-bold">2. Tratamientos de la rama elegida</h2>
        {proposal.eligibility && <div className="rounded-lg border border-border p-3"><h3 className="font-semibold">Condiciones de aplicación</h3><SourceValue value={proposal.eligibility} /></div>}
        <p className="text-sm text-muted">Las condiciones, alternativas y límites forman parte del tratamiento. No se administran todas las opciones de la ficha ni se presume que el caso cumpla sus requisitos.</p>
        {proposal.medications.length ? proposal.medications.map((item, index) => <Medicine key={`${medicationId(item)}-${index}`} value={item} />)
          : <p className="font-semibold text-warn">Completa la selección de rama, alternativa y versión para mostrar la propuesta farmacológica correspondiente.</p>}
        {selection.individualization.trim() && <div className="rounded-lg border border-border p-3"><h3 className="font-semibold">Anotación del médico · sin cálculo automático</h3><SourceText text={selection.individualization} /></div>}
        {extraTreatment && Object.keys(extraTreatment).length > 0 && <details><summary className="cursor-pointer underline">Duración y ajustes de la misma ficha</summary><div className="mt-3"><SourceValue value={extraTreatment} /></div></details>}
      </section>
      <section className="card space-y-3 p-4" aria-label="Contraindicaciones"><h2 className="text-lg font-bold">3. Contraindicaciones y dependencias</h2><SourceValue value={source.contraindications} /></section>
      <section className="card space-y-3 p-4" aria-label="Monitorización"><h2 className="text-lg font-bold">4. Monitorización y reevaluación</h2><SourceValue value={source.followUp.monitoring} /><SourceValue value={source.followUp.reassessment} /></section>
      <section className="card space-y-3 p-4" aria-label="Destino y escalada"><h2 className="text-lg font-bold">5. Destino y escalada</h2><SourceValue value={source.key === 'bradicardia'
        ? { inpatient_cardiology_or_icu: (source.followUp.disposition as AdultObject)?.inpatient_cardiology_or_icu ?? null, automatic_discharge_allowed: false }
        : source.followUp.disposition} /></section>
      <section className="card space-y-3 p-4" aria-label="Fuentes"><h2 className="text-lg font-bold">Fuentes de la ficha</h2><ul className="space-y-3">{source.sources.map((item, index) => {
        const href = typeof item.url === 'string' ? safeUrl(item.url) : null;
        return <li key={index} className="border-s-2 border-border ps-3"><SourceValue value={item} />{href && <a className="underline" href={href} target="_blank" rel="noreferrer">Abrir fuente</a>}</li>;
      })}</ul></section>
      <section className="card space-y-3 p-4" aria-label="Revisión documental del conjunto">
        <h2 className="text-lg font-bold">Revisión conjunta de esta propuesta</h2>
        <p>Registrar la lectura del caso, la rama, los tratamientos condicionados y los datos pendientes. Esta acción es documental: no valida las dosis, no acredita individualización y no habilita uso clínico.</p>
        {proposal.missing.length > 0 && <ul className="list-disc space-y-1 ps-5 text-warn" aria-label="Pendientes de la propuesta">{proposal.missing.map(item => <li key={item}>{item}</li>)}</ul>}
        <button type="button" className="btn-primary min-h-11" disabled={proposal.missing.length > 0 || reviewed}
          onClick={() => setReview({ snapshot: currentSnapshot, version: selection.version, source: source.source.sha256 })}>Registrar revisión de esta propuesta</button>
        <p role="status" className="font-semibold">{reviewed ? `Revisión documental registrada · versión local ${review?.version}. No es una autorización clínica.` : 'Propuesta pendiente de revisión documental.'}</p>
        <p className="text-sm text-muted">Cualquier cambio del caso o de la selección invalida el registro. Permanece solo en memoria; no autentica identidad profesional ni sustituye el recibo clínico canónico.</p>
      </section>
    </>}
  </div>;
}
