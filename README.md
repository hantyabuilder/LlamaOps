# Local AI Inference Server (`llama.cpp`)

Production-ready, self-hosted OpenAI-compatible inference server tuned for multi-socket NUMA CPU servers (160 GB DDR3/DDR4 RAM) with automatic NVIDIA CUDA offload when a GPU and `nvcc` are present.

## Directory Layout

- `models/` — downloaded `.gguf` model weights
- `logs/` — runtime server logs
- `scripts/setup_and_build.sh` — hardware/NUMA/CUDA detection, apt dependencies, and optimized `llama.cpp` CMake build
- `scripts/download_model.sh` — resumable Hugging Face GGUF downloader (`curl -C -`)
- `scripts/start_server.sh` — NUMA-aware `llama-server` launcher with `--mlock`, `--parallel 4`, and physical-core thread pinning
- `scripts/test_api.py` — OpenAI Python SDK verification script (streaming, JSON mode, prompt/gen tok/s)
- `llama-server.service` — hardened `systemd` unit with `LimitMEMLOCK=infinity`
- `.env.server.example` — runtime configuration template

## Quick Start

```bash
chmod +x scripts/*.sh scripts/test_api.py
cp .env.server.example .env.server
# Replace LLAMA_API_KEY with output of: openssl rand -hex 32

# 1. Inspect hardware, install build deps, compile llama.cpp into /opt/llama.cpp
./scripts/setup_and_build.sh

# 2. Download a GGUF model into ./models/
./scripts/download_model.sh \
  "https://huggingface.co/Qwen/Qwen2.5-32B-Instruct-GGUF/resolve/main/qwen2.5-32b-instruct-q4_k_m-00001-of-00005.gguf"

# 3. Run in foreground to confirm startup
./scripts/start_server.sh

# 4. Verify OpenAI compatibility and exact prompt/generation speeds
pip install openai
LLAMA_API_KEY="$(grep '^LLAMA_API_KEY=' .env.server | cut -d= -f2- | tr -d '"')" \
  python3 scripts/test_api.py
```

## Installing as a `systemd` Service

```bash
sudo useradd --system --home-dir /opt/local-ai --shell /usr/sbin/nologin llama
sudo mkdir -p /opt/local-ai
sudo cp -r . /opt/local-ai/
sudo chown -R llama:llama /opt/local-ai
sudo cp llama-server.service /etc/systemd/system/llama-server.service
sudo systemctl daemon-reload
sudo systemctl enable --now llama-server
sudo journalctl -u llama-server -f
```

## Connecting Cline (VS Code)

1. Open **Cline Settings** → **API Provider** → select **OpenAI Compatible**.
2. Set **Base URL** to `http://<SERVER_IP>:8080/v1`.
3. Set **API Key** to the `LLAMA_API_KEY` value from `.env.server`.
4. Set **Model ID** to `local-llm` (or your `LLAMA_MODEL_ALIAS`).
5. Ensure your model's `--ctx-size` divided by `--parallel` gives enough context per slot (e.g., `--ctx-size 32768 --parallel 4` gives 8,192 tokens per concurrent Cline session).

## Python Batch Script Example

```python
import os
from concurrent.futures import ThreadPoolExecutor
from openai import OpenAI

client = OpenAI(
    base_url="http://localhost:8080/v1",
    api_key=os.environ["LLAMA_API_KEY"],
)

def process(item: str) -> str:
    res = client.chat.completions.create(
        model="local-llm",
        messages=[{"role": "user", "content": f"Summarize in one line: {item}"}],
        max_tokens=120,
        temperature=0.1,
    )
    return res.choices[0].message.content or ""

with ThreadPoolExecutor(max_workers=4) as pool:
    for out in pool.map(process, ["Task A", "Task B", "Task C", "Task D"]):
        print(out)
```
