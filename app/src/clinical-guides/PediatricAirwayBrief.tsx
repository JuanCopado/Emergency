const resources = {
  rch: ['RCH Melbourne · Emergency airway management', 'https://www.rch.org.au/clinicalguide/guideline_index/Emergency_airway_management/'],
  rescue: ['RCH Melbourne · CICO', 'https://www.rch.org.au/clinicalguide/guideline_index/CICO/'],
  sepsis: ['Surviving Sepsis Campaign · Children (2026)', 'https://doi.org/10.1007/s00134-026-08360-2'],
} as const;

const texts = {
  es: {
    title: 'Del plan pediátrico a la primera ventilación',
    prepare: 'En lactantes y niños fuera de la reanimación al nacer, asigna un responsable de vía aérea pediátrica. Confirma el peso en kg, el tamaño del equipo y el plan de rescate. Prepara aspiración, ventilación con mascarilla y PEEP, dispositivo supraglótico y sedoanalgesia posterior.',
    medication: 'Inducción seguida de bloqueo',
    drugs: 'El protocolo pediátrico RCH utiliza ketamina IV (0,5–2 mg/kg) seguida de rocuronio IV (1,2–1,6 mg/kg). El shock aumenta la susceptibilidad a la hipotensión tras la inducción. Reevalúa la dosis del hipnótico, la perfusión y el soporte circulatorio antes de administrarlo.',
    caution: 'En la sepsis o el shock séptico pediátricos, la guía SSC 2026 sugiere evitar el etomidato. Es una recomendación condicional de certeza baja.',
    decisions: 'Durante el intento',
    paths: [
      ['Desatura o fracasa el intento', 'Interrumpe la laringoscopia, optimiza la ventilación suave con mascarilla y PEEP y solicita ayuda. Si precisa rescate, usa el dispositivo supraglótico adecuado al tamaño. Si no se consigue oxigenar, activa de inmediato el protocolo pediátrico de vía aérea de emergencia apropiado a la edad.'],
      ['Tubo colocado', 'Confirma una onda mantenida de CO₂, fija el tubo y reevalúa ventilación y presión arterial. Mantén analgesia e hipnosis durante el bloqueo. Si desaparece el trazado, vuelve a comprobar al niño, el tubo y el equipo de inmediato.'],
    ],
  },
  pt: {
    title: 'Do plano pediátrico à primeira ventilação',
    prepare: 'Em lactentes e crianças fora da reanimação ao nascer, designe um responsável pela via aérea pediátrica. Confirme peso em kg, tamanho do equipamento e plano de resgate. Prepare aspiração, ventilação com máscara e PEEP, dispositivo supraglótico e sedoanalgesia posterior.',
    medication: 'Indução seguida de bloqueio',
    drugs: 'O protocolo pediátrico do RCH utiliza cetamina IV (0,5–2 mg/kg) seguida de rocurónio IV (1,2–1,6 mg/kg). O choque aumenta a suscetibilidade à hipotensão após a indução. Reavalie a dose do hipnótico, a perfusão e o suporte circulatório antes de o administrar.',
    caution: 'Na sépsis ou no choque séptico pediátricos, a SSC 2026 sugere evitar o etomidato. Esta recomendação é condicional e a certeza da evidência é baixa.',
    decisions: 'Durante a tentativa',
    paths: [
      ['Dessaturação ou falha na tentativa', 'Interrompa a laringoscopia, otimize a ventilação suave por máscara com PEEP e peça ajuda. Se necessário, use um dispositivo supraglótico de tamanho adequado. Se continuar sem conseguir oxigenar, ative imediatamente o protocolo pediátrico de via aérea de emergência adequado à idade.'],
      ['Tubo colocado', 'Confirme um traçado sustentado de CO₂, fixe o tubo e reavalie a ventilação e a pressão arterial. Mantenha analgesia e hipnose durante o bloqueio. Se perder o traçado, reavalie de imediato a criança, o tubo e o equipamento.'],
    ],
  },
  en: {
    title: 'From the paediatric airway plan to the first ventilation',
    prepare: 'For infants and children outside newborn resuscitation, identify the paediatric airway lead. Confirm weight in kg, equipment sizes and rescue plan. Prepare suction, mask ventilation with PEEP, a supraglottic airway and post-intubation analgesia and sedation.',
    medication: 'Induction followed by blockade',
    drugs: 'The RCH paediatric protocol uses IV ketamine (0.5–2 mg/kg), followed by IV rocuronium (1.2–1.6 mg/kg). Shock increases susceptibility to post-induction hypotension. Reassess hypnotic dose, perfusion and circulatory support before giving the induction agent.',
    caution: 'In paediatric sepsis or septic shock, the 2026 SSC guideline suggests avoiding etomidate. This recommendation is conditional and supported by low-certainty evidence.',
    decisions: 'During the attempt',
    paths: [
      ['Desaturation or failed attempt', 'Stop laryngoscopy, optimise gentle mask ventilation with PEEP and call for help. Use an appropriately sized supraglottic airway if rescue is needed. If oxygenation still fails, activate the age-appropriate paediatric emergency airway protocol immediately.'],
      ['Tube placed', 'Confirm sustained exhaled CO₂, secure the tube, and reassess ventilation and blood pressure. Continue hypnosis and analgesia during paralysis. If the trace disappears, immediately reassess the child, tube and equipment.'],
    ],
  },
};

function Reference({ item }: { item: keyof typeof resources }) {
  const [name, url] = resources[item];
  return <a href={url} target="_blank" rel="noreferrer" className="underline">{name}</a>;
}

export function PediatricAirwayBrief({ lang }: { lang: string }) {
  const requested = lang.toLowerCase().split('-')[0];
  const locale = requested === 'pt' || requested === 'es' ? requested : 'en';
  const copy = texts[locale];
  return <section lang={locale} dir="ltr" className="rsi-learning" data-testid="pediatric-airway-brief">
    <h3>{copy.title}</h3><p>{copy.prepare}</p>
    <h3>{copy.medication}</h3><p>{copy.drugs} <Reference item="rch"/></p>
    <p className="rsi-caution">{copy.caution} <Reference item="sepsis"/></p>
    <figure className="rsi-rescue"><figcaption>{copy.decisions}</figcaption>
      <ul className="rsi-pediatric-paths">{copy.paths.map(([label, detail]) => <li key={label}><strong>{label}</strong><p>{detail}</p></li>)}</ul>
    </figure>
    <p><Reference item="rescue"/></p>
  </section>;
}
