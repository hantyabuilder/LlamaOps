#!/usr/bin/env bash
# Step 1 & Step 2: Hardware detection, dependency install, and optimized llama.cpp build.
# Target: Multi-socket NUMA CPU server (160 GB DDR3/DDR4) or NVIDIA CUDA GPU host.
set -euo pipefail

INSTALL_DIR="${LLAMA_INSTALL_DIR:-/opt/llama.cpp}"
REPO_URL="https://github.com/ggml-org/llama.cpp.git"
SKIP_DEPS="${SKIP_DEPS:-0}"
BUILD_TYPE="${BUILD_TYPE:-Release}"

log() {
  printf '[%s] %s\n' "$(date -u +'%Y-%m-%dT%H:%M:%SZ')" "$*"
}

die() {
  printf 'ERROR: %s\n' "$*" >&2
  exit 1
}

log "=== Step 1: Hardware & Environment Detection ==="
if [[ -f /etc/os-release ]]; then
  # shellcheck disable=SC1091
  . /etc/os-release
  log "OS: ${PRETTY_NAME:-Linux}"
fi
log "Kernel: $(uname -srm)"

SOCKETS=$(lscpu | awk -F: '/^Socket\(s\):/{gsub(/[[:space:]]+/,"",$2); print $2}' | head -n1 || echo "1")
CORES_PER_SOCKET=$(lscpu | awk -F: '/^Core\(s\) per socket:/{gsub(/[[:space:]]+/,"",$2); print $2}' | head -n1 || echo "1")
THREADS_PER_CORE=$(lscpu | awk -F: '/^Thread\(s\) per core:/{gsub(/[[:space:]]+/,"",$2); print $2}' | head -n1 || echo "1")
NUMA_NODES=$(lscpu | awk -F: '/^NUMA node\(s\):/{gsub(/[[:space:]]+/,"",$2); print $2}' | head -n1 || echo "1")
PHYSICAL_CORES=$(( ${SOCKETS:-1} * ${CORES_PER_SOCKET:-1} ))
TOTAL_MEM_GB=$(awk '/MemTotal:/ {printf "%.1f", $2/1024/1024}' /proc/meminfo)

log "CPU Sockets: ${SOCKETS:-unknown} | Cores/Socket: ${CORES_PER_SOCKET:-unknown} | Physical Cores: ${PHYSICAL_CORES} | Threads/Core: ${THREADS_PER_CORE:-unknown}"
log "NUMA Nodes: ${NUMA_NODES:-unknown} | Total RAM: ${TOTAL_MEM_GB} GiB"

FLAGS=$(lscpu | awk -F: '/^Flags:/{$1=""; print $0}' | head -n1 || true)
for flag in avx avx2 fma avx512f avx_vnni; do
  if printf ' %s ' "${FLAGS}" | grep -qw "${flag}"; then
    log "ISA Flag: ${flag} (supported)"
  fi
done

USE_CUDA="OFF"
if command -v nvidia-smi >/dev/null 2>&1 && nvidia-smi -L >/dev/null 2>&1; then
  log "NVIDIA GPU detected:"
  nvidia-smi --query-gpu=name,memory.total,driver_version --format=csv,noheader || true
  if command -v nvcc >/dev/null 2>&1; then
    USE_CUDA="ON"
    log "CUDA toolkit detected ($(nvcc --version | awk '/release/{print $5,$6}')). Enabling -DGGML_CUDA=ON."
  else
    log "WARNING: NVIDIA GPU found, but nvcc is missing. Install cuda-toolkit to enable CUDA acceleration."
  fi
else
  log "No NVIDIA GPU detected. Building optimized CPU-only binary (NUMA + AVX/AVX2 native)."
fi

if [[ "${SKIP_DEPS}" != "1" ]]; then
  if command -v apt-get >/dev/null 2>&1; then
    SUDO=""
    if [[ "${EUID}" -ne 0 ]]; then
      if command -v sudo >/dev/null 2>&1; then
        SUDO="sudo"
      else
        die "Not running as root and sudo is unavailable. Re-run with sudo or SKIP_DEPS=1."
      fi
    fi
    log "Installing build dependencies via apt-get..."
    ${SUDO} apt-get update
    ${SUDO} apt-get install -y --no-install-recommends \
      build-essential cmake git curl ca-certificates libcurl4-openssl-dev numactl pkg-config
  else
    log "WARNING: apt-get not found. Ensure build-essential, cmake, git, curl, libcurl4-openssl-dev, and numactl are installed."
  fi
fi

for cmd in cmake git g++ make curl; do
  command -v "${cmd}" >/dev/null 2>&1 || die "Required tool '${cmd}' is not installed."
done

log "=== Step 2: Clone & Compile llama.cpp ==="
if [[ ! -d "${INSTALL_DIR}/.git" ]]; then
  PARENT_DIR="$(dirname "${INSTALL_DIR}")"
  mkdir -p "${PARENT_DIR}"
  log "Cloning ${REPO_URL} into ${INSTALL_DIR}..."
  git clone --depth 1 "${REPO_URL}" "${INSTALL_DIR}"
else
  log "Repository already exists at ${INSTALL_DIR}. Updating..."
  git -C "${INSTALL_DIR}" pull --ff-only
fi

BUILD_DIR="${INSTALL_DIR}/build"
CMAKE_ARGS=(
  -B "${BUILD_DIR}"
  -DCMAKE_BUILD_TYPE="${BUILD_TYPE}"
  -DGGML_NATIVE=ON
  -DGGML_CUDA="${USE_CUDA}"
  -DLLAMA_BUILD_SERVER=ON
  -DLLAMA_BUILD_TESTS=OFF
  -DLLAMA_BUILD_EXAMPLES=OFF
  -DLLAMA_CURL=ON
)

if [[ "${USE_CUDA}" == "ON" ]]; then
  CMAKE_ARGS+=(-DCMAKE_CUDA_ARCHITECTURES="native")
fi

log "Configuring CMake: ${CMAKE_ARGS[*]}"
cmake -S "${INSTALL_DIR}" "${CMAKE_ARGS[@]}"

JOBS="${BUILD_JOBS:-$(nproc)}"
log "Compiling llama-server with ${JOBS} parallel jobs..."
cmake --build "${BUILD_DIR}" --config "${BUILD_TYPE}" --target llama-server -j "${JOBS}"

SERVER_BIN="${BUILD_DIR}/bin/llama-server"
[[ -x "${SERVER_BIN}" ]] || die "Expected binary not found at ${SERVER_BIN}"

log "Verifying binary..."
"${SERVER_BIN}" --version
log "Build complete: ${SERVER_BIN}"
log "Tip: Set LLAMA_SERVER_BIN=\"${SERVER_BIN}\" in your .env.server file."
