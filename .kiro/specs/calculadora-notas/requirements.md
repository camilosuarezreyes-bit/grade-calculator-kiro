# Requirements Document

## Introduction

La Calculadora de Notas Universitaria es una aplicación web en español para estudiantes de universidades en Colombia que usan la escala de 0,0 a 5,0. Tiene dos pestañas:

- **Por materia**: el estudiante registra las evaluaciones que ya tiene calificadas (nota y porcentaje) y las que tiene pendientes (solo porcentaje). La aplicación le dice qué nota necesita en el porcentaje restante para aprobar, la muestra como texto guía gris dentro de las casillas de nota vacías y avisa si los porcentajes no suman 100 %.
- **Promedio general**: el estudiante registra sus materias (nota final y créditos) y la aplicación calcula su promedio ponderado por créditos.

La nota mínima de aprobación es 3,0 por defecto, la puede cambiar el usuario y es compartida por ambas pestañas. Los datos se guardan en el navegador (localStorage). La aplicación se construye solo con HTML5, CSS3 y JavaScript puro, abre con doble clic desde el disco (file://) y también desde GitHub Pages, sin servidores, cuentas ni datos personales. Todos los resultados se explican con palabras, no solo con números.

## Glossary

- **Calculadora**: la aplicación web completa (index.html, styles.css y los scripts de la carpeta js).
- **Pestaña_Materia**: la sección "Por materia" de la Calculadora, que calcula la Nota_Necesaria de una materia.
- **Pestaña_Promedio**: la sección "Promedio general" de la Calculadora, que calcula el Promedio_Ponderado.
- **Nota**: número entre 0,0 y 5,0, ambos incluidos, con máximo 2 decimales.
- **Nota_Minima**: nota mínima de aprobación compartida por ambas pestañas. Valor por defecto: 3,0.
- **Evaluacion**: actividad de una materia (parcial, taller, quiz, etc.) con un nombre opcional, un Porcentaje y una Nota que puede quedar vacía.
- **Porcentaje**: peso de una Evaluacion dentro de la nota final de la materia; número mayor que 0 y menor o igual que 100, con máximo 2 decimales.
- **Evaluacion_Calificada**: Evaluacion con un Porcentaje válido y una Nota válida.
- **Evaluacion_Pendiente**: Evaluacion con un Porcentaje válido y el campo de Nota vacío.
- **Porcentaje_Evaluado**: suma de los Porcentajes de las Evaluaciones_Calificadas.
- **Porcentaje_Registrado**: suma de los Porcentajes de las Evaluaciones_Calificadas y de las Evaluaciones_Pendientes.
- **Porcentaje_Restante**: 100 menos el Porcentaje_Evaluado. Incluye el Porcentaje de las Evaluaciones_Pendientes y el porcentaje que aún no se ha registrado.
- **Nota_Acumulada**: suma, para cada Evaluacion_Calificada, de su Nota multiplicada por su Porcentaje y dividida entre 100.
- **Nota_Necesaria**: nota que el estudiante debe obtener en todo el Porcentaje_Restante para que su nota final sea igual a la Nota_Minima. Su valor exacto es (Nota_Minima − Nota_Acumulada) × 100 / Porcentaje_Restante.
- **Texto_Guia**: texto gris que se muestra dentro de un campo de Nota vacío (atributo `placeholder`) y que desaparece cuando el usuario escribe una Nota.
- **Materia_Cursada**: materia registrada en la Pestaña_Promedio con un nombre opcional, una Nota final y unos Creditos.
- **Creditos**: número entero entre 1 y 15, ambos incluidos, que indica el peso de una Materia_Cursada en el promedio.
- **Promedio_Ponderado**: suma de (Nota × Creditos) de cada Materia_Cursada dividida entre la suma de sus Creditos.
- **Analizador_Numerico**: componente de la Calculadora que convierte el texto escrito por el usuario en un número.
- **Mensaje_Explicativo**: texto en español que acompaña cada resultado y explica con palabras qué significa.
- **Almacenamiento_Local**: el almacenamiento localStorage del navegador.
- **Truncar_2**: redondear hacia abajo a 2 decimales (por ejemplo, 2,9975 queda en 2,99).
- **Redondear_Arriba_2**: obtener el menor número con 2 decimales que sea mayor o igual al valor exacto (por ejemplo, 3,4286 queda en 3,43 y 3,0 queda en 3,00).

## Requirements

### Requirement 1: Nota mínima de aprobación compartida

**User Story:** Como estudiante, quiero definir la nota mínima de aprobación de mi universidad, para que ambos cálculos usen el mismo criterio.

#### Acceptance Criteria

1. WHEN la Calculadora se abre sin una Nota_Minima guardada, THE Calculadora SHALL usar 3,0 como Nota_Minima.
2. THE Calculadora SHALL mostrar un campo de Nota_Minima visible desde ambas pestañas.
3. WHEN el usuario escribe una Nota válida en el campo de Nota_Minima, THE Calculadora SHALL recalcular los resultados de la Pestaña_Materia y de la Pestaña_Promedio con la nueva Nota_Minima.
4. IF el usuario escribe en el campo de Nota_Minima un valor que no es una Nota válida, THEN THE Calculadora SHALL mostrar junto al campo el mensaje "La nota mínima debe estar entre 0,0 y 5,0" y conservar la última Nota_Minima válida para los cálculos.

### Requirement 2: Navegación entre pestañas

**User Story:** Como estudiante, quiero cambiar entre "Por materia" y "Promedio general", para usar cada calculadora por separado.

#### Acceptance Criteria

1. THE Calculadora SHALL mostrar dos pestañas con los títulos "Por materia" y "Promedio general".
2. WHEN el usuario selecciona una pestaña, THE Calculadora SHALL mostrar el contenido de esa pestaña y ocultar el contenido de la otra.
3. WHEN la Calculadora se abre sin una pestaña activa guardada, THE Calculadora SHALL mostrar la pestaña "Por materia".
4. THE Calculadora SHALL permitir activar cada pestaña con el teclado (tecla Tab para llegar a ella y tecla Enter o Espacio para seleccionarla).
5. WHEN el usuario cambia de pestaña, THE Calculadora SHALL conservar los datos escritos en la pestaña que se oculta.

### Requirement 3: Entrada de números decimales

**User Story:** Como estudiante, quiero escribir las notas con coma o con punto, para no preocuparme por el formato del teclado.

#### Acceptance Criteria

1. THE Calculadora SHALL usar `inputmode="decimal"` en todos los campos que reciben una Nota o un Porcentaje.
2. WHEN el Analizador_Numerico recibe un texto con coma decimal (por ejemplo "3,5"), THE Analizador_Numerico SHALL producir el mismo número que para el texto con punto decimal ("3.5").
3. WHEN el Analizador_Numerico recibe un texto con espacios al inicio o al final, THE Analizador_Numerico SHALL ignorar esos espacios.
4. IF el Analizador_Numerico recibe un texto vacío, con letras, con más de un separador decimal o con más de 2 decimales, THEN THE Analizador_Numerico SHALL indicar que el valor no es válido.
5. THE Calculadora SHALL mostrar todos los números de los resultados con coma decimal y exactamente 2 decimales (por ejemplo "3,40").
6. FOR ALL números válidos con máximo 2 decimales entre 0 y 100, THE Analizador_Numerico SHALL producir el número original al analizar el texto que la Calculadora genera al mostrarlo (ida y vuelta).

### Requirement 4: Registro de evaluaciones calificadas y pendientes

**User Story:** Como estudiante, quiero registrar tanto las evaluaciones que ya me calificaron como las que tengo pendientes, para que la calculadora sepa cuánto llevo y cuánto me falta.

#### Acceptance Criteria

1. THE Pestaña_Materia SHALL permitir escribir un nombre opcional para la materia.
2. WHEN el usuario pulsa el botón "Agregar evaluación", THE Pestaña_Materia SHALL agregar una fila con campos vacíos para nombre, Nota y Porcentaje.
3. WHEN el usuario pulsa el botón "Eliminar" de una fila, THE Pestaña_Materia SHALL quitar esa Evaluacion y recalcular los resultados.
4. WHEN el usuario cambia la Nota o el Porcentaje de una Evaluacion, THE Pestaña_Materia SHALL recalcular los resultados sin necesidad de pulsar otro botón.
5. WHEN una Evaluacion tiene un Porcentaje válido y el campo de Nota vacío, THE Pestaña_Materia SHALL tratarla como Evaluacion_Pendiente sin marcar el campo de Nota como inválido.
6. IF una Evaluacion tiene un campo de Nota no vacío que no es una Nota válida, THEN THE Pestaña_Materia SHALL marcar el campo como inválido, mostrar el mensaje "La nota debe estar entre 0,0 y 5,0" y excluir esa Evaluacion de todos los cálculos.
7. IF una Evaluacion tiene un campo de Porcentaje no vacío que no es un Porcentaje válido, THEN THE Pestaña_Materia SHALL marcar el campo como inválido, mostrar el mensaje "El porcentaje debe ser mayor que 0 y máximo 100" y excluir esa Evaluacion de todos los cálculos.
8. IF una Evaluacion tiene una Nota válida y el campo de Porcentaje vacío, THEN THE Pestaña_Materia SHALL mostrar el mensaje "Escribe el porcentaje de esta evaluación" y excluir esa Evaluacion de todos los cálculos.
9. WHEN una Evaluacion tiene vacíos los campos de Nota y Porcentaje, THE Pestaña_Materia SHALL excluirla de todos los cálculos sin mostrar mensajes de error.
10. WHEN el usuario pulsa el botón "Limpiar materia", THE Pestaña_Materia SHALL borrar el nombre de la materia y todas las Evaluaciones.

### Requirement 5: Control de la suma de porcentajes

**User Story:** Como estudiante, quiero que la calculadora me avise si los porcentajes no suman 100 %, para detectar evaluaciones que olvidé o que escribí mal.

#### Acceptance Criteria

1. THE Pestaña_Materia SHALL mostrar el Porcentaje_Registrado.
2. WHEN existe al menos una Evaluacion_Calificada o Evaluacion_Pendiente y el Porcentaje_Registrado es menor que 100, THE Pestaña_Materia SHALL mostrar el aviso "Los porcentajes suman {Porcentaje_Registrado} %: faltan {100 − Porcentaje_Registrado} % por registrar.".
3. WHILE el Porcentaje_Registrado es menor que 100, THE Pestaña_Materia SHALL calcular la Nota_Necesaria tratando el porcentaje faltante como parte del Porcentaje_Restante.
4. WHEN el Porcentaje_Registrado es exactamente 100, THE Pestaña_Materia SHALL ocultar el aviso de porcentajes.
5. IF el Porcentaje_Registrado es mayor que 100, THEN THE Pestaña_Materia SHALL mostrar el aviso "Los porcentajes suman {Porcentaje_Registrado} %: sobran {Porcentaje_Registrado − 100} %. Revisa tus evaluaciones." en lugar de la Nota_Necesaria y de su Mensaje_Explicativo.

### Requirement 6: Cálculo de la nota necesaria

**User Story:** Como estudiante, quiero saber qué nota necesito en lo que me falta, para saber si todavía puedo aprobar la materia.

#### Acceptance Criteria

1. THE Pestaña_Materia SHALL calcular la Nota_Acumulada como la suma de Nota × Porcentaje / 100 de las Evaluaciones_Calificadas.
2. THE Pestaña_Materia SHALL mostrar la Nota_Acumulada aplicando Truncar_2 y el Porcentaje_Evaluado con 2 decimales.
3. WHILE el Porcentaje_Restante es mayor que 0 y el Porcentaje_Registrado es menor o igual que 100, THE Pestaña_Materia SHALL calcular la Nota_Necesaria con la fórmula (Nota_Minima − Nota_Acumulada) × 100 / Porcentaje_Restante.
4. WHILE el Porcentaje_Restante es mayor que 0 y el Porcentaje_Registrado es menor o igual que 100, THE Pestaña_Materia SHALL mostrar la Nota_Necesaria aplicando Redondear_Arriba_2 sobre su valor exacto.
5. THE Pestaña_Materia SHALL calcular la Nota_Necesaria de forma que errores de redondeo del punto flotante no cambien el resultado mostrado (por ejemplo, una Nota_Necesaria exacta de 3,00 se muestra como "3,00" y no como "3,01").
6. WHEN no hay Evaluaciones_Calificadas, THE Pestaña_Materia SHALL mostrar como Nota_Necesaria la Nota_Minima sobre el 100 % de la materia.

### Requirement 7: Mensajes explicativos de la materia

**User Story:** Como estudiante, quiero que el resultado se explique con palabras, para entender mi situación sin hacer cuentas.

#### Acceptance Criteria

1. WHILE el Porcentaje_Restante es mayor que 0 y el Porcentaje_Registrado es menor o igual que 100, WHEN el valor exacto de la Nota_Necesaria es mayor que 0 y menor o igual que 5,0, THE Pestaña_Materia SHALL mostrar un Mensaje_Explicativo con la forma "Necesitas sacar {Nota_Necesaria} en el {Porcentaje_Restante} % restante para aprobar con {Nota_Minima}.".
2. WHILE el Porcentaje_Restante es mayor que 0 y el Porcentaje_Registrado es menor o igual que 100, WHEN el valor exacto de la Nota_Necesaria es menor o igual que 0, THE Pestaña_Materia SHALL mostrar un Mensaje_Explicativo que indique que el estudiante ya aprobó la materia con la Nota_Acumulada, sin importar la nota que saque en el Porcentaje_Restante.
3. WHILE el Porcentaje_Restante es mayor que 0 y el Porcentaje_Registrado es menor o igual que 100, WHEN el valor exacto de la Nota_Necesaria es mayor que 5,0, THE Pestaña_Materia SHALL mostrar un Mensaje_Explicativo que indique que no es posible aprobar porque se necesitaría más de 5,0, e incluir la nota final máxima posible (Nota_Acumulada + 5,0 × Porcentaje_Restante / 100, con Truncar_2).
4. WHEN el Porcentaje_Evaluado es exactamente 100 y la Nota_Acumulada es mayor o igual que la Nota_Minima, THE Pestaña_Materia SHALL mostrar un Mensaje_Explicativo que indique que la materia está completa y aprobada con la Nota_Acumulada.
5. WHEN el Porcentaje_Evaluado es exactamente 100 y la Nota_Acumulada es menor que la Nota_Minima, THE Pestaña_Materia SHALL mostrar un Mensaje_Explicativo que indique que la materia está completa y reprobada con la Nota_Acumulada.
6. THE Pestaña_Materia SHALL distinguir visualmente los estados "puedes aprobar", "ya aprobaste" y "no es posible aprobar o reprobada" con un color y un texto, sin depender solo del color.

### Requirement 8: Nota necesaria en las evaluaciones pendientes

**User Story:** Como estudiante, quiero ver la nota que necesito directamente en las casillas de las evaluaciones pendientes, para saber cuánto debo sacar en cada una sin buscar el resultado.

#### Acceptance Criteria

1. WHILE la Pestaña_Materia muestra una Nota_Necesaria cuyo valor exacto es mayor que 0 y menor o igual que 5,0, THE Pestaña_Materia SHALL mostrar en el campo de Nota de cada Evaluacion_Pendiente un Texto_Guia con la Nota_Necesaria aplicando Redondear_Arriba_2 y coma decimal (por ejemplo "3,43").
2. WHILE la Pestaña_Materia muestra una Nota_Necesaria cuyo valor exacto es menor o igual que 0, THE Pestaña_Materia SHALL mostrar "0,00" como Texto_Guia en el campo de Nota de cada Evaluacion_Pendiente.
3. WHILE la Pestaña_Materia muestra una Nota_Necesaria cuyo valor exacto es mayor que 5,0, THE Pestaña_Materia SHALL mostrar "> 5,00" como Texto_Guia en el campo de Nota de cada Evaluacion_Pendiente.
4. IF el Porcentaje_Registrado es mayor que 100, THEN THE Pestaña_Materia SHALL dejar sin Texto_Guia los campos de Nota de las Evaluaciones_Pendientes.
5. THE Calculadora SHALL mostrar el Texto_Guia en color gris, distinto del color de las Notas escritas por el usuario.
6. WHEN el usuario escribe una Nota en una Evaluacion_Pendiente, THE Pestaña_Materia SHALL recalcular la Nota_Necesaria y actualizar el Texto_Guia de las demás Evaluaciones_Pendientes.
7. WHILE existe al menos una Evaluacion_Pendiente con Texto_Guia, THE Pestaña_Materia SHALL mostrar también la Nota_Necesaria en el Mensaje_Explicativo, para que la información no dependa solo del Texto_Guia.

### Requirement 9: Registro de materias para el promedio

**User Story:** Como estudiante, quiero registrar mis materias con su nota final y sus créditos, para calcular mi promedio del semestre.

#### Acceptance Criteria

1. WHEN el usuario pulsa el botón "Agregar materia", THE Pestaña_Promedio SHALL agregar una fila vacía con campos para nombre, Nota y Creditos.
2. WHEN el usuario pulsa el botón "Eliminar" de una fila, THE Pestaña_Promedio SHALL quitar esa Materia_Cursada y recalcular el Promedio_Ponderado.
3. WHEN el usuario cambia la Nota o los Creditos de una Materia_Cursada, THE Pestaña_Promedio SHALL recalcular el Promedio_Ponderado sin necesidad de pulsar otro botón.
4. THE Pestaña_Promedio SHALL usar `inputmode="numeric"` en los campos de Creditos.
5. IF una Materia_Cursada tiene una Nota fuera del rango de 0,0 a 5,0, THEN THE Pestaña_Promedio SHALL marcar el campo como inválido, mostrar el mensaje "La nota debe estar entre 0,0 y 5,0" y excluir esa Materia_Cursada del cálculo.
6. IF una Materia_Cursada tiene Creditos que no son un número entero entre 1 y 15, THEN THE Pestaña_Promedio SHALL marcar el campo como inválido, mostrar el mensaje "Los créditos deben ser un número entero entre 1 y 15" y excluir esa Materia_Cursada del cálculo.
7. WHEN el usuario pulsa el botón "Limpiar materias", THE Pestaña_Promedio SHALL borrar todas las Materias_Cursadas.

### Requirement 10: Cálculo del promedio ponderado

**User Story:** Como estudiante, quiero ver mi promedio ponderado por créditos y si está por encima de la nota mínima, para saber cómo voy en el semestre.

#### Acceptance Criteria

1. THE Pestaña_Promedio SHALL calcular el Promedio_Ponderado como la suma de Nota × Creditos de las Materias_Cursadas válidas dividida entre la suma de sus Creditos.
2. THE Pestaña_Promedio SHALL mostrar el Promedio_Ponderado aplicando Truncar_2 y el total de Creditos de las Materias_Cursadas válidas.
3. WHEN existe al menos una Materia_Cursada válida, THE Pestaña_Promedio SHALL mostrar un Mensaje_Explicativo con la forma "Tu promedio ponderado es {Promedio_Ponderado} con {total de Creditos} créditos.".
4. WHEN el Promedio_Ponderado es mayor o igual que la Nota_Minima, THE Pestaña_Promedio SHALL indicar con texto y color que el promedio está por encima de la nota mínima.
5. WHEN el Promedio_Ponderado es menor que la Nota_Minima, THE Pestaña_Promedio SHALL indicar con texto y color que el promedio está por debajo de la nota mínima.
6. IF no existe ninguna Materia_Cursada válida, THEN THE Pestaña_Promedio SHALL mostrar el mensaje "Agrega al menos una materia con nota y créditos para calcular tu promedio." y no mostrar ningún Promedio_Ponderado.
7. THE Pestaña_Promedio SHALL producir un Promedio_Ponderado mayor o igual que la menor Nota y menor o igual que la mayor Nota de las Materias_Cursadas válidas.

### Requirement 11: Guardado en el navegador

**User Story:** Como estudiante, quiero que mis datos sigan ahí cuando vuelva a abrir la página, para no escribirlos otra vez.

#### Acceptance Criteria

1. WHEN el usuario cambia la Nota_Minima, la pestaña activa, los datos de la Pestaña_Materia o los datos de la Pestaña_Promedio, THE Calculadora SHALL guardar esos datos en el Almacenamiento_Local.
2. WHEN la Calculadora se abre y el Almacenamiento_Local contiene datos guardados válidos, THE Calculadora SHALL restaurar la Nota_Minima, la pestaña activa, la materia con sus Evaluaciones_Calificadas y Evaluaciones_Pendientes, y las Materias_Cursadas.
3. IF los datos del Almacenamiento_Local no se pueden leer o tienen un formato inválido, THEN THE Calculadora SHALL iniciar con los valores por defecto sin mostrar errores de JavaScript.
4. IF el Almacenamiento_Local no está disponible o rechaza el guardado, THEN THE Calculadora SHALL seguir calculando con normalidad y mostrar el aviso "No se pudieron guardar tus datos en este navegador.".
5. THE Calculadora SHALL guardar únicamente Nota_Minima, pestaña activa, nombres de materias y evaluaciones, Notas, Porcentajes y Creditos, sin datos personales.

### Requirement 12: Compatibilidad y diseño adaptable

**User Story:** Como estudiante, quiero abrir la calculadora en mi celular o en el computador sin instalar nada, para usarla en cualquier momento.

#### Acceptance Criteria

1. WHEN el usuario abre index.html con doble clic desde el disco (file://), THE Calculadora SHALL funcionar sin errores en la consola del navegador.
2. WHEN el usuario abre la Calculadora publicada en GitHub Pages, THE Calculadora SHALL funcionar sin errores en la consola del navegador.
3. THE Calculadora SHALL mostrar todo su contenido sin desplazamiento horizontal en pantallas de 360 px de ancho o más.
4. THE Calculadora SHALL mostrar todo el texto de la interfaz en español.
5. THE Calculadora SHALL asociar cada campo de entrada con una etiqueta visible que describa el dato que pide.
