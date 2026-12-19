# Design Document

## Overview

La Calculadora de Notas Universitaria es una página web estática (HTML5 + CSS3 + JavaScript puro) sin frameworks, librerías, bundlers ni módulos ES. Toda la lógica se reparte en archivos `.js` cargados con `<script defer>` que exponen funciones y objetos en el ámbito global (`window`), tal como exige `tech.md`. La página abre con doble clic (`file://`) y en GitHub Pages sin errores de CORS.

El diseño separa **lógica de cálculo pura** (funciones sin efectos secundarios, fáciles de probar) de la **capa de interfaz** (lectura del DOM, pintado de resultados, eventos). Esta separación permite las pruebas basadas en propiedades sobre `tests/test.html` con un mini runner propio.

### Decisiones clave

1. **Sin módulos, globals namespaciados.** Como no se permite `import/export` ni `type="module"`, cada script publica un único objeto global (`CalcNum`, `CalcMateria`, `CalcPromedio`, `App`) para evitar colisiones entre los dos desarrolladores. El orden de carga en `index.html` es: `js/app.js`, `js/materia.js`, `js/promedio.js`.
2. **División de trabajo por archivo (structure.md).** `materia.js` (Desarrollador A) y `promedio.js` (Desarrollador B) son independientes; comparten solo utilidades numéricas y la Nota_Minima, ambas publicadas por `app.js`. Así se minimizan los conflictos de merge en GitHub.
3. **Aritmética en enteros para evitar errores de punto flotante.** Las notas y porcentajes se manejan internamente escalados a enteros (centésimas) cuando se decide truncar o redondear, para que una Nota_Necesaria exacta de 3,00 no se muestre como 3,01 (Req 6.5).
4. **Recálculo reactivo simple.** Cada cambio en un `input` dispara un recálculo completo de la pestaña activa y un guardado en `localStorage`. El volumen de datos es pequeño, así que recalcular todo es más simple y seguro que actualizaciones incrementales.
5. **Validación tolerante.** Las filas con campos vacíos o inválidos se excluyen del cálculo sin romper el resto; una evaluación con porcentaje y sin nota es un estado válido (pendiente), no un error.

## Architecture

```mermaid
flowchart TD
    HTML["index.html<br/>(estructura + 2 pestañas + nota mínima)"]
    CSS["styles.css<br/>(variables, responsivo 360px+)"]
    APP["js/app.js — App<br/>pestañas, Nota_Minima, utilidades, persistencia"]
    MAT["js/materia.js — CalcMateria<br/>cálculo + UI 'Por materia'"]
    PRO["js/promedio.js — CalcPromedio<br/>cálculo + UI 'Promedio general'"]
    NUM["CalcNum (en app.js)<br/>parsear / formatear / truncar / redondear"]
    LS[("localStorage")]
    TEST["tests/test.html<br/>mini runner de propiedades y ejemplos"]

    HTML --> CSS
    HTML --> APP
    HTML --> MAT
    HTML --> PRO
    APP --> NUM
    MAT --> NUM
    PRO --> NUM
    APP <--> LS
    MAT --> APP
    PRO --> APP
    TEST --> NUM
    TEST --> MAT
    TEST --> PRO
```

### Capas

- **Núcleo numérico (`CalcNum`, dentro de `app.js`):** parseo de texto a número, formateo a coma con 2 decimales, `Truncar_2` y `Redondear_Arriba_2`. Funciones puras y deterministas.
- **Lógica de cada pestaña (`CalcMateria.calcular`, `CalcPromedio.calcular`):** reciben un arreglo de filas en bruto (strings) y la Nota_Minima, y devuelven un objeto resultado (números + estado + mensajes). Puras: no tocan el DOM.
- **Interfaz de cada pestaña (`CalcMateria.render*`, `CalcPromedio.render*`):** leen el DOM, invocan la lógica pura y pintan resultados, errores y `placeholder`.
- **Orquestador (`App`):** maneja el cambio de pestaña, el campo de Nota_Minima compartido, la persistencia y el arranque.

## Components and Interfaces

### `CalcNum` (app.js)

```
CalcNum.parse(texto) -> { ok: true, valor: number } | { ok: false }
  // Quita espacios; acepta "3,5" y "3.5"; rechaza vacío, letras,
  // más de un separador o más de 2 decimales. (Req 3.2, 3.3, 3.4)

CalcNum.parseEntero(texto) -> { ok: true, valor: number } | { ok: false }
  // Solo dígitos; para Creditos. (Req 9.6)

CalcNum.formatear(n) -> string
  // Siempre coma decimal y exactamente 2 decimales: 3 -> "3,00". (Req 3.5)

CalcNum.truncar2(n) -> number        // hacia abajo a 2 decimales (Truncar_2)
CalcNum.redondearArriba2(n) -> number// hacia arriba a 2 decimales, estable (Redondear_Arriba_2)

CalcNum.esNotaValida(n) -> boolean      // 0 <= n <= 5, <=2 decimales
CalcNum.esPorcentajeValido(n) -> boolean// 0 < n <= 100, <=2 decimales
```

