# DUCKIA by Banano Studio

Primera versión de la interfaz de DUCKIA, una experiencia de chat adaptable a escritorio y móvil.

## Estado actual

- Interfaz de chat y pantalla de bienvenida.
- Nueva conversación e historial local en el navegador.
- Diseño adaptable a móvil y escritorio.
- Persistencia temporal de conversaciones mediante `localStorage`.

## Próximos pasos

1. Conectar este repositorio con el proyecto de Vercel destinado a DUCKIA.
2. Configurar Supabase para cuentas y sincronización segura del historial.
3. Conectar un proveedor de modelos de IA desde una función de servidor.
4. Añadir controles de privacidad y gestión de conversaciones.

## Importante

La interfaz actual es una vista previa funcional. Todavía no está conectada a un modelo de IA ni sincroniza conversaciones con Supabase. No se deben incluir claves privadas o secretas en el código del navegador.


## Etapa 12 — administrador de complementos

- La interfaz incluye un registro de complementos locales: Enciclopedia (acceso de consulta desde el chat), Calculadora y Archivos.
- Cada uno puede activarse o desactivarse desde Complementos. Las preferencias se guardan en el navegador actual con la clave `duckia_plugins_v1`.
- GitHub, Supabase, Vercel y Google Drive aparecen como integraciones externas pendientes de autorización segura del lado del servidor. No se consideran conectadas ni se solicitan tokens dentro del chat.
- La activación local solo habilita el acceso a las funciones ya presentes en la interfaz; no crea por sí sola una integración API ni otorga permisos a servicios externos.

## Etapa 15 — pruebas finales y lanzamiento

- GitHub Actions valida la sintaxis JavaScript de la página, las pruebas del núcleo, tokenizador y API, prepara el corpus, entrena un modelo de inicio y genera su evaluación.
- El flujo de CI es de solo lectura sobre la rama principal. Los artefactos del modelo se guardan en GitHub Actions y no se intentan insertar automáticamente en `main`, evitando conflictos entre commits y ejecuciones concurrentes.
- Última ejecución de validación: **correcta** (commit `d60f136a4474a90a8ffc60d9b36381a6252a7c8a`). Pasaron todos los pasos de prueba, entrenamiento y evaluación.
- La publicación de producción de esta revisión quedó pendiente: Vercel rechazó la creación manual del despliegue por alcanzar el límite diario de la API de despliegues del plan. El último despliegue de producción verificado corresponde a una revisión anterior; no se declara publicada esta revisión hasta que Vercel la construya.
- Antes de anunciar el lanzamiento público, comprobar inicio de sesión, chat, subida de archivos, tema claro/oscuro, votos de respuestas y búsquedas desde un navegador real.

## Etapa 16 — lectura de documentos e imágenes

- Los archivos PDF (hasta 12 páginas), DOCX, TXT y CSV se procesan en el navegador para extraer texto. El texto extraído se envía junto con la pregunta a la API de DUCK-IA.
- Las imágenes JPG, PNG, WEBP y GIF se pueden guardar en el bucket privado y se intenta reconocer texto en español e inglés mediante OCR en el navegador. Esto permite consultar texto visible, pero no equivale a comprensión visual de escenas, gráficos o fotografías.
- La API responde con fragmentos relevantes del documento usando búsqueda extractiva. No se presenta como un resumen generativo ni como una interpretación semántica completa.
- Se mantienen los límites actuales: cinco cargas por día y 10 MB por archivo. El contenido de los adjuntos se recorta para respetar el límite de mensajes de la API.
- Las bibliotecas de lectura PDF, DOCX y OCR se cargan desde jsDelivr cuando se necesitan; la primera lectura puede requerir conexión a internet.
- Las cargas siguen en Supabase Storage privado, con políticas RLS para que cada cuenta solo pueda acceder a sus propios archivos.

## Etapa 17 — respuestas coherentes y control de relevancia

