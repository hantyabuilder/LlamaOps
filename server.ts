import express from 'express';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import zlib from 'node:zlib';
import { createServer as createViteServer } from 'vite';
import { buildArtifacts, sanitizeConfig } from './src/lib/generator.ts';
import type { HostInfo, ToolCheck } from './src/lib/types.ts';

const execFileAsync = promisify(execFile);
const ROOT_DIR = process.cwd();
const PORT = 3000;

const WORKSPACE_ALLOWLIST: Record<string, string> = {
  'setup_and_build.sh': 'scripts/setup_and_build.sh',
  'download_model.sh': 'scripts/download_model.sh',
  'start_server.sh': 'scripts/start_server.sh',
  'test_api.py': 'scripts/test_api.py',
  'llama-server.service': 'llama-server.service',
  '.env.server.example': '.env.server.example',
  'README.md': 'README.md',
};

async function runFixed(cmd: string, args: string[], timeoutMs = 2500): Promise<string | null> {
  try {
    const { stdout } = await execFileAsync(cmd, args, {
      timeout: timeoutMs,
      maxBuffer: 1024 * 256,
    });
    return stdout.trim();
  } catch {
    return null;
  }
}

function parseField(output: string, pattern: RegExp): string | null {
  const match = output.match(pattern);
  return match ? match[1].trim() : null;
}

async function checkTool(name: string, versionArgs: string[]): Promise<ToolCheck> {
  const binPath = await runFixed('which', [name]);
  if (!binPath) {
    return { name, installed: false, path: null, version: null };
  }
  const rawVersion = await runFixed(name, versionArgs);
  const firstLine = rawVersion ? rawVersion.split('\n')[0].trim().slice(0, 80) : null;
  return { name, installed: true, path: binPath.split('\n')[0].trim(), version: firstLine };
}

function readOsPretty(): string {
  try {
    const content = fs.readFileSync('/etc/os-release', 'utf8');
    const match = content.match(/^PRETTY_NAME="?([^"\n]+)"?/m);
    if (match) return match[1];
  } catch {
    // Fallback below
  }
  return `${os.type()} ${os.release()}`;
}

async function collectHostInfo(): Promise<HostInfo> {
  const [lscpuOut, nvidiaOut, nvccOut, ...toolChecks] = await Promise.all([
    runFixed('lscpu', []),
    runFixed('nvidia-smi', ['--query-gpu=name,memory.total', '--format=csv,noheader,nounits']),
    runFixed('nvcc', ['--version']),
    checkTool('gcc', ['--version']),
    checkTool('g++', ['--version']),
    checkTool('cmake', ['--version']),
    checkTool('make', ['--version']),
    checkTool('git', ['--version']),
    checkTool('curl', ['--version']),
    checkTool('numactl', ['--hardware']),
    checkTool('python3', ['--version']),
    checkTool('nvcc', ['--version']),
  ]);

  const lscpu = lscpuOut ?? '';
  const sockets = Math.max(1, Number(parseField(lscpu, /^Socket\(s\):\s*(\d+)/m) ?? 1));
  const coresPerSocket = Math.max(
    1,
    Number(parseField(lscpu, /^Core\(s\) per socket:\s*(\d+)/m) ?? os.cpus().length),
  );
  const threadsPerCore = Math.max(1, Number(parseField(lscpu, /^Thread\(s\) per core:\s*(\d+)/m) ?? 1));
  const numaNodes = Math.max(1, Number(parseField(lscpu, /^NUMA node\(s\):\s*(\d+)/m) ?? 1));
  const cpuVendor = parseField(lscpu, /^Vendor ID:\s*(.+)$/m) ?? 'Unknown';
  const rawModel = parseField(lscpu, /^Model name:\s*(.+)$/m);
  const cpuModel = rawModel && rawModel !== 'unknown' ? rawModel : os.cpus()[0]?.model || 'x86_64 Processor';

  const numaLayout: string[] = [];
  for (const line of lscpu.split('\n')) {
    if (/^NUMA node\d+ CPU\(s\):/.test(line.trim())) {
      numaLayout.push(line.trim());
    }
  }

  const flagsLine = parseField(lscpu, /^Flags:\s*(.+)$/m) ?? '';
  const flagSet = new Set(flagsLine.split(/\s+/).filter(Boolean));

  const memTotalGb = Number((os.totalmem() / 1024 ** 3).toFixed(1));
  const memAvailGb = Number((os.freemem() / 1024 ** 3).toFixed(1));
  let swapTotalGb = 0;
  try {
    const meminfo = fs.readFileSync('/proc/meminfo', 'utf8');
    const swapKb = Number(parseField(meminfo, /^SwapTotal:\s*(\d+)\s*kB/m) ?? 0);
    swapTotalGb = Number((swapKb / 1024 ** 2).toFixed(1));
  } catch {
    swapTotalGb = 0;
  }

  let gpuDetected = false;
  let gpuName: string | null = null;
  let gpuMemoryMb: number | null = null;
  if (nvidiaOut) {
    const firstGpu = nvidiaOut.split('\n')[0]?.split(',').map((s) => s.trim());
    if (firstGpu && firstGpu[0]) {
      gpuDetected = true;
      gpuName = firstGpu[0];
      const mem = Number(firstGpu[1]);
      gpuMemoryMb = Number.isFinite(mem) ? mem : null;
    }
  }

  const cudaVersion = nvccOut ? parseField(nvccOut, /release\s+([0-9.]+)/i) : null;
  const kernel = `${os.type()} ${os.release()}`;

  return {
    collectedAt: new Date().toISOString(),
    hostname: os.hostname(),
    osPretty: readOsPretty(),
    kernel,
    arch: os.arch(),
    isGvisor: kernel.toLowerCase().includes('gvisor'),
    cpuVendor,
    cpuModel,
    sockets,
    coresPerSocket,
    threadsPerCore,
    logicalCpus: os.cpus().length,
    physicalCores: Math.max(1, sockets * coresPerSocket),
    numaNodes,
    numaLayout,
    isaFlags: {
      avx: flagSet.has('avx'),
      avx2: flagSet.has('avx2'),
      fma: flagSet.has('fma'),
      avx512f: flagSet.has('avx512f'),
      avxVnni: flagSet.has('avx_vnni'),
    },
    memoryTotalGb: memTotalGb,
    memoryAvailableGb: memAvailGb,
    swapTotalGb,
    gpuDetected,
    gpuName,
    gpuMemoryMb,
    cudaToolkitInstalled: Boolean(cudaVersion),
    cudaVersion,
    tools: toolChecks,
    existingDirs: {
      models: fs.existsSync(path.join(ROOT_DIR, 'models')),
      logs: fs.existsSync(path.join(ROOT_DIR, 'logs')),
      scripts: fs.existsSync(path.join(ROOT_DIR, 'scripts')),
    },
  };
}

