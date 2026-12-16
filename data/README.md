# Conocimiento de DUCK-IA

Este directorio contiene material educativo original preparado para experimentar con el prototipo neuronal.

## Preparar el conjunto de entrenamiento

Desde la raíz del repositorio ejecuta:

```bash
node duckia_core_js/prepare-corpus.js
```

El programa combina `corpus.txt` y `knowledge_extra.txt`, normaliza espacios y elimina párrafos exactamente repetidos (ignorando mayúsculas y minúsculas). El resultado se guarda en `prepared_corpus.txt`.

Para preparar otros archivos de texto:

```bash
node duckia_core_js/prepare-corpus.js --sources data/archivo1.txt data/archivo2.txt
```

## Entrenar con el corpus preparado

```bash
node duckia_core_js/train.js --data data/prepared_corpus.txt
```

El entrenamiento guarda el checkpoint y el tokenizador en `duckia_core_js/`.

## Criterios de calidad

- Usa textos propios, de dominio público o con permiso/licencia compatible.
- Registra la fuente, autoría y licencia de cada conjunto que incorpores.
- No incluyas contraseñas, datos personales, conversaciones privadas ni información sensible.
- Revisa exactitud, actualidad, sesgos y duplicados antes de entrenar.
- La eliminación de duplicados y la pérdida de validación no garantizan que el modelo aprenda hechos correctos.

El modelo actual predice caracteres a partir de un corpus pequeño. Este conjunto de datos sirve para experimentación y aprendizaje, no para afirmar que DUCK-IA ya sea un modelo conversacional avanzado.