- Se añadió una calculadora aritmética determinista para expresiones básicas con suma, resta, multiplicación, división y paréntesis. No utiliza la función eval.
- Se endureció el buscador del corpus: las preguntas cortas necesitan coincidencias más completas, para evitar que una palabra aislada provoque respuestas de otro tema.
- Se preservó la expansión de sinónimos, contabilizando la coincidencia como parte del término original.
- Se retiró el generador neuronal experimental del flujo de respuestas públicas. El prototipo de predicción de caracteres aún no tiene calidad conversacional y no debe mostrarse como si fuera una respuesta fiable.
- Se añadieron pruebas de regresión para 4+4, operaciones con paréntesis, división entre cero y preguntas sin coincidencias relevantes.
- Las pruebas de CI del commit 17c28e8 finalizaron correctamente y Vercel publicó ese commit en producción.
- Limitación vigente: la recuperación de textos y Wikipedia no sustituye un modelo generativo general. Para responder de forma natural a preguntas abiertas, crear sitios web, explicar recetas o resolver preguntas históricas complejas, falta integrar y evaluar un modelo conversacional con capacidad real de razonamiento.

## Etapa 18 — DUCK-IA Dialogue Core v1

- Se incorporó un módulo propio de clasificación determinista de intenciones para saludos, confirmaciones breves, solicitudes iniciales de creación de sitios web, una receta básica y una explicación histórica general sobre la colonización de América.
- Las intenciones reconocidas se procesan antes de la recuperación documental, para que una frase breve como “ok” no active una búsqueda temática sin sentido.
- El módulo no es un LLM ni una red neuronal generativa: es una primera capa de diálogo controlada, con respuestas limitadas a intenciones probadas.
- Se agregaron pruebas de regresión en api-selftest.js para las intenciones principales. El despliegue de producción de la revisión de diálogo quedó en estado READY.
- Las preguntas no reconocidas siguen usando el corpus y la consulta enciclopédica; si no hay coincidencia fiable, DUCK-IA debe admitir que no encontró información en lugar de inventar.


## Etapa 19 — DUCK-IA Dialogue Core v2

- Se amplió el reconocimiento de intenciones para identidad, capacidades, ayuda inicial, agradecimientos, despedidas y solicitudes de aclaración.
- Se añadió continuidad básica para “repite” y “hazlo más corto”, usando únicamente la última respuesta del asistente disponible en el historial enviado.
- La API entrega el historial previo al módulo de diálogo para resolver esas referencias sencillas.
- Se agregaron pruebas de regresión para las nuevas intenciones y la continuidad conversacional.
- Esta versión sigue siendo un sistema determinista de reglas y recuperación; no es todavía un modelo generativo general ni aprende automáticamente de las conversaciones.


## Etapa 20 — Continuidad de conversaciones por tema

- El contexto identifica el último tema principal y evita confundirlo con preguntas de seguimiento anteriores.
- Reconoce referencias encadenadas como “¿y su temperatura?” y “¿cómo se compara con el Sol?”.
- Las preguntas de seguimiento se vinculan al tema original para recuperar información pertinente del corpus.
- Se añadieron pruebas de regresión para conversaciones con varios turnos.
- Esto mejora la continuidad, pero no equivale a memoria permanente entre chats ni a razonamiento generativo general.

## Menú de adjuntos del chat

- El botón `+` ofrece accesos a Imágenes, Cámara, Archivos, Buscar información (enciclopedia), Complementos y Código.
- Imágenes y Archivos usan el flujo de carga existente, con almacenamiento privado y el límite de cinco cargas diarias de hasta 10 MB por archivo.
- Cámara solicita una captura desde el dispositivo cuando el navegador lo admite y reutiliza el flujo seguro de carga de imágenes.
- Buscar información abre el inicio de consulta enciclopédica ya disponible; no se presenta como un buscador web general.
- Complementos abre el catálogo existente y Código prepara una solicitud de programación en el chat.
- Los botones `Más` e `Imágenes` de la parte superior de Recientes en la barra lateral no se modificaron; quedan para planificarlos aparte.

## Etapa 21 — propuestas controladas de conocimiento

