# Implementation Plan

## Overview

Plan de implementación de la Calculadora de Notas Universitaria en HTML5, CSS3 y JavaScript puro, respetando la separación de archivos de `structure.md` (`index.html`, `styles.css`, `js/app.js`, `js/materia.js`, `js/promedio.js`, `tests/test.html`) y las restricciones de `tech.md` (sin frameworks, módulos ni librerías). Las tareas van del núcleo numérico compartido hacia las dos pestañas, con pruebas de propiedad en el mini runner propio.

## Tasks

- [x] 1. Crear el esqueleto del proyecto y el mini runner de pruebas
  - Crear `index.html` con estructura base (encabezado, campo de Nota_Minima, dos botones de pestaña y dos contenedores de pestaña vacíos) y los `<script defer>` en orden `js/app.js`, `js/materia.js`, `js/promedio.js`.
  - Crear `styles.css` con variables CSS (colores, espaciado) y layout responsivo base desde 360 px.
  - Crear `tests/test.html` con un mini runner propio: `assert`, `assertCasi(tolerancia)`, generador aleatorio sembrado `rand(seed)` para >=100 iteraciones, y reporte visible de pasa/falla sin librerías.
  - _Requirements: 12.1, 12.2, 12.3, 12.4_

- [x] 2. Implementar el núcleo numérico `CalcNum` en `js/app.js`
  - [x] 2.1 Implementar `parse`, `parseEntero`, `esNotaValida`, `esPorcentajeValido`
    - Quitar espacios, aceptar coma o punto, rechazar vacío/letras/doble separador/más de 2 decimales.
    - _Requirements: 3.2, 3.3, 3.4_
  - [x] 2.2 Implementar `formatear`, `truncar2`, `redondearArriba2`
    - Formato con coma y exactamente 2 decimales; truncado y redondeo hacia arriba estables usando centésimas + epsilon.
    - _Requirements: 3.5, 6.2, 6.4, 6.5_
  - [ ]* 2.3 Escribir la prueba de propiedad "ida y vuelta formatear/analizar"
    - _Requirements: 3.5, 3.6_
  - [ ]* 2.4 Escribir la prueba de propiedad "equivalencia coma/punto"
    - _Requirements: 3.2_
  - [ ]* 2.5 Escribir la prueba de propiedad "insensibilidad a espacios"
    - _Requirements: 3.3_
  - [ ]* 2.6 Escribir la prueba de propiedad "rechazo de entradas inválidas"
    - _Requirements: 3.4_
  - [ ]* 2.7 Escribir la prueba de propiedad "truncar hacia abajo con 2 decimales"
    - _Requirements: 6.2, 10.2_
  - [ ]* 2.8 Escribir la prueba de propiedad "redondear hacia arriba con 2 decimales y estabilidad"
    - _Requirements: 6.4, 6.5_

- [x] 3. Implementar el orquestador `App` (nota mínima, pestañas, persistencia) en `js/app.js`
  - [x] 3.1 Implementar la Nota_Minima compartida y su campo
    - Valor por defecto 3,0; recálculo al cambiar; validación con mensaje y conservar la última válida.
    - _Requirements: 1.1, 1.2, 1.3, 1.4_
  - [x] 3.2 Implementar la navegación entre pestañas
    - Mostrar/ocultar contenido, pestaña inicial "Por materia", activación por teclado y conservar datos al cambiar.
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_
  - [x] 3.3 Implementar `guardar`, `cargar` e `init` de persistencia
    - Guardar textos del usuario; arranque con restauración; `try/catch` ante datos corruptos o localStorage no disponible con aviso.
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5_
  - [ ]* 3.4 Escribir la prueba de propiedad "ida y vuelta de persistencia"
    - _Requirements: 11.1, 11.2_

- [ ] 4. Checkpoint de integración del núcleo
  - Verificar en `tests/test.html` que todas las propiedades de `CalcNum` y de persistencia pasan, y que `index.html` abre por `file://` sin errores en consola con las pestañas y la nota mínima funcionando.
  - _Requirements: 12.1, 12.2_

- [x] 5. Implementar la lógica pura de la pestaña "Por materia" en `js/materia.js`
  - [x] 5.1 Implementar la clasificación de filas y `CalcMateria.calcular`
    - Clasificar calificada/pendiente/inválida/ignorada; calcular Nota_Acumulada, Porcentaje_Evaluado, Porcentaje_Registrado y Porcentaje_Restante.
    - _Requirements: 4.5, 4.6, 4.7, 4.8, 4.9, 6.1, 5.3_
  - [x] 5.2 Implementar el cálculo de la Nota_Necesaria y los estados
    - Fórmula de Nota_Necesaria; casos sin calificadas, ya aprobada, imposible (>5,0), completa aprobada/reprobada y suma excedida.
    - _Requirements: 6.3, 6.6, 7.2, 7.3, 7.4, 7.5, 5.5_
  - [x] 5.3 Construir avisos de porcentaje, Mensaje_Explicativo y texto guía
    - Aviso de faltan/sobran %; mensaje principal por estado; `textoGuiaPendiente` según rango de la Nota_Necesaria.
    - _Requirements: 5.1, 5.2, 5.4, 7.1, 8.1, 8.2, 8.3, 8.4, 8.7_
  - [ ]* 5.4 Escribir la prueba de propiedad "porcentaje restante complementario"
    - _Requirements: 5.3_
  - [ ]* 5.5 Escribir la prueba de propiedad "coherencia de la nota necesaria (reference model)"
    - _Requirements: 6.3_
  - [ ]* 5.6 Escribir la prueba de propiedad "el texto guía refleja la nota necesaria"
    - _Requirements: 8.1_
  - [ ]* 5.7 Escribir pruebas de ejemplo de las ramas de mensaje y clasificación de filas
    - _Requirements: 4.5, 4.8, 4.9, 6.6, 7.2, 7.3, 7.4, 7.5, 5.2, 5.5_

