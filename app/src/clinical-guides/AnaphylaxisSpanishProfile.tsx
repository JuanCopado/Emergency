import type { ReactNode } from 'react';
import refs from './evidenceLinks.json';

/**
 * AN-01 a AN-12 · perfil español de producto de la anafilaxia, dentro del flujo
 * siempre visible y sin formulario. Registro y fichas de la AEMPS leídos el
 * 28/12/2026 por un solo lector. No cambia ninguna dosis del canon: muestra lo
 * impreso junto a la pauta de la guía y conserva las discrepancias.
 */
const link = (key: string, name: string) => {
  const row = (refs as Record<string, string[][]>)['anaphylaxis']!.find((item) => item[0] === key);
  return row ? <a key={key} className="underline" target="_blank" rel="noreferrer" href={row[1]}>{name} ↗</a> : null;
};

export function spanishAnaphylaxisProfile(t: (es: string, pt: string) => string, lang: string): ReactNode {
  if (!['es', 'pt'].includes(lang)) return null;
  return <>
    <h2 data-an-step="spanish-products">{t('Perfil español de producto · referencia, no sustituye la pauta de arriba', 'Perfil espanhol de produto · referência, não substitui a pauta acima')}</h2>
    <div className="flow-node" data-an-limits>
      {t('Registro y fichas técnicas de la AEMPS leídos el 28/12/2026, un solo lector. Solo perfil español: no se extrapola a Portugal, cuyo perfil (INFARMED) está pendiente. Ninguna dosis del canon cambia.', 'Registo e resumos das características do medicamento da AEMPS lidos a 28/12/2026, um único leitor. Apenas perfil espanhol: não se extrapola para Portugal, cujo perfil (INFARMED) está pendente. Nenhuma dose do cânone muda.')}
    </div>

    <div className="flow-node" data-an-step="ampoule">
      <h3>{t('Ampolla de adrenalina 1 mg/ml', 'Ampola de adrenalina 1 mg/ml')}</h3>
      <p>{t('La ficha española sí recoge el tratamiento de emergencia del shock anafiláctico, en adultos y en niños, que es lo que supone el algoritmo.', 'O resumo espanhol inclui o tratamento de emergência do choque anafilático, em adultos e em crianças, que é o que o algoritmo pressupõe.')}</p>
      <p data-an-discrepancy="adult-dose">{t('Su dosis adulta impresa es de 0,3 a 0,5 mg (0,3 a 0,5 ml) por vía IM o subcutánea, y hasta 1 mg en casos graves; dice que la vía IM es más rápida y efectiva. El canon fija 500 microgramos IM: la ficha admite empezar por 300 y ofrece además la vía subcutánea, que el canon no usa. Ambas constan como están impresas, sin elegir entre ellas.', 'A sua dose adulta impressa é de 0,3 a 0,5 mg (0,3 a 0,5 ml) por via IM ou subcutânea, e até 1 mg em casos graves; refere que a via IM é mais rápida e eficaz. O cânone fixa 500 microgramas IM: o resumo admite começar por 300 e oferece ainda a via subcutânea, que o cânone não usa. Ambas constam como estão impressas, sem escolher entre elas.')}</p>
      <p data-an-discrepancy="repeat-interval">{t('La ficha repite a los 15 a 20 minutos y después cada 4 horas. El canon repite a los 5 minutos si persiste el compromiso ABC. Prevalece la reevaluación a 5 minutos de la guía: nada de aquí autoriza esperar más en la cabecera.', 'O resumo repete aos 15 a 20 minutos e depois a cada 4 horas. O cânone repete aos 5 minutos se persistir o compromisso ABC. Prevalece a reavaliação aos 5 minutos da guia: nada aqui autoriza esperar mais à cabeceira.')}</p>
      <p data-an-discrepancy="paediatric-banding">{t('Su pediatría va por peso: 0,01 mg/kg IM o subcutánea, con un máximo de 0,5 mg. El canon usa bandas por edad, de modo que un niño de 8 años y 25 kg sale a 300 microgramos por banda de edad y a 250 microgramos por los 0,01 mg/kg de la ficha. Se muestran las dos lecturas.', 'A sua pediatria vai por peso: 0,01 mg/kg IM ou subcutânea, com um máximo de 0,5 mg. O cânone usa faixas por idade, pelo que uma criança de 8 anos e 25 kg fica em 300 microgramas por faixa etária e em 250 microgramas pelos 0,01 mg/kg do resumo. Mostram-se as duas leituras.')}</p>
      <p data-an-warning="hypokalaemia-interaction">{t('Su sección 4.4 imprime un efecto hipopotasémico potenciado por corticoides, diuréticos, aminofilina y teofilina, y advierte de que la hipopotasemia aumenta la susceptibilidad a las arritmias por digoxina. Tenerlo presente cuando se repite adrenalina junto a corticoide y salbutamol.', 'A sua secção 4.4 imprime um efeito hipocalémico potenciado por corticoides, diuréticos, aminofilina e teofilina, e avisa que a hipocaliemia aumenta a suscetibilidade às arritmias por digoxina. Ter isto presente quando se repete adrenalina com corticoide e salbutamol.')}</p>
      <p className="flex flex-wrap gap-2">{link('0875d9650dc393', 'CIMA 68552')}</p>
    </div>

    <div className="flow-node warn" data-an-step="autoinjectors">
      <h3>{t('Autoinyectores comercializados en España', 'Autoinjetores comercializados em Espanha')}</h3>
      <p>{t('Se dosifican por peso: 300 microgramos por encima de 30 kg, 150 microgramos entre 15 y 30 kg, valoración individual por debajo de 15 kg y, en Altellus, sin recomendación por debajo de 7,5 kg salvo amenaza vital y bajo supervisión médica. Jext hace la misma excepción por debajo de 15 kg.', 'São doseados por peso: 300 microgramas acima de 30 kg, 150 microgramas entre 15 e 30 kg, avaliação individual abaixo de 15 kg e, no Altellus, sem recomendação abaixo de 7,5 kg salvo ameaça de vida e sob supervisão médica. O Jext faz a mesma exceção abaixo de 15 kg.')}</p>
      <p data-an-gap="infant-device">{t('Altellus imprime que con el autoinyector no se puede administrar una dosis menor de 150 microgramos y remite a otras formas inyectables de adrenalina en niños pequeños: esa es la vía de la ampolla del lactante que figura más arriba. Ningún dispositivo cubre al menor de 6 meses.', 'O Altellus imprime que com o autoinjetor não é possível administrar uma dose inferior a 150 microgramas e remete para outras formas injetáveis de adrenalina em crianças pequenas: essa é a via da ampola do lactente indicada acima. Nenhum dispositivo cobre o menor de 6 meses.')}</p>
      <p data-an-discrepancy="adult-strength">{t('La dosis adulta del autoinyector es de 300 microgramos, no de 500. El único dispositivo de 500 microgramos, Emerade, está autorizado pero no comercializado en España, igual que Emerade 150 y 300 y Altellus Neo, así que el más alto que puede recibir un paciente español es de 300 microgramos. Es un dato de suministro, no una razón contra los 500 microgramos IM de la guía.', 'A dose adulta do autoinjetor é de 300 microgramas, não de 500. O único dispositivo de 500 microgramas, Emerade, está autorizado mas não comercializado em Espanha, tal como o Emerade 150 e 300 e o Altellus Neo, pelo que o mais alto que um doente espanhol pode receber é de 300 microgramas. É um dado de fornecimento, não uma razão contra os 500 microgramas IM da guia.')}</p>
      <p>{t('Las dos marcas imprimen una segunda inyección entre 5 y 15 minutos después de la primera y recomiendan prescribir dos dispositivos y llevarlos siempre encima, que es lo que pide el alta de NICE.', 'As duas marcas imprimem uma segunda injeção entre 5 e 15 minutos após a primeira e recomendam prescrever dois dispositivos e trazê-los sempre consigo, que é o que a alta da NICE exige.')}</p>
      <p className="flex flex-wrap gap-2">{link('42b40e6670e6ae', 'CIMA 67263')}{link('654a5ce30aa1e3', 'CIMA 67264')}{link('3d0ed44707cb6d', 'CIMA 73186')}{link('c7cb1d5260572b', 'CIMA 73187')}{link('836be14bf42591', 'CIMA 80149')}</p>
    </div>

    <div className="flow-node" data-an-step="adjuncts">
      <h3>{t('Antihistamínico, corticoide y glucagón', 'Anti-histamínico, corticoide e glucagom')}</h3>
      <p>{t('La dexclorfeniramina inyectable está indicada en las reacciones anafilácticas junto con la adrenalina y después de controlar las manifestaciones agudas, a 5 mg por vía IV o IM profunda, con un máximo de 20 mg al día. No imprime pauta pediátrica inyectable y avisa de que puede causar excitación en niños.', 'A dexclorfeniramina injetável está indicada nas reações anafiláticas em conjunto com a adrenalina e depois de controladas as manifestações agudas, a 5 mg por via IV ou IM profunda, com um máximo de 20 mg por dia. Não imprime pauta pediátrica injetável e avisa que pode causar excitação em crianças.')}</p>
      <p data-an-discrepancy="corticosteroid-indication">{t('La hidrocortisona española sí imprime el shock anafiláctico y las reacciones de hipersensibilidad con peligro vital, nombrando el angioedema y el edema de laringe, mientras la guía no recomienda los corticoides de rutina. Su propia ficha dice que el efecto clínico aparece a las 2 a 4 horas, que es la razón por la que no puede tratar el compromiso ABC. Ambas constan; ninguna retrasa la adrenalina, la perfusión ni los fluidos.', 'A hidrocortisona espanhola imprime o choque anafilático e as reações de hipersensibilidade com perigo de vida, nomeando o angioedema e o edema da laringe, enquanto a guia não recomenda corticoides por rotina. O próprio resumo diz que o efeito clínico aparece às 2 a 4 horas, que é a razão pela qual não pode tratar o compromisso ABC. Ambas constam; nenhuma atrasa a adrenalina, a perfusão nem os fluidos.')}</p>
      <p data-an-gap="glucagon-unlicensed">{t('El glucagón no imprime ninguna indicación de anafilaxia: solo la hipoglucemia grave y el uso diagnóstico. Su empleo experto en la refractaria del paciente betabloqueado queda fuera de ficha en España y aquí no se añade ninguna pauta.', 'O glucagom não imprime qualquer indicação de anafilaxia: apenas a hipoglicemia grave e o uso diagnóstico. O seu emprego especializado na refratária do doente sob betabloqueante fica fora do resumo em Espanha e aqui não se acrescenta qualquer pauta.')}</p>
      <p className="flex flex-wrap gap-2">{link('b3cb7173aeeb32', 'CIMA 40135')}{link('6e88cd29339d92', 'CIMA 52105')}{link('1cc73c89489ed5', 'CIMA 59327')}</p>
    </div>
  </>;
}
