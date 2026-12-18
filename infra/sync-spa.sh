#!/usr/bin/env bash
set -euo pipefail

INFRA="$(cd "$(dirname "$0")" && pwd)"
# shellcheck disable=SC1091
source "${INFRA}/outputs.env"

export AWS_PROFILE="${AWS_PROFILE:-administrator}"
export AWS_REGION="${AWS_REGION:-us-east-1}"

FRONT_ROOT="${FRONT_ROOT:-$(cd "${INFRA}/../../ecommerce-vite" && pwd)}"

echo "==> Build de la SPA en ${FRONT_ROOT}"
(
  cd "$FRONT_ROOT"
  npm ci
  VITE_API_BASE="" npm run build
)

# Igual que el CD del front: assets con hash inmutables, el resto sin caché.
echo "==> Sync s3://${SPA_BUCKET}"
aws s3 sync "${FRONT_ROOT}/dist/assets" "s3://${SPA_BUCKET}/assets/" \
  --cache-control 'public, max-age=31536000, immutable'
aws s3 sync "${FRONT_ROOT}/dist" "s3://${SPA_BUCKET}/" --delete --exclude 'assets/*' \
  --cache-control 'no-cache'
aws cloudfront create-invalidation --distribution-id "${SPA_DISTRIBUTION_ID}" --paths '/*' >/dev/null
echo "==> SPA en ${SPA_BASE_URL}"
