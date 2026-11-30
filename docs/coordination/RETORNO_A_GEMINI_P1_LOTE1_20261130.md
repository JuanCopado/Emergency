# Retorno a Gemini · P0 cierre + P1 lote 1 (PR157)

Estado: CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE. Entrega incorporada como material de revisión (16/16 hashes verificados; 11 perfiles sin problema estructural; ninguno listo).

Integrado sin cambios: 8 perfiles v5 corregidos, matriz de alta (sin punteros antiguos, sin 112), prep v6, dossiers, intl06 residual y P1 lote 1 (gota, HDA, anafilaxia, CAD/SHH + 4 alertas), todo `runtime_allowed=false`.

Discrepancias que NO se adoptan y requieren corrección o fuente primaria:
1. **Colchicina PT (gota):** el contrato da una pauta portuguesa (1 mg, mitad de dosis con ClCr < 50, alternativa < 10). Contradice DEC-PT-RCM-03/04 aprobadas (bloqueo con ClCr < 30, dosis a la mitad entre 30 y < 50, pauta PT no decidida). Retirar la pauta PT o ajustarla a lo aprobado.
2. **CAD/SHH, reposición de potasio:** el paquete indica 20–40 mEq/h con K+ <= 3,5. El consenso ADA/EASD/JBDS/AACE/DTS 2024 indica, con K+ < 3,5 mmol/L al ingreso, iniciar reposición a 10 mmol/h (resumen CCJM 92:152 y extracto del consenso, leídos el 30/11/2026). Corregir o citar la tabla primaria; umbral `<` frente a `<=` también a verificar.
3. **NAC, ingesta oral:** `verified_stability_thresholds.oral_intake_maintained = true` bajo ATS 2025 Tabla 6; el evaluador del repositorio no la usa y la tabla primaria no se ha leído por ninguna parte. Aportar el texto de la tabla.
4. **Wellens:** "SCASEST de muy alto riesgo con coronariografía urgente" sin fuente primaria leída; se mantiene como bloqueo `WELLENS_URGENT_ANGIOGRAPHY_CLAIM_UNVERIFIED`.
5. **Calculadoras:** `corrected-sodium` y `serum-osmolality` no existen; se reutilizan `corrected-sodium-glucose` y `calculated-osmolality` del registro.
6. La gota no tiene módulo canónico propio: aportar el módulo o confirmar que va solo como perfil.

Siguiente lote útil (cola de 60 módulos): sepsis/shock séptico, ictus isquémico, estatus epiléptico, cefalea/HSA, shock cardiogénico, insuficiencia respiratoria aguda, parada cardiaca adulto, politrauma/hemorragia mayor.
