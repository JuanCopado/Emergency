type Lang = 'es' | 'pt';
type Summary = [string,string,string,string];
const label = {
  es: ['Revisión documental · adultos · sin validar','Indicación y vía','Dosis de referencia','Preparación y administración','Precauciones','Consultar el original antes de usar. No cubre todas las contraindicaciones, interacciones ni ajustes.'],
  pt: ['Revisão documental · adultos · por validar','Indicação e via','Dose de referência','Preparação e administração','Precauções','Consulte o original antes de utilizar. Não abrange todas as contraindicações, interações ou ajustes.'],
};
const para = {
 es: ['Dolor moderado o fiebre a corto plazo si se justifica la vía IV por urgencia o imposibilidad de otra vía.','Solo >50 kg. 1 g (100 ml) por perfusión, intervalo ≥4 h, máximo 4 dosis y 4 g en 24 h. Con riesgo de hepatotoxicidad, máximo 3 g en 24 h.','Sumar todas las fuentes de paracetamol. Verificar mg y ml. En insuficiencia renal grave, intervalo ≥6 h. Contraindicado en insuficiencia hepatocelular grave.'],
 pt: ['Dor moderada ou febre de curta duração quando a via IV se justifica por urgência ou impossibilidade de outra via.','Apenas >50 kg. 1 g (100 ml) por perfusão, intervalo ≥4 h, máximo de 4 doses e 4 g em 24 h. Com risco de hepatotoxicidade, máximo de 3 g em 24 h.','Somar todas as fontes de paracetamol. Confirmar mg e ml. Na insuficiência renal grave, intervalo ≥6 h. Contraindicado na insuficiência hepatocelular grave.'],
} as const;
const metamizol = {
 es: ['Dolor agudo intenso cuando la vía enteral no es adecuada. IV o IM profunda.','Solo >53 kg. Rango habitual de la tabla de la ficha, 400–1.000 mg (1–2,5 ml) cada 6–8 h, hasta 4 veces al día. Techo habitual 4 g/día. No incluye escalado excepcional.','Control de presión, pulso y respiración. Riesgo de shock y agranulocitosis. Suspender y evaluar urgentemente ante fiebre, escalofríos, dolor de garganta o lesiones mucosas.'],
 pt: ['Dor aguda intensa quando a via entérica não é adequada. IV ou IM profunda.','Apenas >53 kg. Intervalo habitual da tabela do RCM, 400–1.000 mg (1–2,5 ml) a cada 6–8 h, até 4 vezes por dia. Limite habitual de 4 g/dia. Não inclui aumentos excecionais.','Monitorizar pressão, pulso e respiração. Risco de choque e agranulocitose. Suspender e avaliar urgentemente perante febre, arrepios, dor de garganta ou lesões das mucosas.'],
} as const;
const toradol = {
 es: ['Solución 30 mg/ml. Bolo IV en ≥15 s o inyección IM. No mezclar en la jeringa con morfina, petidina, prometazina o hidroxicina.','Excluir hemorragia, úlcera, hipovolemia, insuficiencia renal relevante, otros AINE y embarazo. No extrapolar a mayores ni a insuficiencia renal.'],
 pt: ['Solução 30 mg/ml. Bólus IV em ≥15 s ou injeção IM. Não misturar na seringa com morfina, petidina, prometazina ou hidroxizina.','Excluir hemorragia, úlcera, hipovolemia, insuficiência renal relevante, outros AINE e gravidez. Não extrapolar para idosos nem para insuficiência renal.'],
} as const;
export function summary(reg: string, product: string, lang: Lang): Summary | undefined {
  const es = lang === 'es';
  const [pi,pd,pw] = para[lang], [mi,md,mw] = metamizol[lang], [prep,warn] = toradol[lang];
  if (reg === '68474' && /100 ml/i.test(product)) return [pi,pd,es?'Bolsa de 100 ml a 10 mg/ml. Perfusión IV de al menos 15 min.':'Saco de 100 ml a 10 mg/ml. Perfusão IV durante pelo menos 15 min.',pw];
  if (!reg && product === 'Parafusiv · Solução para perfusão · 10 mg/ml') return [pi,pd,es?'Frasco de 100 ml a 10 mg/ml. Perfusión IV de 15 min.':'Frasco de 100 ml a 10 mg/ml. Perfusão IV de 15 min.',pw];
  if (reg === '42304') return [mi,md,es?'IV muy lenta. Calentar a temperatura corporal. Si se diluye, usar glucosa al 5 %, salino al 0,9 % o Ringer lactato y administrar inmediatamente.':'IV muito lenta. Aquecer à temperatura corporal. Se diluído, utilizar glucose a 5 %, soro a 0,9 % ou lactato de Ringer e administrar de imediato.',mw];
  if (!reg && product === 'Nolotil · Solução injetável · 2000 mg/5 ml') return [mi,md,es?'IV en decúbito, máximo 1 ml/min. Si se diluye, glucosa al 5 %, salino al 0,9 % o Ringer. Administrar inmediatamente.':'IV em decúbito, máximo 1 ml/min. Se diluído, glucose a 5 %, soro a 0,9 % ou Ringer. Administrar de imediato.',mw];
  if (reg === '58976') return [es?'Dolor postoperatorio moderado o intenso y cólico renal. Inicio hospitalario. IV o IM.':'Dor pós-operatória moderada a intensa e cólica renal. Início hospitalar. IV ou IM.',es?'Adulto no anciano con función renal normal. Posoperatorio, 10 mg iniciales (30 mg si intenso), después 10–30 mg cada 4–6 h si precisa. Máximo 90 mg/día y 2 días por vía parenteral. Cólico renal, dosis única de 30 mg.':'Adulto não idoso com função renal normal. Pós-operatório, 10 mg iniciais (30 mg se intensa), depois 10–30 mg a cada 4–6 h se necessário. Máximo 90 mg/dia e 2 dias por via parentérica. Cólica renal, dose única de 30 mg.',prep,warn];
  if (!reg && product === 'Toradol · Solução injetável · 30 mg/1 ml') return [es?'Dolor agudo moderado a intenso que requiere analgesia de tipo opioide. IV o IM.':'Dor aguda moderada a intensa que exige analgesia do tipo opioide. IV ou IM.',es?'Solo pauta múltiple en adultos <65 años con función renal normal. IV 10–30 mg cada 6 h o IM 10–30 mg cada 4–6 h según necesidad. Máximo 120 mg/día y 5 días.':'Apenas doses múltiplas em adultos <65 anos com função renal normal. IV 10–30 mg a cada 6 h ou IM 10–30 mg a cada 4–6 h se necessário. Máximo 120 mg/dia e 5 dias.',prep,warn];
}
export function ProductReview({reg,product,lang}:{reg:string;product:string;lang:string}) {
  if (lang!=='es' && lang!=='pt') return null;
  const info=summary(reg,product,lang);
  if (!info) return null;
  const l=label[lang];
  return <details className="rounded-lg border border-amber-500 p-3">
    <summary className="cursor-pointer font-semibold">{l[0]} · {reg?'ES':'PT'}</summary>
    <p className="my-2 font-bold">{l[5]}</p>
    <dl>{info.map((v,i)=><div className="mb-2" key={i}><dt className="font-bold">{l[i+1]}</dt><dd>{v}</dd></div>)}</dl>
    <a className="underline" href={reg ? `https://cima.aemps.es/cima/dochtml/ft/${reg}/FT_${reg}.html` : 'https://extranet.infarmed.pt/INFOMED-fo/'} target="_blank" rel="noreferrer">{reg?'AEMPS · FT '+reg:'INFARMED · RCM · '+product} · §§ 4.1–4.5, 6.2, 6.6</a>
  </details>;
}
