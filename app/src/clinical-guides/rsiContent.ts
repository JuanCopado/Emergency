export const rsiSources = [
  { key: 'acep', label: 'ACEP · Endotracheal Intubation (2026), questions 1–2', url: 'https://www.acep.org/patient-care/clinical-policies/endotracheal-intubation' },
  { key: 'sccm', label: 'Acquisto et al. · SCCM guideline for rapid sequence intubation (2023), recommendations', url: 'https://www.sccm.org/clinical-resources/guidelines/guidelines/guidelines-rapid-sequence-intubation' },
  { key: 'das', label: 'Difficult Airway Society · Adult intubation guideline (2025), RSI and plans A–D · doi:10.1016/j.bja.2025.10.006', url: 'https://doi.org/10.1016/j.bja.2025.10.006' },
  { key: 'induction', label: 'Matchett et al. · Emergency intubation trial, induction doses · PMID 34904190', url: 'https://pubmed.ncbi.nlm.nih.gov/34904190/' },
  { key: 'rsiTrial', label: 'Casey et al. · Ketamine or Etomidate for Tracheal Intubation of Critically Ill Adults · doi:10.1056/NEJMoa2511420', url: 'https://doi.org/10.1056/NEJMoa2511420' },
  { key: 'relaxant', label: 'Guihard et al. · Rocuronium vs succinylcholine in emergency RSI (2019), methods · doi:10.1001/jama.2019.18254', url: 'https://doi.org/10.1001/jama.2019.18254' },
  { key: 'rocLabel', label: 'DailyMed · Rocuronium bromide, §§2, 5, 7.1, 7.6', url: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a18fce42-0f3d-4354-845e-57c37ac3a147' },
  { key: 'suxLabel', label: 'DailyMed · Succinylcholine chloride, §§4–5', url: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=690a0231-dbba-4695-a843-842a14c6587c' },
  { key: 'puma', label: 'Chrimes et al. · PUMA, confirmation of tracheal tube placement (2022) · doi:10.1111/anae.15817', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9804892/' },
] as const;

export type RsiSource = typeof rsiSources[number]['key'];
export const stepSources = [['sccm','das'], ['acep','sccm'], ['acep','sccm','rsiTrial'], ['acep','das'], ['das','puma'], ['das','rocLabel']] as const satisfies readonly (readonly RsiSource[])[];
export const medicineForms = [
  { dose: [0.2, 0.3], sources: ['induction','sccm','rsiTrial'] },
  { dose: [1, 2], sources: ['induction','acep','rsiTrial'] },
  { dose: [1.2], sources: ['das','relaxant','rocLabel'] },
  { dose: [1, 1.5], sources: ['das','relaxant','suxLabel'] },
] as const;

type Row = [heading: string, detail: string];
type RsiText = {
  heading: string; scope: string; sequence: string; steps: [Row,Row,Row,Row,Row,Row]; choice: string;
  drugContext: string; drugHeaders: [string,string,string]; medicines: [Row,Row,Row,Row];
  caution: string; rescue: string; question: string; paths: Row[];
  refs: string; peds: string;
};

export const rsiText: Record<'es' | 'pt' | 'en', RsiText> = {
  es: {
    heading: 'Intubación de secuencia rápida en el adulto',
    scope: 'Adulto en urgencias con indicación de intubación inmediata. Si se prevé dificultad tanto para intubar como para oxigenar, valora una técnica despierta con ayuda experta antes de abolir la respiración espontánea.',
    sequence: 'Secuencia en la sala de reanimación',
    steps: [
      ['Preparar y repartir funciones', 'Explica la indicación al equipo. Asigna vía aérea, medicación, monitorización y rescate. Comprueba acceso vascular, aspiración, bolsa con reservorio, videolaringoscopio, dispositivo supraglótico y material de acceso de emergencia por el cuello.'],
      ['Preoxigenar y estabilizar la circulación', 'Eleva cabeza y tronco si se tolera. Considera ventilación no invasiva si es factible, especialmente con hipoxemia. Si hay vómitos activos o mala tolerancia, individualiza otra estrategia, como oxígeno nasal de alto flujo. Anticipa el efecto de la inducción y la presión positiva sobre la tensión arterial.'],
      ['Inducir y después bloquear', 'Confirma en voz alta el hipnótico, el bloqueante, las dosis y la permeabilidad de la vía. Administra primero el hipnótico y a continuación el bloqueante. Ten preparada la sedoanalgesia que seguirá a la intubación.'],
      ['Optimizar el primer intento', 'Elige el dispositivo que mejor domine el operador, preferentemente videolaringoscopio si está disponible. Si la visión o la oxigenación empeoran, interrumpe el intento, reoxigena y cambia la estrategia.'],
      ['Confirmar la posición', 'Busca el paso del tubo por las cuerdas cuando sea visible y una onda mantenida de CO₂ espirado. Si falta la onda, presume una posible intubación esofágica y actúa de inmediato según el algoritmo inferior.'],
      ['Reevaluar y mantener la sedoanalgesia', 'Fija el tubo y registra la profundidad. Comprueba tensión, saturación, ventilación bilateral y capnografía. Inicia analgesia e hipnosis antes de que desaparezca el efecto del inductor. Ajusta la ventilación a la fisiología y registra intentos, incidencias y plan para el relevo.'],
    ],
    choice: 'Elección de los fármacos',
    drugContext: 'Referencias IV de inducción para adultos. Elige un hipnótico y un bloqueante. Verifica alergias, situación circulatoria, peso de dosificación y presentación. En shock, obesidad o fragilidad, individualiza la elección y la dosis según el protocolo aplicable.',
    drugHeaders: ['Función y fármaco','Dosis IV de referencia','Criterio de elección y precaución'],
    medicines: [
      ['Hipnosis · etomidato', 'Opción si preocupa la hipotensión periintubación. Puede causar supresión suprarrenal transitoria. La SCCM desaconseja añadir corticoides solo para contrarrestar este efecto.'],
      ['Hipnosis · ketamina', 'Otra opción de inducción. Prepara soporte circulatorio incluso si la eliges por el perfil hemodinámico. En un ensayo en adultos críticos hubo más colapso periintubación con ketamina que con etomidato y mortalidad similar a 28 días.'],
      ['Bloqueo · rocuronio', 'Opción cuando la succinilcolina está contraindicada. El bloqueo puede durar más que la hipnosis. El magnesio y ciertos antibióticos, entre ellos los aminoglucósidos, pueden potenciarlo. Mantén ventilación, hipnosis y analgesia.'],
      ['Bloqueo · succinilcolina', 'Opción de acción breve. Evítala ante hiperpotasemia, susceptibilidad a hipertermia maligna, miopatía de riesgo o después de la fase aguda de grandes quemaduras o denervación. El déficit de colinesterasa plasmática puede prolongar la apnea.'],
    ],
    caution: 'Propofol también es un inductor. Si hay riesgo elevado de hipotensión tras la intubación, ACEP aconseja evitar propofol, midazolam y fentanilo como inductores o coinductores. Un bloqueante neuromuscular carece de efecto hipnótico o analgésico.',
    rescue: 'Algoritmo de confirmación y rescate', question: '¿Qué muestran la confirmación del tubo y la oxigenación?',
    paths: [
      ['Tubo confirmado y oxigenación eficaz', 'Fija el tubo. Continúa capnografía, ventilación y sedoanalgesia. Una caída posterior del CO₂ o la saturación exige volver a comprobar posición, permeabilidad, equipo y ventilación.'],
      ['Tubo confirmado con hipoxemia persistente', 'Pide ayuda y administra oxígeno. Comprueba profundidad, intubación selectiva, obstrucción, circuito y expansión torácica. Valora neumotórax y trata la causa identificada.'],
      ['Tubo sin confirmar', 'Si no hay CO₂ espirado sostenido, la conducta por defecto es retirar el tubo y reoxigenar. Si retirarlo supone un peligro excepcional, solicita ayuda y excluye de inmediato la posición esofágica mediante una técnica alternativa válida.'],
      ['Intubación fallida · rescatar la oxigenación', 'Pide ayuda. Pasa a ventilación con dispositivo supraglótico (B). Si falla, optimiza ventilación con mascarilla (C). Si tampoco se consigue oxigenar, declara la emergencia y pasa de inmediato al acceso frontal del cuello (D) por personal entrenado. Si B o C oxigena, detente y acuerda el siguiente plan.'],
    ],
    refs: 'Base científica', peds: 'Consultar la guía específica de vía aérea pediátrica',
  },
  pt: {
    heading: 'Intubação de sequência rápida no adulto',
    scope: 'Adulto no serviço de urgência com indicação para intubação imediata. Se prevê dificuldade tanto na intubação como na oxigenação, pondere uma técnica com o doente acordado e apoio diferenciado antes de abolir a ventilação espontânea.',
    sequence: 'Sequência na sala de emergência',
    steps: [
      ['Preparar e distribuir funções', 'Comunique a indicação. Distribua as funções de via aérea, medicação, monitorização e resgate. Verifique o acesso vascular, a aspiração, o insuflador manual, o videolaringoscópio, o dispositivo supraglótico e o material para acesso cervical de emergência.'],
      ['Pré-oxigenar e estabilizar a circulação', 'Eleve a cabeça e o tronco se tolerado. Pondere ventilação não invasiva quando exequível, sobretudo na hipoxemia. Perante vómitos ativos ou intolerância, individualize outra estratégia, como oxigénio nasal de alto fluxo. Antecipe os efeitos da indução e da pressão positiva na pressão arterial.'],
      ['Induzir e depois bloquear', 'Confirme em voz alta o hipnótico, o bloqueador, as doses e a permeabilidade do acesso. Administre primeiro o hipnótico e, de seguida, o bloqueador. Prepare a sedoanalgesia pós-intubação.'],
      ['Otimizar a primeira tentativa', 'Escolha o dispositivo que o operador domina, de preferência o videolaringoscópio se disponível. Se a visualização ou a oxigenação piorarem, interrompa a tentativa, reoxigene e altere a estratégia.'],
      ['Confirmar a posição', 'Observe a passagem pelas cordas vocais quando visível e confirme um traçado sustentado de CO₂ expirado. Se não houver traçado, admita intubação esofágica e aplique imediatamente o algoritmo abaixo.'],
      ['Reavaliar e manter a sedoanalgesia', 'Fixe o tubo e registe a profundidade. Verifique pressão arterial, saturação, ventilação bilateral e capnografia. Inicie analgesia e hipnose antes de cessar o efeito do indutor. Ajuste a ventilação à fisiologia e registe tentativas, intercorrências e plano de transferência.'],
    ],
    choice: 'Seleção dos fármacos',
    drugContext: 'Referências IV para indução no adulto. Escolha um hipnótico e um bloqueador. Confirme alergias, estado circulatório, peso de dosagem e apresentação. Em choque, obesidade ou fragilidade, individualize a escolha e a dose segundo o protocolo aplicável.',
    drugHeaders: ['Função e fármaco','Dose IV de referência','Escolha e precauções'],
    medicines: [
      ['Hipnose · etomidato', 'Opção perante risco de hipotensão peri-intubação. Pode causar supressão suprarrenal transitória. A SCCM desaconselha corticosteroides administrados apenas para contrariar este efeito.'],
      ['Hipnose · cetamina', 'Outra opção para indução. Prepare suporte circulatório. Num ensaio em adultos críticos, o colapso cardiovascular peri-intubação foi mais frequente com cetamina do que com etomidato, com mortalidade semelhante aos 28 dias.'],
      ['Bloqueio · rocurónio', 'Opção quando a succinilcolina está contraindicada. O bloqueio pode persistir após cessar a hipnose. O magnésio e alguns antibióticos, incluindo os aminoglicosídeos, podem potenciá-lo. Mantenha ventilação, hipnose e analgesia.'],
      ['Bloqueio · suxametónio', 'Opção de curta duração. Evite em hipercaliemia, suscetibilidade a hipertermia maligna, miopatia de risco ou após a fase aguda de queimaduras extensas ou desnervação. A deficiência de colinesterase plasmática pode prolongar a apneia.'],
    ],
    caution: 'O propofol também pode servir para indução. Se o risco de hipotensão após a intubação for elevado, a ACEP aconselha evitar propofol, midazolam e fentanilo na indução ou coindução. O bloqueio neuromuscular requer hipnose e analgesia em separado.',
    rescue: 'Algoritmo de confirmação e resgate', question: 'O que mostram a confirmação do tubo e a oxigenação?',
    paths: [
      ['Tubo confirmado e oxigenação eficaz', 'Fixe o tubo. Mantenha capnografia, ventilação e sedoanalgesia. Uma queda posterior de CO₂ ou saturação exige reavaliar posição, permeabilidade, equipamento e ventilação.'],
      ['Tubo confirmado e hipoxemia persistente', 'Peça ajuda e forneça oxigénio. Verifique profundidade, intubação seletiva, obstrução, circuito e expansão torácica. Avalie pneumotórax e trate a causa identificada.'],
      ['Posição por confirmar', 'Na ausência de CO₂ expirado sustentado, a conduta por defeito é retirar o tubo e reoxigenar. Se a remoção representar um risco excecional, peça ajuda e exclua imediatamente a posição esofágica por uma técnica alternativa válida.'],
      ['Falha na intubação · recuperar a oxigenação', 'Peça ajuda. Ventile com dispositivo supraglótico (B). Se falhar, otimize a ventilação com máscara facial (C). Se continuar sem conseguir oxigenar, declare a emergência e avance de imediato para acesso anterior do pescoço (D) por pessoal treinado. Se B ou C permitir oxigenar, faça uma pausa e acorde o passo seguinte.'],
    ],
    refs: 'Base científica', peds: 'Consultar a orientação específica para a via aérea pediátrica',
  },
  en: {
    heading: 'Rapid sequence intubation in adults',
    scope: 'For adults in the emergency department requiring immediate intubation. If both intubation and rescue oxygenation are expected to be difficult, consider an awake approach with expert help before abolishing spontaneous breathing.',
    sequence: 'Sequence in the resuscitation room',
    steps: [
      ['Prepare and assign roles', 'State the indication. Name the airway operator and colleagues responsible for drugs, monitoring and rescue. Check vascular access, suction, bag-mask equipment, video laryngoscope, supraglottic airway and emergency front-of-neck kit.'],
      ['Preoxygenate and support circulation', 'Elevate the head and torso as tolerated. Consider noninvasive ventilation where feasible, particularly in hypoxaemia. Active vomiting or poor tolerance may favour another approach such as high-flow nasal oxygen. Anticipate the blood pressure response to induction and positive pressure.'],
      ['Induce, then paralyse', 'Read back the hypnotic, blocker and doses and confirm a patent line. Give the hypnotic first, followed by the neuromuscular blocker. Prepare the drugs for post-intubation analgesia and sedation.'],
      ['Optimise the first attempt', 'Choose a familiar device, preferably a video laryngoscope when available. If the view is poor or oxygenation deteriorates, stop the attempt, reoxygenate and change the approach.'],
      ['Confirm tube placement', 'Look for tube passage through the cords when visible and sustained exhaled CO₂ on waveform capnography. Absent sustained CO₂ requires immediate action for possible oesophageal intubation as shown below.'],
      ['Reassess and maintain analgesia and sedation', 'Secure the tube and record its depth. Reassess blood pressure, saturation, bilateral ventilation and waveform. Start analgesia and hypnosis before induction wears off. Tailor ventilation to the patient’s physiology and hand over attempts, complications and the airway plan.'],
    ],
    choice: 'Drug selection',
    drugContext: 'Adult IV induction reference doses. Select one hypnotic and one blocker. Check allergy, circulation, dosing weight and formulation. Individualise agent and dose in shock, obesity or frailty using the applicable protocol.',
    drugHeaders: ['Role and drug','Reference IV dose','Choice and precautions'],
    medicines: [
      ['Hypnosis · etomidate', 'An option when peri-intubation hypotension is a concern. It may transiently suppress adrenal function. SCCM advises against giving corticosteroids solely to counter this effect.'],
      ['Hypnosis · ketamine', 'Another induction option. Prepare circulatory support. In a trial of critically ill adults, peri-intubation cardiovascular collapse was more frequent with ketamine than etomidate, with similar 28-day mortality.'],
      ['Blockade · rocuronium', 'An option when succinylcholine is contraindicated. Paralysis can outlast hypnosis. Magnesium and some antibiotics, including aminoglycosides, may potentiate the block. Maintain ventilation, hypnosis and analgesia.'],
      ['Blockade · succinylcholine', 'A short-acting option. Avoid with hyperkalaemia, susceptibility to malignant hyperthermia, high-risk myopathy or following the acute phase of extensive burns or denervation. Plasma cholinesterase deficiency can prolong apnoea.'],
    ],
    caution: 'Propofol is also an induction agent. In patients at increased risk of post-intubation hypotension, ACEP advises avoiding propofol, midazolam and fentanyl as induction or coinduction agents. Neuromuscular blockade requires separate hypnosis and analgesia.',
    rescue: 'Confirmation and rescue algorithm', question: 'What do tube confirmation and oxygenation show?',
    paths: [
      ['Tube confirmed and oxygenation effective', 'Secure the tube and continue capnography, ventilation, analgesia and sedation. A later fall in CO₂ or saturation warrants reassessment of position, patency, equipment and ventilation.'],
      ['Tube confirmed with persistent hypoxaemia', 'Call for help and give oxygen. Check depth, mainstem placement, patency, breathing circuit and chest expansion. Assess for pneumothorax and treat the cause.'],
      ['Tube unconfirmed', 'If sustained exhaled CO₂ is absent, the default action is to remove the tube and reoxygenate. If removal is exceptionally dangerous, call for help and urgently exclude oesophageal placement with a valid alternative technique.'],
      ['Failed intubation · rescue oxygenation', 'Call for help. Ventilate with a supraglottic airway (B). If unsuccessful, optimise face-mask ventilation (C). If oxygenation still fails, declare the emergency and proceed immediately to emergency front-of-neck access (D) by trained personnel. When B or C restores oxygenation, pause and agree the next plan.'],
    ],
    refs: 'Scientific references', peds: 'Open the dedicated paediatric airway guide',
  },
};
