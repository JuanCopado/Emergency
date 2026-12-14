import {isGuideKey} from '../clinical-guides/guidePlanKeys';
import {useGuideExpiry} from './guideValidity';
import {useTranslation as useI18n} from 'react-i18next';
import {Link} from 'react-router-dom';
import {useClinicalNoteDraft} from '../clinical-note/draft';
import {episodePlanDocumentsCurrent,restoreLinkedDocumentBase} from './episodePlanDocuments';

const PARTIAL={
  es:['Propuesta parcial revisada en simulación.','Propuesta parcial vinculada a la nota y al informe. No acredita administración ni prescripción.','Revisar propuesta parcial','Revisión bibliográfica vencida. Se conserva el borrador histórico. No exportar como propuesta vigente.'],
  pt:['Proposta parcial revista em simulação.','Proposta parcial associada à nota e ao relatório. Não comprova administração nem prescrição.','Rever proposta parcial','Revisão bibliográfica expirada. Rascunho histórico preservado. Não exportar como proposta atual.'],
  en:['Partial proposal reviewed in simulation.','Partial proposal linked to the note and report. Neither administration nor prescription is confirmed.','Review partial proposal','Evidence review expired. Historical draft retained. Do not export as current.'],
  zh:['已在模拟环境中复核部分建议。','部分建议已关联至病历及报告。不代表已用药或开具处方。','复核部分建议','证据复核已过期。历史草稿已保留，不得作为当前建议导出。'],
} as const;
const COPY={
  es:{
    aria:'Tratamiento conjunto del episodio',
    title:'Tratamiento conjunto por patología',
    stale:'Revisión desactualizada: la nota o el plan han cambiado.',
    reviewed:'Plan completo revisado en simulación.',
    viewDetails:'Ver tratamiento, cuidados y fuentes',
    reuseHint:'Los 18 planes reutilizan edad, peso, alergias y medicación de esta nota.',
    reviewAgain:'Revisar de nuevo el tratamiento',
    chooseReview:'Elegir y revisar tratamiento completo',
    footer:'La revisión incorpora el conjunto con dosis y fuentes a la nota final y al informe profesional de alta. Conserva el original y no lo convierte en tratamiento domiciliario. La exportación clínica mantiene sus controles de privacidad y recibo terapéutico. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE.',
    names:{plan:'Tratamiento de la nota',final:'Nota final',report:'Informe de alta'},
    docsCurrent:'Tratamiento incorporado automáticamente a la nota final y al informe de alta, con dosis y fuentes.',
    docsPending:'Tratamiento pendiente de nueva validación. El bloque automático se retira de los documentos hasta revisarlo de nuevo.',
    backPlan:'Volver al plan y validar de nuevo',
    conflict:'No se puede retirar con seguridad el bloque alterado de: ',
    conflictEnd:'. Se conserva el texto y se bloquea su validación/exportación hasta resolverlo.',
    restoreConfirm:'Se restaurará la copia anterior de este documento. Su borrador editado se conservará en el historial local. Después debe volver a validar el plan.',
    restore:'Recuperar copia anterior',
    withdrawn:'Ver borradores editados retirados de los documentos',
    proposalNote:'Es una propuesta revisada del episodio; no acredita que se haya administrado ni prescribe por defecto medicación para casa.',
  },
  pt:{
    aria:'Tratamento conjunto do episódio',
    title:'Tratamento conjunto por patologia',
    stale:'Revisão desatualizada: a nota ou o plano foram alterados.',
    reviewed:'Plano completo revisto em simulação.',
    viewDetails:'Ver tratamento, cuidados e fontes',
    reuseHint:'Os 18 planos reutilizam idade, peso, alergias e medicação desta nota.',
    reviewAgain:'Rever novamente o tratamento',
    chooseReview:'Escolher e rever tratamento completo',
    footer:'A revisão incorpora o conjunto com doses e fontes na nota final e no relatório profissional de alta. Preserva o original e não o converte em tratamento domiciliário. A exportação clínica mantém os controlos de privacidade e recibo terapêutico. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE.',
    names:{plan:'Tratamento da nota',final:'Nota final',report:'Relatório de alta'},
    docsCurrent:'Tratamento incorporado automaticamente na nota final e no relatório de alta, com doses e fontes.',
    docsPending:'Tratamento pendente de nova validação. O bloco automático é retirado dos documentos até nova revisão.',
    backPlan:'Voltar ao plano e validar novamente',
    conflict:'Não é possível retirar com segurança o bloco alterado de: ',
    conflictEnd:'. O texto é preservado e a validação/exportação fica bloqueada até resolução.',
    restoreConfirm:'Será restaurada a cópia anterior deste documento. O seu rascunho editado será conservado no histórico local. Depois deverá validar novamente o plano.',
    restore:'Recuperar cópia anterior',
    withdrawn:'Ver rascunhos editados retirados dos documentos',
    proposalNote:'É uma proposta revista do episódio; não comprova administração nem prescreve por defeito medicação para o domicílio.',
  },
  en:{
    aria:'Episode combined treatment',
    title:'Combined treatment by condition',
    stale:'Review outdated: the note or the plan has changed.',
    reviewed:'Full plan reviewed in simulation.',
    viewDetails:'View treatment, care, and sources',
    reuseHint:'All 18 plans reuse age, weight, allergies, and medications from this note.',
    reviewAgain:'Review treatment again',
    chooseReview:'Choose and review full treatment',
    footer:'Review adds the combined plan with doses and sources to the final note and professional discharge report. It preserves the original and does not turn it into outpatient therapy. Clinical export keeps its privacy and therapeutic-receipt checks. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE.',
    names:{plan:'Note treatment',final:'Final note',report:'Discharge report'},
    docsCurrent:'Treatment automatically added to the final note and discharge report, with doses and sources.',
    docsPending:'Treatment pending re-validation. The automatic block is withdrawn from documents until reviewed again.',
    backPlan:'Return to plan and re-validate',
    conflict:'Cannot safely remove the modified block from: ',
    conflictEnd:'. Text is preserved and validation/export remains blocked until resolved.',
    restoreConfirm:'The previous copy of this document will be restored. Your edited draft will be kept in local history. You must then re-validate the plan.',
    restore:'Restore previous copy',
    withdrawn:'View edited drafts withdrawn from documents',
    proposalNote:'This is a reviewed episode proposal; it does not attest administration or prescribe home medication by default.',
  },
  zh:{
    aria:'本次就诊综合治疗',
    title:'按病种综合治疗方案',
    stale:'复核已过期：病历或方案已变更。',
    reviewed:'已在模拟环境中复核完整方案。',
    viewDetails:'查看治疗、护理与循证来源',
    reuseHint:'全部 18 项方案均复用本病历中的年龄、体重、过敏史与用药信息。',
    reviewAgain:'重新复核治疗方案',
    chooseReview:'选择并复核完整治疗方案',
    footer:'复核后会将含剂量与循证来源的综合方案写入最终病历与专业出院报告，保留原文且不自动转为居家用药；临床导出仍保留隐私与治疗回执校验。CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE。',
    names:{plan:'病历治疗',final:'最终病历',report:'出院报告'},
    docsCurrent:'治疗方案已自动写入最终病历与出院报告（含剂量与来源）。',
    docsPending:'治疗方案待重新验证；在重新复核前，自动区块将从文档中撤回。',
    backPlan:'返回方案并重新验证',
    conflict:'无法安全移除以下文档中被修改的区块：',
    conflictEnd:'。已保留原文，并在解决前锁定验证与导出。',
    restoreConfirm:'将恢复该文档的上一版本副本，您编辑的草稿仍保留在本地历史中；之后须重新验证方案。',
    restore:'恢复上一版本副本',
    withdrawn:'查看已从文档撤回的编辑草稿',
    proposalNote:'此为经复核的就诊建议方案；不证明已给药，也不默认开具居家处方。',
  },
} as const;

