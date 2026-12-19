import type {
  GeneratedArtifact,
  HostInfo,
  KvCacheType,
  MemoryEstimate,
  ModelPreset,
  QuantType,
  ServerConfig,
  ServerPresetId,
} from './types.ts';

export const QUANT_BYTES_PER_PARAM: Record<QuantType, number> = {
  IQ4_XS: 0.56,
  Q4_K_M: 0.62,
  Q5_K_M: 0.72,
  Q6_K: 0.84,
  Q8_0: 1.07,
};

export const KV_BYTES_PER_TOKEN_PER_B: Record<KvCacheType, number> = {
  f16: 0.000018, // ~18 KB/token per 1B params (conservative average across modern GQA/MHA models)
  q8_0: 0.0000095,
  q4_0: 0.0000052,
};

export const DEFAULT_CONFIG: ServerConfig = {
  profileId: 'dual-xeon-160gb',
  host: '0.0.0.0',
  port: 8080,
  installDir: '/opt/llama.cpp',
  deployDir: '/opt/local-ai',
  modelAlias: 'local-llm',
  modelFilename: 'qwen2.5-32b-instruct-q4_k_m.gguf',
  modelParamsB: 32,
  quant: 'Q4_K_M',
  ctxSize: 8192,
  parallel: 4,
  batchSize: 2048,
  ubatchSize: 512,
  kvCacheK: 'f16',
  kvCacheV: 'f16',
  mlock: true,
  flashAttn: true,
  embeddings: false,
  numaMode: 'distribute',
  overrideThreads: null,
  gpuLayers: 'auto',
  targetSockets: 2,
  targetPhysicalCores: 32,
  targetNumaNodes: 2,
  targetRamGb: 160,
  targetGpuVramGb: 0,
  targetMemoryBandwidthGbps: 115,
};

export const SERVER_PROFILES: Record<
  Exclude<ServerPresetId, 'detected-host'>,
  { label: string; description: string; patch: Partial<ServerConfig> }
> = {
  'dual-xeon-160gb': {
    label: 'Dual-Socket Xeon · 160 GB DDR4',
    description: '2 sockets, 32 physical cores, 2 NUMA nodes, ~115 GB/s aggregate DDR4 bandwidth.',
    patch: {
      profileId: 'dual-xeon-160gb',
      targetSockets: 2,
      targetPhysicalCores: 32,
      targetNumaNodes: 2,
      targetRamGb: 160,
      targetGpuVramGb: 0,
      targetMemoryBandwidthGbps: 115,
      numaMode: 'distribute',
      mlock: true,
      gpuLayers: 0,
    },
  },
  'ddr3-numa-160gb': {
    label: 'Dual-Socket Server · 160 GB DDR3',
    description: '2 sockets, 24 physical cores, 2 NUMA nodes, ~72 GB/s aggregate DDR3 bandwidth.',
    patch: {
      profileId: 'ddr3-numa-160gb',
      targetSockets: 2,
      targetPhysicalCores: 24,
      targetNumaNodes: 2,
      targetRamGb: 160,
      targetGpuVramGb: 0,
      targetMemoryBandwidthGbps: 72,
      numaMode: 'numactl',
      mlock: true,
      gpuLayers: 0,
    },
  },
  'cuda-workstation': {
    label: 'CUDA GPU Host · 64 GB RAM',
    description: 'Single-socket CPU with 24 GB NVIDIA GPU VRAM and automatic layer offload.',
    patch: {
      profileId: 'cuda-workstation',
      targetSockets: 1,
      targetPhysicalCores: 12,
      targetNumaNodes: 1,
      targetRamGb: 64,
      targetGpuVramGb: 24,
      targetMemoryBandwidthGbps: 936,
      numaMode: 'disabled',
      mlock: false,
      gpuLayers: 'auto',
    },
  },
};

