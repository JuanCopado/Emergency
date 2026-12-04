// Spanish paraphrases for review, based on the NINDS March 2025 instructions (pp. 3–8).
// This reference describes the examination. The API owns item ranges and scoring.
export const nihssBooklet = 'https://www.ninds.nih.gov/sites/default/files/2025-03/KnowStroke_NIHStrokeScale_March2025_508c.pdf';

export type NihssItemHelp = {
  domain: string;
  examination: string;
  anchors: Readonly<Record<string, string>>;
  caveat: string;
  untestable: string | null;
  page: number;
  materialsPage?: number;
};

const itemHelp: Readonly<Record<string, NihssItemHelp>> = {
  "items.1a_loc": {
    "domain": "Alerta y respuesta",
    "examination": "Observar la vigilia y qué intensidad de estímulo permite responder o ejecutar una orden.",
    "anchors": {
      "0": "Alerta",
      "1": "Despierta con estímulo leve",
      "2": "Necesita reiteración o estímulo intenso para una respuesta no refleja",
      "3": "Sólo reflejos o sin respuesta"
    },
    "caveat": "Elegir una categoría aunque haya barrera de lenguaje o intubación. Reservar 3 para ausencia de movimiento voluntario ante estímulo nociceptivo.",
    "untestable": null,
    "page": 3
  },
  "items.1b_loc_questions": {
    "domain": "Orientación",
    "examination": "Preguntar el mes actual y la edad. Valorar la primera respuesta exacta, sin pistas ni aproximaciones.",
    "anchors": {
      "0": "Dos aciertos",
      "1": "Un acierto",
      "2": "Ningún acierto"
    },
    "caveat": "Si no comprende por afasia o estupor, 2. Si la imposibilidad de hablar tiene otra causa, como barrera idiomática o intubación, 1.",
    "untestable": null,
    "page": 3
  },
  "items.1c_loc_commands": {
    "domain": "Comprensión de órdenes",
    "examination": "Pedir abrir y cerrar los ojos, después apretar y soltar con la mano no parética. Si no responde, demostrar.",
    "anchors": {
      "0": "Cumple ambas",
      "1": "Cumple una",
      "2": "No cumple ninguna"
    },
    "caveat": "Primer intento. Admitir esfuerzo inequívoco limitado por debilidad. Sustituir por orden simple equivalente si hay impedimento físico.",
    "untestable": null,
    "page": 3
  },
  "items.2_best_gaze": {
    "domain": "Movimientos oculares horizontales",
    "examination": "Comprobar seguimiento lateral y si puede vencer la desviación mediante movimientos voluntarios o reflejos según el protocolo.",
    "anchors": {
      "0": "Normal",
      "1": "Paresia parcial o desviación vencible",
      "2": "Desviación forzada o parálisis total no vencible"
    },
    "caveat": "Paresia periférica aislada de III, IV o VI corresponde a 1. La afasia no impide la valoración. No usar estimulación calórica.",
    "untestable": null,
    "page": 4
  },
  "items.3_visual": {
    "domain": "Campos visuales",
    "examination": "Confrontar cuadrantes superiores e inferiores contando dedos o con amenaza visual. Comprobar estímulos bilaterales simultáneos.",
    "anchors": {
      "0": "Sin pérdida",
      "1": "Defecto parcial",
      "2": "Hemianopsia completa",
      "3": "Pérdida bilateral o ceguera"
    },
    "caveat": "Examinar el ojo conservado si la visión es monocular. La cuadrantanopsia definida y la extinción corresponden a 1. Tener en cuenta la extinción también en 11.",
    "untestable": null,
    "page": 4
  },
  "items.4_facial_palsy": {
    "domain": "Simetría facial",
    "examination": "Pedir enseñar los dientes, elevar las cejas y cerrar los ojos. Si no comprende, demostrar y observar la simetría de la mueca.",
    "anchors": {
      "0": "Simétrica",
      "1": "Asimetría leve de sonrisa o surco",
      "2": "Pérdida casi total o total de movimiento facial inferior",
      "3": "Parálisis completa superior e inferior de uno o ambos lados"
    },
    "caveat": "Considerar obstáculos que oculten el rostro y consultar las instrucciones específicas si la respuesta es limitada.",
    "untestable": null,
    "page": 5
  },
  "items.5a_left_arm": {
    "domain": "Brazo izquierdo",
    "examination": "Extender con la palma hacia abajo, a 90° sentado o 45° en decúbito supino. Observar 10 s.",
    "anchors": {
      "0": "Mantiene 10 s",
      "1": "Desciende sin alcanzar el apoyo",
      "2": "Esfuerzo contra gravedad, no mantiene la posición y cae al apoyo",
      "3": "Cae sin vencer la gravedad",
      "4": "Sin movimiento"
    },
    "caveat": "Un brazo cada vez, comenzar por el no parético. Pueden usarse gestos, sin estímulos dolorosos.",
    "untestable": "Sólo amputación o fusión articular del hombro. Explicar la causa.",
    "page": 5
  },
  "items.5b_right_arm": {
    "domain": "Brazo derecho",
    "examination": "Extender con la palma hacia abajo, a 90° sentado o 45° en decúbito supino. Observar 10 s.",
    "anchors": {
      "0": "Mantiene 10 s",
      "1": "Desciende sin alcanzar el apoyo",
      "2": "Esfuerzo contra gravedad, no mantiene la posición y cae al apoyo",
      "3": "Cae sin vencer la gravedad",
      "4": "Sin movimiento"
    },
    "caveat": "Un brazo cada vez, comenzar por el no parético. Pueden usarse gestos, sin estímulos dolorosos.",
    "untestable": "Sólo amputación o fusión articular del hombro. Explicar la causa.",
    "page": 5
  },
  "items.6a_left_leg": {
    "domain": "Pierna izquierda",
    "examination": "En decúbito supino elevar a 30° y observar 5 s.",
    "anchors": {
      "0": "Mantiene 5 s",
      "1": "Desciende sin tocar la cama",
      "2": "Llega a la cama en 5 s con algún esfuerzo antigravitatorio",
      "3": "Cae de inmediato sin vencer la gravedad",
      "4": "Sin movimiento"
    },
    "caveat": "Una pierna cada vez, comenzar por la no parética. Pueden usarse gestos, sin estímulos dolorosos.",
    "untestable": "Sólo amputación o fusión articular de la cadera. Explicar la causa.",
    "page": 6
  },
  "items.6b_right_leg": {
    "domain": "Pierna derecha",
    "examination": "En decúbito supino elevar a 30° y observar 5 s.",
    "anchors": {
      "0": "Mantiene 5 s",
      "1": "Desciende sin tocar la cama",
      "2": "Llega a la cama en 5 s con algún esfuerzo antigravitatorio",
      "3": "Cae de inmediato sin vencer la gravedad",
      "4": "Sin movimiento"
    },
    "caveat": "Una pierna cada vez, comenzar por la no parética. Pueden usarse gestos, sin estímulos dolorosos.",
    "untestable": "Sólo amputación o fusión articular de la cadera. Explicar la causa.",
    "page": 6
  },
  "items.7_limb_ataxia": {
    "domain": "Coordinación de extremidades",
    "examination": "Explorar dedo–nariz–dedo y talón–espinilla de ambos lados, con ojos abiertos. Valorar sólo incoordinación desproporcionada a la debilidad.",
    "anchors": {
      "0": "Ausente",
      "1": "Una extremidad",
      "2": "Dos extremidades"
    },
    "caveat": "No atribuir ataxia a parálisis o incomprensión. Usar el campo visual conservado. En ceguera, pedir que toque su nariz desde el brazo extendido.",
    "untestable": "Sólo amputación o fusión articular. Explicar la causa.",
    "page": 6
  },
  "items.8_sensory": {
    "domain": "Sensibilidad atribuible al ictus",
    "examination": "Comparar respuesta al pinchazo en cara, brazos, piernas y tronco según necesidad. Observar mueca o retirada si la comunicación es limitada.",
    "anchors": {
      "0": "Conservada",
      "1": "Disminuida, pero percibe el contacto",
      "2": "Pérdida grave o total demostrada"
    },
    "caveat": "Comparar brazos, no sólo manos. El protocolo asigna 2 en coma (1a=3), pérdida bilateral por ictus de tronco o tetraplejía sin respuesta. No autocompletar.",
    "untestable": null,
    "page": 7
  },
  "items.9_best_language": {
    "domain": "Comprensión y expresión del lenguaje",
    "examination": "Incorporar la comprensión previa y pedir descripción de la escena, denominación y lectura con el material oficial de las páginas 10–12.",
    "anchors": {
      "0": "Sin afasia",
      "1": "Afasia leve o moderada, permite reconocer el contenido",
      "2": "Afasia grave, expresión fragmentaria que exige inferencias",
      "3": "Mutismo o afasia global sin comunicación útil"
    },
    "caveat": "Con déficit visual, usar identificación táctil y producción/repetición oral. Si está intubado, solicitar escritura. En coma (1a=3) corresponde 3. No improvisar láminas ni frases. En estupor o colaboración limitada, reservar 3 para mutismo sin cumplimiento de órdenes simples.",
    "untestable": null,
    "page": 7,
    "materialsPage": 10
  },
  "items.10_dysarthria": {
    "domain": "Articulación del habla",
    "examination": "Utilizar lectura o repetición de la lista oficial de la página 13. Si hay afasia grave, valorar la articulación espontánea.",
    "anchors": {
      "0": "Normal",
      "1": "Pronunciación alterada pero comprensible",
      "2": "Ininteligible más allá de la afasia, mutismo o anartria"
    },
    "caveat": "Distinguir articulación y lenguaje. No revelar el objetivo específico de la prueba.",
    "untestable": "Sólo intubación u otra barrera física para emitir habla. Explicar la causa.",
    "page": 8,
    "materialsPage": 13
  },
  "items.11_extinction_inattention": {
    "domain": "Atención a ambos lados",
    "examination": "Integrar lo observado y comparar estimulación individual y bilateral simultánea, visual y táctil. Considerar también otras modalidades y reconocimiento corporal.",
    "anchors": {
      "0": "Sin anomalía",
      "1": "Inatención o extinción en una modalidad",
      "2": "Inatención profunda o extinción en varias modalidades"
    },
    "caveat": "No puntuar por afasia si atiende a ambos lados. Si la visión impide la doble estimulación visual y la sensibilidad táctil bilateral es normal, 0. Nunca UN.",
    "untestable": null,
    "page": 8
  }
};

export function nihssHelpFor(scoreId: string, fieldKey: string): NihssItemHelp | undefined {
  return scoreId === 'nihss' && Object.hasOwn(itemHelp, fieldKey) ? itemHelp[fieldKey] : undefined;
}

export function nihssOptionDescription(help: NihssItemHelp, value: string | number | boolean): string | undefined {
  if (value === 'UN') {
    return help.untestable
      ? 'UN · No evaluable según el instrumento (sin total)'
      : 'UN · Abstención técnica (sin total)';
  }
  const anchor = typeof value === 'number' ? help.anchors[String(value)] : undefined;
  return anchor ? `${value} · ${anchor}` : undefined;
}
