# Corrección UX y utilidad asistencial · resultado · 1/12/2026

CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE. Rama aislada `claude/ux-asistencial-20261201` sobre el HEAD auditado `4bf8347`. No se toca `main`. Sin cambios en algoritmos, dosis ni contratos clínicos: solo presentación, navegación y textos de interfaz.

## 0. Avisos previos

- **El informe `AUDITORIA_USABILIDAD_VISUAL_20261201(1).md` no se ha podido recuperar** (no figura en la carpeta común ni en el repositorio). Los tres defectos P1 y las mejoras P2 se han implementado a partir del texto de la misión y de la inspección directa de la interfaz (capturas antes/después). Conviene contrastar este resultado con el informe original.
- **Implementaciones anteriores de navegación, menú «Más» y búsqueda global:** no existe ninguna en el código ni en el historial (se buscó en commits y fuentes). Se han creado, reutilizando lo existente: etiquetas de herramientas de favoritos, filtro de fármacos, memoria de consulta y el mecanismo de favoritos.
- «Receptor vigente»: el trabajo parte del candidato consolidado PR163 en `4bf8347` (la rama candidata no se modifica).

## 1. P1

| Defecto | Corrección |
|---|---|
| Cabecera móvil de Nota clínica | Antes: la primera pantalla era un bloque de chips, botones y cuatro párrafos, con el título «Apoyo al diagnóstico» y el UUID visibles, y las pestañas fuera de pantalla. Ahora: título «Nota clínica», botón «Nueva nota» en la misma línea, tres chips de estado compactos, una línea de entrada numérica, el aviso de verificación limitada, y el resto (UUID del episodio, avisos de memoria e idioma, gasometría, idioma de salida) en un desplegable. Las pestañas y los campos de edad quedan en la primera pantalla de 360×740 |
| Estado de validación pendiente | Antes: una pastilla oculta en móvil y en anchos medios, y un aviso solo en Inicio, Calculadora y ficha de fármaco. Ahora: una franja en la cabecera fija, igual en todas las pantallas y anchuras («Borrador · validación clínica pendiente» + enlace al aviso legal), traducida a los 14 idiomas. No cambia ningún estado clínico |
| Placeholder numérico del peso | Eliminado el «70» de la calculadora. El ejemplo de la consulta rápida («80 kg…») ya no lleva cifra en los cuatro idiomas mantenidos. Las reglas de validación del peso no se tocan |

## 2. P2 implementado

- **Inicio por tareas:** perfusiones, nota clínica, farmacología, procedimientos, pediatría, escalas y guías, en ese orden, con icono y una sola ruta cada una; «más herramientas» (tratamiento, corticoides, insulina, gasometría, patologías) debajo. Se retiran el bloque de bienvenida con efectos, siete accesos duplicados, los ocho botones del hero y el aviso de borrador repetido (lo cubre la franja).
- **Búsqueda global** de herramientas y fármacos: botón en la cabecera (todas las pantallas), campo visible en la primera pantalla de Inicio, atajo `/` o Ctrl/Cmd+K. Combobox accesible con teclado, sin interferir con la composición IME, vacío explícito y retorno del foco al cerrar. Solo navega a rutas y fichas existentes.
- **Menú «Más»:** cuatro destinos principales (Inicio, Perfusiones, Nota clínica, Fármacos) y «Más» con el resto, en móvil (sobre la barra inferior) y escritorio (desplegable). Cierra con Esc, clic fuera y al navegar.
- **Cabeceras e iconos:** cabecera de una fila (el nombre de la marca solo desde 640 px), favoritos como icono en la cabecera en lugar de una fila propia, seis iconos nuevos (nota, perfusión, escalas, pediatría, más, lista) y etiquetas de la barra inferior sin truncar.
- **Idiomas independientes:** idioma de la interfaz (14), **idioma de salida de la nota** (nuevo, por episodio; por defecto igual al de la interfaz, y cambiarlo exige revisar de nuevo la nota por la lógica existente), país de ejercicio (Ajustes, ya independiente) y documentos importados (sin tratamiento por idioma; solo se declara su independencia).

## 3. Verificación

- Suite de la app completa (118 archivos, 1.635 pruebas), compilación, tipos y guardia del prototipo R5-1 en verde; ESLint sin errores. Se añadieron 21 pruebas (estado de validación en 4 idiomas y existencia en 14, peso, cabecera de la nota, Inicio, búsqueda global con teclado/IME/vacío, menú «Más», nombres accesibles, independencia de idiomas). Tras la última refactorización de lint solo se repitieron las pruebas de UX, de Inicio y los tipos; la suite completa no se repitió después de ese último cambio.
- Barrido en navegador real (Chromium) con la interfaz compilada de desarrollo: 6 idiomas (es, de, ar con RTL, ru, zh, ja) × claro y oscuro × 360, 320 y 1280 px × Inicio, Nota clínica y Calculadora: **108 comprobaciones, 0 con desbordamiento horizontal, contenido recortado o franja fuera de la cabecera**. Un barrido previo de los 14 idiomas detectó desbordamiento a 320 px (favoritos) y dos textos sin traducir en la franja; ambos corregidos, y ese barrido completo no se repitió con los 14 idiomas.

## 4. Defectos y límites residuales

1. Informe de auditoría no recuperado (apartado 0).
2. Los cinco textos nuevos de interfaz (y el enlace del aviso legal) en los 10 idiomas añadidos son borradores automáticos sin revisión humana, como el resto de esos idiomas.
3. En los idiomas añadidos, el cuerpo de la Nota clínica sigue en inglés (la interfaz clínica solo existe revisada para es, en, pt y zh); es el comportamiento previo.
4. El formulario de búsqueda de fármacos de Inicio se mantiene (su contrato accesible está cubierto por pruebas) y coexiste con la búsqueda global. Unificarlos exige actualizar esas pruebas y las traducciones de sus textos.
5. El idioma del documento importado no tiene tratamiento propio: no se ha cambiado el contrato del servicio local.
6. En pantallas de menos de 360 px, el icono de favoritos de la cabecera se oculta.
7. No se ha probado con lector de pantalla real; la accesibilidad se ha comprobado con pruebas automáticas (nombres, roles, foco, teclado).
8. La cabecera fija ocupa 90–119 px con la franja (según idioma y ancho).

## 5. Decisiones para el propietario

Ninguna decisión médica pendiente. De producto: unificar o no la búsqueda de fármacos de Inicio con la global, y si el idioma del documento importado debe tener tratamiento propio.
