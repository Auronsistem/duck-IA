# DUCK-IA CORE — cerebro experimental en JavaScript

DUCK-IA está construyendo un motor propio por etapas, con JavaScript y sin depender de servicios de IA externos para la consulta local.

## Requisitos
- Node.js 18 o superior.
- Una computadora; el primer modelo neuronal es pequeño y usa CPU.

## Componentes
- `neural.js`: red neuronal experimental para predecir el siguiente carácter.
- `tokenizer.js`: tokenizador de caracteres.
- `train.js`: entrenamiento local y evaluación con texto reservado.
- `knowledge.js`: buscador local que recupera fragmentos relevantes del corpus propio.
- `memory.js`: memoria temporal limitada a una sesión.
- `runtime.js`: carga el checkpoint neuronal entrenado.
- `chat.js`: consola para probar el prototipo neuronal.
- `selftest.js`: pruebas automáticas del motor, memoria y recuperación.

## Conocimiento local del chat web

El endpoint `api/chat.js` utiliza `knowledge.js` y el corpus `data/corpus.txt`. No envía los mensajes a un proveedor externo. Busca coincidencias en los párrafos propios y devuelve los fragmentos relevantes. Si no encuentra información suficiente, lo indica en vez de inventar una respuesta.

Esta primera conexión es un motor de recuperación, no razonamiento neuronal. Es una etapa útil para que DUCK-IA responda con contenido verificable mientras se mejora el modelo neuronal.

## Entrenar el prototipo neuronal

El repositorio incluye una semilla educativa original en español. Es pequeña y limitada: no es una enciclopedia ni garantiza respuestas útiles. Para ampliar el entrenamiento, añade únicamente texto propio o material autorizado. No incluyas contraseñas, datos personales ni conversaciones privadas.

Desde la raíz del repositorio:

```cmd
node duckia_core_js/train.js --data data/corpus.txt --steps 5000 --validation-ratio 0.1
```

Se generan `duckia_core_js/checkpoint.json` y `duckia_core_js/tokenizer.json`. No subas corpus privados ni checkpoints grandes al repositorio.

## Probar el modelo neuronal

```cmd
node duckia_core_js/chat.js
```

Escribe `/limpiar` para borrar la memoria temporal o `/salir` para terminar. La memoria vive solo en el proceso actual.

## Limitaciones actuales

El modelo neuronal aprende a predecir el siguiente carácter; todavía no comprende el significado ni razona como un asistente moderno. El chat web usa por ahora recuperación de texto local, no el generador neuronal. El corpus es pequeño y cubre solo aprendizaje, matemáticas, ciencia, tecnología, escritura, medio ambiente, proyectos y pensamiento crítico.

## Pruebas

```cmd
node duckia_core_js/selftest.js
```

GitHub Actions ejecuta las pruebas y un entrenamiento corto del modelo cuando cambian los archivos del núcleo o el corpus.

## Próximas etapas
1. Ampliar el corpus con contenido original y autorizado.
2. Medir calidad y cobertura con preguntas de prueba.
3. Mejorar la arquitectura neuronal y la tokenización.
4. Integrar el modelo neuronal en el servicio de inferencia solo después de validar su calidad y rendimiento.
