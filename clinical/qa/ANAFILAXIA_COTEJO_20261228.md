# Anafilaxia · cotejo del perfil español de producto (AN-01 a AN-14)

Fecha de lectura: 28/12/2026 · Fuente: registro de la AEMPS y fichas técnicas publicadas en CIMA · Un solo lector · Perfil español únicamente, sin extrapolar a Portugal (INFARMED pendiente) · Estado: CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false

## Punto de partida

La sección `anaphylaxis` de `clinical/modules/infection-respiratory.md` ya contenía, antes de este cotejo, la forma refractaria con la infusión IV aceptada el 13/11/2026 y el inicio revisado del 16/11/2026, las bandas pediátricas por edad del RCUK 2021, la vía IM revisada del lactante menor de 6 meses y la observación de NICE NG258. En la app, el flujo de anafilaxia (`ClinicalFlow.tsx`) ya era secuenciado y siempre visible en español y portugués, con rama adulta, pediátrica, de lactante, reevaluación a los 5 minutos, refractaria y alta.

Dos carencias verificadas: la sección **no tenía ninguna nota de producto español** (cero apariciones de CIMA, AEMPS o número de registro antes de este cambio), y en el flujo la rama refractaria y la de observación estaban dentro de elementos `<details>`, es decir, plegadas tras un clic, lo que contradice la exigencia del contrato global de mostrar el algoritmo y todas las opciones verificadas sin interacción previa.

Lo que el inventario de planes llamaba «falta la forma refractaria y pediatría» corresponde al **plan individual** `anafilaxia-adulto` (`app/src/treatment-plans/verifiedFrequentPlan.ts`), que cubre la adrenalina IM y el cristaloide del adulto y bloquea de forma focal al llegar a dos dosis. Ese bloqueo es compatible con el contrato, que separa la guía siempre visible de la propuesta individual con bloqueos focales; este cotejo no construye la propuesta refractaria ni la pediátrica.

## Fármacos leídos

| Fármaco | Nº de registro | Comercializado | Dato recogido |
| --- | --- | --- | --- |
| Adrenalina B. Braun 1 mg/ml | 68552 | Sí | Indicación de shock anafiláctico; 0,3-0,5 mg IM o subcutánea, hasta 1 mg; repetición a 15-20 min y luego cada 4 h; pediatría 0,01 mg/kg hasta 0,5 mg; efecto hipopotasémico |
| Altellus 150 µg niños | 67263 | Sí | 150 µg de 15 a 30 kg; valoración individual por debajo de 15 kg; no recomendado por debajo de 7,5 kg salvo amenaza vital; no administra menos de 150 µg |
| Altellus 300 µg adultos | 67264 | Sí | 300 µg IM en adulto y por encima de 30 kg; segunda inyección a los 5-15 min; dos dispositivos siempre encima |
| Jext 150 µg | 73186 | Sí | 150 µg de 15 a 30 kg; por debajo de 15 kg solo ante amenaza vital bajo supervisión médica; rango 0,005-0,01 mg/kg |
| Jext 300 µg | 73187 | Sí | Por encima de 30 kg; segunda inyección a los 5-15 min; dos autoinyectores |
| Emerade 500 µg | 80149 | **No** | Autorizado y no comercializado; igual que Emerade 150 y 300 y que Altellus Neo 150/300 (91343, 91344) |
| Polaramine 5 mg/ml | 40135 | Sí | Indicado en reacciones anafilácticas junto con adrenalina y después de controlar las manifestaciones agudas; 5 mg IV o IM profunda, máx. 20 mg/día; sin pauta pediátrica inyectable; puede causar excitación en niños |
| Actocortina 373 mg | 52105 | Sí | Imprime shock anafiláctico y reacciones de hipersensibilidad con peligro vital (angioedema, edema laríngeo); dosis única hasta unos 372,65 mg en 1-10 min, repetible cada 2, 4 o 6 h; efecto clínico en 2-4 h; pediatría «no inferior a 25 mg diarios», regida por gravedad y respuesta, no por edad o peso |
| GlucaGen Hypokit 1 mg | 59327 | Sí | Sin indicación de anafilaxia: hipoglucemia grave y uso diagnóstico |

Las nueve fichas devolvieron HTTP 200 el 28/12/2026.

## Decisiones

- **AN-01.** La ampolla española sí recoge el tratamiento de emergencia del shock anafiláctico, en adultos y en niños, que es lo que el algoritmo presupone. A diferencia de la insulina y el salbutamol del cuadro del potasio, aquí no hay uso fuera de ficha en la primera línea.
- **AN-02.** Dosis adulta impresa de 0,3 a 0,5 mg por vía IM o subcutánea, hasta 1 mg en casos graves, con la nota de que la vía IM es más rápida y efectiva. El canon fija 500 microgramos IM.
- **AN-03.** La ficha repite a los 15-20 minutos y después cada 4 horas; el canon, a los 5 minutos. Prevalece la reevaluación a los 5 minutos de la guía: el perfil de producto no autoriza esperar más.
- **AN-04.** Pediatría de la ampolla por peso, 0,01 mg/kg hasta un máximo de 0,5 mg, frente a las bandas por edad del canon.
- **AN-05.** Autoinyectores por peso, con el suelo impreso de 7,5 kg (Altellus) y de 15 kg (Jext) salvo amenaza vital bajo supervisión médica.
- **AN-06.** Ninguna pluma administra menos de 150 microgramos y la ficha remite a otras formas inyectables en niños pequeños, lo que respalda la vía de la ampolla del lactante que ya estaba en el canon.
- **AN-07.** La dosis adulta de la pluma es de 300 microgramos; el único dispositivo de 500 está autorizado pero no comercializado en España.
- **AN-08.** Segunda inyección del dispositivo a los 5-15 minutos y recomendación impresa de prescribir dos y llevarlos siempre, que coincide con el alta de NICE NG258 ya recogida.
- **AN-09.** El antihistamínico inyectable queda, por su propia ficha, junto a la adrenalina y después de controlar lo agudo.
- **AN-10.** La hidrocortisona española sí imprime la anafilaxia, mientras la guía no recomienda los corticoides de rutina; la propia ficha sitúa su efecto clínico a las 2-4 horas.
- **AN-11.** El glucagón no tiene indicación de anafilaxia en España; no se añade ninguna pauta.
- **AN-12.** La ficha de la adrenalina imprime su efecto hipopotasémico, potenciado por corticoides, diuréticos y aminofilina, con riesgo de arritmia por digoxina.
- **AN-13.** La rama refractaria y la de observación dejan de estar plegadas en el flujo.
- **AN-14.** El perfil español se muestra dentro del flujo, en español y portugués, con las nueve fichas enlazadas; las dos líneas nuevas del canon se declaran como huecos de traducción.

## Discrepancias conservadas

Seis, con las dos lecturas impresas una junto a otra y sin elegir entre ellas: dosis adulta de 300 a 500 microgramos; vía subcutánea ofrecida por la ficha; intervalo de repetición de 5 minutos frente a 15-20; pediatría por peso frente a bandas por edad; pluma de 300 microgramos como única disponible para el adulto; y corticoide indicado en ficha pero desaconsejado de rutina por la guía. Ninguna dosis del canon se cambia.

## Pendiente

Perfil portugués (INFARMED), segundo lector independiente, propuesta individual refractaria y pediátrica con bloqueos focales, traducción de las dos líneas nuevas a los trece idiomas y resolución, por el propietario, de las seis discrepancias.