export const MODEL_PRESETS: ModelPreset[] = [
  {
    id: 'qwen25-coder-14b-q5',
    name: 'Qwen2.5-Coder 14B Instruct',
    family: 'Qwen 2.5 Coder',
    paramsB: 14,
    quant: 'Q5_K_M',
    approxGb: 10.5,
    recommendedCtx: 16384,
    role: 'Fast coding & Cline agent loops',
    hfUrl: 'https://huggingface.co/Qwen/Qwen2.5-Coder-14B-Instruct-GGUF/resolve/main/qwen2.5-coder-14b-instruct-q5_k_m.gguf',
    filename: 'qwen2.5-coder-14b-instruct-q5_k_m.gguf',
    note: 'Single-file GGUF ideal for crisp latency on DDR3/DDR4 NUMA CPU servers.',
  },
  {
    id: 'qwen25-32b-q4km',
    name: 'Qwen2.5 32B Instruct',
    family: 'Qwen 2.5',
    paramsB: 32,
    quant: 'Q4_K_M',
    approxGb: 19.8,
    recommendedCtx: 16384,
    role: 'Balanced reasoning & structured JSON',
    hfUrl: 'https://huggingface.co/Qwen/Qwen2.5-32B-Instruct-GGUF/resolve/main/qwen2.5-32b-instruct-q4_k_m-00001-of-00005.gguf',
    filename: 'qwen2.5-32b-instruct-q4_k_m-00001-of-00005.gguf',
    note: 'Multi-part shard on Hugging Face; download shards 00001 through 00005 into models/.',
  },
  {
    id: 'qwen25-coder-32b-q4km',
    name: 'Qwen2.5-Coder 32B Instruct',
    family: 'Qwen 2.5 Coder',
    paramsB: 32,
    quant: 'Q4_K_M',
    approxGb: 19.8,
    recommendedCtx: 32768,
    role: 'High-accuracy local software engineering',
    hfUrl: 'https://huggingface.co/Qwen/Qwen2.5-Coder-32B-Instruct-GGUF/resolve/main/qwen2.5-coder-32b-instruct-q4_k_m.gguf',
    filename: 'qwen2.5-coder-32b-instruct-q4_k_m.gguf',
    note: 'Strong tool-calling and JSON adherence with comfortable headroom in 160 GB RAM.',
  },
  {
    id: 'llama33-70b-q4km',
    name: 'Llama 3.3 70B Instruct',
    family: 'Llama 3.3',
    paramsB: 70,
    quant: 'Q4_K_M',
    approxGb: 42.5,
    recommendedCtx: 16384,
    role: 'Flagship local quality (160 GB RAM)',
    hfUrl: 'https://huggingface.co/bartowski/Llama-3.3-70B-Instruct-GGUF/resolve/main/Llama-3.3-70B-Instruct-Q4_K_M.gguf',
    filename: 'Llama-3.3-70B-Instruct-Q4_K_M.gguf',
    note: 'Fits comfortably under --mlock on 160 GB RAM; expect slower single-stream CPU speed (~2–4 tok/s DDR4).',
  },
  {
    id: 'llama33-70b-q8',
    name: 'Llama 3.3 70B Instruct (High Precision)',
    family: 'Llama 3.3',
    paramsB: 70,
    quant: 'Q8_0',
    approxGb: 75.0,
    recommendedCtx: 8192,
    role: 'Near-FP16 offline batch evaluation',
    hfUrl: 'https://huggingface.co/bartowski/Llama-3.3-70B-Instruct-GGUF/resolve/main/Llama-3.3-70B-Instruct-Q8_0/Llama-3.3-70B-Instruct-Q8_0-00001-of-00002.gguf',
    filename: 'Llama-3.3-70B-Instruct-Q8_0-00001-of-00002.gguf',
    note: 'Demonstrates 160 GB RAM capacity with ~70 GB headroom left for KV cache and OS page cache.',
  },
  {
    id: 'nomic-embed-v15-f16',
    name: 'Nomic Embed Text v1.5',
    family: 'Nomic Embed',
    paramsB: 0.14,
    quant: 'Q8_0',
    approxGb: 0.15,
    recommendedCtx: 8192,
    role: 'Dedicated /v1/embeddings worker',
    hfUrl: 'https://huggingface.co/nomic-ai/nomic-embed-text-v1.5-GGUF/resolve/main/nomic-embed-text-v1.5.Q8_0.gguf',
    filename: 'nomic-embed-text-v1.5.Q8_0.gguf',
    note: 'Run with LLAMA_EMBEDDINGS=1 on a separate port (e.g., 8081) for RAG pipelines.',
  },
];

export function configFromHost(current: ServerConfig, host: HostInfo): ServerConfig {
  return {
    ...current,
    profileId: 'detected-host',
    targetSockets: Math.max(1, host.sockets),
    targetPhysicalCores: Math.max(1, host.physicalCores),
    targetNumaNodes: Math.max(1, host.numaNodes),
    targetRamGb: Math.max(1, Number(host.memoryTotalGb.toFixed(1))),
    targetGpuVramGb: host.gpuDetected && host.gpuMemoryMb ? Math.round(host.gpuMemoryMb / 1024) : 0,
    targetMemoryBandwidthGbps: host.gpuDetected ? 400 : host.numaNodes > 1 ? 90 : 38,
    numaMode: host.numaNodes > 1 && !host.gpuDetected ? 'distribute' : 'disabled',
    mlock: host.memoryTotalGb >= 16,
    gpuLayers: host.gpuDetected ? 'auto' : 0,
  };
}

export function sanitizeIdentifier(input: string, fallback: string, maxLen = 64): string {
  const cleaned = input.replace(/[^A-Za-z0-9._-]/g, '').slice(0, maxLen);
  return cleaned || fallback;
}

export function sanitizePath(input: string, fallback: string): string {
  const cleaned = input.trim().replace(/[^A-Za-z0-9._\-/]/g, '').replace(/\/+/g, '/');
  if (!cleaned || cleaned.includes('..') || !cleaned.startsWith('/')) {
    return fallback;
  }
  return cleaned.length > 1 && cleaned.endsWith('/') ? cleaned.slice(0, -1) : cleaned;
}

export function sanitizeHost(input: string): string {
  const cleaned = input.trim().replace(/[^A-Za-z0-9.:\-[\]]/g, '');
  return cleaned || '0.0.0.0';
}

