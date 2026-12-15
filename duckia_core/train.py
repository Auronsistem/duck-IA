"""Entrenamiento básico de DUCKIA desde un corpus de texto autorizado."""
import argparse
import json
from pathlib import Path
import torch
from model import DuckiaGPT

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", default="data/corpus.txt")
    parser.add_argument("--steps", type=int, default=3000)
    parser.add_argument("--batch-size", type=int, default=16)
    parser.add_argument("--block-size", type=int, default=128)
    parser.add_argument("--output", default="checkpoints/duckia.pt")
    args = parser.parse_args()

    text = Path(args.data).read_text(encoding="utf-8")
    if len(text) < 1000:
        raise SystemExit("El corpus es demasiado pequeño. Añade más texto autorizado y revisado.")
    # Tokenizador de caracteres para el primer prototipo; luego lo cambiaremos por BPE.
    chars = sorted(set(text))
    stoi = {ch: i for i, ch in enumerate(chars)}
    encoded = torch.tensor([stoi[ch] for ch in text], dtype=torch.long)
    if len(encoded) <= args.block_size + 1:
        raise SystemExit("El corpus debe superar block-size + 1 caracteres.")
    split = int(0.9 * len(encoded))
    train_data, val_data = encoded[:split], encoded[split:]
    device = "cuda" if torch.cuda.is_available() else "cpu"
    model = DuckiaGPT(len(chars), block_size=args.block_size).to(device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=3e-4)
    def batch(source):
        ix = torch.randint(len(source) - args.block_size - 1, (args.batch_size,))
        x = torch.stack([source[i:i+args.block_size] for i in ix]).to(device)
        y = torch.stack([source[i+1:i+args.block_size+1] for i in ix]).to(device)
        return x, y
    model.train()
    for step in range(args.steps):
        x, y = batch(train_data)
        _, loss = model(x, y)
        optimizer.zero_grad(set_to_none=True)
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
        optimizer.step()
        if step % 100 == 0:
            print(f"paso {step}/{args.steps} · pérdida {loss.item():.4f} · dispositivo {device}")
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    torch.save({"model": model.state_dict(), "vocab": chars,
                "config": {"block_size": args.block_size, "n_embd":128, "n_head":4, "n_layer":4}}, output)
    print(f"Modelo guardado en {output}")

if __name__ == "__main__":
    main()
