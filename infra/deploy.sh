#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
INFRA="$(cd "$(dirname "$0")" && pwd)"
PROFILE="${AWS_PROFILE:-administrator}"
REGION="${AWS_REGION:-us-east-1}"
PROJECT="${PROJECT_NAME:-ecommerce-bank}"
ACCOUNT_ID="$(aws sts get-caller-identity --profile "$PROFILE" --query Account --output text)"
ECR_URI="${ACCOUNT_ID}.dkr.ecr.${REGION}.amazonaws.com/${PROJECT}-api"
API_SECRET_NAME="${PROJECT}/api-env"
OUTPUTS_FILE="${INFRA}/outputs.env"

export AWS_PROFILE="$PROFILE"
export AWS_REGION="$REGION"
export AWS_DEFAULT_REGION="$REGION"

echo "==> Account ${ACCOUNT_ID} profile=${PROFILE} region=${REGION}"

deploy_stack() {
  local name="$1"
  local template="$2"
  shift 2
  echo "==> Stack ${name}"
  aws cloudformation deploy \
    --stack-name "$name" \
    --template-file "${INFRA}/${template}" \
    --parameter-overrides "ProjectName=${PROJECT}" "$@" \
    --capabilities CAPABILITY_NAMED_IAM \
    --no-fail-on-empty-changeset
}

get_export() {
  aws cloudformation list-exports \
    --query "Exports[?Name=='${PROJECT}-$1'].Value | [0]" \
    --output text
}

CF_PREFIX_LIST_ID="$(aws ec2 describe-managed-prefix-lists \
  --filters Name=prefix-list-name,Values=com.amazonaws.global.cloudfront.origin-facing \
  --query 'PrefixLists[0].PrefixListId' --output text 2>/dev/null || true)"
if [[ "$CF_PREFIX_LIST_ID" == "None" ]]; then CF_PREFIX_LIST_ID=""; fi

deploy_stack "${PROJECT}-network" network.yaml "CloudFrontPrefixListId=${CF_PREFIX_LIST_ID}"
deploy_stack "${PROJECT}-rds" rds.yaml
deploy_stack "${PROJECT}-media" media-cdn.yaml
deploy_stack "${PROJECT}-spa" spa-cdn.yaml

SPA_URL="$(get_export SpaBaseUrl)"
MEDIA_URL="$(get_export MediaBaseUrl)"
SPA_BUCKET="$(get_export SpaBucketName)"
MEDIA_BUCKET="$(get_export MediaBucketName)"
SPA_DIST_ID="$(get_export SpaDistributionId)"
MEDIA_DIST_ID="$(get_export MediaDistributionId)"
DB_HOST="$(get_export DbEndpoint)"
DB_SECRET_ARN="$(get_export DbSecretArn)"
DB_NAME="$(get_export DbName)"

echo "==> SPA=${SPA_URL}"
echo "==> MEDIA=${MEDIA_URL}"
echo "==> DB=${DB_HOST}"

echo "==> Secret ${API_SECRET_NAME}"
DB_JSON="$(aws secretsmanager get-secret-value --secret-id "$DB_SECRET_ARN" --query SecretString --output text)"
DB_USER="$(node -e "const j=JSON.parse(process.argv[1]); process.stdout.write(j.username)" "$DB_JSON")"
DB_PASS="$(node -e "const j=JSON.parse(process.argv[1]); process.stdout.write(j.password)" "$DB_JSON")"
# URL-encode password for DATABASE_URL
DB_PASS_ENC="$(node -e "process.stdout.write(encodeURIComponent(process.argv[1]))" "$DB_PASS")"
DATABASE_URL="postgresql://${DB_USER}:${DB_PASS_ENC}@${DB_HOST}:5432/${DB_NAME}?sslmode=no-verify"

ENV_FILE="${ROOT}/.env"
read_env() {
  local key="$1"
  if [[ -f "$ENV_FILE" ]]; then
    local line
    line="$(grep -E "^${key}=" "$ENV_FILE" | tail -n1 || true)"
    printf '%s' "${line#${key}=}"
  fi
}

export DATABASE_URL SPA_URL MEDIA_URL
export CARD_GATEWAY_BASE_URL="$(read_env CARD_GATEWAY_BASE_URL)"
export CARD_GATEWAY_PUBLIC_KEY="$(read_env CARD_GATEWAY_PUBLIC_KEY)"
export CARD_GATEWAY_PRIVATE_KEY="$(read_env CARD_GATEWAY_PRIVATE_KEY)"
export CARD_GATEWAY_INTEGRITY_SECRET="$(read_env CARD_GATEWAY_INTEGRITY_SECRET)"
export CARD_GATEWAY_EVENTS_SECRET="$(read_env CARD_GATEWAY_EVENTS_SECRET)"

