import { AlertTriangle, CheckCircle2, RefreshCw, XCircle } from 'lucide-react';
import { SERVER_PROFILES } from '../lib/generator.ts';
import type { HostInfo, ServerConfig, ServerPresetId } from '../lib/types.ts';

interface EnvironmentViewProps {
  hostInfo: HostInfo | null;
  loading: boolean;
  error: string | null;
  config: ServerConfig;
  onRefresh: () => void;
  onSelectProfile: (profileId: ServerPresetId) => void;
  onGoToConfig: () => void;
}

export function EnvironmentView({
  hostInfo,
  loading,
  error,
  config,
  onRefresh,
  onSelectProfile,
  onGoToConfig,
}: EnvironmentViewProps) {
  const missingTools = hostInfo?.tools.filter((t) => t.name !== 'nvcc' && !t.installed) ?? [];

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              01. Hardware &amp; Environment
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
              Live read-only inspection of the current Linux host alongside target bare-metal profiles for generating your NUMA-tuned deployment bundle.
            </p>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Re-scan Host</span>
          </button>
        </div>

        {error && (
          <div className="flex items-start gap-3 p-4 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 text-sm text-red-800 dark:text-red-200">
            <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {hostInfo?.isGvisor && (
          <div className="flex items-start gap-3 p-4 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/25 text-sm text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-medium">Preview container detected ({hostInfo.kernel})</p>
              <p className="text-amber-800 dark:text-amber-300/90">
                This sandbox exposes {hostInfo.physicalCores} CPU cores and {hostInfo.memoryTotalGb} GiB RAM without CUDA or <span className="font-mono">numactl</span>. Select your target server profile below to generate scripts ready for bare-metal Linux deployment, then run <span className="font-mono">./scripts/setup_and_build.sh</span> directly on the server.
              </p>
            </div>
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Target Deployment Profile
          </h3>
          <button
            type="button"
            onClick={onGoToConfig}
            className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap shrink-0"
          >
            Tune flags &amp; memory
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {(Object.entries(SERVER_PROFILES) as Array<[Exclude<ServerPresetId, 'detected-host'>, (typeof SERVER_PROFILES)[Exclude<ServerPresetId, 'detected-host'>]]>).map(
            ([id, profile]) => {
              const active = config.profileId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectProfile(id)}
                  className={`text-left p-4 rounded-lg border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    active
                      ? 'border-blue-600 dark:border-blue-500 bg-blue-50/50 dark:bg-blue-950/25'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {profile.label}
                    </span>
                    {active && <CheckCircle2 className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {profile.description}
                  </p>
                </button>
              );
            },
          )}

          <button
            type="button"
            disabled={!hostInfo}
            onClick={() => onSelectProfile('detected-host')}
            className={`text-left p-4 rounded-lg border transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              config.profileId === 'detected-host'
                ? 'border-blue-600 dark:border-blue-500 bg-blue-50/50 dark:bg-blue-950/25'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Match Detected Host
              </span>
              {config.profileId === 'detected-host' && (
                <CheckCircle2 className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
              )}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed tabular-nums">
              {hostInfo
                ? `${hostInfo.sockets} socket(s), ${hostInfo.physicalCores} core(s), ${hostInfo.numaNodes} NUMA node(s), ${hostInfo.memoryTotalGb} GiB RAM.`
                : 'Waiting for host probe results.'}
            </p>
          </button>
        </div>
      </section>

      <section className="space-y-4">
        <div className="border-b border-slate-200 dark:border-slate-800 pb-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Detected Host Specifications
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
          {loading && !hostInfo ? (
            Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="p-5 space-y-2 animate-pulse">
                <div className="h-3 w-20 bg-slate-200 dark:bg-slate-800 rounded" />
                <div className="h-6 w-28 bg-slate-200 dark:bg-slate-800 rounded" />
                <div className="h-3 w-36 bg-slate-100 dark:bg-slate-800/70 rounded" />
              </div>
            ))
          ) : hostInfo ? (
            <>
              <div className="p-5 space-y-1">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">CPU Topology</p>
                <p className="text-xl font-semibold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                  {hostInfo.physicalCores} cores
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {hostInfo.sockets} socket · {hostInfo.threadsPerCore} thread/core · {hostInfo.arch}
                </p>
              </div>
              <div className="p-5 space-y-1">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Host Memory</p>
                <p className="text-xl font-semibold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                  {hostInfo.memoryTotalGb} GiB
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                  {hostInfo.memoryAvailableGb} GiB free · {hostInfo.swapTotalGb} GiB swap
                </p>
              </div>
              <div className="p-5 space-y-1">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">NUMA &amp; ISA</p>
                <p className="text-xl font-semibold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                  {hostInfo.numaNodes} node{hostInfo.numaNodes === 1 ? '' : 's'}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 font-mono">
                  {[
                    hostInfo.isaFlags.avx && 'AVX',
                    hostInfo.isaFlags.avx2 && 'AVX2',
                    hostInfo.isaFlags.fma && 'FMA',
                    hostInfo.isaFlags.avx512f && 'AVX-512',
                    hostInfo.isaFlags.avxVnni && 'VNNI',
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'Baseline x86_64'}
                </p>
              </div>
              <div className="p-5 space-y-1">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">GPU Acceleration</p>
                <p className="text-xl font-semibold text-slate-900 dark:text-slate-100">
                  {hostInfo.gpuDetected ? 'CUDA Ready' : 'CPU Only'}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                  {hostInfo.gpuDetected
                    ? `${hostInfo.gpuName}${hostInfo.cudaVersion ? ` · CUDA ${hostInfo.cudaVersion}` : ''}`
                    : 'No NVIDIA GPU detected'}
                </p>
              </div>
            </>
          ) : null}
        </div>

        {hostInfo && (
          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
            OS: {hostInfo.osPretty} · Host: {hostInfo.hostname} · Vendor: {hostInfo.cpuVendor} · Workspace dirs:{' '}
            {['models', 'logs', 'scripts']
              .filter((d) => hostInfo.existingDirs[d as keyof HostInfo['existingDirs']])
              .map((d) => `${d}/`)
              .join(', ') || 'none'}
          </p>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Build Toolchain &amp; Dependencies
          </h3>
          {hostInfo && (
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {missingTools.length === 0
                ? 'All core Linux build tools present'
                : `${missingTools.length} core package(s) missing on this host`}
            </span>
          )}
        </div>

        <div className="border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4">Binary</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4">Path</th>
                <th className="py-2.5 px-4">Detected Version</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {hostInfo?.tools.map((tool) => (
                <tr key={tool.name} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-4 font-mono text-xs font-medium text-slate-900 dark:text-slate-100">
                    {tool.name}
                  </td>
                  <td className="py-2.5 px-4 text-xs whitespace-nowrap">
                    {tool.installed ? (
                      <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Installed
                      </span>
                    ) : (
                      <span
                        className={`inline-flex items-center gap-1.5 font-medium ${
                          tool.name === 'nvcc'
                            ? 'text-slate-500 dark:text-slate-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        {tool.name === 'nvcc' ? 'Optional (CUDA)' : 'Missing'}
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-xs text-slate-600 dark:text-slate-400">
                    {tool.path ?? '—'}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-xs text-slate-600 dark:text-slate-400 truncate max-w-xs">
                    {tool.version ?? '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
