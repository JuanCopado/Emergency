# NICE NG143 · fiebre de 3 meses a 5 años · 26/12/2026

**CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.** Borrador. No es validación clínica.

## Decisión

El propietario respondió «Si» el 26/12/2026 (~17:42Z) a esta pregunta:

> ¿Aceptas las líneas de fiebre y de estado epiléptico del PR 421, y que prepare en otro PR en borrador la fiebre sin foco de 3 meses a 5 años con la sospecha de Kawasaki? Puedes responder «sí a todo» o indicar cuáles no.

De ahí sale NICE-PED-04, registrada en #209/8099347788. Autoriza a preparar este borrador. No autoriza fusionar ni aprueba ninguna dosis. La aceptación del módulo consta en «Respuesta».

## Fuente

Página web oficial de recomendaciones, leída entera el 26/12/2026 (UTC). No se han leído el PDF ni las revisiones de evidencia.

| Guía | Versión | Apartados | SHA-256 del HTML |
|---|---|---|---|
| NICE NG143, fiebre en menores de 5 años | 07/11/2019; actualizada el 26/11/2021; cambios menores hasta 11/2025 | 1.1 a 1.7 y tablas 1 a 3 | `996ef2c227e079f0ddd137c1599e41c0473d1003246562291ed96540bc8d676d` |

**Es una guía antigua.** Buena parte de las recomendaciones son de 2007 y 2013. NICE la revisó el 30/04/2025 y decidió no actualizar el apartado de riesgo.

## Módulo nuevo: `pediatric-fever-3-months-5-years`

| Línea | Contenido |
|---|---|
| 3O-FC01 | Primera valoración, constantes, termómetro y clasificación por colores |
| 3O-FC02 | Signos rojos y derivación urgente |
| 3O-FC03 | Signos ámbar |
| 3O-FC04 | Verde, atención fuera de pediatría y red de seguridad |
| 3O-FC05 | Pruebas según el color, por pediatría |
| 3O-FC06 | Tratamiento inmediato: bolo de 10 mL/kg, antibiótico, aciclovir y oxígeno |
| 3O-FC07 | Signos que orientan a una enfermedad concreta |
| 3O-FC08 | Sospecha de enfermedad de Kawasaki |
| 3O-FC09 | Ingreso, alta y consejos para casa |
| 3O-FC10 | Antitérmicos: cuándo y cómo, sin dosis |

- **Estado verde de referencia**, no asistencial, desde la respuesta del propietario. Está fuera del motor diagnóstico de notas: solo se consulta.
- No cambia ninguna frase ni dosis de otro módulo. Por debajo de 3 meses, y hasta los 90 días, sigue mandando `febrile-infant-0-90-days`.
- La app muestra el módulo en inglés, con título, ejes y resumen de decisión en español y portugués.
- La ficha de la app imprimía «Consulta bibliográfica · 03/12/2026» para todos los módulos. En este muestra su fecha real; en los demás no cambia.

## Límites

- **NICE no imprime dosis de antibiótico, aciclovir ni antitérmicos.** Esas líneas no son ejecutables y remiten a los módulos que sí las tienen. La única cantidad por kilo es el bolo de 10 mL/kg.
- **Kawasaki: solo sospecha.** NICE no imprime cuántos signos hacen falta, ni pruebas, ecocardiografía o tratamiento. Los documentos específicos, AHA 2024 (10.1161/CIR.0000000000001295) y Sociedad Canadiense de Pediatría 2026 (10.1093/pch/pxag014), están localizados en PubMed y **no leídos**: el 26/12/2026, `cps.ca` pidió una verificación antirrobots y `ahajournals.org` rechazó la conexión. Hace falta que el propietario aporte los PDF.
- **Bencilpenicilina:** NICE la nombra ante sospecha de enfermedad meningocócica, pero ningún módulo tiene su dosis entre los 3 meses y los 5 años. Sin protocolo local, esa opción no es ejecutable; la cefalosporina sí tiene dosis en `pediatric-cns-infection`.
- **Orina:** NICE remite a NG224 para decidir cuándo pedirla. No leída para este módulo.
- Fuera de alcance: inmunodepresión y neutropenia, que tienen su propio módulo.

## Auditoría

Un agente aparte comparó las diez líneas con el texto de NICE, junto a una copia de control con diez errores puestos a propósito, sin saber cuál era.

- **Copia de control:** diez de diez detectados.
- **Texto real, primera lectura:** ninguna cifra, franja de edad, signo de comparación, fármaco ni vía equivocados. Una observación mayor y dieciséis menores, además de cuatro omisiones menores.
- **La mayor:** 3O-FC09 podía leerse como permiso para dar de alta con red de seguridad a un niño con signos rojos desde una urgencia no pediátrica. Ahora dice que se aplica tras la valoración por pediatría, y que fuera de ella un signo rojo obliga a derivar.
- **Segunda lectura, de lo cambiado:** ningún problema crítico y la observación mayor, resuelta. Encontró otra, mayor: para la bencilpenicilina se remitía a `pediatric-cns-infection`, que a esta edad no tiene su dosis. Ahora lo dice y remite al protocolo local. También once menores. Aplicadas todas; estos últimos retoques no han tenido una tercera lectura.
- Es una comprobación entre agentes, no una revisión médica.

## Pruebas

En local, sobre el texto final: 230 archivos de prueba clínicos (2879 pruebas) y 15 094 pruebas de la app, sin fallos; 132 módulos válidos; compilación correcta. La prueba nueva, `clinical/tests/test_pediatric_fever_3m_5y.py`, se escribió antes que el texto y se vio fallar.

## Preguntas al propietario

1. **NICE-PED-05.** ¿Aceptas el módulo `pediatric-fever-3-months-5-years` (líneas 3O-FC01 a 3O-FC07, 3O-FC09 y 3O-FC10) como referencia, con lo que pasaría de amarillo a verde? Recomendación: SÍ.
2. **NICE-PED-06.** ¿Aceptas la línea 3O-FC08 (Kawasaki) solo como sospecha y derivación, sin criterios diagnósticos completos ni tratamiento? Recomendación: SÍ.

## Respuesta

El propietario respondió «sí a todo» el 26/12/2026 (Bogotá), registrado en #209/8103576134:

- **NICE-PED-05, aceptada:** módulo como referencia; pasa de amarillo a verde.
- **NICE-PED-06, aceptada:** 3O-FC08 solo como sospecha y derivación.

No autoriza fusionar este PR. No es validación clínica ni autorización asistencial.
