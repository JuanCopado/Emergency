# Interfaz multilingüe global

Estado: CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE. Idioma y país son independientes (el idioma nunca fija país, guía ni protocolo).

## Idiomas
- Mantenidos (revisión clínica existente, `scope: full`): es, en, pt, zh.
- Añadidos (`scope: ui_subset`, `review: machine_draft_unreviewed`): fr, de, it, ru, ja, ko, hi, tr, id, ar.

## Qué se traduce y qué no
- Traducido en los idiomas añadidos: solo el cromo de la interfaz (75 claves de `locales/ui-subset-keys.json` (formas plurales por idioma incluidas): navegación, accesibilidad, tema, búsqueda, ajustes, portada, listado de fármacos (solo etiquetas), contexto de referencia, aviso de estado). Es traducción automática, sin revisión clínica ni lingüística.
- No traducido (cae al maestro inglés revisado por `fallbackLng: en`): dosis, calculadoras, escalas, procedimientos, alertas, contenido clínico, avisos de seguridad, notas clínicas, informes de alta, PDF, DOCX e impresión. Motivo: la regla del proyecto prohíbe activar traducciones clínicas no revisadas; el núcleo clínico y farmacológico es único y no se duplica.
- Dictado por voz: solo para es, pt, en, zh (léxico FAST revisado). Para el resto `dictateOnce` devuelve `language` y no transcribe. FAST por texto acepta la terminología ya soportada; no hay sinónimos nuevos sin revisión.
- Números clínicos: siempre dígitos latinos (`numberingSystem: latn`), también en árabe e hindi.
- Un aviso visible (`LanguageStatusNotice`) indica en el idioma elegido que la interfaz es borrador y que el contenido clínico sigue en inglés.

## Árabe / RTL
`<html dir>` y `lang` se fijan desde el registro; clases Tailwind físicas migradas a lógicas (`ms-/me-/ps-/pe-/start-/end-/text-start`); párrafos con `unicode-bidi: plaintext`; números, unidades y código aislados LTR. Fuentes: pilas de sistema por escritura (sin descargas, PWA offline).

## Añadir un idioma (sin tocar código)
1. `app/src/i18n/locales/<código>.json` con las claves de `ui-subset-keys.json` (y opcionalmente `<código>.clinical.json` cuando exista revisión).
2. Una entrada en `locales/languages.json` (`code,label,htmlLang,intl,dir,scope,review`).
3. Una entrada en `locales/negation-lexicon.json` (patrones de negación; `<`/`>` = límites Unicode).
4. `npm test`: `locale-quality.test.ts` comprueba claves completas, variables `{{x}}`, cifras, dígitos latinos, unidades, negaciones, no copiar el inglés.

## Pendiente (requiere revisión humana; no activado)
- Revisión terminológica médica (Gemini) y revisión lingüística por hablante clínico de cada idioma añadido; hasta entonces `machine_draft_unreviewed`.
- Pruebas multilingües ampliadas (OpenCode): navegador real con RTL, impresión y PDF/DOCX en idiomas añadidos.
- Backend de notas/alta (`clinical_note_*`) solo emite es/pt/en/zh; el resto usa inglés.
- Verificación visual de fuentes en dispositivos reales.

## Incorporar traducciones clínicas (Gemini u otra fuente)
1. Depositar `app/src/i18n/locales/<código>.clinical.json` (mismas claves que `en.clinical.json`). Mientras `languages.json` diga `machine_draft_unreviewed`, el fichero **no se carga** (`clinicalResourceAllowed`).
2. Comprobar con las pruebas de calidad (claves, variables, cifras, unidades, negaciones) y registrar la procedencia y la revisión humana independiente.
3. Solo entonces cambiar `review` a `clinically_reviewed`: se activan los recursos clínicos de ese idioma y desaparece el aviso de borrador. Dosis, calculadoras y alertas siguen el mismo requisito por componente.
