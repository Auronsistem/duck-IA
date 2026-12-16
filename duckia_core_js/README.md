# DUCK-IA CORE — cerebro experimental en JavaScript

Motor neuronal pequeño implementado en JavaScript puro. No necesita Python, PyTorch, servicios de IA externos ni paquetes npm.

## Requisitos
- Node.js 18 o superior.
- Una computadora; el primer modelo es pequeño y usa CPU.

## Archivos principales
- `neural.js`: red neuronal, entrenamiento, generación y checkpoints.
- `tokenizer.js`: tokenizador de caracteres.
- `train.js`: entrenamiento local.
- `memory.js`: memoria temporal limitada a una sesión.
- `runtime.js`: carga el checkpoint y usa el modelo para generar texto.
- `chat.js`: consola interactiva para probar el modelo.
- `selftest.js`: pruebas básicas automáticas.

## Preparar datos y entrenar
El repositorio incluye `data/corpus.txt`, una semilla educativa original en español para la primera prueba. Es pequeña y limitada: no es una base de conocimientos ni garantiza respuestas útiles. Para ampliar el entrenamiento, añade únicamente texto propio o material autorizado. No incluyas contraseñas, datos personales ni conversaciones privadas.

Desde la raíz del repositorio:

```cmd
node duckia_core_js/train.js --data data/corpus.txt --steps 5000 --validation-ratio 0.1
```

Se generan `duckia_core_js/checkpoint.json` y `duckia_core_js/tokenizer.json`. No subas corpus privados ni checkpoints grandes al repositorio.

## Probar el modelo entrenado

```cmd
node duckia_core_js/chat.js
```

Escribe `/limpiar` para borrar la memoria temporal o `/salir` para terminar. La memoria de `memory.js` vive solo en el proceso actual: no se guarda en disco ni se comparte entre sesiones.

## Qué puede hacer hoy
Este prototipo aprende a predecir el siguiente carácter a partir de un contexto corto. El runtime carga los pesos entrenados y produce texto carácter a carácter. La memoria conserva algunos turnos recientes para formar el contexto.

**Limitación importante:** no es todavía un asistente conversacional moderno ni un sistema de razonamiento general. La salida puede ser incoherente, repetitiva o contener errores. No está conectado todavía al chat web de DUCK-IA; hace falta entrenar un checkpoint, evaluarlo y preparar un servicio de inferencia seguro antes de desplegarlo.

## Pruebas

```cmd
node duckia_core_js/selftest.js
```

GitHub Actions ejecuta las pruebas al cambiar esta carpeta.

## Próximas etapas
1. Entrenar con un corpus autorizado y medir resultados en datos separados.
2. Mejorar tokenización y arquitectura para contexto más largo.
3. Crear un servicio de inferencia con límites de uso y protección.
4. Conectar ese servicio al chat web, sin exponer archivos de modelo ni secretos.