export function sanitizeConfig(raw: Partial<ServerConfig>): ServerConfig {
  const num = (v: unknown, min: number, max: number, def: number): number => {
    const n = Number(v);
    if (!Number.isFinite(n)) return def;
    return Math.min(max, Math.max(min, n));
  };
  const int = (v: unknown, min: number, max: number, def: number): number =>
    Math.round(num(v, min, max, def));

  const validQuants: QuantType[] = ['IQ4_XS', 'Q4_K_M', 'Q5_K_M', 'Q6_K', 'Q8_0'];
  const validKv: KvCacheType[] = ['f16', 'q8_0', 'q4_0'];
  const validNuma: ServerConfig['numaMode'][] = ['auto', 'distribute', 'numactl', 'disabled'];
  const validProfiles: ServerPresetId[] = [
    'dual-xeon-160gb',
    'ddr3-numa-160gb',
    'cuda-workstation',
    'detected-host',
  ];

  const profileId = validProfiles.includes(raw.profileId as ServerPresetId)
    ? (raw.profileId as ServerPresetId)
    : DEFAULT_CONFIG.profileId;

  const modelFilenameRaw = sanitizeIdentifier(
    String(raw.modelFilename ?? DEFAULT_CONFIG.modelFilename),
    DEFAULT_CONFIG.modelFilename,
    120,
  );
  const modelFilename = modelFilenameRaw.endsWith('.gguf')
    ? modelFilenameRaw
    : `${modelFilenameRaw}.gguf`;

  return {
    profileId,
    host: sanitizeHost(String(raw.host ?? DEFAULT_CONFIG.host)),
    port: int(raw.port, 1024, 65535, DEFAULT_CONFIG.port),
    installDir: sanitizePath(String(raw.installDir ?? DEFAULT_CONFIG.installDir), DEFAULT_CONFIG.installDir),
    deployDir: sanitizePath(String(raw.deployDir ?? DEFAULT_CONFIG.deployDir), DEFAULT_CONFIG.deployDir),
    modelAlias: sanitizeIdentifier(String(raw.modelAlias ?? DEFAULT_CONFIG.modelAlias), DEFAULT_CONFIG.modelAlias, 48),
    modelFilename,
    modelParamsB: num(raw.modelParamsB, 0.1, 240, DEFAULT_CONFIG.modelParamsB),
    quant: validQuants.includes(raw.quant as QuantType) ? (raw.quant as QuantType) : DEFAULT_CONFIG.quant,
    ctxSize: int(raw.ctxSize, 512, 131072, DEFAULT_CONFIG.ctxSize),
    parallel: int(raw.parallel, 1, 32, DEFAULT_CONFIG.parallel),
    batchSize: int(raw.batchSize, 128, 8192, DEFAULT_CONFIG.batchSize),
    ubatchSize: int(raw.ubatchSize, 64, 4096, DEFAULT_CONFIG.ubatchSize),
    kvCacheK: validKv.includes(raw.kvCacheK as KvCacheType) ? (raw.kvCacheK as KvCacheType) : DEFAULT_CONFIG.kvCacheK,
    kvCacheV: validKv.includes(raw.kvCacheV as KvCacheType) ? (raw.kvCacheV as KvCacheType) : DEFAULT_CONFIG.kvCacheV,
    mlock: Boolean(raw.mlock ?? DEFAULT_CONFIG.mlock),
    flashAttn: Boolean(raw.flashAttn ?? DEFAULT_CONFIG.flashAttn),
    embeddings: Boolean(raw.embeddings ?? DEFAULT_CONFIG.embeddings),
    numaMode: validNuma.includes(raw.numaMode as ServerConfig['numaMode'])
      ? (raw.numaMode as ServerConfig['numaMode'])
      : DEFAULT_CONFIG.numaMode,
    overrideThreads:
      raw.overrideThreads === null || raw.overrideThreads === undefined || raw.overrideThreads === ('' as unknown)
        ? null
        : int(raw.overrideThreads, 1, 256, 8),
    gpuLayers: raw.gpuLayers === 'auto' ? 'auto' : int(raw.gpuLayers, 0, 200, 0),
    targetSockets: int(raw.targetSockets, 1, 8, DEFAULT_CONFIG.targetSockets),
    targetPhysicalCores: int(raw.targetPhysicalCores, 1, 256, DEFAULT_CONFIG.targetPhysicalCores),
    targetNumaNodes: int(raw.targetNumaNodes, 1, 16, DEFAULT_CONFIG.targetNumaNodes),
    targetRamGb: num(raw.targetRamGb, 1, 2048, DEFAULT_CONFIG.targetRamGb),
    targetGpuVramGb: num(raw.targetGpuVramGb, 0, 512, DEFAULT_CONFIG.targetGpuVramGb),
    targetMemoryBandwidthGbps: num(raw.targetMemoryBandwidthGbps, 10, 4000, DEFAULT_CONFIG.targetMemoryBandwidthGbps),
  };
}

export function estimateMemoryAndThroughput(cfg: ServerConfig): MemoryEstimate {
  const weightsGb = Number((cfg.modelParamsB * QUANT_BYTES_PER_PARAM[cfg.quant]).toFixed(2));
  const avgKvFactor = (KV_BYTES_PER_TOKEN_PER_B[cfg.kvCacheK] + KV_BYTES_PER_TOKEN_PER_B[cfg.kvCacheV]) / 2;
  const kvCacheGb = Number((cfg.modelParamsB * cfg.ctxSize * avgKvFactor).toFixed(2));
  const computeBufferGb = Number(Math.max(0.8, 0.03 * cfg.modelParamsB + (cfg.batchSize / 2048) * 0.6).toFixed(2));
  const osReserveGb = Number(Math.min(12, Math.max(1.5, cfg.targetRamGb * 0.05)).toFixed(2));

  const totalRequiredGb = Number((weightsGb + kvCacheGb + computeBufferGb + osReserveGb).toFixed(2));
  const freeMarginGb = Number((cfg.targetRamGb - totalRequiredGb).toFixed(2));
  const utilizationPct = Math.min(200, Math.round((totalRequiredGb / Math.max(cfg.targetRamGb, 1)) * 100));
  const perSlotCtx = Math.floor(cfg.ctxSize / Math.max(cfg.parallel, 1));

  const gpuOffloadFit: MemoryEstimate['gpuOffloadFit'] =
    cfg.targetGpuVramGb <= 0 || cfg.gpuLayers === 0
      ? 'cpu-only'
      : weightsGb + kvCacheGb + 1.2 <= cfg.targetGpuVramGb
        ? 'full-gpu'
        : 'partial-gpu';

  // First-principles roofline estimate: effective bandwidth / model bytes per generated token.
  // Typical CPU DDR3/DDR4 llama.cpp achieves ~52-72% of nominal peak bandwidth.
  const effLow = gpuOffloadFit === 'full-gpu' ? 0.58 : 0.45;
  const effHigh = gpuOffloadFit === 'full-gpu' ? 0.78 : 0.68;
  const denom = Math.max(weightsGb, 0.5);
  const bw = gpuOffloadFit === 'full-gpu' ? cfg.targetMemoryBandwidthGbps : Math.min(cfg.targetMemoryBandwidthGbps, 260);
  const estimatedGenTpsLow = Number(((bw * effLow) / denom).toFixed(1));
  const estimatedGenTpsHigh = Number(((bw * effHigh) / denom).toFixed(1));

  const warnings: string[] = [];
  if (totalRequiredGb > cfg.targetRamGb && gpuOffloadFit !== 'full-gpu') {
    warnings.push(
      `Estimated footprint (${totalRequiredGb} GB) exceeds ${cfg.targetRamGb} GB RAM. Lower quantization, reduce --ctx-size, or disable --mlock.`,
    );
  }
  const mlockSafe = weightsGb + kvCacheGb + computeBufferGb <= cfg.targetRamGb * 0.85;
  if (cfg.mlock && !mlockSafe && gpuOffloadFit !== 'full-gpu') {
    warnings.push(
      `--mlock pins ${(weightsGb + kvCacheGb).toFixed(1)} GB inside ${cfg.targetRamGb} GB RAM (>85%). Kernel OOM risk under load.`,
    );
  }
  if (cfg.targetNumaNodes > 1 && gpuOffloadFit === 'cpu-only' && cfg.numaMode === 'disabled') {
    warnings.push(
      `Multi-socket NUMA (${cfg.targetNumaNodes} nodes) detected with NUMA policy disabled. Enable --numa distribute or numactl --interleave=all to avoid single-node memory bottlenecks.`,
    );
  }
  if (perSlotCtx < 2048) {
    warnings.push(
      `Per-slot context is only ${perSlotCtx} tokens (--ctx-size ${cfg.ctxSize} / --parallel ${cfg.parallel}). Coding tools like Cline need >= 8192 per slot.`,
    );
  }
  if (cfg.overrideThreads !== null && cfg.overrideThreads > cfg.targetPhysicalCores) {
    warnings.push(
      `--threads ${cfg.overrideThreads} exceeds ${cfg.targetPhysicalCores} physical cores. Hyperthreads degrade GEMV memory bandwidth in llama.cpp.`,
    );
  }
  if (gpuOffloadFit === 'cpu-only' && (cfg.kvCacheK !== 'f16' || cfg.kvCacheV !== 'f16') && !cfg.flashAttn) {
    warnings.push('Quantized KV cache (q8_0/q4_0) works best with Flash Attention enabled (--flash-attn on).');
  }

  return {
    weightsGb,
    kvCacheGb,
    computeBufferGb,
    osReserveGb,
    totalRequiredGb,
    availableRamGb: cfg.targetRamGb,
    freeMarginGb,
    utilizationPct,
    perSlotCtx,
    mlockSafe,
    gpuOffloadFit,
    estimatedGenTpsLow,
    estimatedGenTpsHigh,
    warnings,
  };
}