type Lang='es'|'pt'|'en'|'zh';
const pick=(code:string|undefined):Lang=>(code?.startsWith('pt')?'pt':code?.startsWith('en')?'en':code?.startsWith('zh')?'zh':'es');

// Interface notice only. The reviewed Spanish clinical text must stay byte-for-byte unchanged.
const languageNotice:Record<string,string>={
  en:'Partial proposal in Spanish. Clinical translation pending.',
  pt:'Proposta parcial em espanhol. Tradução clínica pendente.',
  zh:'部分建议为西班牙语。临床翻译待审核。',
  fr:'Proposition partielle en espagnol. Traduction clinique en attente.',
  de:'Teilvorschlag auf Spanisch. Klinische Übersetzung ausstehend.',
  it:'Proposta parziale in spagnolo. Traduzione clinica in attesa.',
  ru:'Неполное предложение на испанском языке. Клинический перевод ожидается.',
  ja:'部分的な提案はスペイン語です。臨床翻訳は保留中です。',
  ko:'부분 제안은 스페인어로 작성되었습니다. 임상 번역은 대기 중입니다.',
  hi:'आंशिक प्रस्ताव स्पेनी भाषा में है। चिकित्सीय अनुवाद लंबित है।',
  tr:'Kısmi öneri İspanyolcadır. Klinik çeviri bekleniyor.',
  id:'Usulan parsial dalam bahasa Spanyol. Terjemahan klinis masih tertunda.',
  ar:'المقترح الجزئي باللغة الإسبانية. الترجمة السريرية قيد الانتظار.',
};

