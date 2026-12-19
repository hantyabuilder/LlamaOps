import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { MODEL_PRESETS } from '../lib/generator.ts';
import type { ModelPreset, ServerConfig } from '../lib/types.ts';
import { CopyButton } from './CopyButton.tsx';

interface ModelsViewProps {
  config: ServerConfig;
  onApplyPreset: (preset: ModelPreset) => void;
}

export function ModelsView({ config, onApplyPreset }: ModelsViewProps) {
  const [customUrl, setCustomUrl] = useState(MODEL_PRESETS[2].hfUrl);
  const [customName, setCustomName] = useState('');

  const trimmedUrl = customUrl.trim();
  const isValidHfUrl = /^https:\/\/(huggingface\.co|hf\.co)\//.test(trimmedUrl);
  const cleanFilename = customName.trim().replace(/[^A-Za-z0-9._-]/g, '');
  const command = isValidHfUrl
    ? `./scripts/download_model.sh "${trimmedUrl}"${cleanFilename ? ` "${cleanFilename}"` : ''}`
    : '';

  return (
    <div className="space-y-8">
      <section className="space-y-1">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          03. GGUF Models &amp; Resumable Downloader
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
          Curated models checked against your <span className="font-mono tabular-nums">{config.targetRamGb} GB</span> RAM target. Generate verified <span className="font-mono">scripts/download_model.sh</span> commands with <span className="font-mono">curl -C -</span> resume support.
        </p>
      </section>

      <section className="p-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Custom Hugging Face Download Command
        </h3>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <label className="space-y-1.5 lg:col-span-2 block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Hugging Face GGUF URL (HTTPS only)
            </span>
            <input
              type="url"
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
              placeholder="https://huggingface.co/org/repo-GGUF/resolve/main/model.gguf"
              className="w-full px-3 py-2 text-xs font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            />
          </label>
          <label className="space-y-1.5 block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Optional Local Filename
            </span>
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="auto-derived.gguf"
              className="w-full px-3 py-2 text-xs font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            />
          </label>
        </div>

        {!isValidHfUrl ? (
          <p className="flex items-center gap-2 text-xs text-amber-700 dark:text-amber-400">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>Enter an HTTPS URL starting with <span className="font-mono">https://huggingface.co/</span> or <span className="font-mono">https://hf.co/</span>.</span>
          </p>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Saves safely into <span className="font-mono">./models/</span> (set <span className="font-mono">HF_TOKEN</span> for gated repos)
              </span>
              <CopyButton text={command} label="Copy Command" />
            </div>
            <pre className="p-3.5 rounded-md bg-slate-950 text-slate-100 border border-slate-800 text-xs font-mono overflow-x-auto">
              <code>{command}</code>
            </pre>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 border-b border-slate-200 dark:border-slate-800 pb-2">
          Recommended GGUF Presets
        </h3>

        <div className="border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4">Model</th>
                <th className="py-2.5 px-4">Quant</th>
                <th className="py-2.5 px-4 text-right">Size</th>
                <th className="py-2.5 px-4">RAM Fit</th>
                <th className="py-2.5 px-4">Recommended Role</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {MODEL_PRESETS.map((preset) => {
                const fits = preset.approxGb * 1.15 <= config.targetRamGb;
                const dlCmd = `./scripts/download_model.sh "${preset.hfUrl}"`;
                const isSelected = config.modelFilename === preset.filename;
                return (
                  <tr key={preset.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 align-top">
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900 dark:text-slate-100">{preset.name}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 max-w-xs">{preset.note}</p>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {preset.quant}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {preset.approxGb.toFixed(1)} GB
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      {fits ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Fits RAM
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-medium">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Tight / Overflow
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400">
                      {preset.role}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-2">
                        <CopyButton text={dlCmd} label="Copy CLI" />
                        <button
                          type="button"
                          onClick={() => {
                            onApplyPreset(preset);
                            setCustomUrl(preset.hfUrl);
                          }}
                          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            isSelected
                              ? 'bg-blue-700 text-white'
                              : 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white'
                          }`}
                        >
                          {isSelected ? 'Selected' : 'Use in Config'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
