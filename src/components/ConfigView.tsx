import { AlertTriangle, CheckCircle2, RotateCcw } from 'lucide-react';
import { buildLaunchCommand, estimateMemoryAndThroughput } from '../lib/generator.ts';
import type { KvCacheType, NumaMode, QuantType, ServerConfig } from '../lib/types.ts';
import { CopyButton } from './CopyButton.tsx';

interface ConfigViewProps {
  config: ServerConfig;
  onChange: (patch: Partial<ServerConfig>) => void;
  onReset: () => void;
}

const QUANT_OPTIONS: QuantType[] = ['IQ4_XS', 'Q4_K_M', 'Q5_K_M', 'Q6_K', 'Q8_0'];
const KV_OPTIONS: KvCacheType[] = ['f16', 'q8_0', 'q4_0'];
const CTX_PRESETS = [4096, 8192, 16384, 32768, 65536];

export function ConfigView({ config, onChange, onReset }: ConfigViewProps) {
  const est = estimateMemoryAndThroughput(config);
  const command = buildLaunchCommand(config);

  const totalBarDenom = Math.max(config.targetRamGb, est.totalRequiredGb, 1);
  const pctWeights = (est.weightsGb / totalBarDenom) * 100;
  const pctKv = (est.kvCacheGb / totalBarDenom) * 100;
  const pctCompute = (est.computeBufferGb / totalBarDenom) * 100;
  const pctOs = (est.osReserveGb / totalBarDenom) * 100;

  return (
    <div className="space-y-8">
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            02. Server Configuration &amp; Memory Plan
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            Size GGUF weights, KV cache slots, NUMA interleaving, and <span className="font-mono">--mlock</span> headroom. Every change updates all scripts, systemd unit, and the downloadable archive.
          </p>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Defaults</span>
        </button>
      </section>

      <section className="p-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div className="space-y-0.5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Estimated RAM Footprint ({config.targetRamGb} GB target capacity)
            </p>
            <div className="flex items-baseline gap-3">
              <span className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {est.totalRequiredGb.toFixed(1)} GB
              </span>
              <span
                className={`inline-flex items-center gap-1 text-xs font-medium ${
                  est.freeMarginGb < 0
                    ? 'text-red-700 dark:text-red-400'
                    : est.mlockSafe
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                {est.freeMarginGb < 0 ? (
                  <>
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Exceeds RAM by {Math.abs(est.freeMarginGb).toFixed(1)} GB
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {est.freeMarginGb.toFixed(1)} GB free headroom ({est.utilizationPct}% used)
                  </>
                )}
              </span>
            </div>
          </div>

          <div className="text-right space-y-0.5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Roofline Generation Estimate
            </p>
            <p className="text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {est.estimatedGenTpsLow}–{est.estimatedGenTpsHigh} tok/s
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {est.perSlotCtx.toLocaleString()} ctx/slot · {est.gpuOffloadFit}
            </p>
          </div>
        </div>

        <div className="w-full h-3.5 rounded-sm bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
          <div style={{ width: `${pctWeights}%` }} className="bg-blue-700 dark:bg-blue-500 h-full transition-all" title="Model weights" />
          <div style={{ width: `${pctKv}%` }} className="bg-sky-500 dark:bg-sky-400 h-full transition-all" title="KV cache" />
          <div style={{ width: `${pctCompute}%` }} className="bg-slate-500 dark:bg-slate-400 h-full transition-all" title="Compute buffers" />
          <div style={{ width: `${pctOs}%` }} className="bg-slate-300 dark:bg-slate-600 h-full transition-all" title="OS reserve" />
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
          <span className="inline-flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-xs bg-blue-700 dark:bg-blue-500 inline-block" />
            Weights: {est.weightsGb} GB
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-xs bg-sky-500 dark:bg-sky-400 inline-block" />
            KV Cache: {est.kvCacheGb} GB
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-xs bg-slate-500 dark:bg-slate-400 inline-block" />
            Buffers: {est.computeBufferGb} GB
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-xs bg-slate-300 dark:bg-slate-600 inline-block" />
            OS Reserve: {est.osReserveGb} GB
          </span>
        </div>

        {est.warnings.length > 0 && (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
            {est.warnings.map((w) => (
              <p key={w} className="flex items-start gap-2 text-xs text-amber-800 dark:text-amber-300">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{w}</span>
              </p>
            ))}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <section className="space-y-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 border-b border-slate-200 dark:border-slate-800 pb-2">
            Model &amp; Context Batching
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Model Alias (--alias)</span>
              <input
                type="text"
                value={config.modelAlias}
                onChange={(e) => onChange({ modelAlias: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              />
            </label>

            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Parameters (Billions)</span>
              <input
                type="number"
                min={0.1}
                max={240}
                step={0.5}
                value={config.modelParamsB}
                onChange={(e) => onChange({ modelParamsB: Number(e.target.value) || 0.5 })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              />
            </label>
          </div>

          <label className="space-y-1.5 block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">GGUF Filename in ./models/</span>
            <input
              type="text"
              value={config.modelFilename}
              onChange={(e) => onChange({ modelFilename: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            />
          </label>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Quantization</span>
            <div className="flex flex-wrap gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md w-fit">
              {QUANT_OPTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onChange({ quant: q })}
                  className={`px-3 py-1.5 text-xs font-mono font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    config.quant === q
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Context Size (--ctx-size)</span>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {config.ctxSize.toLocaleString()} tokens
              </span>
            </div>
            <div className="flex flex-wrap gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md w-fit">
              {CTX_PRESETS.map((ctx) => (
                <button
                  key={ctx}
                  type="button"
                  onClick={() => onChange({ ctxSize: ctx })}
                  className={`px-2.5 py-1.5 text-xs font-mono font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    config.ctxSize === ctx
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {ctx / 1024}K
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Parallel Slots</span>
              <input
                type="number"
                min={1}
                max={32}
                value={config.parallel}
                onChange={(e) => onChange({ parallel: Math.max(1, Number(e.target.value) || 1) })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              />
            </label>
            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">KV Cache K</span>
              <select
                value={config.kvCacheK}
                onChange={(e) => onChange({ kvCacheK: e.target.value as KvCacheType })}
                className="w-full px-3 py-2 text-sm font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                {KV_OPTIONS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">KV Cache V</span>
              <select
                value={config.kvCacheV}
                onChange={(e) => onChange({ kvCacheV: e.target.value as KvCacheType })}
                className="w-full px-3 py-2 text-sm font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                {KV_OPTIONS.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>

        <section className="space-y-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 border-b border-slate-200 dark:border-slate-800 pb-2">
            NUMA, Memory Lock &amp; Network
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Sockets</span>
              <input
                type="number"
                min={1}
                max={8}
                value={config.targetSockets}
                onChange={(e) => onChange({ targetSockets: Math.max(1, Number(e.target.value) || 1) })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Phys Cores</span>
              <input
                type="number"
                min={1}
                max={256}
                value={config.targetPhysicalCores}
                onChange={(e) => onChange({ targetPhysicalCores: Math.max(1, Number(e.target.value) || 1) })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">NUMA Nodes</span>
              <input
                type="number"
                min={1}
                max={16}
                value={config.targetNumaNodes}
                onChange={(e) => onChange({ targetNumaNodes: Math.max(1, Number(e.target.value) || 1) })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">RAM (GB)</span>
              <input
                type="number"
                min={1}
                max={2048}
                value={config.targetRamGb}
                onChange={(e) => onChange({ targetRamGb: Math.max(1, Number(e.target.value) || 1) })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">NUMA Policy</span>
              <select
                value={config.numaMode}
                onChange={(e) => onChange({ numaMode: e.target.value as NumaMode })}
                className="w-full px-3 py-2 text-sm font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                <option value="distribute">--numa distribute</option>
                <option value="numactl">numactl --interleave=all</option>
                <option value="auto">auto (detect nodes)</option>
                <option value="disabled">disabled</option>
              </select>
            </label>

            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Thread Override (blank = auto)
              </span>
              <input
                type="number"
                min={1}
                max={256}
                placeholder={`Auto (${config.targetPhysicalCores})`}
                value={config.overrideThreads ?? ''}
                onChange={(e) =>
                  onChange({
                    overrideThreads: e.target.value === '' ? null : Math.max(1, Number(e.target.value)),
                  })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Listen Host</span>
              <input
                type="text"
                value={config.host}
                onChange={(e) => onChange({ host: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Port</span>
              <input
                type="number"
                min={1024}
                max={65535}
                value={config.port}
                onChange={(e) => onChange({ port: Math.min(65535, Math.max(1024, Number(e.target.value) || 8080)) })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">llama.cpp Source Path</span>
              <input
                type="text"
                value={config.installDir}
                onChange={(e) => onChange({ installDir: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">systemd Deploy Dir</span>
              <input
                type="text"
                value={config.deployDir}
                onChange={(e) => onChange({ deployDir: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-x-6 gap-y-3 pt-1">
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={config.mlock}
                onChange={(e) => onChange({ mlock: e.target.checked })}
                className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <span>Pin weights in RAM (<span className="font-mono text-xs">--mlock</span>)</span>
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={config.flashAttn}
                onChange={(e) => onChange({ flashAttn: e.target.checked })}
                className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <span>Flash Attention</span>
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={config.embeddings}
                onChange={(e) => onChange({ embeddings: e.target.checked })}
                className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <span>Enable <span className="font-mono text-xs">/v1/embeddings</span></span>
            </label>
          </div>
        </section>
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Generated Launch Command
          </h3>
          <CopyButton text={command} label="Copy Command" />
        </div>
        <pre className="p-4 rounded-lg bg-slate-950 text-slate-100 border border-slate-800 overflow-x-auto text-xs font-mono leading-relaxed">
          <code>{command}</code>
        </pre>
      </section>
    </div>
  );
}
