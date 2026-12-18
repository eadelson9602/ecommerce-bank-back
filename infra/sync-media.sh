#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
INFRA="$(cd "$(dirname "$0")" && pwd)"
# shellcheck disable=SC1091
source "${INFRA}/outputs.env"

export AWS_PROFILE="${AWS_PROFILE:-administrator}"
export AWS_REGION="${AWS_REGION:-us-east-1}"

MEDIA_DIR="${ROOT}/public/media"
if [[ ! -d "$MEDIA_DIR" ]]; then
  echo "No hay ${MEDIA_DIR}. Corre npm run db:seed:media en local primero o genera assets."
  exit 1
fi

echo "==> Sync s3://${MEDIA_BUCKET}/media"
aws s3 sync "$MEDIA_DIR" "s3://${MEDIA_BUCKET}/media" --delete
if [[ -n "${MEDIA_DISTRIBUTION_ID:-}" ]]; then
  aws cloudfront create-invalidation --distribution-id "${MEDIA_DISTRIBUTION_ID}" --paths '/media/*' >/dev/null || true
fi
echo "==> Media en ${MEDIA_BASE_URL}/media"