`redondearArriba2` y `truncar2` operan sobre centésimas con un pequeño epsilon (`1e-9`) antes de aplicar `Math.ceil`/`Math.floor`, para absorber el ruido del punto flotante (Req 6.5).

### `CalcMateria` (materia.js)

```
CalcMateria.calcular(filas, notaMinima) -> ResultadoMateria
  // filas: [{ nombre, notaTexto, porcentajeTexto }]
  // No toca el DOM.

ResultadoMateria = {
  notaAcumulada,            // number exacto
  porcentajeEvaluado,       // suma % de calificadas
  porcentajeRegistrado,     // suma % de calificadas + pendientes
  porcentajeRestante,       // 100 - porcentajeEvaluado
  notaNecesariaExacta,      // number | null (null si restante <= 0 o suma > 100)
  estado,                   // 'puede_aprobar' | 'ya_aprobo' | 'imposible'
                            // | 'completa_aprobada' | 'completa_reprobada'
                            // | 'suma_excedida' | 'vacio'
  filasInvalidas: [index...],
  mensajesFila: { index: texto }, // p. ej. "Escribe el porcentaje..."
  avisoPorcentaje,          // string | null (faltan/sobran %) (Req 5)
  mensaje,                  // Mensaje_Explicativo principal (Req 7)
  textoGuiaPendiente        // string | null para placeholder (Req 8)
}
```

### `CalcPromedio` (promedio.js)

```
CalcPromedio.calcular(filas, notaMinima) -> ResultadoPromedio
  // filas: [{ nombre, notaTexto, creditosTexto }]

ResultadoPromedio = {
  promedioPonderado,  // number exacto | null
  totalCreditos,      // number
  estado,             // 'encima' | 'debajo' | 'vacio'
  filasInvalidas: [index...],
  mensajesFila: { index: texto },
  mensaje             // Mensaje_Explicativo (Req 10)
}
```

### `App` (app.js)

```
App.init()                       // arranque: restaura estado y pinta (Req 2.3, 11.2, 11.3)
App.getNotaMinima() -> number    // compartida por ambas pestañas (Req 1)
App.setPestana('materia'|'promedio')
App.guardar(estado)              // a localStorage; tolera fallos (Req 11.4)
App.cargar() -> estado | null    // null si vacío o corrupto (Req 11.3)
App.onCambioEstado()             // recalcula pestaña activa + guarda
```

`App` registra en `CalcMateria` y `CalcPromedio` un callback `onCambioEstado` para no acoplar los módulos de pestaña con la persistencia.

## Data Models

### Estado persistido en `localStorage`

Clave única: `calculadora-notas:v1`. Valor: JSON.

```json
{
  "notaMinima": "3.0",
  "pestanaActiva": "materia",
  "materia": {
    "nombre": "Cálculo I",
    "evaluaciones": [
      { "nombre": "Parcial 1", "nota": "3,2", "porcentaje": "30" },
      { "nombre": "Final",     "nota": "",    "porcentaje": "40" }
    ]
  },
  "promedio": {
    "materias": [
      { "nombre": "Álgebra", "nota": "4,0", "creditos": "3" }
    ]
  }
}
```

Se guardan los **textos** tal como los escribió el usuario (no los números), para restaurar la pantalla idéntica y respetar el round trip de persistencia (Req 11.2). No se guarda ningún dato personal (Req 11.5).

### Clasificación de una fila de evaluación

| notaTexto | porcentajeTexto | Clasificación | En cálculo |
|-----------|-----------------|---------------|------------|
| vacío | vacío | ignorada | no |
| válida | válido | Evaluacion_Calificada | sí |
| vacío | válido | Evaluacion_Pendiente | solo su % en Restante |
| válida | vacío | inválida (falta %) | no, muestra mensaje |
| inválida | cualquiera | inválida | no, marca campo |
| cualquiera | inválido | inválida | no, marca campo |

## Error Handling

- **Entrada numérica inválida:** `CalcNum.parse` devuelve `{ok:false}`; la capa de UI marca el `input` con clase `.invalido`, muestra el mensaje específico junto al campo y excluye la fila (Req 4.6–4.8, 9.5, 9.6).
- **Nota_Minima inválida:** se conserva la última válida en memoria y se muestra el mensaje; los cálculos nunca usan un valor inválido (Req 1.4).
- **Suma de porcentajes > 100:** no se calcula Nota_Necesaria; se muestra cuánto sobra (Req 5.5, 6.3 excluye este caso, 8.4).
- **localStorage no disponible o corrupto:** `App.cargar` envuelve el `JSON.parse` en `try/catch` y valida la forma; ante cualquier fallo arranca con valores por defecto (Req 11.3). `App.guardar` envuelve `setItem` en `try/catch` y, si falla (p. ej. modo privado o cuota), muestra un aviso y sigue calculando (Req 11.4).
- **Sin datos:** cada pestaña muestra un mensaje guía en lugar de un resultado vacío (Req 10.6; materia estado `vacio`).
- **Compatibilidad file://:** al no usar módulos ni `fetch`, no hay restricciones de CORS; el estado vive solo en memoria y `localStorage` (Req 12.1, 12.2).