function PartialLanguageNotice(){
  const {i18n}=useI18n();
  const lang=i18n.resolvedLanguage?.split('-')[0]??'es';
  if(lang==='es')return null;
  const code=Object.hasOwn(languageNotice,lang)?lang:'en';
  return <span className="block font-semibold" data-translation-status="pending" lang={code} dir="auto">{languageNotice[code]}</span>;
}

const partialExport={
  es:['Revisa de nuevo la propuesta parcial antes de exportar.','La propuesta parcial y sus fuentes se incluirán tras revisar el contenido clínico y la privacidad. No acredita administración ni prescripción.'],
  pt:['Volte a rever a proposta parcial antes de exportar.','A proposta parcial e as fontes serão incluídas após revisão clínica e de privacidade. Não comprova administração nem prescrição.'],
  en:['Review the partial proposal again before exporting.','The partial proposal and its sources will be included after clinical and privacy review. Neither administration nor prescription is confirmed.'],
  zh:['导出前请重新复核部分建议。','完成临床及隐私复核后，将纳入部分建议及其来源。不代表已用药或开具处方。'],
} as const;

export function EpisodePlanExportNotice({pending,ready}:{pending:boolean;ready:boolean}){
  const {i18n}=useI18n();
  const {draft}=useClinicalNoteDraft();
  const id=draft.adultPlanReview?.condition;
  const copy=id&&isGuideKey(id)?partialExport[pick(i18n.resolvedLanguage)]:undefined;
  const language=copy&&<PartialLanguageNotice/>;
  if(pending)return <div role="alert">{language}{copy?.[0]??'El tratamiento vinculado cambió: vuelve a revisar y validar el plan completo antes de exportar.'}</div>;
  if(ready)return <p role="note">{language}{copy?.[1]??'El plan conjunto y sus fuentes se incluirán tras las comprobaciones de revisión médica y privacidad de esta versión.'}</p>;
  return null;
}

export function EpisodePlanInNote(){
  const {i18n}=useI18n();
  const c=COPY[pick(i18n.resolvedLanguage)];
  const {draft}=useClinicalNoteDraft(),r=draft.adultPlanReview;
  const partial=r&&isGuideKey(r.condition)?PARTIAL[pick(i18n.resolvedLanguage)]:undefined;
  const expired=useGuideExpiry(r?.condition);
  return <section className="card space-y-3 p-4" aria-label={c.aria}>
    <h2 className="text-xl font-bold">{c.title}</h2>
    {r?<><p role="status">{partial&&<PartialLanguageNotice/>}{expired?partial?.[3]:r.stale?c.stale:partial?.[0]??c.reviewed} {r.title}</p><details><summary>{c.viewDetails}</summary><p className="whitespace-pre-wrap">{r.text}</p></details></>:<p>{c.reuseHint}</p>}
    <Link className="btn-primary inline-block" to="/treatment-plans">{partial?.[2]??(r?.stale?c.reviewAgain:c.chooseReview)}</Link>
    <EpisodePlanDocumentsStatus/>
    <p className="text-sm">{partial?c.proposalNote:c.footer}</p>
  </section>;
}

export function EpisodePlanDocumentsStatus(){
  const {i18n}=useI18n();
  const c=COPY[pick(i18n.resolvedLanguage)];
  const {draft,setDraft}=useClinicalNoteDraft();
  const expired=useGuideExpiry(draft.adultPlanReview?.condition);
  if(!draft.adultPlanReview)return null;
  const current=episodePlanDocumentsCurrent(draft);
  const partial=isGuideKey(draft.adultPlanReview.condition)?PARTIAL[pick(i18n.resolvedLanguage)]:undefined;
  const names=c.names;
  return <aside className="space-y-2 rounded-xl border border-border p-3" data-testid="episode-plan-documents-status">
    <p role="status">{partial&&<PartialLanguageNotice/>}{expired?partial?.[3]:current?partial?.[1]??c.docsCurrent:c.docsPending}</p>
    {!current&&<Link className="btn-ghost inline-block" to="/treatment-plans">{c.backPlan}</Link>}
    {!!draft.adultPlanDocuments?.conflicts.length&&<p role="alert">{c.conflict}{draft.adultPlanDocuments.conflicts.map(key=>names[key]).join(', ')}{c.conflictEnd}</p>}
    {draft.adultPlanDocuments?.conflicts.map(key=><button type="button" className="btn-ghost" key={key} onClick={()=>{
      if(window.confirm(c.restoreConfirm))setDraft(s=>restoreLinkedDocumentBase(s,key));
    }}>{c.restore} · {names[key]}</button>)}
    {!!draft.adultPlanDocuments?.withdrawn.length&&<details><summary>{c.withdrawn}</summary>{draft.adultPlanDocuments.withdrawn.map((item,i)=><div key={i}><h3>{names[item.destination]}</h3><p className="whitespace-pre-wrap">{item.text}</p></div>)}</details>}
    <p className="text-sm">{c.proposalNote}</p>
  </aside>;
}
