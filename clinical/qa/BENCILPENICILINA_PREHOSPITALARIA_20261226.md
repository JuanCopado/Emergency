# Bencilpenicilina antes del hospital en enfermedad meningocócica pediátrica · 26/12/2026

**CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.** Borrador. No es validación clínica.

## Encargo

El propietario respondió «Si» el 26/12/2026 (Bogotá) a esta pregunta:

> ¿Quieres que busque en fuentes oficiales la dosis de bencilpenicilina de 3 meses a 5 años y te la proponga en un PR nuevo en borrador, sin fusionar?

Reserva: #209/8105484758. No autoriza fusionar ni aprueba la dosis. La aceptación consta en «Respuesta».

## Resultado

- **La dosis que faltaba es la de antes del hospital.** NICE NG240 (2024) reserva la bencilpenicilina para ese momento, como alternativa a la ceftriaxona y sin retrasar el traslado. En el hospital indica ceftriaxona IV.
- **Dosis única, IV o IM:** 300 mg por debajo de 1 año; 600 mg de 1 a 9 años. UKHSA y dos fichas técnicas británicas imprimen las mismas cifras.
- **NICE NG143 (2019)**, base del módulo de fiebre, todavía nombra la bencilpenicilina junto a las cefalosporinas. NG240 es posterior.

## Fuentes leídas el 26/12/2026 (UTC)

| Fuente | Versión | Parte citada | SHA-256 |
|---|---|---|---|
| UKHSA, guía de salud pública de la enfermedad meningocócica | Noviembre de 2026 | Página 13 | `75d67f2e6a7868c5b46b3c2c161fbb76dd7ca4c3080d4df0cb53d78dc5a152e8` |
| NICE NG240, recomendaciones | 19/03/2024 | 1.2.1–1.2.6 y 1.7.1–1.7.3 | `a5e85354adf9f146e2d72dcfecf2591ba4472d00ab2f414041def2cf6e2c3c1a` |
| NICE NG240, justificación | 19/03/2024 | Antibióticos antes del hospital y en el hospital | `6a060ad83f53a365f39baf0e24f8eb90e7bc296462d7342c387bf1f7171202ef` |
| Ficha técnica británica Genus, 600 mg | 21/04/2026 | 4.2–4.4 y 6.3 | `0eb904b5927acc74976c47028355c0144d6f702f852a1255bbb51acfaea3de2f` |
| Ficha técnica británica Bowmed, 600 mg | 24/03/2026 | 4.2, 4.3 y 6.6 | `e83dc35561322b51a1fecfd5a887995ae42b9449544e21615a7b78cfdea9423e` |
| Ficha técnica española Penilevel (AEMPS) | Junio de 2025 | 2, 4.2–4.4 | `9097ebf00a984b04ecd43d0a371b15389ff139a630459e07d27f71181f83ab18` |

**No leídas:**

- **BNFc:** solo se sirve dentro del Reino Unido. UKHSA declara que toma de ahí las dosis.
- **Ficha portuguesa (INFARMED):** no localizada. **Desconocido** qué presentación hay en cada centro.
- **DGS 014/2018:** la web rechaza el acceso automático. El repositorio ya la recoge en `references/portugal-context.md`: cefalosporina de 3.ª generación, 100 mg/kg por dosis, sin bencilpenicilina.

## Líneas

| Línea | Módulo | Contenido |
|---|---|---|
| 3O-CN20 | `pediatric-cns-infection` | Dosis única antes del hospital: ceftriaxona o bencilpenicilina |
| 3O-CN21 | `pediatric-cns-infection` | Cuándo darla y qué usar en el hospital |
| 3O-CN22 | `pediatric-cns-infection` | Unidades, preparación y contraindicaciones |
| 3O-FC04 y 3O-FC06 | `pediatric-fever-3-months-5-years` | Solo el aviso final: remite a las líneas anteriores |

No cambia ninguna dosis previa. La pauta del RCH de 0 a 2 meses (3O-CN05) queda igual.

## Riesgos que el texto advierte

- **Miligramos y unidades:** 600 mg equivalen a 1 000 000 UI. El vial español de «600.000 UI» contiene 360 mg: tomarlo por 600 mg da un 40 % menos de dosis.
- **Penicilinas de depósito:** la benzatina y la procaína no sirven para esta dosis y nunca se dan por vía IV.
- **Lactantes:** la vía IM puede causar reacciones locales graves; se prefiere la IV.

Aritmética: 300 mg ÷ 600 mg × 1 000 000 UI = 500 000 UI. 600 mg ÷ (4 + 0,4) mL = 136 mg/mL. 300 mg ÷ 136,4 mg/mL = 2,2 mL.

## Pautas hospitalarias de bencilpenicilina, fuera del texto

| Fuente | Dosis diaria impresa en niños | Máximo diario |
|---|---|---|
| Genus y Bowmed, enfermedad meningocócica, de 1 mes a 12 años | 180–300 mg/kg en 4–6 dosis | 12 g |
| Sandoz (27/11/2026), meningitis | Sin dosis propia | 7,2 g |
| Penilevel, meningitis bacteriana, hasta 12 años | 150 000–400 000 UI/kg (90–240 mg/kg) en dosis cada 4–6 h | 24 millones de UI (14,4 g) |
| Pfizerpen (EE. UU., 06/11/2026), meningitis por cepas sensibles | 250 000 UI/kg (150 mg/kg) en dosis cada 4 h | 12–20 millones de UI |

Los máximos no coinciden y NICE indica ceftriaxona, que el módulo ya tiene con dosis. **Recomendación:** no añadir ninguna de estas pautas.

## Preguntas al propietario

- **BPEN-01:** ¿aceptas 3O-CN20 a 3O-CN22 como referencia, con la dosis única de bencilpenicilina de 300 mg por debajo de 1 año y 600 mg de 1 a 9 años, antes del hospital? (SÍ/NO)
- **BPEN-02:** ¿aceptas dejar fuera la pauta hospitalaria de bencilpenicilina y mantener la ceftriaxona? (SÍ/NO)

La fusión se pregunta aparte.

## Respuesta

El propietario respondió «sí, acepto BPEN-01 y BPEN-02» el 26/12/2026 (Bogotá), sobre la versión `b85c89ef` del PR 431; registrado en #209/8105823221:

- **BPEN-01, aceptada:** 3O-CN20 a 3O-CN22 como referencia, con la dosis única antes del hospital.
- **BPEN-02, aceptada:** sin pauta hospitalaria de bencilpenicilina; se mantiene la ceftriaxona.

El texto de las líneas no ha cambiado desde esa versión. No autoriza fusionar el PR. No es validación clínica ni autorización asistencial.

## Auditoría

Lectura a ciegas frase por frase contra las fuentes, con agentes independientes.

- **Copia de control:** 8 errores plantados, 8 detectados.
- **Primera lectura del texto real:** ninguna cifra, edad, vía ni volumen equivocado. 4 hallazgos mayores, todos omisiones, y 13 menores. Mayores: 3O-CN20 no decía que no se retrase el traslado ni la alergia grave; la observación de 30 minutos podía leerse como esperar antes de salir; 3O-FC04 no decía que en el hospital toca ceftriaxona; en un lactante sin vía venosa faltaba permitir la IM. Aplicados.
- **Segunda lectura del texto corregido:** ningún hallazgo crítico ni mayor; 6 menores, aplicados. Esos últimos retoques no han tenido una tercera lectura.

**Desconocido:** el intervalo entre una ceftriaxona dada antes del hospital y la primera dosis hospitalaria. Ninguna fuente leída lo imprime; la línea lo declara.