export function buildLaunchCommand(cfg: ServerConfig): string {
  const threads = cfg.overrideThreads ?? cfg.targetPhysicalCores;
  const parts: string[] = [];

  if (cfg.targetNumaNodes > 1 && cfg.gpuLayers === 0 && cfg.numaMode === 'numactl') {
    parts.push('numactl --interleave=all');
  }

  parts.push(
    `${cfg.installDir}/build/bin/llama-server`,
    `--model ./models/${cfg.modelFilename}`,
    `--alias ${cfg.modelAlias}`,
    `--host ${cfg.host}`,
    `--port ${cfg.port}`,
    '--api-key "$LLAMA_API_KEY"',
    `--ctx-size ${cfg.ctxSize}`,
    `--parallel ${cfg.parallel}`,
    '--cont-batching',
    `--batch-size ${cfg.batchSize}`,
    `--ubatch-size ${cfg.ubatchSize}`,
    `--threads ${threads}`,
    `--threads-batch ${threads}`,
    `--n-gpu-layers ${cfg.gpuLayers === 'auto' ? '$(auto)' : cfg.gpuLayers}`,
    `--cache-type-k ${cfg.kvCacheK}`,
    `--cache-type-v ${cfg.kvCacheV}`,
  );

  if (cfg.mlock) parts.push('--mlock');
  if (cfg.flashAttn) parts.push('--flash-attn on');
  if (cfg.embeddings) parts.push('--embeddings');
  if (cfg.targetNumaNodes > 1 && cfg.gpuLayers === 0 && (cfg.numaMode === 'distribute' || cfg.numaMode === 'auto')) {
    parts.push('--numa distribute');
  }
  parts.push('--metrics');

  return parts.join(' \\\n  ');
}

