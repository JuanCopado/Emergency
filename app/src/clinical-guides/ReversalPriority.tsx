import {Link} from 'react-router-dom';
import refs from './evidenceLinks.json';

export function ReversalPriority({lang}:{lang:string}){
 if(!['es','pt','fr'].includes(lang))return null;
 const t=(es:string,pt:string,fr:string)=>lang==='pt'?pt:lang==='fr'?fr:es;
 const source=(key:string,name:string)=><a className="text-sm underline" target="_blank" rel="noreferrer" href={refs['anticoagulation-reversal'].find(row=>row[0]===key)?.[1]}>{name} ↗</a>;
 return <section className="my-4 space-y-3" data-testid="reversal-priority" lang={lang}>
 <h2 className="text-lg font-bold">{t('Hemorragia grave en adultos · simulación','Hemorragia grave no adulto · simulação','Hémorragie grave chez l’adulte · simulation')}</h2>
 <p className="rounded-lg border border-amber-600 bg-amber-50 p-3 text-amber-950">{t('Activar control del sangrado y apoyo especializado. Verificar fármaco, dosis, hora de la última toma, función renal, pruebas específicas y riesgo trombótico. Elegir solo la rama aplicable. Validación local pendiente.','Ativar controlo da hemorragia e apoio especializado. Confirmar fármaco, dose, hora da última toma, função renal, testes específicos e risco trombótico. Escolher apenas o ramo aplicável. Validação local pendente.','Déclencher le contrôle du saignement et demander un avis spécialisé. Vérifier le médicament, la dose, l’heure de la dernière prise, la fonction rénale, les tests spécifiques et le risque thrombotique. Choisir uniquement la branche adaptée. Validation locale en attente.')}</p>
 <div className="space-y-2 rounded-xl border border-border p-3 break-inside-avoid">
 <h3 className="font-bold">{t('Dabigatrán','Dabigatrano','Dabigatran')} → {t('idarucizumab','idarucizumab','idarucizumab')}</h3>
 <p>{t('Hemorragia potencialmente mortal o no controlada, o cirugía o procedimiento urgente que precisa reversión rápida.','Hemorragia com risco de vida ou não controlada, ou cirurgia ou procedimento urgente que exija reversão rápida.','Hémorragie menaçant le pronostic vital ou incontrôlée, ou intervention urgente nécessitant une neutralisation rapide.')}</p>
 <strong>5 g IV · {t('dos viales consecutivos de 2,5 g','dois frascos consecutivos de 2,5 g','deux flacons consécutifs de 2,5 g')}</strong>
 <p>{t('No programar una segunda dosis. Solo valorar si reaparece sangrado relevante, existe riesgo de resangrado vital o se necesita otra intervención urgente y además persiste prolongación de TTPa, tiempo de trombina diluido o tiempo de ecarina.','Não programar uma segunda dose. Ponderar apenas perante recorrência de hemorragia relevante, risco de nova hemorragia fatal ou outra intervenção urgente e se persistir prolongamento do TTPa, tempo de trombina diluído ou tempo de ecarina.','Ne pas programmer de deuxième dose. Ne l’envisager que si le saignement significatif récidive, si une récidive menace le pronostic vital ou si une nouvelle intervention urgente est nécessaire, avec allongement du TCA, du temps de thrombine dilué ou du temps d’écarine.')}</p>
 {source('508e6578413678','EMA · Praxbind §4.2')}
 </div>
 <div className="space-y-2 rounded-xl border border-border p-3 break-inside-avoid">
 <h3 className="font-bold">{t('Apixabán o rivaroxabán','Apixabano ou rivaroxabano','Apixaban ou rivaroxaban')} → andexanet alfa</h3>
 <p>{t('Solo ante hemorragia potencialmente mortal o no controlada, si el protocolo local lo indica. Si se desconoce la dosis o la hora, la EMA no establece pauta. Consultar de inmediato.','Apenas em hemorragia com risco de vida ou não controlada, se indicado pelo protocolo local. Se a dose ou a hora forem desconhecidas, a EMA não estabelece esquema. Consultar de imediato.','Uniquement en cas d’hémorragie menaçant le pronostic vital ou incontrôlée, selon le protocole local. Si la dose ou l’heure est inconnue, l’EMA ne précise pas de schéma. Demander un avis immédiat.')}</p>
 <p className="font-semibold">{t('Tiempo entre última toma y sangrado','Tempo entre a última toma e a hemorragia','Délai entre la dernière prise et le saignement')}</p>
 <ul className="list-disc ps-5"><li>≥8 h → {t('pauta baja','esquema baixo','dose faible')}</li>
 <li>&lt;8 h → {t('pauta baja si apixabán ≤5 mg o rivaroxabán ≤10 mg. Si supera el umbral del fármaco, pauta alta.','esquema baixo se apixabano ≤5 mg ou rivaroxabano ≤10 mg. Acima do limiar do fármaco, esquema alto.','dose faible si apixaban ≤5 mg ou rivaroxaban ≤10 mg. Au-dessus du seuil du médicament, dose élevée.')}</li></ul>
 <p>{t('Bolo IV a unos 30 mg/min y después perfusión IV','Bólus IV a cerca de 30 mg/min e depois perfusão IV','Bolus IV à environ 30 mg/min puis perfusion IV')}</p>
 <p><b>{t('Baja','Baixo','Faible')}</b> · 400 mg → 4 mg/min × 120 min</p>
 <p><b>{t('Alta','Alto','Élevée')}</b> · 800 mg → 8 mg/min × 120 min</p>
 <p>{t('Riesgo de trombosis y resistencia a heparina. Evitar antes de procedimientos que requieran heparinización. No combinar de rutina con complejo protrombínico.','Risco de trombose e resistência à heparina. Evitar antes de procedimentos que exijam heparinização. Não associar por rotina a complexo protrombínico.','Risque de thrombose et de résistance à l’héparine. Éviter avant une intervention nécessitant une héparinisation. Ne pas associer systématiquement au complexe prothrombinique.')}</p>
 {source('ca36438936e6ee','EMA · Ondexxya §4.2–4.4')}
 </div>
 <div className="space-y-2 rounded-xl border border-border p-3 break-inside-avoid">
 <h3 className="font-bold">{t('Enoxaparina → protamina IV lenta','Enoxaparina → protamina IV lenta','Énoxaparine → protamine IV lente')}</h3>
 <p>{t('Por cada mg de enoxaparina administrado, hasta 8 h inclusive se considera 1 mg de protamina. Pasadas 8 h, 0,5 mg. Después de 12 h puede no ser necesaria.','Por cada mg de enoxaparina administrado, até 8 h inclusive considerar 1 mg de protamina. Após 8 h, 0,5 mg. Após 12 h pode não ser necessária.','Par mg d’énoxaparine administré, envisager 1 mg de protamine jusqu’à 8 h incluses. Au-delà de 8 h, 0,5 mg. Après 12 h, elle peut ne plus être nécessaire.')}</p>
 <p>{t('Neutralización parcial. Verificar función renal y actividad residual. No superar 50 mg de protamina en 10 min. Vigilar hipotensión y anafilaxia. No repetir automáticamente ni extrapolar a otras heparinas.','Neutralização parcial. Verificar função renal e atividade residual. Não ultrapassar 50 mg de protamina em 10 min. Vigiar hipotensão e anafilaxia. Não repetir automaticamente nem extrapolar para outras heparinas.','Neutralisation partielle. Vérifier la fonction rénale et l’activité résiduelle. Ne pas dépasser 50 mg de protamine en 10 min. Surveiller hypotension et anaphylaxie. Ne pas répéter automatiquement ni extrapoler à d’autres héparines.')}</p>
 {source('65e3a104b25bf9','AEMPS · Clexane §4.9')} · {source('0673192c37ebb3','DailyMed · Protamine')}
 </div>
 {lang!=='fr'&&<Link className="no-print btn-ghost" to="/acute-medications?guide=anticoagulation-reversal">{t('Comprobar una pauta individual','Verificar um esquema individual','')}</Link>}
 </section>
}
