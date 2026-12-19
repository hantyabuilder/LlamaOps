import { useState } from 'react';
import type { ServerConfig } from '../lib/types.ts';
import { CopyButton } from './CopyButton.tsx';

interface VerificationViewProps {
  config: ServerConfig;
}

export function VerificationView({ config }: VerificationViewProps) {
  const [serverIp, setServerIp] = useState('localhost');
  const cleanHost = serverIp.trim().replace(/[^A-Za-z0-9.:\-[\]]/g, '') || 'localhost';
  const baseUrl = `http://${cleanHost}:${config.port}/v1`;

  const curlModels = `curl -sS "${baseUrl}/models" \\
  -H "Authorization: Bearer $LLAMA_API_KEY" | jq .`;

  const curlStream = `curl -N "${baseUrl}/chat/completions" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer $LLAMA_API_KEY" \\
  -d '{
    "model": "${config.modelAlias}",
    "stream": true,
    "messages": [{"role": "user", "content": "Confirm NUMA CPU inference readiness in one sentence."}]
  }'`;

  const curlJson = `curl -sS "${baseUrl}/chat/completions" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer $LLAMA_API_KEY" \\
  -d '{
    "model": "${config.modelAlias}",
    "response_format": {"type": "json_object"},
    "temperature": 0,
    "messages": [
      {"role": "system", "content": "Return JSON with keys: status, parallel_slots, numa_mode."},
      {"role": "user", "content": "Report configured mode."}
    ]
  }' | jq .`;

  const clineConfig = JSON.stringify(
    {
      apiProvider: 'openai',
      openAiBaseUrl: baseUrl,
      openAiApiKey: '<VALUE_FROM_.env.server>',
      openAiModelId: config.modelAlias,
      contextWindow: Math.floor(config.ctxSize / Math.max(config.parallel, 1)),
    },
    null,
    2,
  );

  const pythonBatch = `import os
from concurrent.futures import ThreadPoolExecutor
from openai import OpenAI

client = OpenAI(
    base_url="${baseUrl}",
    api_key=os.environ["LLAMA_API_KEY"],
)

def summarize(text: str) -> str:
    res = client.chat.completions.create(
        model="${config.modelAlias}",
        messages=[{"role": "user", "content": f"Summarize concisely: {text}"}],
        max_tokens=160,
        temperature=0.1,
    )
    return res.choices[0].message.content or ""

prompts = [f"Batch document #{i}" for i in range(1, ${config.parallel + 1})]
with ThreadPoolExecutor(max_workers=${config.parallel}) as pool:
    for result in pool.map(summarize, prompts):
        print(result)`;

  const testCmd = `pip install openai
LLAMA_API_KEY="$(grep '^LLAMA_API_KEY=' .env.server | cut -d= -f2- | tr -d '\"')" \\
  python3 scripts/test_api.py --base-url "${baseUrl}" --model "${config.modelAlias}"${config.embeddings ? ' --test-embeddings' : ''}`;

  return (
    <div className="space-y-8">
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            05. API Verification &amp; Client Integration
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            Run the Python verification benchmark against your deployed server and connect Cline or concurrent batch pipelines over the OpenAI-compatible REST API.
          </p>
        </div>

        <label className="space-y-1 block shrink-0">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Client Target Host / IP</span>
          <input
            type="text"
            value={serverIp}
            onChange={(e) => setServerIp(e.target.value)}
            placeholder="localhost or 10.0.0.15"
            className="w-52 px-3 py-1.5 text-xs font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          />
        </label>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Run Streaming, JSON &amp; Speed Benchmark
          </h3>
          <CopyButton text={testCmd} label="Copy Command" />
        </div>
        <pre className="p-4 rounded-lg bg-slate-950 text-slate-100 border border-slate-800 text-xs font-mono overflow-x-auto leading-relaxed">
          <code>{testCmd}</code>
        </pre>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="space-y-3 min-w-0">
          <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Cline (OpenAI Compatible Provider)
            </h3>
            <CopyButton text={clineConfig} label="Copy JSON" />
          </div>
          <pre className="p-4 rounded-lg bg-slate-950 text-slate-100 border border-slate-800 text-xs font-mono overflow-x-auto leading-relaxed">
            <code>{clineConfig}</code>
          </pre>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            In VS Code Cline Settings, pick <strong className="font-medium text-slate-900 dark:text-slate-200">OpenAI Compatible</strong>, paste <span className="font-mono">{baseUrl}</span> as Base URL, and enter the API key from <span className="font-mono">.env.server</span>.
          </p>
        </section>

        <section className="space-y-3 min-w-0">
          <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Python Concurrent Batch Script
            </h3>
            <CopyButton text={pythonBatch} label="Copy Python" />
          </div>
          <pre className="p-4 rounded-lg bg-slate-950 text-slate-100 border border-slate-800 text-xs font-mono overflow-x-auto leading-relaxed">
            <code>{pythonBatch}</code>
          </pre>
        </section>
      </div>

      <section className="space-y-4">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 border-b border-slate-200 dark:border-slate-800 pb-2">
          Direct cURL Endpoint Probes
        </h3>
        <div className="space-y-4">
          {[
            { title: 'GET /v1/models', code: curlModels },
            { title: 'POST /v1/chat/completions (Streaming)', code: curlStream },
            { title: 'POST /v1/chat/completions (Structured JSON)', code: curlJson },
          ].map((probe) => (
            <div key={probe.title} className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono font-medium text-slate-700 dark:text-slate-300">
                  {probe.title}
                </span>
                <CopyButton text={probe.code} label="Copy cURL" />
              </div>
              <pre className="p-3.5 rounded-lg bg-slate-950 text-slate-100 border border-slate-800 text-xs font-mono overflow-x-auto leading-relaxed">
                <code>{probe.code}</code>
              </pre>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
