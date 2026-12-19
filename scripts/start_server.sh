#!/usr/bin/env bash
# Step 4: NUMA-aware production launcher for llama-server with continuous batching.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

# Load configuration from .env.server, falling back to .env if present
if [[ -f "${ROOT_DIR}/.env.server" ]]; then
  set -a
  # shellcheck disable=SC1091
  . "${ROOT_DIR}/.env.server"
  set +a
elif [[ -f "${ROOT_DIR}/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  . "${ROOT_DIR}/.env"
  set +a
fi

log() {
  printf '[%s] %s\n' "$(date -u +'%Y-%m-%dT%H:%M:%SZ')" "$*"
}

die() {
  printf 'ERROR: %s\n' "$*" >&2
  exit 1
}

LLAMA_HOST="${LLAMA_HOST:-0.0.0.0}"
LLAMA_PORT="${LLAMA_PORT:-8080}"
LLAMA_API_KEY="${LLAMA_API_KEY:-}"
LLAMA_MODEL_PATH="${LLAMA_MODEL_PATH:-}"
LLAMA_MODEL_ALIAS="${LLAMA_MODEL_ALIAS:-local-llm}"
LLAMA_CTX_SIZE="${LLAMA_CTX_SIZE:-8192}"
LLAMA_PARALLEL="${LLAMA_PARALLEL:-4}"
LLAMA_BATCH_SIZE="${LLAMA_BATCH_SIZE:-2048}"
LLAMA_UBATCH_SIZE="${LLAMA_UBATCH_SIZE:-512}"
LLAMA_MLOCK="${LLAMA_MLOCK:-1}"
LLAMA_NUMA_MODE="${LLAMA_NUMA_MODE:-auto}"
LLAMA_GPU_LAYERS="${LLAMA_GPU_LAYERS:-auto}"
LLAMA_CACHE_TYPE_K="${LLAMA_CACHE_TYPE_K:-f16}"
LLAMA_CACHE_TYPE_V="${LLAMA_CACHE_TYPE_V:-f16}"
LLAMA_EMBEDDINGS="${LLAMA_EMBEDDINGS:-0}"
LLAMA_FLASH_ATTN="${LLAMA_FLASH_ATTN:-1}"
LLAMA_LOG_DIR="${LLAMA_LOG_DIR:-${ROOT_DIR}/logs}"

# Locate llama-server binary
SERVER_BIN="${LLAMA_SERVER_BIN:-}"
if [[ -z "${SERVER_BIN}" ]]; then
  for candidate in "/opt/llama.cpp/build/bin/llama-server" "${ROOT_DIR}/llama.cpp/build/bin/llama-server" "$(command -v llama-server 2>/dev/null || true)"; do
    if [[ -n "${candidate}" && -x "${candidate}" ]]; then
      SERVER_BIN="${candidate}"
      break
    fi
  done
fi
[[ -x "${SERVER_BIN}" ]] || die "llama-server binary not found. Run scripts/setup_and_build.sh first."

# Validate model path
if [[ -z "${LLAMA_MODEL_PATH}" ]]; then
  FIRST_MODEL="$(find "${ROOT_DIR}/models" -maxdepth 1 -type f -name '*.gguf' | sort | head -n1 || true)"
  [[ -n "${FIRST_MODEL}" ]] || die "LLAMA_MODEL_PATH is unset and no .gguf files were found in ${ROOT_DIR}/models."
  LLAMA_MODEL_PATH="${FIRST_MODEL}"
fi
[[ -f "${LLAMA_MODEL_PATH}" ]] || die "Model file does not exist: ${LLAMA_MODEL_PATH}"

# Require a non-placeholder API key when binding on 0.0.0.0
if [[ "${LLAMA_HOST}" == "0.0.0.0" || "${LLAMA_HOST}" == "::" ]]; then
  if [[ -z "${LLAMA_API_KEY}" || "${LLAMA_API_KEY}" == "REPLACE_WITH_STRONG_RANDOM_API_KEY" ]]; then
    die "Refusing to bind ${LLAMA_HOST} without a valid LLAMA_API_KEY in .env.server. Generate one with: openssl rand -hex 32"
  fi
fi

# Detect physical CPU cores (excluding SMT/hyperthreads)
detect_physical_cores() {
  local cores
  if command -v lscpu >/dev/null 2>&1; then
    cores="$(lscpu -p=CORE,SOCKET 2>/dev/null | grep -v '^#' | sort -u | wc -l | tr -d ' ')"
    if [[ "${cores}" =~ ^[0-9]+$ && "${cores}" -gt 0 ]]; then
      printf '%s' "${cores}"
      return
    fi
  fi
  nproc
}

THREADS="${LLAMA_THREADS:-$(detect_physical_cores)}"
THREADS_BATCH="${LLAMA_THREADS_BATCH:-${THREADS}}"

# Detect NUMA nodes
NUMA_NODES=1
if command -v lscpu >/dev/null 2>&1; then
  parsed_numa="$(lscpu | awk -F: '/^NUMA node\(s\):/{gsub(/[[:space:]]+/,"",$2); print $2}' | head -n1 || echo "1")"
  if [[ "${parsed_numa}" =~ ^[0-9]+$ && "${parsed_numa}" -ge 1 ]]; then
    NUMA_NODES="${parsed_numa}"
  fi
fi

# Detect NVIDIA GPU for automatic offloading
GPU_LAYERS="${LLAMA_GPU_LAYERS}"
if [[ "${GPU_LAYERS}" == "auto" ]]; then
  if command -v nvidia-smi >/dev/null 2>&1 && nvidia-smi -L >/dev/null 2>&1; then
    GPU_LAYERS="99"
  else
    GPU_LAYERS="0"
  fi
fi

mkdir -p "${LLAMA_LOG_DIR}"
LOG_FILE="${LLAMA_LOG_DIR}/llama-server.log"

ARGS=(
  --model "${LLAMA_MODEL_PATH}"
  --alias "${LLAMA_MODEL_ALIAS}"
  --host "${LLAMA_HOST}"
  --port "${LLAMA_PORT}"
  --ctx-size "${LLAMA_CTX_SIZE}"
  --parallel "${LLAMA_PARALLEL}"
  --cont-batching
  --batch-size "${LLAMA_BATCH_SIZE}"
  --ubatch-size "${LLAMA_UBATCH_SIZE}"
  --threads "${THREADS}"
  --threads-batch "${THREADS_BATCH}"
  --n-gpu-layers "${GPU_LAYERS}"
  --cache-type-k "${LLAMA_CACHE_TYPE_K}"
  --cache-type-v "${LLAMA_CACHE_TYPE_V}"
  --metrics
)

if [[ -n "${LLAMA_API_KEY}" ]]; then
  ARGS+=(--api-key "${LLAMA_API_KEY}")
fi

if [[ "${LLAMA_MLOCK}" == "1" ]]; then
  MEMLOCK_LIMIT="$(ulimit -l 2>/dev/null || echo "0")"
  if [[ "${MEMLOCK_LIMIT}" == "unlimited" ]]; then
    ARGS+=(--mlock)
  else
    log "WARNING: ulimit -l is '${MEMLOCK_LIMIT}' KB (not unlimited). Set LimitMEMLOCK=infinity in systemd or /etc/security/limits.conf before enabling --mlock."
    ARGS+=(--mlock)
  fi
fi

if [[ "${LLAMA_EMBEDDINGS}" == "1" ]]; then
  ARGS+=(--embeddings)
fi

if [[ "${LLAMA_FLASH_ATTN}" == "1" ]]; then
  ARGS+=(--flash-attn on)
fi

CMD_PREFIX=()
EFFECTIVE_NUMA="disabled"
if [[ "${NUMA_NODES}" -gt 1 && "${GPU_LAYERS}" == "0" ]]; then
  case "${LLAMA_NUMA_MODE}" in
    auto|distribute)
      ARGS+=(--numa distribute)
      EFFECTIVE_NUMA="distribute"
      ;;
    numactl)
      if command -v numactl >/dev/null 2>&1; then
        CMD_PREFIX=(numactl --interleave=all)
        EFFECTIVE_NUMA="numactl --interleave=all"
      else
        ARGS+=(--numa distribute)
        EFFECTIVE_NUMA="distribute (numactl missing fallback)"
      fi
      ;;
    disabled)
      EFFECTIVE_NUMA="disabled"
      ;;
    *)
      die "Unsupported LLAMA_NUMA_MODE='${LLAMA_NUMA_MODE}' (use auto, distribute, numactl, or disabled)."
      ;;
  esac