- Se creó `public.duckia_knowledge_proposals` para recibir aportes con título, explicación y fuente opcional.
- Las propuestas comienzan como `pending`; cada usuario autenticado solo puede consultar sus propias propuestas y enviar nuevas.
- RLS está habilitado. No se concede a los usuarios permiso de actualizar, aprobar o rechazar propuestas; esos cambios quedan reservados a un proceso de revisión privilegiado.
- La interfaz de Complementos incorpora **Conocimiento comunitario**, con formulario y lista del estado de las últimas propuestas propias.
- Los aportes no se agregan automáticamente al corpus ni entrenan pesos neuronales. La conexión del contenido aprobado con el motor de recuperación se implementará después de definir y verificar el flujo de revisión.

## Etapa 22 — revisión y biblioteca aprobada

- Se creó `public.duckia_knowledge_base`, que contiene únicamente propuestas aprobadas y permite lectura pública; solo un administrador autenticado puede insertar mediante RLS.
- Se asignó el rol administrativo mediante `auth.users.raw_app_meta_data` a la cuenta principal de Google vinculada al correo de la cuenta GitHub del proyecto. La autorización usa `app_metadata`, nunca `user_metadata` editable por el usuario.
- El panel **Revisión de conocimientos** solo se muestra cuando el JWT de la sesión contiene `app_metadata.role = admin`. Permite leer propuestas pendientes y aprobar o rechazar cada una.
- La función `duckia_review_knowledge_proposal` usa `SECURITY INVOKER`, valida el rol en el servidor, solo acepta decisiones válidas y registra quién revisó y cuándo. Su ejecución está revocada para `anon` y `PUBLIC`; las políticas RLS permiten actualizar estados e insertar conocimiento aprobado únicamente a administradores.
- Al aprobar, el contenido se copia a `duckia_knowledge_base`. La API consulta esa biblioteca pública de solo lectura, la incorpora al motor de recuperación y mantiene una caché de 60 segundos. Si Supabase no responde, continúa con el corpus local.
- Se añadió una prueba del motor para recuperar contenido nuevo y se desactiva la consulta remota durante el self-test.
- Las fuentes se muestran como parte del contenido recuperado. La aprobación es una revisión editorial del proyecto, no una garantía absoluta de veracidad; conviene contrastar las fuentes.
- Tras asignar el rol administrativo, cerrar sesión y volver a entrar con la cuenta principal de Google para que Supabase emita un JWT actualizado.


## Etapa 23 — transición al cerebro propio en JavaScript

- El objetivo del proyecto es una arquitectura neuronal propia, no un servicio de Python ni un chatbot externo.
- La pasarela de inferencia Python fue retirada de la API pública. El chat conserva sus capas deterministas, recuperación de conocimiento aprobado, calculadora y fuentes abiertas.
- El modelo pequeño de predicción de tokens sigue siendo experimental y no se activa en las respuestas de producción.
- El entrenamiento debe ejecutarse en un entorno de desarrollo o CI; Vercel sirve la aplicación y no se usa para entrenar modelos grandes.

## Etapa 24 — arquitectura Transformer causal en JavaScript

- Se añadió `duckia_core_js/transformer.js`, un decoder Transformer pequeño con embeddings de tokens y posiciones, atención multi-cabeza causal, normalización, red feed-forward y salida de siguiente token.
- El entrenamiento utiliza TensorFlow.js desde Node.js; no requiere instalar Python ni PyTorch en el PC.
- Se añadieron pruebas de forma, probabilidades, un paso de entrenamiento, guardado y carga de checkpoints.
- El Transformer permanece aislado del chat público hasta que un corpus suficiente, evaluaciones de generalización y pruebas humanas demuestren calidad.
- La prueba automática entrena un modelo mínimo y calcula pérdida sobre texto reservado. Es una verificación técnica, no una afirmación de que el modelo ya sea un asistente competente.

## Etapa 25 — procedencia y control del corpus

- Se añadió `data/sources.json` como registro de archivos autorizados para el entrenamiento.
- La preparación del corpus exige aprobación explícita, título, autoría y licencia declarada para cada fuente registrada.
- Cada archivo recibe un hash SHA-256 y estadísticas de caracteres y párrafos; el informe acompaña al corpus preparado.
- Los archivos añadidos mediante `--sources` quedan marcados como no verificados y generan una advertencia para revisar permisos y privacidad.
- La limpieza y la procedencia no prueban que el contenido sea verdadero. La revisión de calidad sigue siendo necesaria.

