import {SodiumActions} from './SodiumActions';
import {Link} from 'react-router-dom';
const ids=['acute-ischemic-stroke','sodium-emergencies','pediatric-abdominal-surgical-emergencies'];
export const urgent=(id:string)=>import.meta.env.DEV&&ids.includes(id);

export function UrgentFlow({id,lang}:{id:string;lang:string}){
 const t=(es:string,pt:string)=>lang==='pt'?pt:es;
 const stroke=id===ids[0], sodium=id===ids[1];
 const [start,question,left,a,right,b,finish,source,url]=stroke?[
 t('Activar código ictus. Registrar última vez sin síntomas, glucemia, presión arterial, anticoagulante y última dosis. Estabilizar vía aérea, respiración y circulación.','Ativar Via Verde AVC. Registar última vez sem sintomas, glicemia, pressão arterial, anticoagulante e última dose. Estabilizar via aérea, respiração e circulação.'),
 t('TC urgente sin contraste y estudio vascular según disponibilidad. ¿Hay hemorragia?','TC urgente sem contraste e estudo vascular conforme disponibilidade. Há hemorragia?'),
 t('Sí · hemorragia','Sim · hemorragia'),t('Suspender la vía de trombólisis isquémica. Activar el protocolo de hemorragia y revisar la anticoagulación.','Suspender a via de trombólise isquémica. Ativar o protocolo de hemorragia e rever a anticoagulação.'),
 t('Sin hemorragia visible','Sem hemorragia visível'),t('Valorar déficit incapacitante y diagnósticos alternativos. Evaluar trombólisis si cumple criterios hasta 4,5 h. Entre 4,5 y 9 h o con inicio desconocido, solo casos seleccionados por imagen avanzada.','Avaliar défice incapacitante e diagnósticos alternativos. Avaliar trombólise se elegível até 4,5 h. Entre 4,5 e 9 h ou com início desconhecido, apenas casos selecionados por imagem avançada.'),
 t('Buscar oclusión de gran vaso y consultar de inmediato para trombectomía, incluso si no procede trombólisis. Una NIHSS baja no excluye discapacidad. Verificar contraindicaciones y objetivos de presión antes de reperfundir.','Procurar oclusão de grande vaso e contactar de imediato a equipa de trombectomia, mesmo sem indicação para trombólise. Uma NIHSS baixa não exclui incapacidade. Verificar contraindicações e objetivos de pressão antes da reperfusão.'),
 'AHA/ASA 2026','https://professional.heart.org/en/science-news/2026-guideline-for-the-early-management-of-patients-with-acute-ischemic-stroke/top-things-to-know'
 ]:sodium?[
 t('Adultos · comprobar síntomas neurológicos, duración, glucemia, osmolalidad medida, volemia y función renal. Convulsiones o deterioro de consciencia requieren atención inmediata.','Adultos · avaliar sintomas neurológicos, duração, glicemia, osmolalidade medida, volemia e função renal. Convulsões ou alteração da consciência exigem intervenção imediata.'),
 t('¿Sodio bajo o alto?','Sódio baixo ou elevado?'),
 t('Hiponatremia','Hiponatremia'),t('Distinguir hipotonía real, hiperglucemia y pseudohiponatremia. Ante síntomas graves atribuibles a hiponatremia hipotónica, activar el protocolo monitorizado de salino hipertónico.','Distinguir hipotonicidade verdadeira, hiperglicemia e pseudo-hiponatremia. Perante sintomas graves atribuíveis a hiponatremia hipotónica, ativar o protocolo monitorizado de soro hipertónico.'),
 t('Hipernatremia','Hipernatremia'),t('Valorar perfusión, pérdidas de agua, ingesta, diuresis y osmolalidad urinaria. Si hay choque, priorizar la estabilización circulatoria. Individualizar la reposición según duración y pérdidas.','Avaliar perfusão, perdas de água, ingestão, diurese e osmolalidade urinária. Em choque, priorizar estabilização circulatória. Individualizar reposição conforme duração e perdas.'),
 t('Registrar sodio seriado y diuresis horaria. Si la corrección se acelera, reevaluar de inmediato. No extrapolar estas pautas a niños.','Registar sódio seriado e diurese horária. Se a correção acelerar, reavaliar de imediato. Não extrapolar estas orientações para crianças.'),
 t('Guía de hiponatremia sintomática','Orientação de hiponatremia sintomática'),'https://www.endocrinology.org/media/xhrhxhxm/emergency-management-of-severe-and-moderately-severely-symptomatic-hyponatraemia-in-adult-patients-2022.pdf'
 ]:[
 t('Analgesia precoz y exploración abdominal, inguinal y genital. Si es posible una causa quirúrgica, mantener en ayunas. Valorar acceso IV y líquidos según estado.','Analgesia precoce e exame abdominal, inguinal e genital. Se for possível uma causa cirúrgica, manter em jejum. Avaliar acesso IV e fluidos conforme o estado.'),
 t('¿Vómito bilioso, rigidez, distensión marcada, choque, hernia irreductible o sospecha de torsión?','Vómito bilioso, rigidez, distensão marcada, choque, hérnia irredutível ou suspeita de torção?'),
 t('Sí · cirugía urgente','Sim · cirurgia urgente'),t('Estabilizar y avisar a cirugía pediátrica o coordinar traslado. Descartar obstrucción o vólvulo ante vómito bilioso. Si se sospecha torsión testicular, no retrasar la valoración quirúrgica por la ecografía.','Estabilizar e contactar cirurgia pediátrica ou coordenar transferência. Excluir obstrução ou vólvulo perante vómito bilioso. Se houver suspeita de torção testicular, não atrasar a avaliação cirúrgica pela ecografia.'),
 t('Estable sin esas alarmas','Estável sem esses sinais'),t('Dolor episódico, palidez o letargo sugieren invaginación. Solicitar ecografía sin esperar sangre en heces. Dolor focal progresivo sugiere apendicitis, a veces atípica antes de los 5 años.','Dor episódica, palidez ou letargia sugerem invaginação. Pedir ecografia sem esperar sangue nas fezes. Dor focal progressiva sugere apendicite, por vezes atípica antes dos 5 anos.'),
 t('Repetir la exploración tras analgesia. Reconsultar con cirugía si persiste la sospecha. Antes del alta, comprobar evolución, seguimiento y signos de retorno.','Repetir o exame após analgesia. Voltar a contactar cirurgia se persistir suspeita. Antes da alta, confirmar evolução, seguimento e sinais para regressar.'),
 t('RCH · dolor abdominal agudo','RCH · dor abdominal aguda'),'https://www.rch.org.au/clinicalguide/guideline_index/Abdominal_pain_-_acute/'
 ];
 return <section className="clinical-flow"><div className="flow-node start">{start}</div>
 {stroke&&<div className="flex justify-center flex-wrap my-3 gap-3"><Link className="btn-primary" to="/scores?score=nihss">{t('Abrir escala NIHSS','Abrir escala NIHSS')}</Link><a className="btn-ghost" href="https://www.ninds.nih.gov/sites/default/files/documents/NIH-Stroke-Scale_updatedFeb2024_508.pdf">NIHSS · {t('PDF externo en inglés','PDF externo em inglês')}</a></div>}
 <h2>{question}</h2><div className="flow-fork"><div className="flow-node hot"><h3>{left}</h3>{a}</div><div className="flow-node safe"><h3>{right}</h3>{b}</div></div>
 {sodium&&<SodiumActions pt={lang==='pt'}/>}<div className="flow-node join">{finish}</div><p className="mt-3 text-sm">{t('Resumen pendiente de revisión','Resumo por rever')} · <a className="underline" href={url} target="_blank" rel="noreferrer">{source} · {t('Fuente externa en inglés','Fonte externa em inglês')}</a></p></section>
}
