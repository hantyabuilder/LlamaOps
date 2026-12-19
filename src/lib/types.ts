export type NumaMode = 'auto' | 'distribute' | 'numactl' | 'disabled';
export type KvCacheType = 'f16' | 'q8_0' | 'q4_0';
export type QuantType = 'Q4_K_M' | 'Q5_K_M' | 'Q6_K' | 'Q8_0' | 'IQ4_XS';
export type ServerPresetId = 'dual-xeon-160gb' | 'ddr3-numa-160gb' | 'cuda-workstation' | 'detected-host';

export interface ToolCheck {
  name: string;
  installed: boolean;
  path: string | null;
  version: string | null;
}

export interface HostInfo {
  collectedAt: string;
  hostname: string;
  osPretty: string;
  kernel: string;
  arch: string;
  isGvisor: boolean;
  cpuVendor: string;
  cpuModel: string;
  sockets: number;
  coresPerSocket: number;
  threadsPerCore: number;
  logicalCpus: number;
  physicalCores: number;
  numaNodes: number;
  numaLayout: string[];
  isaFlags: {
    avx: boolean;
    avx2: boolean;
    fma: boolean;
    avx512f: boolean;
    avxVnni: boolean;
  };
  memoryTotalGb: number;
  memoryAvailableGb: number;
  swapTotalGb: number;
  gpuDetected: boolean;
  gpuName: string | null;
  gpuMemoryMb: number | null;
  cudaToolkitInstalled: boolean;
  cudaVersion: string | null;
  tools: ToolCheck[];
  existingDirs: {
    models: boolean;
    logs: boolean;
    scripts: boolean;
  };
}

export interface ServerConfig {
  profileId: ServerPresetId;
  host: string;
  port: number;
  installDir: string;
  deployDir: string;
  modelAlias: string;
  modelFilename: string;
  modelParamsB: number;
  quant: QuantType;
  ctxSize: number;
  parallel: number;
  batchSize: number;
  ubatchSize: number;
  kvCacheK: KvCacheType;
  kvCacheV: KvCacheType;
  mlock: boolean;
  flashAttn: boolean;
  embeddings: boolean;
  numaMode: NumaMode;
  overrideThreads: number | null;
  gpuLayers: 'auto' | number;
  targetSockets: number;
  targetPhysicalCores: number;
  targetNumaNodes: number;
  targetRamGb: number;
  targetGpuVramGb: number;
  targetMemoryBandwidthGbps: number;
}

export interface MemoryEstimate {
  weightsGb: number;
  kvCacheGb: number;
  computeBufferGb: number;
  osReserveGb: number;
  totalRequiredGb: number;
  availableRamGb: number;
  freeMarginGb: number;
  utilizationPct: number;
  perSlotCtx: number;
  mlockSafe: boolean;
  gpuOffloadFit: 'cpu-only' | 'full-gpu' | 'partial-gpu';
  estimatedGenTpsLow: number;
  estimatedGenTpsHigh: number;
  warnings: string[];
}

export interface GeneratedArtifact {
  id: string;
  path: string;
  title: string;
  step: string;
  executable: boolean;
  language: 'bash' | 'python' | 'ini' | 'env' | 'markdown';
  content: string;
}

export interface ModelPreset {
  id: string;
  name: string;
  family: string;
  paramsB: number;
  quant: QuantType;
  approxGb: number;
  recommendedCtx: number;
  role: string;
  hfUrl: string;
  filename: string;
  note: string;
}
