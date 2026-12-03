import {SodiumActions} from './SodiumActions';

export function SodiumReview({lang}:{lang:'fr'|'es'|'pt'}) {
  const t=(es:string,pt:string,fr:string)=>lang==='fr'?fr:lang==='pt'?pt:es;
  return <section className="clinical-flow" lang={lang}>
    {lang==='fr' && <>
      <h2>Adulte · distinguer hyponatrémie et hypernatrémie</h2>
      <p>Simulation uniquement · validation médicale en attente. Chez l’enfant, utiliser le parcours pédiatrique.</p>
      <div className="flow-node">Vérifier les symptômes neurologiques, la durée, la glycémie, l’osmolalité mesurée, la volémie et la fonction rénale. En cas de convulsions ou de trouble de la conscience, demander immédiatement une aide urgente.</div>
      <div className="flow-fork">
        <a className="flow-node" href="#na-low">Natrémie basse ↓<br/>Confirmer l’hypotonicité et rechercher une hyperglycémie ou une pseudohyponatrémie.</a>
        <a className="flow-node" href="#na-high">Natrémie élevée ↑<br/>Évaluer la perfusion, les apports, les pertes, la diurèse et l’osmolalité urinaire.</a>
      </div>
      <SodiumActions pt={false} fr/>
    </>}
    <details className="guide-source sodium-notes" open>
      <summary>{t('Controles y seguridad','Controlos e segurança','Contrôles et sécurité')}</summary>
      <div className="canonical-body space-y-3">
        <p>{t('El bolo de 150 mL en 20 min equivale a 450 mL/h solo durante 20 min. Detener y reevaluar. Un envase de 100 mL es insuficiente. No aumentar la concentración para reducir el volumen.','O bólus de 150 mL em 20 min corresponde a 450 mL/h apenas durante 20 min. Parar e reavaliar. Uma embalagem de 100 mL é insuficiente. Não aumentar a concentração para reduzir o volume.','Un bolus de 150 mL en 20 min correspond à 450 mL/h pendant 20 min uniquement. Arrêter et réévaluer. Un contenant de 100 mL est insuffisant. Ne pas augmenter la concentration pour réduire le volume.')}</p>
        <p>{t('Riesgo elevado de desmielinización osmótica si hay sodio muy bajo, alcoholismo, malnutrición, hepatopatía avanzada o hipopotasemia.','Risco elevado de desmielinização osmótica em caso de sódio muito baixo, alcoolismo, desnutrição, doença hepática avançada ou hipocaliemia.','Risque élevé de démyélinisation osmotique en cas de natrémie très basse, d’alcoolisme, de dénutrition, de maladie hépatique avancée ou d’hypokaliémie.')}</p>
        <p>{t('Registrar síntomas, evolución, objetivo y límites de corrección, diuresis y pérdidas. Usar el mismo método de medida del sodio siempre que sea posible.','Registar sintomas, evolução, objetivo e limites da correção, diurese e perdas. Usar o mesmo método de medição do sódio sempre que possível.','Documenter les symptômes, leur évolution, la cible et les limites de correction, la diurèse et les pertes. Utiliser si possible la même méthode de mesure de la natrémie.')}</p>
        {lang==='fr'&&<a className="underline" href="https://www.endocrinology.org/media/xhrhxhxm/emergency-management-of-severe-and-moderately-severely-symptomatic-hyponatraemia-in-adult-patients-2022.pdf">Hyponatrémie symptomatique de l’adulte · recommandations de 2022 en anglais</a>}
      </div>
    </details>
  </section>
}
