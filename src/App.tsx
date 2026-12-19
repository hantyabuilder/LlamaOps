import {
  Cpu,
  Download,
  FileCode2,
  HardDriveDownload,
  Menu,
  Moon,
  SlidersHorizontal,
  Sun,
  Terminal,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArtifactsView } from './components/ArtifactsView.tsx';
import { ConfigView } from './components/ConfigView.tsx';
import { EnvironmentView } from './components/EnvironmentView.tsx';
import { ModelsView } from './components/ModelsView.tsx';
import { VerificationView } from './components/VerificationView.tsx';
import {
  DEFAULT_CONFIG,
  SERVER_PROFILES,
  buildArtifacts,
  configFromHost,
} from './lib/generator.ts';
import type { HostInfo, ModelPreset, ServerConfig, ServerPresetId } from './lib/types.ts';

type TabId = 'environment' | 'config' | 'models' | 'artifacts' | 'verification';

const NAV_ITEMS: Array<{ id: TabId; label: string; icon: typeof Cpu }> = [
  { id: 'environment', label: 'Environment', icon: Cpu },
  { id: 'config', label: 'Configuration', icon: SlidersHorizontal },
  { id: 'models', label: 'Models', icon: HardDriveDownload },
  { id: 'artifacts', label: 'Artifacts', icon: FileCode2 },
  { id: 'verification', label: 'Verification', icon: Terminal },
];

const TAB_TITLES: Record<TabId, string> = {
  environment: 'Environment',
  config: 'Configuration',
  models: 'Models',
  artifacts: 'Artifacts',
  verification: 'Verification',
};

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('environment');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  const [hostInfo, setHostInfo] = useState<HostInfo | null>(null);
  const [hostLoading, setHostLoading] = useState(true);
  const [hostError, setHostError] = useState<string | null>(null);

  const [config, setConfig] = useState<ServerConfig>(DEFAULT_CONFIG);
  const [downloadingBundle, setDownloadingBundle] = useState(false);
  const [bundleError, setBundleError] = useState<string | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode]);

  const fetchHostInfo = useCallback(async () => {
    setHostLoading(true);
    setHostError(null);
    try {
      const res = await fetch('/api/host-info');
      if (!res.ok) {
        throw new Error(`Host probe returned HTTP ${res.status}`);
      }
      const data = (await res.json()) as HostInfo;
      setHostInfo(data);
    } catch (err) {
      setHostError(err instanceof Error ? err.message : 'Failed to inspect host environment.');
    } finally {
      setHostLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchHostInfo();
  }, [fetchHostInfo]);

  const artifacts = useMemo(() => buildArtifacts(config), [config]);

  const handleSelectProfile = (profileId: ServerPresetId) => {
    if (profileId === 'detected-host' && hostInfo) {
      setConfig((prev) => configFromHost(prev, hostInfo));
      return;
    }
    if (profileId !== 'detected-host') {
      const preset = SERVER_PROFILES[profileId];
      setConfig((prev) => ({ ...prev, ...preset.patch }));
    }
  };

  const handleConfigChange = (patch: Partial<ServerConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  };

  const handleApplyModelPreset = (preset: ModelPreset) => {
    setConfig((prev) => ({
      ...prev,
      modelFilename: preset.filename,
      modelParamsB: preset.paramsB,
      quant: preset.quant,
      ctxSize: preset.recommendedCtx,
      embeddings: preset.id.includes('embed'),
    }));
  };

  const handleDownloadBundle = async () => {
    setDownloadingBundle(true);
    setBundleError(null);
    try {
      const res = await fetch('/api/bundle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      if (!res.ok) {
        throw new Error('Could not generate deployment archive.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'llama-server-kit.tar.gz';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setBundleError(err instanceof Error ? err.message : 'Archive download failed.');
    } finally {
      setDownloadingBundle(false);
    }
  };

  const profileSummary =
    config.profileId === 'detected-host'
      ? `Detected Host · ${config.targetRamGb} GB`
      : `${SERVER_PROFILES[config.profileId].label}`;

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col transition-transform lg:translate-x-0 lg:static lg:z-auto ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <span className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
            LlamaOps Console
          </span>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Workspace navigation">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setActiveTab(id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  active
                    ? 'bg-slate-100 dark:bg-slate-800 text-blue-700 dark:text-blue-400'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3 shrink-0">
          <div className="space-y-0.5 text-xs">
            <p className="font-medium text-slate-700 dark:text-slate-300 truncate">{profileSummary}</p>
            <p className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {config.targetPhysicalCores} cores · {config.targetNumaNodes} NUMA · :{config.port}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDarkMode((prev) => !prev)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{darkMode ? 'Light Theme' : 'Dark Theme'}</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 px-4 sm:px-8 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-4 sticky top-0 z-20 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-md text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <p className="text-sm text-slate-500 dark:text-slate-400 truncate">
              Local AI Server <span className="mx-1.5 text-slate-300 dark:text-slate-700">/</span>
              <span className="font-medium text-slate-900 dark:text-slate-100">{TAB_TITLES[activeTab]}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={handleDownloadBundle}
            disabled={downloadingBundle}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md bg-blue-700 hover:bg-blue-800 text-white transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{downloadingBundle ? 'Packing…' : 'Download Bundle'}</span>
          </button>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-8 w-full max-w-[1200px] mx-auto">
          {bundleError && (
            <div className="mb-6 p-3.5 rounded-md border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 text-xs text-red-800 dark:text-red-200">
              {bundleError}
            </div>
          )}

          {activeTab === 'environment' && (
            <EnvironmentView
              hostInfo={hostInfo}
              loading={hostLoading}
              error={hostError}
              config={config}
              onRefresh={fetchHostInfo}
              onSelectProfile={handleSelectProfile}
              onGoToConfig={() => setActiveTab('config')}
            />
          )}

          {activeTab === 'config' && (
            <ConfigView
              config={config}
              onChange={handleConfigChange}
              onReset={() => setConfig(DEFAULT_CONFIG)}
            />
          )}

          {activeTab === 'models' && (
            <ModelsView config={config} onApplyPreset={handleApplyModelPreset} />
          )}

          {activeTab === 'artifacts' && (
            <ArtifactsView
              artifacts={artifacts}
              onDownloadBundle={handleDownloadBundle}
              downloadingBundle={downloadingBundle}
            />
          )}

          {activeTab === 'verification' && <VerificationView config={config} />}
        </main>
      </div>
    </div>
  );
}
