---
inclusion: always
---
# Estructura del proyecto

Organización simple para trabajar entre dos personas sin pisarnos los cambios en GitHub:

- `index.html`: estructura principal de la página, configuración de nota mínima y las dos pestañas ("Por materia" y "Promedio general").
- `styles.css`: estilos generales, colores y diseño adaptable a celular.
- `js/app.js`: maneja el cambio de pestaña y la nota mínima compartida.
- `js/materia.js`: cálculos e interfaz de la pestaña "Por materia" (Desarrollador A).
- `js/promedio.js`: cálculos e interfaz de la pestaña "Promedio general" (Desarrollador B).
- `tests/test.html`: página sencilla para verificar que las fórmulas calculen bien.