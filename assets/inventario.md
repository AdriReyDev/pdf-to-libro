# Inventario del original → libro

Una fila por apartado, dato, ejemplo, tabla, figura o corrección del PDF original. Ningún destino puede quedar vacío.
Se valida con `scripts/completitud.py original.pdf libro.pdf --inventario inventario.md`.

| Elemento del original (pág.) | Tipo | Sección del libro |
|---|---|---|
| 1. Introducción (p. 1) | apartado | U1 · 1.1 |
| Ejemplo «Hola mundo» (p. 2) | ejemplo | U1 · 1.3, Listado 1.1 |
| Dato: 4 hilos por defecto (p. 3) | dato | U1 · 1.4 |
| Error del original en la p. 5 | corrección | U2 · 2.2 (¡Atención!) + anexo de validación |
