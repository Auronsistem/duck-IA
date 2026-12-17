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
node duckia_core_js/train-transformer.js --data data/prepared_corpus.txt --steps 1000 --sequence-length 32 --d-model 32 --heads 4 --layers 1
```

El entrenamiento guarda un checkpoint JSON y el tokenizador en las rutas configuradas con `--out` y `--tokenizer-out`. Evalúa después con `node duckia_core_js/evaluate-transformer.js` usando un conjunto reservado.

## Criterios de calidad

- Usa textos propios, de dominio público o con permiso/licencia compatible.
- Registra la fuente, autoría y licencia de cada conjunto que incorpores.
- No incluyas contraseñas, datos personales, conversaciones privadas ni información sensible.
- Revisa exactitud, actualidad, sesgos y duplicados antes de entrenar.
- La eliminación de duplicados y la pérdida de validación no garantizan que el modelo aprenda hechos correctos.

El Transformer actual es pequeño y se entrena con un corpus limitado. Sirve para validar la arquitectura y el flujo de entrenamiento; todavía no es un modelo conversacional avanzado y no se conecta al chat público.
