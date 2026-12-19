#!/usr/bin/env python3
"""
Step 5: Verification script for the self-hosted llama-server OpenAI-compatible API.
Tests:
  1. Model discovery (/v1/models)
  2. Streaming chat completion + prompt evaluation / token generation speed (t/s)
  3. Structured JSON output (response_format={"type": "json_object"})
  4. Optional embeddings endpoint (/v1/embeddings) when --test-embeddings is passed

Requirements:
  pip install openai
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
from typing import Any

try:
    from openai import OpenAI
except ImportError:
    print("ERROR: The 'openai' package is required. Install with: pip install openai", file=sys.stderr)
    sys.exit(1)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Benchmark and verify local llama-server API.")
    parser.add_argument("--base-url", default=os.getenv("LLAMA_BASE_URL", "http://localhost:8080/v1"))
    parser.add_argument("--api-key", default=os.getenv("LLAMA_API_KEY", "not-required"))
    parser.add_argument("--model", default=os.getenv("LLAMA_MODEL_ALIAS", "local-llm"))
    parser.add_argument("--max-tokens", type=int, default=256)
    parser.add_argument("--test-embeddings", action="store_true")
    return parser.parse_args()


def test_models(client: OpenAI) -> str | None:
    print("\n[1/3] Checking /v1/models ...")
    models = client.models.list()
    ids = [m.id for m in models.data]
    print(f"  Available models: {ids}")
    return ids[0] if ids else None


def test_streaming_and_speed(client: OpenAI, model: str, max_tokens: int) -> None:
    print("\n[2/3] Streaming chat completion & throughput benchmark ...")
    prompt = (
        "Explain in three concise technical bullet points how NUMA memory interleaving "
        "affects LLM token generation bandwidth on a dual-socket x86 server with 160 GB RAM."
    )

    t_start = time.perf_counter()
    t_first_token: float | None = None
    chunks = 0
    collected: list[str] = []
    timings: dict[str, Any] | None = None

    stream = client.chat.completions.create(
        model=model,
        messages=[
            {"role": "system", "content": "You are a concise Linux systems engineer."},
            {"role": "user", "content": prompt},
        ],
        temperature=0.2,
        max_tokens=max_tokens,
        stream=True,
        stream_options={"include_usage": True},
    )

    for chunk in stream:
        raw = chunk.model_dump() if hasattr(chunk, "model_dump") else {}
        if isinstance(raw, dict) and isinstance(raw.get("timings"), dict):
            timings = raw["timings"]

        if chunk.choices:
            delta = chunk.choices[0].delta.content
            if delta:
                if t_first_token is None:
                    t_first_token = time.perf_counter()
                chunks += 1
                collected.append(delta)
                print(delta, end="", flush=True)

    t_end = time.perf_counter()
    print("\n")

    if t_first_token is None:
        raise RuntimeError("No content tokens received from streaming completion.")

    ttft = t_first_token - t_start
    gen_elapsed = max(t_end - t_first_token, 1e-6)
    approx_prompt_tokens = max(len(prompt.split()) * 1.35, 1.0)

    if timings:
        prompt_tps = timings.get("prompt_per_second")
        gen_tps = timings.get("predicted_per_second")
        prompt_n = timings.get("prompt_n")
        pred_n = timings.get("predicted_n")
        print(f"  Server Timings (exact llama.cpp metrics):")
        print(f"    Prompt eval:  {prompt_tps:.2f} tok/s ({prompt_n} tokens)")
        print(f"    Generation:   {gen_tps:.2f} tok/s ({pred_n} tokens)")
        print(f"    TTFT:         {ttft * 1000:.0f} ms")
    else:
        print(f"  Wall-Clock Estimate (server omitted timings field):")
        print(f"    Prompt eval:  ~{approx_prompt_tokens / max(ttft, 1e-6):.2f} tok/s (TTFT {ttft * 1000:.0f} ms)")
        print(f"    Generation:   {chunks / gen_elapsed:.2f} chunks/s ({chunks} chunks in {gen_elapsed:.2f}s)")


def test_json_mode(client: OpenAI, model: str) -> None:
    print("\n[3/3] Structured JSON output test (response_format=json_object) ...")
    response = client.chat.completions.create(
        model=model,
        messages=[
            {
                "role": "system",
                "content": (
                    "Return ONLY a valid JSON object with keys: "
                    "server_profile (string), numa_policy (string), mlock_enabled (boolean), recommended_parallel (integer)."
                ),
            },
            {
                "role": "user",
                "content": "Configure a dual-socket Xeon server with 160 GB DDR4 RAM serving 4 concurrent developers.",
            },
        ],
        response_format={"type": "json_object"},
        temperature=0.0,
        max_tokens=160,
    )

    content = response.choices[0].message.content or ""
    parsed = json.loads(content)
    print(f"  Parsed JSON OK: {json.dumps(parsed, indent=2)}")


def test_embeddings(client: OpenAI, model: str) -> None:
    print("\n[Extra] Testing /v1/embeddings ...")
    res = client.embeddings.create(
        model=model,
        input=["NUMA interleaved memory allocation on dual-socket Linux servers."],
    )
    vec = res.data[0].embedding
    print(f"  Embedding vector length: {len(vec)} | First 4 dims: {[round(x, 4) for x in vec[:4]]}")


def main() -> int:
    args = parse_args()
    client = OpenAI(base_url=args.base_url, api_key=args.api_key)

    print(f"Target endpoint: {args.base_url}")
    discovered = test_models(client)
    active_model = args.model or discovered
    if not active_model:
        raise RuntimeError("No model ID available from /v1/models.")

    test_streaming_and_speed(client, active_model, args.max_tokens)
    test_json_mode(client, active_model)
    if args.test_embeddings:
        test_embeddings(client, active_model)

    print("\nAll requested API checks passed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