fi

log "Starting llama-server"
log "  Binary:         ${SERVER_BIN}"
log "  Model:          ${LLAMA_MODEL_PATH} (alias: ${LLAMA_MODEL_ALIAS})"
log "  Listen:         http://${LLAMA_HOST}:${LLAMA_PORT}/v1"
log "  Threads:        ${THREADS} gen / ${THREADS_BATCH} batch (physical cores)"
log "  NUMA:           ${NUMA_NODES} node(s), policy=${EFFECTIVE_NUMA}"
log "  Context/Batch:  ctx=${LLAMA_CTX_SIZE}, parallel=${LLAMA_PARALLEL}, n-gpu-layers=${GPU_LAYERS}"
log "  Memory Lock:    ${LLAMA_MLOCK} | Log: ${LOG_FILE}"

# Note: Keep API key out of logs; llama-server reads --api-key directly.
if [[ "${LLAMA_FOREGROUND:-1}" == "1" ]]; then
  exec "${CMD_PREFIX[@]}" "${SERVER_BIN}" "${ARGS[@]}" 2>&1 | tee -a "${LOG_FILE}"
else
  exec "${CMD_PREFIX[@]}" "${SERVER_BIN}" "${ARGS[@]}" >>"${LOG_FILE}" 2>&1
fi
