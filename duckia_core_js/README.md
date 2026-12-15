# DUCKIA CORE — motor neuronal en JavaScript

Esta carpeta contiene un prototipo de red neuronal entrenable desde cero que no necesita Python, PyTorch, servicios de IA externos ni paquetes npm.

## Requisitos
- Node.js 18 o superior.
- Una computadora; el primer modelo es pequeño y usa CPU.

## Preparar datos
Crea `data/corpus.txt` con al menos 1000 caracteres de texto propio o material cuyo uso para entrenamiento esté permitido. No incluyas contraseñas, datos personales ni conversaciones privadas de otras personas.

## Entrenar en Windows
Desde la carpeta raíz del repositorio:

```cmd
node --version
node duckia_core_js/train.js --data data/corpus.txt --steps 5000
```

El entrenamiento genera:
- `duckia_core_js/checkpoint.json`
- `duckia_core_js/tokenizer.json`

No subas un corpus privado ni un checkpoint grande al repositorio.

## Qué aprende
DUCKIA NEURAL v0.1 es una red neuronal pequeña de predicción del siguiente carácter. Usa embeddings, una capa oculta tanh y una salida softmax, con retropropagación y descenso de gradiente implementados en JavaScript.

Esto demuestra un ciclo real de entrenamiento de una red neuronal propia, pero **no equivale a un modelo conversacional moderno**: no razona de forma general ni conoce hechos que no aparezcan en los datos. La calidad depende mucho del corpus y del tamaño del modelo.

## Siguientes etapas
1. Evaluar la pérdida en datos separados y probar generaciones.
2. Mejorar tokenización y arquitectura.
3. Crear un modelo de lenguaje de contexto más largo.
4. Añadir evaluación, filtros de seguridad y ajuste por instrucciones.
5. Crear un runtime de inferencia y conectarlo a la interfaz web DUCKIA.

El prototipo PyTorch anterior en `duckia_core/` se conserva como experimento opcional; esta implementación JavaScript no depende de él.
