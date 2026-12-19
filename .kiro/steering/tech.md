---
inclusion: always
---
# Reglas técnicas (obligatorias)

- Solo debe usarse HTML5, CSS3 y JavaScript puro. Prohibido: frameworks, librerías, CDNs, npm, TypeScript, Tailwind, Bootstrap, bundlers o compiladores.
- Prohibido import/export y type="module": index.html debe abrir con doble clic (file://) sin errores de CORS y también en GitHub Pages.
- Scripts co `<script defer>` en el orden definido en structure.md.
- Entrada de números: aceptar coma o punto decimal ("3,5" = `3.5`) y usar inputmode="decimal". Notas entre 0.0 y 5.0.
- La nota necesaria se redondea hacia arriba a 2 decimales.
- Diseño responsivo desde 360 px de ancho, con variables CSS en "styles.css".
- Pruebas en "tests/test.html" con un mini runner propio, sin librerías.
- Si una tarea parece necesitar una librería o npm, detente y pregunta.
- Escribe "requirements.md", "design.md" y "tasks.md" en español.