SECRET_PAYLOAD="$(
  node -e 'process.stdout.write(JSON.stringify({
    DATABASE_URL: process.env.DATABASE_URL,
    CORS_ALLOWED_ORIGINS: process.env.SPA_URL,
    ASSET_BASE_URL: process.env.MEDIA_URL,
    CARD_GATEWAY_BASE_URL: process.env.CARD_GATEWAY_BASE_URL || "",
    CARD_GATEWAY_PUBLIC_KEY: process.env.CARD_GATEWAY_PUBLIC_KEY || "",
    CARD_GATEWAY_PRIVATE_KEY: process.env.CARD_GATEWAY_PRIVATE_KEY || "",
    CARD_GATEWAY_INTEGRITY_SECRET: process.env.CARD_GATEWAY_INTEGRITY_SECRET || "",
    CARD_GATEWAY_EVENTS_SECRET: process.env.CARD_GATEWAY_EVENTS_SECRET || "",
  }))'
)"

if aws secretsmanager describe-secret --secret-id "$API_SECRET_NAME" >/dev/null 2>&1; then
  aws secretsmanager put-secret-value --secret-id "$API_SECRET_NAME" --secret-string "$SECRET_PAYLOAD" >/dev/null
else
  aws secretsmanager create-secret --name "$API_SECRET_NAME" --secret-string "$SECRET_PAYLOAD" >/dev/null
fi
API_SECRET_ARN="$(aws secretsmanager describe-secret --secret-id "$API_SECRET_NAME" --query ARN --output text)"

echo "==> ECR ${ECR_URI}"
if ! aws ecr describe-repositories --repository-names "${PROJECT}-api" >/dev/null 2>&1; then
  aws ecr create-repository --repository-name "${PROJECT}-api" --image-scanning-configuration scanOnPush=true >/dev/null
fi
aws ecr get-login-password | docker login --username AWS --password-stdin "${ACCOUNT_ID}.dkr.ecr.${REGION}.amazonaws.com"
docker build --platform linux/amd64 -t "${PROJECT}-api:latest" "$ROOT"
docker tag "${PROJECT}-api:latest" "${ECR_URI}:latest"
docker push "${ECR_URI}:latest"

deploy_stack "${PROJECT}-ecs" ecs-api.yaml \
  "ImageUri=${ECR_URI}:latest" \
  "ApiSecretArn=${API_SECRET_ARN}"

# La SPA sirve /api/* desde el mismo CloudFront (cookies SameSite=Lax del carrito).
ALB_DNS="$(get_export AlbDnsName)"
# El origen de la pasarela sale del .env para que la CSP deje tokenizar la tarjeta.
GATEWAY_ORIGIN="$(node -e "try { process.stdout.write(new URL(process.argv[1]).origin) } catch {}" "${CARD_GATEWAY_BASE_URL}")"
deploy_stack "${PROJECT}-spa" spa-cdn.yaml "ApiOriginDomain=${ALB_DNS}" "GatewayOrigin=${GATEWAY_ORIGIN}"

API_URL="$(get_export ApiBaseUrl)"  # CloudFront directo al ALB (solo diagnóstico)
CLUSTER="$(get_export ClusterName)"
SERVICE="$(get_export ServiceName)"

cat >"$OUTPUTS_FILE" <<EOF
AWS_PROFILE=${PROFILE}
AWS_REGION=${REGION}
PROJECT_NAME=${PROJECT}
SPA_BASE_URL=${SPA_URL}
MEDIA_BASE_URL=${MEDIA_URL}
API_BASE_URL=${API_URL}
SPA_BUCKET=${SPA_BUCKET}
MEDIA_BUCKET=${MEDIA_BUCKET}
SPA_DISTRIBUTION_ID=${SPA_DIST_ID}
MEDIA_DISTRIBUTION_ID=${MEDIA_DIST_ID}
ECR_URI=${ECR_URI}
ECS_CLUSTER=${CLUSTER}
ECS_SERVICE=${SERVICE}
API_SECRET_ARN=${API_SECRET_ARN}
EOF

echo "==> Escrito ${OUTPUTS_FILE}"
echo "SPA   ${SPA_URL}"
echo "API   ${API_URL}"
echo "MEDIA ${MEDIA_URL}"
