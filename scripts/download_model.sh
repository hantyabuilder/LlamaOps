#!/usr/bin/env bash
# Step 3: Safe Hugging Face GGUF downloader with resume support (-C -).
# Usage:
#   ./scripts/download_model.sh "https://huggingface.co/<org>/<repo>/resolve/main/<model>.gguf" [optional-filename.gguf] [optional-sha256]
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
MODELS_DIR="${LLAMA_MODELS_DIR:-${ROOT_DIR}/models}"

die() {
  printf 'ERROR: %s\n' "$*" >&2
  exit 1
}

if [[ $# -lt 1 ]]; then
  cat >&2 <<'EOF'
Usage:
  ./scripts/download_model.sh <HUGGINGFACE_GGUF_URL> [TARGET_FILENAME] [EXPECTED_SHA256]

Examples:
  ./scripts/download_model.sh "https://huggingface.co/Qwen/Qwen2.5-32B-Instruct-GGUF/resolve/main/qwen2.5-32b-instruct-q4_k_m-00001-of-00005.gguf"
  HF_TOKEN="hf_xxx" ./scripts/download_model.sh "https://huggingface.co/org/gated-repo-GGUF/resolve/main/model.Q4_K_M.gguf"
EOF
  exit 1
fi

MODEL_URL="$1"
TARGET_NAME="${2:-}"
EXPECTED_SHA256="${3:-}"

# Strict HTTPS + Hugging Face host allowlist check
if [[ ! "${MODEL_URL}" =~ ^https://(huggingface\.co|hf\.co)/ ]]; then
  die "Only HTTPS URLs from huggingface.co or hf.co are allowed."
fi

# Strip query parameters when deriving default filename
CLEAN_URL="${MODEL_URL%%\?*}"
if [[ -z "${TARGET_NAME}" ]]; then
  TARGET_NAME="$(basename "${CLEAN_URL}")"
fi

# Reject path traversal and unexpected characters in destination filename
if [[ "${TARGET_NAME}" == *"/"* || "${TARGET_NAME}" == *".."* || ! "${TARGET_NAME}" =~ ^[A-Za-z0-9._-]+\.gguf$ ]]; then
  die "Invalid target filename '${TARGET_NAME}'. Must be a simple filename ending in .gguf."
fi

mkdir -p "${MODELS_DIR}"
DEST_PATH="${MODELS_DIR}/${TARGET_NAME}"

printf 'Destination: %s\n' "${DEST_PATH}"

CURL_ARGS=(
  --fail
  --location
  --continue-at -
  --retry 5
  --retry-delay 5
  --retry-all-errors
  --connect-timeout 30
  --progress-bar
  --output "${DEST_PATH}"
)

if [[ -n "${HF_TOKEN:-}" ]]; then
  CURL_ARGS+=(--header "Authorization: Bearer ${HF_TOKEN}")
fi

if command -v curl >/dev/null 2>&1; then
  printf 'Downloading with curl (resume enabled)...\n'
  curl "${CURL_ARGS[@]}" "${MODEL_URL}"
elif command -v huggingface-cli >/dev/null 2>&1; then
  REPO_AND_FILE="${CLEAN_URL#https://huggingface.co/}"
  REPO_AND_FILE="${REPO_AND_FILE#https://hf.co/}"
  REPO_ID="$(printf '%s' "${REPO_AND_FILE}" | cut -d'/' -f1-2)"
  REMOTE_FILE="$(printf '%s' "${REPO_AND_FILE}" | sed -E 's|^[^/]+/[^/]+/resolve/[^/]+/||')"
  printf 'Downloading %s (%s) with huggingface-cli...\n' "${REPO_ID}" "${REMOTE_FILE}"
  huggingface-cli download "${REPO_ID}" "${REMOTE_FILE}" --local-dir "${MODELS_DIR}"
else
  die "Neither curl nor huggingface-cli is installed."
fi

[[ -s "${DEST_PATH}" ]] || die "Downloaded file is missing or empty: ${DEST_PATH}"

if [[ -n "${EXPECTED_SHA256}" ]]; then
  printf 'Verifying SHA-256 checksum...\n'
  ACTUAL_SHA256="$(sha256sum "${DEST_PATH}" | awk '{print $1}')"
  if [[ "${ACTUAL_SHA256,,}" != "${EXPECTED_SHA256,,}" ]]; then
    die "SHA-256 mismatch! Expected ${EXPECTED_SHA256}, got ${ACTUAL_SHA256}."
  fi
  printf 'SHA-256 verified: %s\n' "${ACTUAL_SHA256}"
fi

SIZE_HUMAN="$(du -h "${DEST_PATH}" | awk '{print $1}')"
printf 'Download complete: %s (%s)\n' "${DEST_PATH}" "${SIZE_HUMAN}"