## Etapa 26 — vocabulario técnico en español

- Se añadió un glosario original de términos científicos, matemáticos, informáticos, biológicos, lingüísticos y sociales.
- El glosario se registra como fuente aprobada y se incorpora tanto a la preparación del corpus como a la recuperación local del chat.
- Se añadieron pruebas para preguntas sobre entropía y compiladores, además de conservar la prueba que evita responder con fragmentos irrelevantes.
- Las definiciones son introductorias; el sistema no debe presentarlas como sustituto de documentación técnica o fuentes profesionales.

## Etapa 27 — entrenamiento reproducible y trazable

- El Transformer acepta una semilla fija para inicializar pesos y seleccionar ventanas de entrenamiento de forma reproducible.
- El informe de entrenamiento registra la huella SHA-256 del manifiesto del corpus y la procedencia de las fuentes utilizadas.
- CI ejecuta un entrenamiento de humo con semilla fija y conserva el checkpoint y los informes como artefactos de validación.
- La reproducibilidad facilita comparar experimentos; no significa que un modelo pequeño tenga calidad conversacional.

## Etapa 28 — runtime experimental y memoria contextual

- Se añadió un runtime JavaScript que carga un Transformer y un tokenizador compatibles, genera tokens y conserva los últimos turnos en memoria temporal.
- La inferencia admite límites de longitud, temperatura, top-k y semilla de generación.
- Las pruebas verifican generación, memoria y reinicio de sesión.
- Sigue aislado: el chat público no utiliza el runtime hasta que el modelo supere pruebas de calidad y generalización.

## Etapa 30 — evaluación cuantitativa del Transformer

- La evaluación registra pérdida cruzada, perplejidad, precisión top-1 del siguiente token y proporción de tokens desconocidos.
- El informe incluye la huella del manifiesto del corpus para relacionar resultados con los datos usados.
- CI valida que las métricas sean finitas y estén dentro de sus rangos matemáticos.
- Estas métricas miden predicción de tokens; no reemplazan pruebas de comprensión, factualidad, seguridad ni revisión humana.

## Etapa 31 — ejemplos de instrucciones y conversación

- Se añadieron ejemplos originales de diálogo en español para saludos, preguntas, definiciones, ortografía contextual, aclaraciones, matemáticas, programación y reconocimiento de frases desconocidas.
- Los ejemplos se registran como una fuente autorizada del corpus y se incorporan al entrenamiento, pero no se mezclan con la base de recuperación factual del chat.
- CI comprueba que el conjunto contenga suficientes turnos de usuario y de DUCK-IA.
- Los ejemplos sintéticos ayudan a enseñar el formato de conversación; no sustituyen un conjunto grande y diverso de instrucciones revisadas.

## Etapa 32 — corrección ortográfica contextual en JavaScript

- Se añadió un corrector conservador que usa vocabulario local, frecuencia y contexto de palabras cercanas.
- Corrige errores claros como «velta» → «vuelta» y «compulador» → «compilador», y muestra qué interpretación aplicó.
- Protege siglas, nombres técnicos con mayúsculas internas y nombres propios en mayúscula inicial cuando no hay una corrección explícita.
- Si hay varias correcciones posibles, no modifica la palabra. Los términos con tilde y sin tilde se comparan sin alterar innecesariamente el texto original.
- La corrección se ejecuta antes de matemáticas, diálogo y recuperación de conocimiento; los archivos adjuntos se mantienen intactos.

## Etapa 33 — entrenamiento experimental ampliado

- CI realiza ahora un entrenamiento reproducible de 100 pasos con mini-lotes, contexto de 16 tokens y arquitectura pequeña.
- El pipeline conserva checkpoint, tokenizador, informe de entrenamiento y evaluación de validación como artefactos temporales.
- Este entrenamiento sirve para medir estabilidad y observar la evolución de la pérdida; sigue siendo demasiado pequeño para afirmar que el modelo ya entiende conversaciones generales.
- El modelo continúa fuera del chat público hasta que supere un conjunto de pruebas de calidad y revisión humana.

