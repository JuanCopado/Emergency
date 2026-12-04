const base='https://cpr.heart.org/-/media/CPR-Files/CPR-Guidelines-Files/2025-Algorithms/';
export function ShockEnergy({id,lang}:{id:string;lang:string}){
 const adult=['adult-cardiac-arrest','arrhythmias-cardiac-arrest','PROC-CV-002'].includes(id);
 const sync=['adult-arrhythmias','arrhythmias-cardiac-arrest','PROC-CV-001'].includes(id);
 const ped=['pediatric-cardiac-arrest','PROC-PED-010'].includes(id);
 const pedSync=['pediatric-arrhythmias','PROC-PED-010'].includes(id);
 if(!(adult||sync||ped||pedSync)||!['es','pt','fr'].includes(lang))return null;
 const t=(es:string,pt:string,fr:string)=>lang==='pt'?pt:lang==='fr'?fr:es;
 const row=(label:string,value:string)=><div className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-2"><dt className="flex-1 min-w-36">{label}</dt><dd className="text-xl font-extrabold">{value}</dd></div>;
 const source=(file:string,label:string)=><a className="text-sm underline" target="_blank" rel="noreferrer" href={base+'Algorithm-'+file+'.pdf'}>{label} · AHA 2025 ↗</a>;
 const vf=t('FV o TV sin pulso','FV ou TV sem pulso','FV ou TV sans pouls');
 const def=t('Desfibrilación sin sincronizar','Desfibrilhação não sincronizada','Défibrillation non synchronisée');
 const cv=t('Cardioversión sincronizada','Cardioversão sincronizada','Cardioversion synchronisée');
 const check=t('Comprobar que el equipo marca cada onda R. Volver a verificar la sincronización antes de cada choque. Sedar si es factible sin retrasar una descarga urgente.','Confirmar a marcação de cada onda R. Voltar a verificar a sincronização antes de cada choque. Sedar se possível sem atrasar um choque urgente.','Vérifier le repérage de chaque onde R et la synchronisation avant chaque choc. Sédater si possible sans retarder un choc urgent.');
 return <section data-testid="shock-energy" lang={lang} className="my-3 space-y-3 rounded-xl border-2 border-sky-600 p-4">
 <h2 className="text-lg font-bold">AHA 2025 · {ped||pedSync?t('Pediatría · julios por kg','Pediatria · joules por kg','Pédiatrie · joules par kg'):t('Adultos · julios','Adultos · joules','Adultes · joules')}</h2>
 <p className="text-sm font-semibold">{t('Simulación. Seguir un único protocolo. Las cifras ERC/RCUK se identifican por separado.','Simulação. Seguir um único protocolo. Os valores ERC/RCUK estão identificados em separado.','Simulation. Suivre un seul protocole. Les valeurs ERC/RCUK sont indiquées séparément.')}</p>
 {adult&&<div className="break-inside-avoid space-y-2">
 <h3 className="font-bold">{vf} → {def}</h3>
 <dl>{row(t('Bifásico · primer choque según fabricante','Bifásico · primeiro choque segundo o fabricante','Biphasique · premier choc selon le fabricant'),t('Ej. 120–200 J','Ex. 120–200 J','Ex. 120–200 J'))}
 {row(t('Bifásico · recomendación desconocida','Bifásico · recomendação desconhecida','Biphasique · consigne inconnue'),t('Máximo del equipo','Máximo do aparelho','Maximum de l’appareil'))}
 {row(t('Monofásico','Monofásico','Monophasique'),'360 J')}</dl>
 <p>{t('Una descarga y reanudar RCP inmediatamente durante 2 min. Si persiste un ritmo desfibrilable, repetir la energía bifásica previa o valorar aumentarla según el equipo. Los 360 J no son un objetivo bifásico universal.','Um choque e retomar RCP imediatamente durante 2 min. Se o ritmo continuar desfibrilhável, repetir a energia bifásica anterior ou ponderar aumentá-la conforme o aparelho. Os 360 J não são um objetivo bifásico universal.','Un choc puis reprendre immédiatement la RCP pendant 2 min. Si le rythme reste choquable, répéter la même énergie biphasique ou envisager de l’augmenter selon l’appareil. Les 360 J ne sont pas une cible biphasique universelle.')}</p>
 <strong>{t('Asistolia o actividad eléctrica sin pulso → no descargar.','Assistolia ou atividade elétrica sem pulso → não aplicar choque.','Asystolie ou activité électrique sans pouls → pas de choc.')}</strong><br/>
 {source('ACLS-CA-Circular-250620',def)}</div>}
 {sync&&<div className="break-inside-avoid space-y-2">
 <h3 className="font-bold">{t('Con pulso e inestabilidad atribuible a la taquicardia','Com pulso e instabilidade atribuível à taquicardia','Avec pouls et instabilité due à la tachycardie')} → {cv}</h3>
 <dl>{row(t('Fibrilación auricular','Fibrilhação auricular','Fibrillation atriale'),'200 J')}{row(t('Aleteo auricular','Flutter auricular','Flutter atrial'),'200 J')}
 {row(t('Otra taquicardia de QRS estrecho','Outra taquicardia de QRS estreito','Autre tachycardie à QRS fins'),'100 J')}{row(t('TV monomórfica','TV monomórfica','TV monomorphe'),'100 J')}</dl>
 <p>{t('El algoritmo muestra las energías iniciales. En fibrilación auricular, la guía considera razonable empezar con ≥200 J bifásicos. En aleteo, se pueden considerar 200 J. Si falla, valorar aumentar según el equipo.','O algoritmo indica energias iniciais. Na fibrilhação auricular é razoável iniciar com ≥200 J bifásicos. No flutter pode considerar-se 200 J. Se falhar, ponderar aumentar conforme o aparelho.','Le schéma indique les énergies initiales. En fibrillation atriale, il est raisonnable de commencer à ≥200 J en biphasique. Pour le flutter, 200 J peuvent être envisagés. En cas d’échec, envisager une augmentation selon l’appareil.')} <a className="underline" target="_blank" rel="noreferrer" href="https://cpr.heart.org/en/resuscitation-science/cpr-and-ecc-guidelines/adult-advanced-life-support">AHA 2025 · FA</a></p>
 <p>{check}</p><p className="font-bold">{t('TV polimórfica sostenida','TV polimórfica sustentada','TV polymorphe soutenue')} → {def} · {t('alta energía','alta energia','haute énergie')}</p>
 {source('ACLS-Electrical-Cardioversion-250514',cv)}</div>}
 {ped&&<div className="break-inside-avoid space-y-2">
 <h3 className="font-bold">{vf} → {def}</h3>
 <dl>{row(t('Primer choque','Primeiro choque','Premier choc'),'2 J/kg')}{row(t('Segundo choque','Segundo choque','Deuxième choc'),'4 J/kg')}{row(t('Posteriores','Seguintes','Chocs suivants'),'≥4 J/kg')}</dl>
 <p>{t('Secuencia del algoritmo pediátrico. Multiplicar por el peso en kg. No superar el menor de estos límites, 10 J/kg o la energía máxima de adulto del equipo. Reanudar RCP durante 2 min tras cada choque.','Sequência do algoritmo pediátrico. Multiplicar pelo peso em kg. Não ultrapassar o menor dos limites, 10 J/kg ou a energia máxima de adulto do aparelho. Retomar RCP durante 2 min após cada choque.','Séquence de l’algorithme pédiatrique. Multiplier par le poids en kg. Respecter la limite la plus basse entre 10 J/kg et l’énergie adulte maximale de l’appareil. Reprendre la RCP pendant 2 min après chaque choc.')}</p>
 {source('PALS-CA-250123',def)}</div>}
 {pedSync&&<div className="break-inside-avoid space-y-2"><h3 className="font-bold">{t('Taquiarritmia con pulso y compromiso cardiopulmonar','Taquiarritmia com pulso e compromisso cardiopulmonar','Tachyarythmie avec pouls et défaillance cardiopulmonaire')} · {cv}</h3>
 <dl>{row(t('Si está indicada','Se indicada','Si indiquée'),'0,5–1 J/kg')}{row(t('Si no es eficaz','Se ineficaz','En cas d’échec'),'2 J/kg')}</dl><p>{check}</p>{source('PALS-Tachyarrhythmia-250117',cv)}</div>}
 </section>
}
