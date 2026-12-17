# DUCK-IA CORE — cerebro experimental en JavaScript

DUCK-IA desarrolla su motor con JavaScript y Node.js. No utiliza otro chatbot ni un proveedor de modelos generativos para responder.

## Componentes
- `transformer.js`: decoder Transformer causal pequeño con atención multi-cabeza y entrenamiento diferenciable.
- `train-transformer.js`: entrenamiento por lotes de secuencias con checkpoints e informe.
- `evaluate-transformer.js`: pérdida y perplejidad sobre texto reservado.
- `transformer-runtime.js`: generación experimental con memoria temporal de contexto.
- `spellcheck.js`: corrección ortográfica conservadora y contextual para español.
- `readiness-gate.js`: bloquea la activación pública hasta cumplir criterios técnicos y revisión humana.
- `neural.js`: predictor léxico anterior, conservado solo como prototipo experimental.
- `tokenizer.js`: tokenizador léxico de palabras, signos y espacios.
- `train.js` / `evaluate.js`: entrenamiento y evaluación del predictor anterior.
- `knowledge.js`: buscador local de párrafos con ranking y equivalencias en español.
- `wikipedia.js`: recuperación de entradas enciclopédicas en español como fuente adicional.
- `memory.js`: memoria temporal de la sesión de entrenamiento/prueba.
- `runtime.js`: carga el checkpoint neuronal.
- `api/chat.js`: primero consulta la base propia y, cuando no encuentra información, intenta localizar una entrada de Wikipedia y muestra su enlace de origen.

## Conocimiento del chat web

El corpus de DUCK-IA está escrito para el proyecto e incluye aprendizaje, matemáticas, ciencia, historia, astronomía, biología, química, física, geografía, economía básica, filosofía, arte, literatura, música, Internet y programación.

Cuando la base propia no contiene un tema, DUCK-IA puede recuperar el resumen introductorio de una entrada de Wikipedia en español. La aplicación muestra el título y el enlace de la fuente. Wikipedia es una enciclopedia colaborativa; la información importante debe contrastarse con fuentes especializadas.

Esta recuperación amplía los temas disponibles, pero no convierte el sistema en un modelo generativo completo. DUCK-IA todavía no redacta razonamientos complejos con una red neuronal propia. El chat combina recuperación local y consulta de fuentes abiertas, no un LLM entrenado a gran escala.

## Entrenar el prototipo neuronal

Requisitos: Node.js 18 o superior y una computadora con CPU.

Desde la raíz del repositorio:

```cmd
node duckia_core_js/prepare-corpus.js\nnode duckia_core_js/train-transformer.js --data data/prepared_corpus.txt --steps 1000 --batch-size 4 --sequence-length 32 --d-model 32 --heads 4 --layers 1
```

El entrenamiento crea un checkpoint JSON y su tokenizador en las rutas indicadas por `--out` y `--tokenizer-out`. El modelo se mantiene experimental y no se usa en el chat público. El corpus de entrenamiento debe ser texto propio o material cuyo uso esté autorizado. No añadas contraseñas, datos personales ni conversaciones privadas.

## Probar el prototipo Transformer\n\n```cmd\nnode duckia_core_js/evaluate-transformer.js --data data/prepared_corpus.txt --model checkpoints/duckia-transformer.json --tokenizer checkpoints/duckia-transformer-tokenizer.json\n```\n\nLa pérdida de siguiente token no mide por sí sola comprensión, veracidad ni calidad conversacional.\n\n## Probar el predictor neuronal anterior

```cmd
node duckia_core_js/chat.js
```

Escribe `/limpiar` para borrar la memoria temporal o `/salir` para terminar.

## Herramientas de la interfaz

El panel Complementos incluye accesos al repositorio GitHub, al proyecto Supabase y al panel de Vercel, además de una calculadora integrada, una consulta enciclopédica y selección de archivos. Los accesos externos abren sus plataformas: no representan una autorización automática.

## Pruebas

```cmd
node duckia_core_js/selftest.js
node duckia_core_js/api-selftest.js
```

GitHub Actions ejecuta las pruebas del núcleo, la API y un entrenamiento pequeño.

## Próximas etapas
1. Ampliar y revisar el corpus propio con referencias fiables.
2. Mejorar el tokenizador y la arquitectura neuronal.
3. Preparar conjuntos de evaluación para medir calidad y errores.
4. Conectar análisis de documentos e imágenes con permisos y límites claros.
5. Integrar la red neuronal propia en el chat solo cuando supere pruebas de calidad.

## Etapa 11 — señales de mejora y memoria

- El chat conserva el contexto reciente que envía el cliente y la tabla de conversaciones guarda el historial del usuario autenticado.
- Las respuestas del chat muestran controles **Útil / No útil**. El voto se guarda en `duckia_answer_feedback`, vinculado al usuario, conversación e índice del mensaje; no se almacena una copia adicional del texto privado.
- Ejecuta `duckia_core_js/feedback-schema.sql` en el SQL Editor de Supabase para crear la tabla y sus políticas RLS.
- Las valoraciones son señales para revisión humana. No entrenan automáticamente la red neuronal ni convierten una respuesta votada como útil en conocimiento verificado. Los cambios al corpus y los reentrenamientos siguen siendo procesos revisados y separados.

## Etapa 13 — búsqueda y consulta de información

- La recuperación local sigue teniendo prioridad para responder con el corpus propio.
- Para preguntas generales sin coincidencia local, DUCK-IA consulta Wikipedia en español y devuelve el título y el enlace de la entrada.
- Cuando la pregunta solicita expresamente estudios, papers o evidencia científica, DUCK-IA intenta localizar publicaciones en OpenAlex. Si existe un resumen público, reconstruye el abstract; también muestra autores, año y DOI o página de origen cuando están disponibles.
- Las consultas externas tienen tiempo límite y fallan de forma controlada: si una fuente no responde, DUCK-IA continúa con las alternativas disponibles.
- Un resultado de búsqueda es material de referencia, no una verificación automática de su exactitud. El usuario debe revisar el artículo original y contrastar fuentes, especialmente en temas importantes.
- Pruebas automatizadas cubren el adaptador de Wikipedia y la reconstrucción de metadatos académicos de OpenAlex.

## Etapa 14 — seguridad, privacidad y límites operativos

- La API de chat solo acepta POST, valida roles y tamaños de mensajes, limita el cuerpo a 64 KiB y devuelve errores JSON sin almacenar el texto de la solicitud en logs propios.
- Se añaden comprobación de origen cuando el navegador envía el encabezado Origin y cabeceras HTTP defensivas.
- Hay un límite de 30 solicitudes por minuto por IP como protección básica en memoria. En funciones serverless puede reiniciarse y no sustituye un limitador persistente distribuido; para producción con alto tráfico debe migrarse a un servicio de límites compartido.
- Las claves privilegiadas de Supabase, GitHub y Vercel no deben exponerse en el navegador. Las integraciones externas requieren autorización del servidor y permisos mínimos.
- Las valoraciones de respuestas se vinculan al usuario mediante RLS. No se debe introducir información personal o secreta en el corpus de entrenamiento.
- Los resultados externos son referencias, no garantías de veracidad. Las decisiones importantes requieren contraste con fuentes primarias.