## Etapa 34 — puerta de calidad antes de producción

- Se añadió una puerta automática que exige corpus amplio y aprobado, más pasos de entrenamiento, una arquitectura mayor, métricas de validación y revisión humana.
- La puerta registra cada criterio y las razones por las que el modelo no está listo.
- CI verifica expresamente que el Transformer experimental actual siga bloqueado y no se use en el chat público.
- La precisión de siguiente token no equivale a comprensión ni factualidad; la revisión humana y las pruebas de seguridad son obligatorias.

## Etapa 35 — ampliación del conocimiento original en español

- Se incorporaron cuatro corpus originales: lingüística y comunicación; informática y sistemas; matemáticas y estadística; historia, geografía, economía y sociedad.
- Cada corpus está registrado en `data/sources.json` con autoría del proyecto, licencia de contenido original y aprobación explícita.
- El preparador elimina párrafos duplicados, genera hashes SHA-256 y registra la procedencia de cada fuente.
- Las pruebas comprueban que los ocho corpus estén aprobados y que el material nuevo aparezca en el corpus preparado.
- El corpus ampliado se usa en el entrenamiento experimental de CI. El Transformer sigue bloqueado para producción hasta superar evaluaciones mucho mayores y revisión humana.
- El material es educativo e introductorio; no sustituye fuentes especializadas ni se presenta como cobertura exhaustiva.

## Siguientes etapas técnicas

1. Ampliar el corpus español con material propio o licencias que permitan entrenamiento; registrar fuente y procedencia.
2. Mejorar el tokenizador y construir lotes reproducibles con separación estricta de entrenamiento y validación.
3. Entrenar por etapas con checkpoints, registro de pérdida y control de memoria/tiempo.
4. Evaluar comprensión, coherencia, ortografía contextual, preguntas nuevas y alucinaciones; la pérdida de tokens no basta.
5. Integrar el modelo en una ruta experimental separada y hacer pruebas A/B sin afectar el chat estable.
6. Activar el modelo propio solo cuando supere umbrales de calidad; mantener recuperación aprobada, memoria contextual y controles de seguridad.
7. Publicar y verificar el despliegue final en Vercel.


## Etapa 36 — cerebro generativo alojado con Hugging Face

- Se añadió `duckia_core_js/brain.js`, un adaptador de servidor para Hugging Face Inference Providers mediante la API compatible con chat completions.
- La API pública de chat intenta primero la aritmética determinista y después el modelo generativo. Si el proveedor no está configurado o falla, conserva las capas locales existentes como alternativa.
- El modelo recibe el historial reciente, instrucciones de Duck-IA, el idioma del último mensaje y, cuando existe una coincidencia, contexto de la biblioteca local.
- El idioma de respuesta se indica explícitamente al modelo. Las respuestas nativas del proveedor no pasan por el traductor heredado.
- La credencial se lee exclusivamente en el servidor mediante `HF_TOKEN`; nunca debe incluirse en el navegador, en el repositorio ni en mensajes del chat.
- Variables de Vercel:
  - `HF_TOKEN`: token de Hugging Face con permiso de inferencia.
  - `DUCKIA_HF_MODEL`: opcional; por defecto `deepseek-ai/DeepSeek-V4.1-Flash`.
  - `DUCKIA_HF_ENDPOINT`: opcional; por defecto `https://router.huggingface.co/v1/chat/completions`.
- Se añadieron pruebas automatizadas para autenticación, historial, selección de modelo, respuesta y errores HTTP.
- Esta integración usa un modelo abierto alojado por proveedores de inferencia; no significa que los pesos de un modelo propio de Duck-IA ya estén entrenados. El Transformer de JavaScript sigue en evaluación separada.
- El uso y los límites dependen del plan, créditos, proveedor y modelo disponibles en Hugging Face. No se garantiza disponibilidad gratuita ni ilimitada.