- [x] 6. Implementar la interfaz de la pestaña "Por materia" en `js/materia.js`
  - [x] 6.1 Construir el HTML dinámico de filas y botones
    - Nombre de materia; "Agregar evaluación", "Eliminar" por fila y "Limpiar materia"; `inputmode="decimal"` y labels visibles.
    - _Requirements: 4.1, 4.2, 4.3, 4.10, 3.1, 12.5_
  - [x] 6.2 Conectar el recálculo reactivo y el pintado de resultados
    - Recalcular al cambiar nota/porcentaje; marcar campos inválidos con mensaje; pintar Nota_Acumulada, Porcentaje_Evaluado, aviso y Mensaje_Explicativo.
    - _Requirements: 4.3, 4.4, 4.6, 4.7, 6.2, 7.1_
  - [x] 6.3 Pintar el texto guía gris en las evaluaciones pendientes
    - `placeholder` con la Nota_Necesaria; color gris distinto del texto escrito; actualizar al cambiar otra fila; sin texto guía si la suma > 100.
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6_
  - [x] 6.4 Distinguir visualmente los estados con color y texto
    - _Requirements: 7.6_

- [ ] 7. Implementar la lógica pura de la pestaña "Promedio general" en `js/promedio.js`
  - [ ] 7.1 Implementar `CalcPromedio.calcular`
    - Validar nota y créditos (entero 1..15); calcular Promedio_Ponderado y total de créditos; estado encima/debajo/vacío y mensajes.
    - _Requirements: 9.5, 9.6, 10.1, 10.2, 10.3, 10.4, 10.5, 10.6_
  - [ ]* 7.2 Escribir la prueba de propiedad "promedio ponderado acotado"
    - _Requirements: 10.7_
  - [ ]* 7.3 Escribir la prueba de propiedad "promedio ponderado como media ponderada (reference model)"
    - _Requirements: 10.1_
  - [ ]* 7.4 Escribir pruebas de ejemplo de mensajes y validación de créditos
    - _Requirements: 9.6, 10.3, 10.4, 10.5, 10.6_

- [ ] 8. Implementar la interfaz de la pestaña "Promedio general" en `js/promedio.js`
  - [ ] 8.1 Construir el HTML dinámico de filas y botones
    - "Agregar materia", "Eliminar" por fila y "Limpiar materias"; `inputmode="decimal"` en nota, `inputmode="numeric"` en créditos y labels visibles.
    - _Requirements: 9.1, 9.2, 9.4, 9.7, 12.5_
  - [ ] 8.2 Conectar el recálculo reactivo y el pintado de resultados
    - Recalcular al cambiar nota/créditos; marcar inválidos con mensaje; pintar Promedio_Ponderado, total de créditos y Mensaje_Explicativo con color según la nota mínima.
    - _Requirements: 9.3, 9.5, 9.6, 10.2, 10.3, 10.4, 10.5, 10.6_

- [ ] 9. Estilos finales y diseño adaptable en `styles.css`
  - Afinar tarjetas, tablas de filas, estados de color (texto + color) y placeholder gris; garantizar ausencia de scroll horizontal desde 360 px y legibilidad en móvil.
  - _Requirements: 7.6, 8.5, 10.4, 10.5, 12.3_

- [ ] 10. Checkpoint final e integración completa
  - Ejecutar `tests/test.html` y confirmar que las 12 propiedades y los ejemplos pasan; verificar manualmente apertura por `file://` y en GitHub Pages sin errores de consola, interfaz en español, labels y responsividad a 360 px.
  - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5_

## Notes

- Las tareas marcadas con `*` son pruebas de propiedad y de ejemplo opcionales; cada prueba de propiedad corresponde uno a uno con una propiedad de corrección del diseño.
- `materia.js` lo puede tomar el Desarrollador A y `promedio.js` el Desarrollador B tras completar el núcleo compartido (tarea 4), para trabajar en paralelo sin conflictos.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1", "2.2"] },
    { "id": 2, "tasks": ["2.3", "2.4", "2.5", "2.6", "2.7", "2.8", "3.1", "3.2", "3.3"] },
    { "id": 3, "tasks": ["3.4", "4"] },
    { "id": 4, "tasks": ["5.1"] },
    { "id": 5, "tasks": ["5.2"] },
    { "id": 6, "tasks": ["5.3", "7.1"] },
    { "id": 7, "tasks": ["5.4", "5.5", "5.6", "5.7", "6.1", "7.2", "7.3", "7.4", "8.1"] },
    { "id": 8, "tasks": ["6.2", "8.2"] },
    { "id": 9, "tasks": ["6.3", "6.4"] },
    { "id": 10, "tasks": ["9"] },
    { "id": 11, "tasks": ["10"] }
  ]
}
```