## Testing Strategy

- **Pruebas basadas en propiedades y ejemplos** en `tests/test.html`, con un mini runner propio (`assert`, `assertCasi` con tolerancia, y un generador aleatorio sembrado `rand(seed)` para ejecutar al menos 100 iteraciones por propiedad). Sin librerías (tech.md).
- **Generadores:** notas (`0..5`, 2 decimales), porcentajes (`0<..100`), créditos (enteros `1..15`), textos numéricos con coma/punto y espacios, y conjuntos de filas de materia/promedio.
- **Pruebas de ejemplo** para ramas de mensajes, clasificación de filas, estados de color y atributos del DOM (`inputmode`, labels).
- **Verificación manual** para lo no funcional: apertura con doble clic, GitHub Pages, ausencia de scroll horizontal a 360 px, textos en español (Req 12).
- Biblioteca de PBT: no se usa una externa; el runner propio cumple el rol con iteraciones aleatorias sembradas y reducción manual del caso al imprimirlo.

## Correctness Properties

### Property 1: Ida y vuelta formatear/analizar

Para toda Nota o Porcentaje válido `n` (número con hasta 2 decimales en [0, 100]), `CalcNum.parse(CalcNum.formatear(n)).valor === n`.
**Validates: Requirements 3.5, 3.6**

### Property 2: Equivalencia coma/punto

Para todo texto numérico válido `t`, `CalcNum.parse(t)` y `CalcNum.parse(t.replace(',', '.'))` producen el mismo resultado.
**Validates: Requirements 3.2**

### Property 3: Insensibilidad a espacios

Para todo texto numérico válido `t` y relleno de espacios `s`, `CalcNum.parse(s + t + s)` es igual a `CalcNum.parse(t)`.
**Validates: Requirements 3.3**

### Property 4: Rechazo de entradas inválidas

Para toda cadena de una clase inválida (vacía, con letras, con dos separadores, o con más de 2 decimales), `CalcNum.parse(t).ok === false`.
**Validates: Requirements 3.4**

### Property 5: Truncar hacia abajo con 2 decimales

Para todo número `n >= 0`, `truncar2(n) <= n`, `n - truncar2(n) < 0,01`, y `truncar2(n)` tiene a lo sumo 2 decimales.
**Validates: Requirements 6.2, 10.2**

### Property 6: Redondear hacia arriba con 2 decimales y estabilidad

Para todo número `n >= 0`, `redondearArriba2(n) >= n`, `redondearArriba2(n) - n < 0,01`, tiene a lo sumo 2 decimales, y si `n` ya tiene a lo sumo 2 decimales entonces `redondearArriba2(n) === n` (idempotencia que evita mostrar 3,01 en vez de 3,00).
**Validates: Requirements 6.4, 6.5**

### Property 7: Coherencia de la nota necesaria (reference model)

Para todo conjunto de Evaluaciones_Calificadas con `0 < porcentajeEvaluado < 100` y toda `notaMinima`, al reconstruir la nota final `notaAcumulada + notaNecesariaExacta * porcentajeRestante / 100` se obtiene exactamente `notaMinima` (dentro de la tolerancia del punto flotante).
**Validates: Requirements 6.3**

### Property 8: Porcentaje restante complementario

Para todo conjunto de filas de materia, `porcentajeRestante === 100 - porcentajeEvaluado`, independientemente de las Evaluaciones_Pendientes.
**Validates: Requirements 5.3**

### Property 9: El texto guía refleja la nota necesaria

Para todo resultado de materia con `notaNecesariaExacta` en (0, 5] y al menos una Evaluacion_Pendiente, `textoGuiaPendiente === CalcNum.formatear(redondearArriba2(notaNecesariaExacta))`.
**Validates: Requirements 8.1**

### Property 10: Promedio ponderado acotado

Para todo conjunto no vacío de Materias_Cursadas válidas, `promedioPonderado` es mayor o igual que la menor Nota y menor o igual que la mayor Nota del conjunto.
**Validates: Requirements 10.7**

### Property 11: Promedio ponderado como media ponderada (reference model)

Para todo conjunto no vacío de Materias_Cursadas válidas, `promedioPonderado * totalCreditos` es igual (dentro de tolerancia) a la suma de `nota * creditos`.
**Validates: Requirements 10.1**

### Property 12: Ida y vuelta de persistencia

Para todo estado válido `e`, `App.cargar()` tras `App.guardar(e)` devuelve un estado igual a `e` (mismos textos, pestaña, nota mínima y filas).
**Validates: Requirements 11.1, 11.2**
