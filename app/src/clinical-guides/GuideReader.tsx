import {ReversalPriority} from './ReversalPriority';
import {PediatricPriorities} from './PediatricPriorities';
import commonReview from './commonReview.json';
import evidenceLinks from './evidenceLinks.json';
import {Empiric,EmpiricReview} from './Empiric';
import { guideReview } from './guideReview';
import { ReviewText } from './ReviewText';
import { hasFlow, urgent } from './flowRegistry';
import { UrgentFlow } from './UrgentFlow';
import {SodiumReview} from './SodiumReview';
import {DecisionPath} from './DecisionPath';
import decisionPaths from './decisionPaths.json';
import type { CanonicalGuide } from './canonical';
import { ClinicalFlow } from './ClinicalFlow';
import { Sedation } from './StudyMap';

import { ShockEnergy } from './ShockEnergy';
import { GuideLearningOverview } from './GuideLearningOverview';
import { RapidSequenceIntubation } from './RapidSequenceIntubation';
import { PediatricAirwayBrief } from './PediatricAirwayBrief';
import { GuideSafetyContext } from './GuideSafetyContext';

type ReaderProps = { guide: CanonicalGuide; lang: string; hideEnergy?: boolean };

export function GuideReader(props: ReaderProps) {
  const {guide, lang} = props;
  if (guide.id === 'airway-rsi') return <RapidSequenceIntubation lang={lang}/>;
  const fullDecision = import.meta.env.DEV && Object.hasOwn(decisionPaths, guide.id) && (lang === 'es' || lang === 'pt')
    && !urgent(guide.id) && !hasFlow(guide.id, lang) && !['sedoanalgesia', 'empiric-antibiotics'].includes(guide.id);
  return <>
    <GuideLearningOverview guide={guide} lang={lang} showDecision={!fullDecision}/>
    {guide.id === 'pediatric-airway-rsi' && <PediatricAirwayBrief lang={lang}/>}
    <GuideSafetyContext id={guide.id} language={lang}/>
    <GuideDetails {...props} fullDecision={fullDecision}/>
  </>;
}

function GuideDetails({guide,lang,hideEnergy=false,fullDecision}:ReaderProps & {fullDecision: boolean}) {
  const priorities=guide.id==='anticoagulation-reversal'?<ReversalPriority lang={lang}/>:<PediatricPriorities id={guide.id} lang={lang}/>;
  const energy=!hideEnergy&&<ShockEnergy id={guide.id} lang={lang}/>;
  const reviewCopy=guideReview(guide.id,lang);
  const local=lang==='es'||lang==='pt';
  const pt=lang==='pt';
  const languageIndex=lang==='es'?0:lang==='pt'?1:lang==='fr'?2:-1;
  const family=commonReview[guide.sharedPreamble.split('\n')[0]?.slice(2) as keyof typeof commonReview];
  const precautions=languageIndex>=0&&family?.length>1&&<details className="my-3 rounded-xl border border-border p-3" data-testid="common-precautions">
    <summary className="cursor-pointer font-semibold">{lang==='es'?'Precauciones generales':lang==='pt'?'Precauções gerais':'Précautions générales'} · {family[0]?.[languageIndex]}</summary>
    {family.slice(1).map((row,i)=><p key={i} className="mt-2">{row[languageIndex]}</p>)}
  </details>;
  const sodium=import.meta.env.DEV && guide.id==='sodium-emergencies';
  if(reviewCopy && !local && lang!=='fr') return <ReviewText id={guide.id} lang={lang}/>;
  if(lang==='fr') return <>{energy}{priorities}
    {sodium && <SodiumReview lang="fr"/>}
      {guide.id==='adult-cardiac-arrest' && <div className="flow-fork">
        <div className="flow-node">
          <h3>Asystolie ou activité électrique sans pouls</h3>
          <p><strong>Pas de choc.</strong> Poursuivre la réanimation, administrer l’adrénaline selon le protocole adulte dès que possible et rechercher les causes réversibles. Réévaluer le rythme après 2 minutes.</p>
        </div>
        <div className="flow-node hot">
        <h3>Adulte · fibrillation ventriculaire ou tachycardie ventriculaire sans pouls</h3>
        <p>ERC/RCUK 2025 · Premier choc biphasique rectiligne ou exponentiel tronqué · <strong>≥150 J</strong>. Onde biphasique pulsée · <strong>130–150 J</strong>.</p>
        <p>Reprendre immédiatement les compressions pendant 2 minutes. Si le premier choc échoue, augmenter l’énergie des chocs suivants si le défibrillateur le permet.</p>
        <a className="underline" href="https://www.resus.org.uk/professional-library/2025-resuscitation-guidelines/adult-advanced-life-support-guidelines">Réanimation avancée de l’adulte · RCUK 2025 (anglais)</a>
        </div>
      </div>}
      {guide.id==='pediatric-cardiac-arrest' && <div className="flow-node hot">
        <h3>Enfant · fibrillation ventriculaire ou tachycardie ventriculaire sans pouls</h3>
        <p>ERC/RCUK 2025 · Premier choc · <strong>4 J/kg</strong>. Respecter la limite adulte du défibrillateur. Vérifier le protocole pédiatrique local pour les chocs ultérieurs.</p>
        <a className="underline" href="https://www.resus.org.uk/sites/default/files/2026-02/RCUK%20Paediatric%20emergency%20algorithms%20and%20resources%20Feb%2026%20V6.pdf#page=6">Réanimation pédiatrique · RCUK, page 6 (anglais)</a>
      </div>}
    {reviewCopy?<ReviewText id={guide.id} lang={lang}/>:precautions}
  </>;
  if(!local) return null;
  if(guide.id==='empiric-antibiotics')return <>
    <Empiric pt={pt} id={guide.id}/><EvidenceScope id={guide.id} pt={pt}/><EmpiricReview pt={pt}/>
  </>;

  const dedicated=hasFlow(guide.id,lang)||guide.id==='sedoanalgesia';
  return <>
    {energy}{priorities}
    <Empiric key={guide.id} id={guide.id} pt={pt}/>
    {urgent(guide.id)?<UrgentFlow id={guide.id} lang={lang}/>:guide.id==='sedoanalgesia'?<Sedation lang={lang}/>:dedicated?<ClinicalFlow id={guide.id} lang={lang}/>:fullDecision?<DecisionPath id={guide.id} pt={pt}/>:null}
    {precautions}
    {guide.id==='status-epilepticus' && <aside className="my-3 rounded-lg border-2 border-amber-600 p-3" data-testid="phenytoin-review">
      <strong>{pt?'Fenitoína IV em adultos · divergência de dose de carga':'Fenitoína IV en adultos · discrepancia en la dosis de carga'}</strong>
      <p>{pt?'A dose do projeto difere da ficha britânica. Confirmar o produto e o protocolo local antes do cálculo. Não confundir com fosfenitoína.':'La dosis del proyecto difiere de la ficha británica. Confirmar el producto y el protocolo local antes del cálculo. No confundir con fosfenitoína.'}</p>
      <a className="underline" href="https://www.medicines.org.uk/emc/medicine/27054/spc" target="_blank" rel="noreferrer">Phenytoin Sodium · 4.2 ↗</a>
    </aside>}
    {guide.id==='pediatric-acute-asthma' && <aside className="my-3 rounded-lg border-2 border-amber-600 p-3">
      <strong>{pt?'Salbutamol até aos 5 anos · divergência em revisão':'Salbutamol hasta los 5 años · discrepancia en revisión'}</strong>
      <p>{pt?'Não usar «4 ou mais» como pauta aberta. GINA distingue a gravidade e a resposta.':'No usar «4 o más» como pauta abierta. GINA distingue la gravedad y la respuesta.'}</p>
      <a className="underline" href="https://ginasthma.org/wp-content/uploads/2026/05/GINA-2026-Strategy-Report-WMS.pdf#page=225" target="_blank" rel="noreferrer">GINA 2026 · p. 225 ↗</a>
    </aside>}
    <EvidenceScope id={guide.id} pt={pt}/>
    {sodium && <SodiumReview lang={pt?'pt':'es'}/>}
    {reviewCopy && <ReviewText id={guide.id} lang={lang}/>}
  </>;
}

