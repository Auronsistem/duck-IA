# Conocimiento de DUCK-IA

Este directorio contiene material educativo original preparado para experimentar con el prototipo neuronal.

## Preparar el conjunto de entrenamiento

Desde la raíz del repositorio ejecuta:

```bash
node duckia_core_js/prepare-corpus.js
```

El programa lee `sources.json`, exige que cada archivo esté aprobado y tenga título, autoría y licencia, normaliza espacios y elimina párrafos exactamente repetidos. El manifiesto registra el corpus educativo, el material complementario, el vocabulario técnico en español y ejemplos originales de conversación e instrucciones. Genera `prepared_corpus.txt` y `prepared_corpus.txt.manifest.json`, con hashes SHA-256 y estadísticas por fuente.

Para preparar otros archivos de texto:

```bash
node duckia_core_js/prepare-corpus.js --sources data/archivo1.txt data/archivo2.txt
```

## Entrenar con el corpus preparado

```bash
node duckia_core_js/train-transformer.js --data data/prepared_corpus.txt --steps 1000 --sequence-length 32 --d-model 32 --heads 4 --layers 1
```

El entrenamiento guarda un checkpoint JSON y el tokenizador en las rutas configuradas con `--out` y `--tokenizer-out`. Ejemplo:\n\n```bash\nnode duckia_core_js/train-transformer.js --data data/prepared_corpus.txt --steps 1000 --sequence-length 32 --d-model 32 --heads 4 --layers 1 --out checkpoints/duckia-transformer.json --tokenizer-out checkpoints/duckia-tokenizer.json\nnode duckia_core_js/evaluate-transformer.js --data data/prepared_corpus.txt --model checkpoints/duckia-transformer.json --tokenizer checkpoints/duckia-tokenizer.json\n```

## Criterios de calidad

- Usa textos propios, de dominio público o con permiso/licencia compatible.
- Registra la fuente, autoría y licencia de cada conjunto que incorpores.
- No incluyas contraseñas, datos personales, conversaciones privadas ni información sensible.
- Revisa exactitud, actualidad, sesgos y duplicados antes de entrenar.
- La eliminación de duplicados y la pérdida de validación no garantizan que el modelo aprenda hechos correctos.

El Transformer actual es pequeño y se entrena con un corpus limitado. Sirve para validar la arquitectura y el flujo de entrenamiento; todavía no es un modelo conversacional avanzado y no se conecta al chat público.
