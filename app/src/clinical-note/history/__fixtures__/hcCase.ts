/**
 * FICTITIOUS clinical case for HC-LIBRE tests (issue #208). Written for testing; no real patient, no identifiers.
 * It is NOT a clinical example to follow and contains deliberate contradictions, negations and omissions.
 */
export const HC01_SINGLE_PASTE = `Varón de 68 años que acude por dolor torácico opresivo de 2 horas de evolución, irradiado a brazo izquierdo, con cortejo vegetativo. Refiere disnea leve. Niega fiebre.
HTA y DM tipo 2 desde hace 10 años. Dislipemia. Colecistectomía en 2015. Padre fallecido por IAM a los 60 años. Exfumador desde hace 5 años.
Alergia a penicilina (exantema). Toma metformina 850 mg cada 12 h, enalapril 10 mg/día y atorvastatina 40 mg por la noche. No toma anticoagulantes.
TA 158/92 mmHg, FC 104 lpm, FR 20 rpm, SatO2 95%, Tª 36,8 ºC. Consciente, sudoroso. AC rítmica sin soplos. AP murmullo vesicular conservado sin crepitantes. Abdomen blando, no doloroso. Sin edemas.
Hb 13,2 g/dL, leucocitos 11,4 10^3/µL, plaquetas 245 10^3/µL. Glucosa 210 mg/dL (VR 70-110), creatinina 1,3 mg/dL, urea 48 mg/dL, Na 136 mmol/L, K 4,9 mmol/L. Troponina T 85 ng/L (VR 0-14), a las 3 h 240 ng/L. INR 1,1.
ECG: ritmo sinusal a 100 lpm, elevación del ST de 2 mm en II, III y aVF con descenso especular en I y aVL.
Rx tórax: sin condensaciones ni derrame pleural. Índice cardiotorácico normal.
TC de tórax con contraste: no se observa disección aórtica ni tromboembolismo pulmonar.
Se administra AAS 300 mg vo y nitroglicerina sublingual con mejoría parcial del dolor. Se activa código infarto.
Tras la nitroglicerina persiste dolor leve.
Juicio clínico: síndrome coronario agudo con elevación del ST inferior.
Plan: traslado a hemodinámica para angioplastia primaria. Ingreso en unidad coronaria.`;

/** TEST-HC-02: the same kind of information in several batches and in reverse order (labs first). */
export const HC02_BATCHES = [
  `Hb 11,8 g/dL, leucocitos 14,2 10^3/µL, plaquetas 310 10^3/µL. Creatinina 1,9 mg/dL (VR 0,7-1,2), urea 72 mg/dL. Na 131 mmol/L, K 5,6 mmol/L (VR 3,5-5,1). PCR 86 mg/L. Lactato 3,1 mmol/L.`,
  `Mujer de 79 años traída por fiebre y confusión de 24 horas. Refiere disuria desde hace 3 días. Diabetes tipo 2. Toma insulina glargina 20 UI por la noche.
TA 92/54 mmHg, FC 118 lpm, FR 24 rpm, SatO2 93%, Tª 38,9 ºC. Desorientada en tiempo. Abdomen blando, dolor a la palpación en hipogastrio.`,
  `ECG: taquicardia sinusal a 118 lpm, sin alteraciones agudas de la repolarización.
Rx tórax: sin infiltrados.
Ecografía abdominal: riñón derecho con dilatación pielocalicial leve.
Se inicia sueroterapia y se administra ceftriaxona 2 g iv. A las 2 h TA 108/62 mmHg.
Juicio clínico: sospecha de sepsis de origen urinario.`,
];

/** TEST-HC-03: ES/PT mixture with negation, temporality and unknown allergies. */
export const HC03_MIXED = `Doente do sexo feminino, 54 anos, recorre ao SU por dispneia.
No toma anticoagulantes. Tomó apixabán hace un año.
Pendiente de confirmar alergias.
Nega dor torácica. Hipertensão arterial.`;

/** TEST-HC-04: contradictory data in two batches. */
export const HC04_BATCHES = [
  `Varón de 45 años que acude por dolor en rodilla izquierda tras caída. Peso 65 kg.`,
  `Dolor e inflamación en rodilla derecha. Peso 75 kg.`,
];

/** TEST-HC-07: omissions only (no age, sex, allergies, exam or diagnosis written). */
export const HC07_SPARSE = `Acude por mareo desde esta mañana. Refiere que se le pasa al sentarse.`;

