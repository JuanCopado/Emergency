# Urapidil en emergencia hipertensiva y disección aórtica. Evidencia para decidir

**CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.** 26/12/2026. URA-01 a URA-05 aceptadas por el propietario. Las dos v5 están aceptadas como referencia desde el 27/12/2026, sin activar.

- Perfil: `tx-hypertensive-emergency-and-aortic-dissection-adult` v4 (Gemini), candidato vigente al hacer la propuesta y sin activar. URA-05 añade `tx-ich-and-sah-adult` v4.
- Alcance: solo el urapidil en España. Ninguna dosis cambia; este perfil no da ninguna de urapidil.

## Hallazgos

| Producto (urapidil 5 mg/mL, España) | Estado en CIMA, 26/12/2026 | Ficha |
|---|---|---|
| Elgadil, CIMA 60241 | **Revocado el 14/01/2025**, no comercializado | 10/2019 |
| Urapidil Accord, CIMA 76741 | Autorizado, comercializado, sin problema de suministro | 03/2020 |
| Urapidil Kalceks, CIMA 85873 | Autorizado, comercializado, sin problema de suministro | 04/2022 |

1. **Elgadil** aparece en cinco lugares de la v4: declaración de revisión, fuentes, pauta del vasodilatador en disección aórtica, productos de España y guarda de Portugal.
2. **Urapidil Kalceks no figura en el perfil.** Claude Code tampoco lo detectó al preparar HSA-15, que dejaba «solo Urapidil Accord». Quitar Elgadil era correcto, pero la lista quedó incompleta.
3. **Falta una contraindicación.** Las dos fichas vigentes (4.3) excluyen la **estenosis del istmo de la aorta** y el shunt arteriovenoso, salvo el de diálisis hemodinámicamente inactivo. El perfil propone urapidil en la disección aórtica y no lo dice. El de HIC y HSA (v4) tampoco.

## Qué dicen las fichas vigentes

| Sección | Accord (76741) | Kalceks (85873) |
|---|---|---|
| 4.3 | Hipersensibilidad; estenosis del istmo de la aorta o shunt arteriovenoso | Lo mismo, y lactancia |
| 4.4, fallo cardiaco | Cuidado especial si lo causa una obstrucción mecánica (estenosis aórtica o mitral), embolia pulmonar o enfermedad pericárdica | Igual |
| 4.4, otros | Disfunción hepática, renal moderada a grave, edad avanzada, cimetidina | Igual |
| 4.4, antihipertensivo previo | Esperar a que haga efecto y reducir la dosis de urapidil | Igual |
| 4.4, descenso rápido | Bradicardia o paro cardiaco | Igual |
| 4.5 | Efecto aumentado con otros antihipertensivos, hipovolemia y alcohol; no se recomienda con IECA | Igual |
| Propilenglicol y duración | 1000 mg por ampolla de 10 mL; máximo 7 días | Igual |

**Inferencias de Claude Code:**
- «Estenosis del istmo de la aorta» equivale a coartación de aorta.
- La ficha **no** contraindica el urapidil en la disección aórtica. No se retira de esa pauta.
- El taponamiento cardiaco entra en el grupo de enfermedad pericárdica de 4.4; la ficha no lo nombra.
- La espera tras un antihipertensivo previo encaja con el orden del perfil: primero betabloqueante, después vasodilatador.

## Decisiones presentadas

### URA-01 · Quitar Elgadil
Retirar Elgadil (CIMA 60241) de los cinco lugares y dejar una nota de producto revocado, como en el perfil de HIC y HSA. **Recomendación: SÍ.**

### URA-02 · Añadir Urapidil Kalceks
Citar como productos españoles **Urapidil Accord (CIMA 76741) y Urapidil Kalceks (CIMA 85873)**, 5 mg/mL, 1000 mg de propilenglicol por 10 mL y máximo 7 días. **Recomendación: SÍ.**

### URA-03 · Añadir la contraindicación y las precauciones
Junto a la pauta de urapidil:

> **Urapidil, España (CIMA 76741 y 85873):** contraindicado con estenosis del istmo de la aorta (coartación) o shunt arteriovenoso, salvo el de diálisis hemodinámicamente inactivo. Especial cuidado si hay fallo cardiaco por estenosis aórtica o mitral, embolia pulmonar o enfermedad pericárdica, y en disfunción hepática o renal moderada a grave y edad avanzada. Si ya ha recibido otro antihipertensivo, esperar a que haga efecto y reducir la dosis de urapidil. Un descenso demasiado rápido puede causar bradicardia o paro cardiaco. No se recomienda con IECA. Lactancia: contraindicado en la ficha de Kalceks.

