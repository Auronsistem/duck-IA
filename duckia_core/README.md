# DUCKIA CORE — prototipo de modelo propio

Este directorio contiene el primer modelo de lenguaje experimental de DUCKIA, escrito con PyTorch. Es una red neuronal decoder-only pequeña, con atención causal tipo Transformer.

## Qué es y qué no es
- Es una arquitectura propia de prototipo que podemos entrenar desde pesos inicializados al azar.
- No es todavía un asistente competente: sin entrenamiento producirá texto sin sentido.
- El primer tokenizador es por caracteres para mantener el prototipo sencillo. Más adelante lo sustituiremos por BPE.
- No usa una API de otro chatbot para calcular sus respuestas.

## Preparación
Requiere Python 3.10+ y PyTorch. En una computadora modesta, empieza con pocos pasos y CPU; el entrenamiento puede ser lento.

```bash
python -m venv .venv
# Windows:
.venv\\Scripts\\activate
# Instala PyTorch siguiendo las instrucciones oficiales para tu sistema.
pip install torch
```

## Datos de entrenamiento
Crea `data/corpus.txt` con texto propio o material con licencia/permiso para entrenar. No incluyas datos privados, contraseñas ni conversaciones de otras personas sin consentimiento. Revisa y limpia el corpus.

## Entrenar
```bash
python duckia_core/train.py --data data/corpus.txt --steps 300
```

El script guarda un checkpoint en `checkpoints/duckia.pt`. Este primer entrenamiento solo comprueba que el modelo aprende patrones del corpus; no equivale a entrenar un modelo grande de conversación.

## Próximas etapas
1. Tokenizador BPE y corpus curado.
2. Evaluación de pérdida en datos de validación y pruebas de calidad.
3. Entrenamiento por instrucciones y ajuste supervisado.
4. Seguridad, pruebas de alucinaciones y evaluación humana.
5. Servidor de inferencia para conectar el modelo a la aplicación web.

No subas checkpoints grandes ni corpus con datos personales al repositorio.