function EvidenceScope({id,pt}:{id:string;pt:boolean}){
  const linked=evidenceLinks[id as keyof typeof evidenceLinks];
  if(!linked)return null;
  const items=linked.map(([key,url,es,port])=>url&&<li className="my-2 break-inside-avoid" key={key}>
    <a href={url} className="underline" target="_blank" rel="noreferrer">
      {url.startsWith('https://github.com/')?'Documento interno':new URL(url).hostname} · {pt?port:es} ↗
    </a>
  </li>);
  const heading=linked.length+' · '+(pt?'Referências por indicação · revisão clínica pendente':'Referencias por indicación · revisión clínica pendiente');
  return <>
    {id==='toxicology'&&<aside className="my-3 rounded-lg border-2 border-amber-600 p-3">
      <strong>{pt?'Octreótido · confirmar a via':'Octreótido · confirmar la vía'}</strong>
      <p>{pt?'Adultos com hipoglicemia por sulfonilureias. O centro antivenenos canadiano admite o esquema intermitente do projeto por via subcutânea (preferencial) ou intravenosa. A perfusão contínua é uma estratégia distinta para hipoglicemia refratária. Confirmar a via com toxicologia.':'Adultos con hipoglucemia por sulfonilureas. El centro toxicológico canadiense admite la pauta intermitente del proyecto por vía subcutánea (preferida) o intravenosa. La perfusión continua es una estrategia distinta para hipoglucemia refractaria. Confirmar la vía con toxicología.'}</p>
    </aside>}
    {id==='traumatic-intracranial-mass-effect'&&<aside className="my-3 rounded-lg border-2 border-amber-600 p-3">
      {pt?'Horta · a fotografia transcrita não indica versão nem data de aprovação. Confirmar o protocolo vigente antes de aplicar os critérios locais.':'Horta · la fotografía transcrita no indica versión ni fecha de aprobación. Confirmar el protocolo vigente antes de aplicar los criterios locales.'}
    </aside>}
    <details className="no-print my-3 rounded-lg border border-border p-3" data-testid="evidence-links">
      <summary className="cursor-pointer font-bold">{heading}</summary><ol>{items}</ol>
    </details>
    <section className="hidden print:block"><h3>{heading}</h3><ol>{items}</ol></section>
  </>;
}
