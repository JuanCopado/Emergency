# IMP-12 · Control documental de referencias y estado · 30/12/2026

[Decisión de Juan en #209](https://github.com/JuanCopado/Emergency/issues/209) sobre el [plan](https://docs.google.com/document/d/1U-dMp9Zr07NpzASvZIA2H2GHjKwLAnFnSyOhk4sQS_k/edit), [4A](https://docs.google.com/document/d/1mpNNYC6a1M7L9_LedV9ZPfDx8kC5cWckDbqx0T26elc/edit), [3Z y 4B–4F](https://docs.google.com/document/d/1OYDXtF6YcgWHgKGkLoGlWdj2PKI-NG01QnZ3oLXn97M/edit) y [3Y](https://docs.google.com/document/d/1uhV9deYM2NX-bILy9pVo--IAXpQ8IWKMWXoWGEt28y8/edit).

> Acepto las recomendaciones 13–23. Continúa en bucle con los borradores y las correcciones aprobadas. Mantén 17 y 19 en pausa y reserva el 22 para mi revisión cifra a cifra. Sin fusionar ni desplegar.

CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false

## Delimitación

Rama de revisión basada en 5ba132d4. Los cambios de estado y las referencias comparten manifiesto, por lo que se presentan en una rama con commits separados. Sin alta de módulos ni modificación del registro clínico. El catálogo conserva 132 guías. Los únicos cambios de los siete registros de la proyección son adiciones a su cuerpo. No se han modificado dosis, fórmulas, reglas de ejecución ni traducciones. Los enlaces de 4A apuntan al anexo versionado en 54d022c9. El visor solo activa enlaces HTTPS. El acceso requiere conexión y permisos sobre el repositorio.

- 13. [OIEA V2](../references/imp12-4a-equipment-qc.md) como referencia única de equipo enlazada desde las dos secciones de radiografía. Las 222 imágenes figuran en la segunda lectura, la primera fue focal y la auditoría utilizó 15. La discrepancia entre figuras 31 y 57 no se resuelve. Huella de la copia LF 0a42923816c047211dfca6581cc5584530dbc68525e858c6b1696c8835614f1e.
- 16. 3Z D235 y D236, técnica de adquisición y revisión. Se mantiene la distinción entre estudio completo y capturas. El encabezamiento IV de D235 se comprobó aparte en la imagen de p. 2.
- 18. 4C D283 §4.6, procedencia del informe, sin corrección automática.
- 20. 4E V2, declaración profesional AMM D305, verificada en seis imágenes de la fuente web. La supervisión del titular no sustituye la evaluación independiente.
- 21. Solo antecedente histórico D330 de SOFA en el módulo. La referencia de registro D391 se limita al expediente que figura abajo.
- 23. 3Y V3 corresponde al profesional que explora directamente. No se extiende a interpretación de archivos ni exclusión por negativos. Las versiones previas de 3Y no se usan.
- 14 en elaboración fuera de esta rama. 17 y 19 excluidas. 22 y las transcripciones de dosis quedan fuera.

Codex preparó el texto, Antigravity realizó lectura a ciegas y revisión focal de la selección. Se fijó una clave previa por par de paquetes. En cada versión incluida se detectaron las seis alteraciones, con umbral de cinco. No se reproduce material adulterado. Las observaciones y las reservas de derechos y vigencia se conservan. Es un control documental previo, no una auditoría de la integración del commit ni una aprobación asistencial.

## Identidad de los textos de trabajo y dictámenes

Los hashes se refieren a los archivos de texto originales del expediente, en UTF-8. Para 4F se incluyen ambas líneas en la huella de origen.

- 3Z · V1 · 1468 B · 310d894f298fc0919f9d2a992fa6829abf91c782553e9fe733e650fd1f681315
  - D235.md · 21432 B · f4ead23c1f976e714df6b73b2b4dd2cae6735bdca2988047d25a09d612d41ea7
  - D236.md · 21170 B · c340002919ab55b4a7c70a2c99c914382ab5de0903e1aa3387b70537c6209309
  - valle.md · 11462 B · 9ae46a5893bd1e8d29acba30cf09ad1d5574c02dc8e67c674f78452cd155c280
  - sierra.md · 12186 B · f0e0a6b42bba35ec3366071f377a119dda2879acd75a266e7630a0025e505388

- 4C · V1 · 468 B · b4c2dad23cfb7ad8285b183b2534f48492399befb5f849c62bc37295a0903a20
  - D283.md · 34179 B · b9d2606f28149235c595976405d902f18a2f3eae0b6c3eafdba0e9e1b481dcec
  - valle.md · 8745 B · cd060e36a1395d6fb9e50e5de4a655dbf885f627b9c3e60729c38937cd4fb893
  - sierra.md · 9137 B · e690a5fc25f283b313015a94c6565f79e58731306bbfd6c1b4bd8f352a9f562b

- 4E · V2 · 1176 B · e87769c2130d6b28c224c269da13532759a4a7287376f335205ae28b072f91fc
  - D305.md · 11354 B · 30d756a4691510c14f8d7a20d3ecd084af595475d30266c182b0855547532bd7
  - valle.md · 12922 B · 7c9d9518e0e1d014eddecd208e470296bc001bf938f8ba6403c915dc32e6aad6
  - sierra.md · 9736 B · c6bf935518ccd8bc868caeb780fccc24e5b394ce3a8a34ab5342690541e7b647

- 4F · V1 · 1185 B · 609cff6337b2e8c94db19318d3e761503e42873122b8a26c65d1778e4c4b437b
  - D330.md · 9309 B · 2981ddd610e6c203f5b6833286c93941f5a1e129fbd8b1c32b75c43d686fb6c0
  - D391.md · 27991 B · 00c5aeeda3e5e81b7eb9c34036b26f782e3cd3c295dd1eac663d7265738d319d
  - valle.md · 12821 B · f000f8dedd3a5b5680a8dd59d972a659308af7c84e1c44f8551aa7ae64b4164d
  - sierra.md · 13727 B · 98332ce1dd3b67cf48030d174341bb720042e2f7734c54b52358249de32b195f

- 3Y · V3 · 1832 B · 28dbd6b06ab8d9412585b69bc55f5d75818dd43e64f936d766a614b4b2314fa7
  - D195.md · 36392 B · b42067647b70f05eea45de78e95ae344912d1e61d35725a5f2a809b9ec097e30
  - valle.md · 12192 B · 15fae7593a030ce6b38e9bd8d6eebe677e26e1f4eff16fd37878fc503b2d424b
  - sierra.md · 10537 B · 4176c8a6a2194f654c4114b6dec6545af7b08ac11494e6a63cc6225c90f4dd53

## Contexto documental portugués fuera de la guía

- **4F | Portuguese adult sepsis pathway, documentation only** — Portugal’s DGS assigns the management board responsibility for providing the means to register pathway cases. The register must support continuous monitoring of the interval from first contact with the health system, before or in hospital, to identification of a suspected pathway case. Any exception to the standard requires justification in the clinical record. [DGS, Via Verde Sépsis no Adulto, Norma 010/2016, updated 16 May 2017](https://www.dgs.pt/directrizes-da-dgs/normas-e-circulares-normativas/norma-n-0102016-de-30092016-pdf.aspx), §§10(b), 12(a) and 14, pp. 5–6, audit table “Registos”, p. 10.
