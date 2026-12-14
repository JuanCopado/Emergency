import type {GuideKey} from './guideReference';

// Product-specific label excerpts for comparison, deliberately not TreatmentLine inputs.
// No defaults, dose calculator, episode transfer or product-availability inference.
const products = {
  'hypertensive-emergencies': [{
    name:'Labetalol IV · Trandate 5 mg/mL',
    indication:'Hipertensión grave en el hospital cuando se necesita control rápido. Elegir antes el circuito del órgano afectado. No extrapolar a gestación, anestesia o infarto.',
    regimen:'Una opción de la ficha española para adultos es el bolo IV de 50 mg en al menos 1 minuto. Reevaluar antes de repetir a intervalos de 5 minutos. Máximo acumulado por esta modalidad de 200 mg.',
    preparation:'Comprobar la solución inyectable de 5 mg/mL. La perfusión es una modalidad distinta. Para hipertensión de otras causas, la ficha describe 1 mg/mL en glucosa al 5% y unos 2 mg/min hasta respuesta, momento en que se interrumpe. No sumar las dos pautas ni aplicar esta velocidad al posinfarto.',
    limits:'Excluir hipersensibilidad, asma o antecedente de obstrucción respiratoria, bloqueo AV de segundo o tercer grado, shock cardiogénico, hipotensión grave prolongada y bradicardia grave. Comprobar insuficiencia cardiaca, reserva ventricular, verapamilo y antiarrítmicos de clase I. No usar para hipertensión posinfarto con vasoconstricción periférica indicativa de bajo gasto.',
    monitor:'Controlar presión, ritmo, perfusión y respiración. Mantener decúbito supino o lateral izquierdo durante la administración y evitar levantarse antes de 3 horas. Reevaluar de inmediato si hay bradicardia, broncoespasmo o hipotensión.',
    sources:[['AEMPS · Trandate inyectable · 4.1–4.5','https://cima.aemps.es/cima/dochtml/ft/55318/FT_55318.html']],
  }],
  'cns-infection': [{
    name:'Ceftriaxona IV · Normon 2.000 mg',
    indication:'Meningitis bacteriana en adultos de al menos 50 kg. El intervalo de ficha no selecciona la dosis empírica. Consultar el protocolo meníngeo, la cobertura adicional y las resistencias antes de elegir.',
    regimen:'La ficha recoge 2–4 g al día en una administración. Por encima de 2 g diarios contempla repartir el total cada 12 horas. No duplicar la dosis diaria. Ajustar duración y cobertura al microorganismo y a la evolución.',
    preparation:'Para este vial de 2 g, reconstituir con 10 mL de cloruro sódico al 0,9% y transferir de inmediato al recipiente de perfusión hasta un volumen total de 50 mL con diluyente compatible sin calcio. Perfusión IV de al menos 30 minutos.',
    contra:'Hipersensibilidad a ceftriaxona o a cualquier otra cefalosporina, o antecedente de hipersensibilidad grave a otro antibacteriano betalactámico. No administrar por vía IV una solución de ceftriaxona que contenga lidocaína. Ficha 62637, apartado 4.3.',
    limits:'Evitar diluyentes con calcio, mezclas y administración simultánea con soluciones IV de calcio.',
    monitor:'Con aclaramiento de creatinina inferior a 10 mL/min, la ficha limita el total a 2 g al día. Si entra en conflicto con la cobertura requerida, resolver con el equipo especialista. Vigilar eficacia y tolerancia, especialmente si coexisten insuficiencia hepática y renal graves. No añadir una dosis suplementaria tras diálisis.',
    sources:[['AEMPS · Ceftriaxona Normon 2 g · 4.2–4.4 y 6.6','https://cima.aemps.es/cima/dochtml/ft/62637/FichaTecnica_62637.html']],
  },{
    name:'Aciclovir IV · Hikma 250 mg',
    indication:'Encefalitis herpética del adulto. Distinguir tratamiento empírico de duración definitiva. No extrapolar a neonatos ni a otras indicaciones.',
    regimen:'Función renal normal, 10 mg/kg IV cada 8 horas. La ficha presenta intervalos de aclaramiento de creatinina en mL/min. De 25 a 50 indica 10 mg/kg cada 12 horas, de 10 a 25 indica 10 mg/kg cada 24 horas y de 0 a 10 indica 5 mg/kg cada 24 horas. Hemodiálisis, 5 mg/kg cada 24 horas tras la diálisis. Resolver los extremos compartidos de 10 y 25 con el protocolo aplicable. No sustituir el aclaramiento por el filtrado indexado.',
    preparation:'Reconstituir el vial de 250 mg con 10 mL de agua para inyección o cloruro sódico al 0,9%. Se obtienen 25 mg/mL. Si se realiza dilución adicional para perfusión, no superar 5 mg/mL. Preparar con asepsia justo antes de usar. Descartar turbidez o cristales. Perfundir durante 1 hora, nunca en bolo.',
    limits:'Excluir hipersensibilidad a aciclovir, valaciclovir o excipientes. Revisar el peso de dosificación en obesidad, función renal, edad, hidratación, litio y fármacos nefrotóxicos.',
    monitor:'Vigilar función renal y estado neurológico. La ficha española menciona habitualmente 10 días. La guía IDSA para encefalitis herpética recoge 14–21 días. No se ha fijado una duración automática. Confirmar etiología y duración con infecciosas.',
    sources:[
      ['AEMPS · Aciclovir Hikma · 4.2–4.5 y 6.6','https://cima.aemps.es/cima/dochtml/ft/81361/FT_81361.html'],
      ['IDSA · Encefalitis por herpes simple','https://academic.oup.com/cid/article/47/3/303/313455'],
    ],
  }],
} as const;

export function GuideProducts({id,country,drug,change}:{id:GuideKey;country:string;drug:string;change:(drug:string,country:string)=>void}){
  if(id!=='hypertensive-emergencies' && id!=='cns-infection')return null;
  return <>
    {id==='cns-infection'&&<label className="no-print block">País de la ficha
      <select className="input" value={country} onChange={e=>change('',e.target.value)}>
        <option value="">Sin país seleccionado</option><option value="ES">España</option>
        <option value="other">Otra jurisdicción</option>
      </select>
    </label>}
    <p>El idioma no determina la jurisdicción. La información de consulta no sustituye la ficha del país seleccionado.
      Verificar disponibilidad y protocolo locales. Para consultar las fichas AEMPS elegir España{id==='hypertensive-emergencies'?' y labetalol':''}.</p>
    {country==='ES'&&(id==='cns-infection'||drug==='labetalol')&&<section className="space-y-3" data-product-references>
    <h3 className="font-bold">Fichas de producto · España · solo consulta</h3>
    <p className="font-semibold text-warn">Cotejo documental focal del 13/12/2026. Validación médica pendiente.
      Comprobar indicación, producto exacto y protocolo local. Estas opciones no se seleccionan ni pasan al episodio.</p>
    {products[id].map(p=><article key={p.name} className="space-y-2 rounded-xl border p-3">
      <h4 className="font-bold">{p.name}</h4>
      {'contra' in p&&<p className="border-s-4 border-danger ps-2"><strong>Contraindicaciones</strong> · {p.contra}</p>}
      <p>{p.indication}</p><p>{p.regimen}</p><p>{p.preparation}</p>
      <p className="border-s-4 border-warn ps-2"><strong>Precauciones</strong> · {p.limits}</p>
      <p>{p.monitor}</p>
      {p.sources.map(([label,url])=><a key={url} className="block underline" href={url} target="_blank" rel="noreferrer">{label}</a>)}
    </article>)}
  </section>}
  </>;
}