export function buildArtifacts(cfg: ServerConfig): GeneratedArtifact[] {
  const threadsLine = cfg.overrideThreads !== null ? String(cfg.overrideThreads) : '';
  const serverBin = `${cfg.installDir}/build/bin/llama-server`;
  const baseUrl = `http://${cfg.host === '0.0.0.0' ? 'localhost' : cfg.host}:${cfg.port}/v1`;

  const envServer = `# Local AI Inference Server runtime configuration
# Copy to .env.server and replace the placeholder API key before starting.
# Generate a strong secret with: openssl rand -hex 32

LLAMA_HOST="${cfg.host}"
LLAMA_PORT="${cfg.port}"
LLAMA_API_KEY="REPLACE_WITH_STRONG_RANDOM_API_KEY"

LLAMA_MODEL_PATH="./models/${cfg.modelFilename}"
LLAMA_MODEL_ALIAS="${cfg.modelAlias}"
LLAMA_SERVER_BIN="${serverBin}"

LLAMA_CTX_SIZE="${cfg.ctxSize}"
LLAMA_PARALLEL="${cfg.parallel}"
LLAMA_BATCH_SIZE="${cfg.batchSize}"
LLAMA_UBATCH_SIZE="${cfg.ubatchSize}"

LLAMA_MLOCK="${cfg.mlock ? '1' : '0'}"
LLAMA_NUMA_MODE="${cfg.numaMode}"
LLAMA_THREADS="${threadsLine}"
LLAMA_THREADS_BATCH="${threadsLine}"
LLAMA_GPU_LAYERS="${cfg.gpuLayers}"
LLAMA_CACHE_TYPE_K="${cfg.kvCacheK}"
LLAMA_CACHE_TYPE_V="${cfg.kvCacheV}"
LLAMA_EMBEDDINGS="${cfg.embeddings ? '1' : '0'}"
LLAMA_FLASH_ATTN="${cfg.flashAttn ? '1' : '0'}"
LLAMA_LOG_DIR="./logs"
`;

  const setupScript = `#!/usr/bin/env bash
# Step 1 & Step 2: Hardware detection, dependency install, and optimized llama.cpp build.
# Generated for: ${cfg.targetSockets} socket(s), ${cfg.targetPhysicalCores} physical cores, ${cfg.targetNumaNodes} NUMA node(s), ${cfg.targetRamGb} GB RAM.
set -euo pipefail

INSTALL_DIR="\${LLAMA_INSTALL_DIR:-${cfg.installDir}}"
REPO_URL="https://github.com/ggml-org/llama.cpp.git"
SKIP_DEPS="\${SKIP_DEPS:-0}"
BUILD_TYPE="\${BUILD_TYPE:-Release}"

log() {
  printf '[%s] %s\\n' "$(date -u +'%Y-%m-%dT%H:%M:%SZ')" "$*"
}

die() {
  printf 'ERROR: %s\\n' "$*" >&2
  exit 1
}

log "=== Step 1: Hardware & Environment Detection ==="
if [[ -f /etc/os-release ]]; then
  # shellcheck disable=SC1091
  . /etc/os-release
  log "OS: \${PRETTY_NAME:-Linux}"
fi
log "Kernel: $(uname -srm)"

SOCKETS=$(lscpu | awk -F: '/^Socket\\(s\\):/{gsub(/[[:space:]]+/,"",$2); print $2}' | head -n1 || echo "1")
CORES_PER_SOCKET=$(lscpu | awk -F: '/^Core\\(s\\) per socket:/{gsub(/[[:space:]]+/,"",$2); print $2}' | head -n1 || echo "1")
THREADS_PER_CORE=$(lscpu | awk -F: '/^Thread\\(s\\) per core:/{gsub(/[[:space:]]+/,"",$2); print $2}' | head -n1 || echo "1")
NUMA_NODES=$(lscpu | awk -F: '/^NUMA node\\(s\\):/{gsub(/[[:space:]]+/,"",$2); print $2}' | head -n1 || echo "1")
PHYSICAL_CORES=$(( \${SOCKETS:-1} * \${CORES_PER_SOCKET:-1} ))
TOTAL_MEM_GB=$(awk '/MemTotal:/ {printf "%.1f", $2/1024/1024}' /proc/meminfo)

log "CPU Sockets: \${SOCKETS:-unknown} | Cores/Socket: \${CORES_PER_SOCKET:-unknown} | Physical Cores: \${PHYSICAL_CORES} | Threads/Core: \${THREADS_PER_CORE:-unknown}"
log "NUMA Nodes: \${NUMA_NODES:-unknown} | Total RAM: \${TOTAL_MEM_GB} GiB"

FLAGS=$(lscpu | awk -F: '/^Flags:/{$1=""; print $0}' | head -n1 || true)
for flag in avx avx2 fma avx512f avx_vnni; do
  if printf ' %s ' "\${FLAGS}" | grep -qw "\${flag}"; then
    log "ISA Flag: \${flag} (supported)"
  fi
done

USE_CUDA="OFF"
if command -v nvidia-smi >/dev/null 2>&1 && nvidia-smi -L >/dev/null 2>&1; then
  log "NVIDIA GPU detected:"
  nvidia-smi --query-gpu=name,memory.total,driver_version --format=csv,noheader || true
  if command -v nvcc >/dev/null 2>&1; then
    USE_CUDA="ON"
    log "CUDA toolkit detected. Enabling -DGGML_CUDA=ON."
  else
    log "WARNING: NVIDIA GPU found, but nvcc is missing. Building CPU-only until CUDA toolkit is installed."
  fi
else
  log "No NVIDIA GPU detected. Building CPU-only binary with -DGGML_NATIVE=ON."
fi

if [[ "\${SKIP_DEPS}" != "1" ]]; then
  if command -v apt-get >/dev/null 2>&1; then
    SUDO=""
    if [[ "\${EUID}" -ne 0 ]]; then
      command -v sudo >/dev/null 2>&1 || die "Re-run with sudo or SKIP_DEPS=1."
      SUDO="sudo"
    fi
    log "Installing build dependencies..."
    \${SUDO} apt-get update
    \${SUDO} apt-get install -y --no-install-recommends \\
      build-essential cmake git curl ca-certificates libcurl4-openssl-dev numactl pkg-config
  else
    log "WARNING: apt-get not found. Ensure build-essential, cmake, git, curl, libcurl4-openssl-dev, and numactl are installed."
  fi
fi

for cmd in cmake git g++ make curl; do
  command -v "\${cmd}" >/dev/null 2>&1 || die "Required tool '\${cmd}' is missing."
done

log "=== Step 2: Clone & Compile llama.cpp ==="
if [[ ! -d "\${INSTALL_DIR}/.git" ]]; then
  mkdir -p "$(dirname "\${INSTALL_DIR}")"
  git clone --depth 1 "\${REPO_URL}" "\${INSTALL_DIR}"
else
  git -C "\${INSTALL_DIR}" pull --ff-only
fi

BUILD_DIR="\${INSTALL_DIR}/build"
CMAKE_ARGS=(
  -B "\${BUILD_DIR}"
  -DCMAKE_BUILD_TYPE="\${BUILD_TYPE}"
  -DGGML_NATIVE=ON
  -DGGML_CUDA="\${USE_CUDA}"
  -DLLAMA_BUILD_SERVER=ON
  -DLLAMA_BUILD_TESTS=OFF
  -DLLAMA_BUILD_EXAMPLES=OFF
  -DLLAMA_CURL=ON
)
if [[ "\${USE_CUDA}" == "ON" ]]; then
  CMAKE_ARGS+=(-DCMAKE_CUDA_ARCHITECTURES="native")
fi

cmake -S "\${INSTALL_DIR}" "\${CMAKE_ARGS[@]}"
cmake --build "\${BUILD_DIR}" --config "\${BUILD_TYPE}" --target llama-server -j "\${BUILD_JOBS:-$(nproc)}"

SERVER_BIN="\${BUILD_DIR}/bin/llama-server"
[[ -x "\${SERVER_BIN}" ]] || die "Expected binary not found at \${SERVER_BIN}"
"\${SERVER_BIN}" --version
log "Build complete: \${SERVER_BIN}"
`;

  const downloadScript = `#!/usr/bin/env bash
# Step 3: Safe Hugging Face GGUF downloader with resume support (-C -).
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "\${SCRIPT_DIR}/.." && pwd)"
MODELS_DIR="\${LLAMA_MODELS_DIR:-\${ROOT_DIR}/models}"

die() {
  printf 'ERROR: %s\\n' "$*" >&2
  exit 1
}

if [[ $# -lt 1 ]]; then
  printf 'Usage: %s <HUGGINGFACE_GGUF_URL> [TARGET_FILENAME] [EXPECTED_SHA256]\\n' "$0" >&2
  exit 1
fi

MODEL_URL="$1"
TARGET_NAME="\${2:-}"
EXPECTED_SHA256="\${3:-}"

if [[ ! "\${MODEL_URL}" =~ ^https://(huggingface\\.co|hf\\.co)/ ]]; then
  die "Only HTTPS URLs from huggingface.co or hf.co are allowed."
fi

CLEAN_URL="\${MODEL_URL%%\\?*}"
[[ -z "\${TARGET_NAME}" ]] && TARGET_NAME="$(basename "\${CLEAN_URL}")"

if [[ "\${TARGET_NAME}" == *"/"* || "\${TARGET_NAME}" == *".."* || ! "\${TARGET_NAME}" =~ ^[A-Za-z0-9._-]+\\.gguf$ ]]; then
  die "Invalid target filename '\${TARGET_NAME}'."
fi

mkdir -p "\${MODELS_DIR}"
DEST_PATH="\${MODELS_DIR}/\${TARGET_NAME}"

CURL_ARGS=(--fail --location --continue-at - --retry 5 --retry-delay 5 --retry-all-errors --connect-timeout 30 --progress-bar --output "\${DEST_PATH}")
if [[ -n "\${HF_TOKEN:-}" ]]; then
  CURL_ARGS+=(--header "Authorization: Bearer \${HF_TOKEN}")
fi

if command -v curl >/dev/null 2>&1; then
  curl "\${CURL_ARGS[@]}" "\${MODEL_URL}"
elif command -v huggingface-cli >/dev/null 2>&1; then
  REPO_AND_FILE="\${CLEAN_URL#https://huggingface.co/}"
  REPO_AND_FILE="\${REPO_AND_FILE#https://hf.co/}"
  REPO_ID="$(printf '%s' "\${REPO_AND_FILE}" | cut -d'/' -f1-2)"
  REMOTE_FILE="$(printf '%s' "\${REPO_AND_FILE}" | sed -E 's|^[^/]+/[^/]+/resolve/[^/]+/||')"
  huggingface-cli download "\${REPO_ID}" "\${REMOTE_FILE}" --local-dir "\${MODELS_DIR}"
else
  die "Neither curl nor huggingface-cli is installed."
fi

[[ -s "\${DEST_PATH}" ]] || die "Downloaded file is missing or empty."

if [[ -n "\${EXPECTED_SHA256}" ]]; then
  ACTUAL_SHA256="$(sha256sum "\${DEST_PATH}" | awk '{print $1}')"
  if [[ "\${ACTUAL_SHA256,,}" != "\${EXPECTED_SHA256,,}" ]]; then
    die "SHA-256 mismatch! Expected \${EXPECTED_SHA256}, got \${ACTUAL_SHA256}."
  fi
fi

printf 'Download complete: %s (%s)\\n' "\${DEST_PATH}" "$(du -h "\${DEST_PATH}" | awk '{print $1}')"
`;

  const startScript = `#!/usr/bin/env bash
# Step 4: NUMA-aware production launcher for llama-server with continuous batching.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "\${SCRIPT_DIR}/.." && pwd)"

if [[ -f "\${ROOT_DIR}/.env.server" ]]; then
  set -a
  # shellcheck disable=SC1091
  . "\${ROOT_DIR}/.env.server"
  set +a
elif [[ -f "\${ROOT_DIR}/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  . "\${ROOT_DIR}/.env"
  set +a
fi

die() {
  printf 'ERROR: %s\\n' "$*" >&2
  exit 1
}

LLAMA_HOST="\${LLAMA_HOST:-${cfg.host}}"
LLAMA_PORT="\${LLAMA_PORT:-${cfg.port}}"
LLAMA_API_KEY="\${LLAMA_API_KEY:-}"
LLAMA_MODEL_PATH="\${LLAMA_MODEL_PATH:-./models/${cfg.modelFilename}}"
LLAMA_MODEL_ALIAS="\${LLAMA_MODEL_ALIAS:-${cfg.modelAlias}}"
LLAMA_CTX_SIZE="\${LLAMA_CTX_SIZE:-${cfg.ctxSize}}"
LLAMA_PARALLEL="\${LLAMA_PARALLEL:-${cfg.parallel}}"
LLAMA_BATCH_SIZE="\${LLAMA_BATCH_SIZE:-${cfg.batchSize}}"
LLAMA_UBATCH_SIZE="\${LLAMA_UBATCH_SIZE:-${cfg.ubatchSize}}"
LLAMA_MLOCK="\${LLAMA_MLOCK:-${cfg.mlock ? '1' : '0'}}"
LLAMA_NUMA_MODE="\${LLAMA_NUMA_MODE:-${cfg.numaMode}}"
LLAMA_GPU_LAYERS="\${LLAMA_GPU_LAYERS:-${cfg.gpuLayers}}"
LLAMA_CACHE_TYPE_K="\${LLAMA_CACHE_TYPE_K:-${cfg.kvCacheK}}"
LLAMA_CACHE_TYPE_V="\${LLAMA_CACHE_TYPE_V:-${cfg.kvCacheV}}"
LLAMA_EMBEDDINGS="\${LLAMA_EMBEDDINGS:-${cfg.embeddings ? '1' : '0'}}"
LLAMA_FLASH_ATTN="\${LLAMA_FLASH_ATTN:-${cfg.flashAttn ? '1' : '0'}}"
LLAMA_LOG_DIR="\${LLAMA_LOG_DIR:-\${ROOT_DIR}/logs}"

SERVER_BIN="\${LLAMA_SERVER_BIN:-${serverBin}}"
[[ -x "\${SERVER_BIN}" ]] || die "llama-server not found at \${SERVER_BIN}. Run scripts/setup_and_build.sh."
[[ -f "\${LLAMA_MODEL_PATH}" ]] || die "Model file missing: \${LLAMA_MODEL_PATH}"

if [[ "\${LLAMA_HOST}" == "0.0.0.0" || "\${LLAMA_HOST}" == "::" ]]; then
  if [[ -z "\${LLAMA_API_KEY}" || "\${LLAMA_API_KEY}" == "REPLACE_WITH_STRONG_RANDOM_API_KEY" ]]; then
    die "Set a strong LLAMA_API_KEY in .env.server before binding to \${LLAMA_HOST}."
  fi
fi

detect_physical_cores() {
  local cores
  if command -v lscpu >/dev/null 2>&1; then
    cores="$(lscpu -p=CORE,SOCKET 2>/dev/null | grep -v '^#' | sort -u | wc -l | tr -d ' ')"
    if [[ "\${cores}" =~ ^[0-9]+$ && "\${cores}" -gt 0 ]]; then
      printf '%s' "\${cores}"
      return
    fi
  fi
  nproc
}

THREADS="\${LLAMA_THREADS:-$(detect_physical_cores)}"
THREADS_BATCH="\${LLAMA_THREADS_BATCH:-\${THREADS}}"

NUMA_NODES=1
if command -v lscpu >/dev/null 2>&1; then
  parsed_numa="$(lscpu | awk -F: '/^NUMA node\\(s\\):/{gsub(/[[:space:]]+/,"",$2); print $2}' | head -n1 || echo "1")"
  [[ "\${parsed_numa}" =~ ^[0-9]+$ && "\${parsed_numa}" -ge 1 ]] && NUMA_NODES="\${parsed_numa}"
fi

GPU_LAYERS="\${LLAMA_GPU_LAYERS}"
if [[ "\${GPU_LAYERS}" == "auto" ]]; then
  if command -v nvidia-smi >/dev/null 2>&1 && nvidia-smi -L >/dev/null 2>&1; then
    GPU_LAYERS="99"
  else
    GPU_LAYERS="0"
  fi
fi

mkdir -p "\${LLAMA_LOG_DIR}"
LOG_FILE="\${LLAMA_LOG_DIR}/llama-server.log"

ARGS=(
  --model "\${LLAMA_MODEL_PATH}"
  --alias "\${LLAMA_MODEL_ALIAS}"
  --host "\${LLAMA_HOST}"
  --port "\${LLAMA_PORT}"
  --ctx-size "\${LLAMA_CTX_SIZE}"
  --parallel "\${LLAMA_PARALLEL}"
  --cont-batching
  --batch-size "\${LLAMA_BATCH_SIZE}"
  --ubatch-size "\${LLAMA_UBATCH_SIZE}"
  --threads "\${THREADS}"
  --threads-batch "\${THREADS_BATCH}"
  --n-gpu-layers "\${GPU_LAYERS}"
  --cache-type-k "\${LLAMA_CACHE_TYPE_K}"
  --cache-type-v "\${LLAMA_CACHE_TYPE_V}"
  --metrics
)

[[ -n "\${LLAMA_API_KEY}" ]] && ARGS+=(--api-key "\${LLAMA_API_KEY}")
[[ "\${LLAMA_MLOCK}" == "1" ]] && ARGS+=(--mlock)
[[ "\${LLAMA_EMBEDDINGS}" == "1" ]] && ARGS+=(--embeddings)
[[ "\${LLAMA_FLASH_ATTN}" == "1" ]] && ARGS+=(--flash-attn on)

CMD_PREFIX=()
if [[ "\${NUMA_NODES}" -gt 1 && "\${GPU_LAYERS}" == "0" ]]; then
  case "\${LLAMA_NUMA_MODE}" in
    auto|distribute)
      ARGS+=(--numa distribute)
      ;;
    numactl)
      if command -v numactl >/dev/null 2>&1; then
        CMD_PREFIX=(numactl --interleave=all)
      else
        ARGS+=(--numa distribute)
      fi
      ;;
    disabled) ;;
    *) die "Invalid LLAMA_NUMA_MODE: \${LLAMA_NUMA_MODE}" ;;
  esac
fi

if [[ "\${LLAMA_FOREGROUND:-1}" == "1" ]]; then
  exec "\${CMD_PREFIX[@]}" "\${SERVER_BIN}" "\${ARGS[@]}" 2>&1 | tee -a "\${LOG_FILE}"
else
  exec "\${CMD_PREFIX[@]}" "\${SERVER_BIN}" "\${ARGS[@]}" >>"\${LOG_FILE}" 2>&1
fi
`;

  const systemdUnit = `[Unit]
Description=Local AI Inference Server (llama.cpp OpenAI-Compatible API)
Documentation=https://github.com/ggml-org/llama.cpp
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=llama
Group=llama
WorkingDirectory=${cfg.deployDir}
EnvironmentFile=${cfg.deployDir}/.env.server
Environment=LLAMA_FOREGROUND=0
ExecStart=${cfg.deployDir}/scripts/start_server.sh
Restart=on-failure
RestartSec=10
TimeoutStartSec=300
TimeoutStopSec=30

# Allow --mlock to lock model weights in RAM without disk swapping
LimitMEMLOCK=infinity
LimitNOFILE=65536
TasksMax=4096

NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=${cfg.deployDir}/logs ${cfg.deployDir}/models

StandardOutput=journal
StandardError=journal
SyslogIdentifier=llama-server

[Install]
WantedBy=multi-user.target
`;

  const testPy = `#!/usr/bin/env python3
"""
Step 5: OpenAI-compatible verification client for ${baseUrl}
Tests /v1/models, streaming chat completion, structured JSON output, and tok/s timings.
Install dependency: pip install openai
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
from typing import Any

from openai import OpenAI


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(description="Verify local llama-server OpenAI API.")
    p.add_argument("--base-url", default=os.getenv("LLAMA_BASE_URL", "${baseUrl}"))
    p.add_argument("--api-key", default=os.getenv("LLAMA_API_KEY", "not-required"))
    p.add_argument("--model", default=os.getenv("LLAMA_MODEL_ALIAS", "${cfg.modelAlias}"))
    p.add_argument("--max-tokens", type=int, default=256)
    p.add_argument("--test-embeddings", action="store_true"${cfg.embeddings ? ', default=True' : ''})
    return p.parse_args()


def main() -> int:
    args = parse_args()
    client = OpenAI(base_url=args.base_url, api_key=args.api_key)

    models = client.models.list()
    print("Models:", [m.id for m in models.data])

    prompt = (
        "Explain in three concise bullet points how NUMA interleaving impacts "
        "token generation bandwidth on a ${cfg.targetSockets}-socket server with ${cfg.targetRamGb} GB RAM."
    )
    t0 = time.perf_counter()
    first_token: float | None = None
    chunks = 0
    timings: dict[str, Any] | None = None

    stream = client.chat.completions.create(
        model=args.model,
        messages=[{"role": "user", "content": prompt}],
        temperature=0.2,
        max_tokens=args.max_tokens,
        stream=True,
        stream_options={"include_usage": True},
    )
    for chunk in stream:
        raw = chunk.model_dump() if hasattr(chunk, "model_dump") else {}
        if isinstance(raw, dict) and isinstance(raw.get("timings"), dict):
            timings = raw["timings"]
        if chunk.choices and chunk.choices[0].delta.content:
            if first_token is None:
                first_token = time.perf_counter()
            chunks += 1
            print(chunk.choices[0].delta.content, end="", flush=True)

    t1 = time.perf_counter()
    print("\\n")
    if first_token is None:
        raise RuntimeError("No content tokens received.")

    if timings:
        print(f"Prompt eval: {timings['prompt_per_second']:.2f} tok/s ({timings['prompt_n']} tokens)")
        print(f"Generation:  {timings['predicted_per_second']:.2f} tok/s ({timings['predicted_n']} tokens)")
    else:
        print(f"TTFT: {(first_token - t0)*1000:.0f} ms | Chunks/s: {chunks / max(t1 - first_token, 1e-6):.2f}")

    json_res = client.chat.completions.create(
        model=args.model,
        messages=[
            {"role": "system", "content": "Respond ONLY with valid JSON containing keys: numa_policy, parallel_slots, mlock."},
            {"role": "user", "content": "Summarize this llama-server profile."},
        ],
        response_format={"type": "json_object"},
        temperature=0.0,
        max_tokens=120,
    )
    parsed = json.loads(json_res.choices[0].message.content or "{}")
    print("JSON mode OK:", json.dumps(parsed))

    if args.test_embeddings:
        emb = client.embeddings.create(model=args.model, input=["NUMA CPU inference check"])
        print(f"Embeddings OK: {len(emb.data[0].embedding)} dims")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
`;

  const readme = `# Local AI Inference Server (\`llama.cpp\`)

Configured for **${cfg.targetSockets} socket(s) · ${cfg.targetPhysicalCores} physical cores · ${cfg.targetNumaNodes} NUMA node(s) · ${cfg.targetRamGb} GB RAM**.

## Deploy

\`\`\`bash
chmod +x scripts/*.sh scripts/test_api.py
cp .env.server.example .env.server
# Replace LLAMA_API_KEY in .env.server with: openssl rand -hex 32

./scripts/setup_and_build.sh
./scripts/download_model.sh "https://huggingface.co/<org>/<repo>/resolve/main/${cfg.modelFilename}"
./scripts/start_server.sh
\`\`\`

## Install as systemd Service

\`\`\`bash
sudo useradd --system --home-dir ${cfg.deployDir} --shell /usr/sbin/nologin llama
sudo mkdir -p ${cfg.deployDir}
sudo cp -r . ${cfg.deployDir}/
sudo chown -R llama:llama ${cfg.deployDir}
sudo cp llama-server.service /etc/systemd/system/llama-server.service
sudo systemctl daemon-reload
sudo systemctl enable --now llama-server
\`\`\`

## Connect Cline (OpenAI Compatible)

- **API Provider**: OpenAI Compatible
- **Base URL**: \`${baseUrl}\`
- **API Key**: value of \`LLAMA_API_KEY\` in \`.env.server\`
- **Model ID**: \`${cfg.modelAlias}\`

## Verify with Python SDK

\`\`\`bash
pip install openai
LLAMA_API_KEY="<your-key>" python3 scripts/test_api.py --base-url "${baseUrl}" --model "${cfg.modelAlias}"
\`\`\`
`;

  return [
    {
      id: 'setup_and_build.sh',
      path: 'scripts/setup_and_build.sh',
      title: 'Build & Hardware Setup',
      step: 'Steps 1 & 2',
      executable: true,
      language: 'bash',
      content: setupScript,
    },
    {
      id: 'download_model.sh',
      path: 'scripts/download_model.sh',
      title: 'GGUF Downloader',
      step: 'Step 3',
      executable: true,
      language: 'bash',
      content: downloadScript,
    },
    {
      id: 'start_server.sh',
      path: 'scripts/start_server.sh',
      title: 'NUMA Server Launcher',
      step: 'Step 4',
      executable: true,
      language: 'bash',
      content: startScript,
    },
    {
      id: 'llama-server.service',
      path: 'llama-server.service',
      title: 'systemd Service Unit',
      step: 'Step 4',
      executable: false,
      language: 'ini',
      content: systemdUnit,
    },
    {
      id: '.env.server.example',
      path: '.env.server.example',
      title: 'Runtime Env Template',
      step: 'Step 4',
      executable: false,
      language: 'env',
      content: envServer,
    },
    {
      id: 'test_api.py',
      path: 'scripts/test_api.py',
      title: 'Python API Benchmark',
      step: 'Step 5',
      executable: true,
      language: 'python',
      content: testPy,
    },
    {
      id: 'README.md',
      path: 'README.md',
      title: 'Deployment Guide',
      step: 'Step 5',
      executable: false,
      language: 'markdown',
      content: readme,
    },
  ];
}
