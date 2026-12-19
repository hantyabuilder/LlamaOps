import { Download, FileCode2, FileText } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { GeneratedArtifact } from '../lib/types.ts';
import { CopyButton } from './CopyButton.tsx';

interface ArtifactsViewProps {
  artifacts: GeneratedArtifact[];
  onDownloadBundle: () => void;
  downloadingBundle: boolean;
}

export function ArtifactsView({ artifacts, onDownloadBundle, downloadingBundle }: ArtifactsViewProps) {
  const [selectedId, setSelectedId] = useState(artifacts[0]?.id ?? 'setup_and_build.sh');
  const [sourceMode, setSourceMode] = useState<'customized' | 'workspace'>('customized');
  const [workspaceContent, setWorkspaceContent] = useState<string | null>(null);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);

  const selected = artifacts.find((a) => a.id === selectedId) ?? artifacts[0];

  useEffect(() => {
    if (sourceMode !== 'workspace' || !selected) return;
    let active = true;
    setLoadingWorkspace(true);
    fetch(`/api/workspace-file/${encodeURIComponent(selected.id)}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('File unavailable'))))
      .then((data) => {
        if (active) setWorkspaceContent(String(data.content ?? ''));
      })
      .catch(() => {
        if (active) setWorkspaceContent('Unable to read workspace copy from server.');
      })
      .finally(() => {
        if (active) setLoadingWorkspace(false);
      });
    return () => {
      active = false;
    };
  }, [selected, sourceMode]);

  const activeContent = sourceMode === 'workspace' ? (workspaceContent ?? '') : selected.content;

  const handleDownloadSingle = () => {
    const blob = new Blob([activeContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = selected.id;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            04. Deployment Scripts &amp; Templates
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Inspect every production script generated for your target server, or switch to the unmodified copy stored directly in this repository.
          </p>
        </div>

        <button
          type="button"
          onClick={onDownloadBundle}
          disabled={downloadingBundle}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md bg-blue-700 hover:bg-blue-800 text-white transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{downloadingBundle ? 'Packing…' : 'Download .tar.gz Kit'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800/80">
          {artifacts.map((item) => {
            const active = item.id === selected.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                className={`w-full text-left px-4 py-3 flex items-start gap-3 transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-50/70 dark:bg-blue-950/30 text-blue-900 dark:text-blue-200'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-800 dark:text-slate-200'
                }`}
              >
                {item.executable ? (
                  <FileCode2 className="w-4 h-4 mt-0.5 shrink-0 text-slate-500 dark:text-slate-400" />
                ) : (
                  <FileText className="w-4 h-4 mt-0.5 shrink-0 text-slate-500 dark:text-slate-400" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-mono font-medium truncate">{item.path}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {item.title} · {item.step}
                    {item.executable ? ' · +x' : ''}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-8 space-y-3 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md">
              <button
                type="button"
                onClick={() => setSourceMode('customized')}
                className={`px-3 py-1 text-xs font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  sourceMode === 'customized'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Customized Output
              </button>
              <button
                type="button"
                onClick={() => setSourceMode('workspace')}
                className={`px-3 py-1 text-xs font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  sourceMode === 'workspace'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Workspace Disk Copy
              </button>
            </div>

            <div className="flex items-center gap-2">
              <CopyButton text={activeContent} />
              <button
                type="button"
                onClick={handleDownloadSingle}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download File</span>
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-950 overflow-hidden">
            <div className="px-4 py-2 border-b border-slate-800 flex items-center justify-between text-xs font-mono text-slate-400">
              <span>{selected.path}</span>
              <span>{loadingWorkspace ? 'Loading…' : `${activeContent.split('\n').length} lines`}</span>
            </div>
            <pre className="p-4 text-xs font-mono text-slate-100 leading-relaxed overflow-x-auto max-h-[560px] overflow-y-auto">
              <code>{loadingWorkspace ? 'Reading file from workspace…' : activeContent}</code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