/** Delivery case: the HC-01 content entered in four batches, reverse order (labs first), plus a Portuguese batch. */
export const DELIVERY_BATCHES = [
  `Hb 13,2 g/dL, leucocitos 11,4 10^3/µL, plaquetas 245 10^3/µL. Glucosa 210 mg/dL (VR 70-110), creatinina 1,3 mg/dL, urea 48 mg/dL, Na 136 mmol/L, K 4,9 mmol/L. Troponina T 85 ng/L (VR 0-14), a las 3 h 240 ng/L. INR 1,1.`,
  `Varón de 68 años que acude por dolor torácico opresivo de 2 horas de evolución, irradiado a brazo izquierdo, con cortejo vegetativo. Refiere disnea leve. Niega fiebre.
HTA y DM tipo 2 desde hace 10 años. Dislipemia. Colecistectomía en 2015. Padre fallecido por IAM a los 60 años. Exfumador desde hace 5 años.
Alergia a penicilina (exantema). Toma metformina 850 mg cada 12 h, enalapril 10 mg/día y atorvastatina 40 mg por la noche. No toma anticoagulantes.
TA 158/92 mmHg, FC 104 lpm, FR 20 rpm, SatO2 95%, Tª 36,8 ºC. Consciente, sudoroso. AC rítmica sin soplos. AP murmullo vesicular conservado sin crepitantes. Abdomen blando, no doloroso. Sin edemas.`,
  `ECG: ritmo sinusal a 100 lpm, elevación del ST de 2 mm en II, III y aVF con descenso especular en I y aVL.
Rx tórax: sin condensaciones ni derrame pleural. Índice cardiotorácico normal.
TC de tórax con contraste: no se observa disección aórtica ni tromboembolismo pulmonar.
Se administra AAS 300 mg vo y nitroglicerina sublingual con mejoría parcial del dolor. Se activa código infarto.
Tras la nitroglicerina persiste dolor leve.
Juicio clínico: síndrome coronario agudo con elevación del ST inferior.
Plan: traslado a hemodinámica para angioplastia primaria. Ingreso en unidad coronaria.`,
  `Doente refere que a dor começou em repouso. Nega tomar outros medicamentos.`,
];

/** P1 (Work receipt 05/12/2026): one run-on comma sentence, no headings, no full stops between data. FICTITIOUS. */
export const P1_RUN_ON = 'Mujer de 53 años, antecedentes de asma, alergia a penicilina, toma metformina, consulta por disnea desde ayer, exploración con sibilancias, Hb 12 g/dL, ECG sin cambios, Rx tórax sin infiltrado, TC pendiente, POCUS sin derrame, evolución favorable.';
/** P1 complete case in three batches: family vs own history, current vs stopped drugs, negation vs uncertainty, a pending
 *  study, serial and corrected laboratory values, evolution with vital signs, destination. FICTITIOUS. */
export const P1_FULL_BATCHES = [
  `Mujer de 71 años que consulta por disnea progresiva de 3 días y dolor pleurítico derecho desde ayer. Niega fiebre. No refiere hemoptisis. Posible síncope ayer, no presenciado.
Antecedentes: hipertensión arterial, fibrilación auricular, histerectomía en 2010. Madre con cáncer de mama. Su hermano tiene diabetes. No fuma.
Alergia a contrastes yodados (urticaria). Tratamiento habitual: apixabán 5 mg cada 12 h, bisoprolol 2,5 mg/día. Tomaba amiodarona hasta 2022. Suspendió el apixabán hace 4 días por gingivorragia.
TA 104/62 mmHg, FC 118 lpm, FR 26 rpm, SatO2 89% basal, Tª 37,4 ºC. Taquipneica, crepitantes en base derecha, sin edemas, pantorrilla derecha empastada.
Hemograma: Hb 11,9 g/dL, leucocitos 12,8 10^3/µL, plaquetas 198 10^3/µL. Bioquímica: creatinina 1,4 mg/dL (VR 0,5-1,1), Na 134 mmol/L, K 4,1 mmol/L, PCR 64 mg/L. Dímero D 4.850 ng/mL. Troponina I 48 ng/L, a las 3 h 52 ng/L.
ECG: taquicardia sinusal a 118 lpm, S1Q3T3, sin elevación del ST.
Rx tórax: pinzamiento del seno costofrénico derecho, sin condensación.
Angio-TC de arterias pulmonares pendiente de realizar.
Se administra oxígeno en gafas nasales a 2 L/min y paracetamol 1 g iv. A las 2 h SatO2 94% con O2, FC 102 lpm.
Juicio clínico: sospecha de tromboembolismo pulmonar.
Destino: ingreso en observación a la espera del angio-TC.`,
  `Corrección: la creatinina es 1,6 mg/dL. Peso 62 kg.`,
  `Doente refere que a dispneia piorou ontem à noite. Peso 68 kg.`,
];