Con dos casos de prueba: coartación (contraindicación) y betabloqueante previo (esperar y reducir la dosis, sin cifra, porque la ficha no la da). **Recomendación: SÍ. Es el cambio con más peso clínico.**

### URA-04 · Preparar la v5, sin activar
Crear una v5 de Claude Code con URA-01 a URA-03, conservar la v4 de Gemini intacta y abrir una PR en borrador. La v5 se presentaría después para aceptarla como referencia. **Recomendación: SÍ.**

### URA-05 · Perfil de HIC y HSA
Llevar URA-02 y URA-03 al perfil de HIC y HSA en una v5, dentro de la misma PR. La v4, aceptada el mismo día, se conservaría. **Recomendación: SÍ**, porque la contraindicación vale para todo uso del urapidil en España.

## Archivos de Gemini

`MASTER_NATIONAL_ADAPTERS_REGISTRY_51_PROFILES_20261130_v1.json` y `reusable_national_adapters_p1_batch3_v1.json` citan Elgadil una vez cada uno. Son entregas de Gemini: no se editan. Devolver la corrección a Gemini por Drive necesita un permiso aparte.

## Otros datos vistos en CIMA, fuera de este alcance

- **Brevibloc (esmolol, CIMA 72349)**, betabloqueante citado en el perfil: problema de suministro activo desde el 11/03/2026, con fin previsto el 31/12/2026; «se puede solicitar como medicamento extranjero». Brevibloc 10 mg/mL solución para perfusión (CIMA 72608) consta comercializado y sin problema de suministro. El perfil no lo cita.
- **Cleviprex (CIMA 76595):** solo consta comercializado el vial de 50 mL, no el de 100 mL. El perfil cita los dos.

Sin cambios: el suministro varía y conviene comprobarlo con farmacia.

## Límites

- Un solo lector (Claude Code).
- El esquema de dosis de Accord está en la ficha como imagen y no se ha leído. El perfil no da dosis de urapidil ni de nicardipino; completarlo sería un trabajo aparte.
- No se ha releído la guía ESC 2024 ni el resto del perfil.
- Portugal: urapidil sin comprobar; sigue como no evaluable.

## Fuentes

AEMPS CIMA, consultadas el 26/12/2026: ficha técnica y estado de [60241](https://cima.aemps.es/cima/dochtml/ft/60241/FT_60241.html), [76741](https://cima.aemps.es/cima/dochtml/ft/76741/FT_76741.html) y [85873](https://cima.aemps.es/cima/dochtml/ft/85873/FT_85873.html); estado y suministro de 72349, 72608 y 76595.

## Decisión del propietario

Pregunta literal: «¿SÍ a URA-01 a URA-05 y preparo las dos v5 sin activar, en una PR en borrador?». Respuesta literal del Dr. Juan Copado Ceballos, 26/12/2026: «Si». No autoriza la fusión ni el uso asistencial.

Pregunta literal posterior: «¿Aceptas las dos v5 como referencia, sin activarlas?». Respuesta literal, 27/12/2026: «Acepto las dos v5». Antes de esa pregunta se le enumeraron los añadidos de Claude Code, salvo los casos de prueba del perfil de HIC y HSA, que solo constaban en la PR y en esta acta.

| ID | Aplicado en |
|---|---|
| URA-01 | v5 de emergencia hipertensiva y disección: Elgadil retirado de los cinco lugares, con nota de producto revocado |
| URA-02 | Las dos v5: Urapidil Accord y Urapidil Kalceks como productos españoles |
| URA-03 | Las dos v5: el texto aceptado va junto a cada pauta que nombra urapidil, dos en cada perfil |
| URA-04 | `profile_admission_ready_tx_hypertensive_emergency_and_aortic_dissection_adult_v5_claude.json` |
| URA-05 | `profile_admission_ready_tx_ich_and_sah_adult_v5_claude.json` |

**Añadidos de Claude Code, no descritos en la propuesta:**
- Un dato de entrada en cada perfil: coartación, shunt arteriovenoso y antihipertensivo previo. Sin él, la contraindicación no se podría comprobar.
- Los dos casos de prueba, también en el perfil de HIC y HSA.
- Los números CIMA 76741 y 85873 en la guarda que impide usar fichas españolas en Portugal.
- En la pauta de HIC, «texto de v1, sin cambios» pasa a «dosis de v1, sin cambios».

Registro: `claude-profile-revisions-20261226-urapidil.json`. Las dos v5 son los candidatos vigentes; las dos v4 se conservan sin cambios.

## Qué sigue abierto

- Elgadil en los dos archivos de Gemini.
- Un segundo lector que no sea Claude Code.