/**
 * Minimal POSIX ustar TAR writer (zero external dependencies) so downloaded bundles
 * preserve executable permissions (+x) on scripts/*.sh and scripts/test_api.py.
 */
function buildTarGz(entries: Array<{ name: string; content: string; mode: number }>): Buffer {
  const blocks: Buffer[] = [];
  const mtime = Math.floor(Date.now() / 1000);

  const writeOctal = (buf: Buffer, offset: number, length: number, value: number) => {
    const str = value.toString(8).padStart(length - 1, '0') + '\0';
    buf.write(str, offset, length, 'ascii');
  };

  for (const entry of entries) {
    const data = Buffer.from(entry.content, 'utf8');
    const header = Buffer.alloc(512, 0);

    header.write(entry.name.slice(0, 100), 0, 100, 'utf8');
    writeOctal(header, 100, 8, entry.mode);
    writeOctal(header, 108, 8, 0);
    writeOctal(header, 116, 8, 0);
    writeOctal(header, 124, 12, data.length);
    writeOctal(header, 136, 12, mtime);
    header.fill(0x20, 148, 156); // checksum placeholder spaces
    header[156] = '0'.charCodeAt(0); // regular file
    header.write('ustar\0', 257, 6, 'ascii');
    header.write('00', 263, 2, 'ascii');

    let checksum = 0;
    for (let i = 0; i < 512; i++) checksum += header[i];
    const cksumStr = checksum.toString(8).padStart(6, '0') + '\0 ';
    header.write(cksumStr, 148, 8, 'ascii');

    blocks.push(header);
    blocks.push(data);
    const rem = data.length % 512;
    if (rem > 0) {
      blocks.push(Buffer.alloc(512 - rem, 0));
    }
  }

  // Two 512-byte zero blocks terminate a tar archive
  blocks.push(Buffer.alloc(1024, 0));
  return zlib.gzipSync(Buffer.concat(blocks), { level: 9 });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/host-info', async (_req, res) => {
    try {
      const info = await collectHostInfo();
      res.json(info);
    } catch (error) {
      console.error('Failed to collect host info:', error);
      res.status(500).json({ error: 'Unable to read host environment information.' });
    }
  });

  app.get('/api/workspace-file/:key', (req, res) => {
    const key = String(req.params.key || '');
    const relativePath = WORKSPACE_ALLOWLIST[key];
    if (!relativePath) {
      res.status(404).json({ error: 'Requested file is not available.' });
      return;
    }
    const resolved = path.resolve(ROOT_DIR, relativePath);
    if (!resolved.startsWith(ROOT_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid path.' });
      return;
    }
    try {
      const content = fs.readFileSync(resolved, 'utf8');
      res.json({ key, path: relativePath, content });
    } catch {
      res.status(404).json({ error: 'File not found in workspace.' });
    }
  });

  app.post('/api/bundle', (req, res) => {
    try {
      const cfg = sanitizeConfig(req.body ?? {});
      const artifacts = buildArtifacts(cfg);
      const entries = [
        ...artifacts.map((a) => ({
          name: `local-ai-server/${a.path}`,
          content: a.content,
          mode: a.executable ? 0o755 : 0o644,
        })),
        { name: 'local-ai-server/models/.gitkeep', content: '# Place .gguf weights here\n', mode: 0o644 },
        { name: 'local-ai-server/logs/.gitkeep', content: '# Runtime logs directory\n', mode: 0o644 },
      ];
      const archive = buildTarGz(entries);
      res.setHeader('Content-Type', 'application/gzip');
      res.setHeader('Content-Disposition', 'attachment; filename="llama-server-kit.tar.gz"');
      res.setHeader('Cache-Control', 'no-store');
      res.send(archive);
    } catch (error) {
      console.error('Failed to generate bundle:', error);
      res.status(400).json({ error: 'Invalid server configuration.' });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server workbench listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
