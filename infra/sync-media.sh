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

# El nombre de cada foto es el SHA-256 de su contenido (scripts/build-catalog-images.py):
# un cambio crea otro archivo, así que el navegador puede guardarlas un año sin revalidar.
CACHE_CONTROL="public, max-age=31536000, immutable"

echo "==> Sync s3://${MEDIA_BUCKET}/media"
aws s3 sync "$MEDIA_DIR" "s3://${MEDIA_BUCKET}/media" --delete --cache-control "$CACHE_CONTROL"

# sync no toca objetos que ya existen; se reescriben sus metadatos con el tipo explícito,
# porque el CLI no siempre reconoce .avif y lo subiría como binary/octet-stream.
for pair in webp:image/webp avif:image/avif; do
  ext="${pair%%:*}"
  aws s3 cp "s3://${MEDIA_BUCKET}/media" "s3://${MEDIA_BUCKET}/media" --recursive \
    --exclude '*' --include "*.${ext}" --metadata-directive REPLACE \
    --content-type "${pair#*:}" --cache-control "$CACHE_CONTROL" >/dev/null
done

if [[ -n "${MEDIA_DISTRIBUTION_ID:-}" ]]; then
  aws cloudfront create-invalidation --distribution-id "${MEDIA_DISTRIBUTION_ID}" --paths '/media/*' >/dev/null || true
fi
echo "==> Media en ${MEDIA_BASE_URL}/media"
