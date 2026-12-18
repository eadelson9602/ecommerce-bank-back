#!/usr/bin/env bash
# Siembra el catálogo en RDS ejecutando una tarea Fargate puntual dentro de la VPC.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
INFRA="$(cd "$(dirname "$0")" && pwd)"
# shellcheck disable=SC1091
source "${INFRA}/outputs.env"

export AWS_PROFILE="${AWS_PROFILE:-administrator}"
export AWS_REGION="${AWS_REGION:-us-east-1}"

get_export() {
  aws cloudformation list-exports \
    --query "Exports[?Name=='${PROJECT_NAME}-$1'].Value | [0]" \
    --output text
}

SUBNET_A="$(get_export PublicSubnetAId)"
SUBNET_B="$(get_export PublicSubnetBId)"
ECS_SG="$(get_export EcsSecurityGroupId)"
TASK_DEF="$(aws ecs describe-services --cluster "$ECS_CLUSTER" --services "$ECS_SERVICE" --query 'services[0].taskDefinition' --output text)"
CATALOG_B64="$(base64 <"${ROOT}/src/catalog/catalog-media.json" | tr -d '\n')"

SEED_JS=$(cat <<'JS'
const { Client } = require('pg');
const catalog = JSON.parse(Buffer.from(process.env.CATALOG_B64, 'base64').toString('utf8'));
const client = new Client({ connectionString: process.env.DATABASE_URL });
const { randomBytes } = require('crypto');
// La API valida UUID v7 (ParseUUIDPipe); gen_random_uuid() de Postgres genera v4.
function uuidv7() {
  const b = randomBytes(16);
  const ts = BigInt(Date.now());
  for (let i = 0; i < 6; i++) b[i] = Number((ts >> BigInt(8 * (5 - i))) & 0xffn);
  b[6] = (b[6] & 0x0f) | 0x70;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = b.toString('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
(async () => {
  await client.connect();
  for (const p of catalog) {
    let found = await client.query('SELECT id FROM "Product" WHERE name = $1', [p.name]);
    if (found.rowCount && found.rows[0].id[14] !== '7') {
      // Id heredado en v4: se recrea (Inventory cae en cascada).
      await client.query('DELETE FROM "Product" WHERE id = $1', [found.rows[0].id]);
      found = { rowCount: 0, rows: [] };
    }
    let id;
    if (found.rowCount) {
      id = found.rows[0].id;
      await client.query(
        'UPDATE "Product" SET description=$2, "priceInCents"=$3, "imageSrc"=$4, "imageSrcSet"=$5, "imageAvifSrcSet"=$6, "imageWidth"=$7, "imageHeight"=$8, "updatedAt"=now() WHERE id=$1',
        [id, p.description, p.priceInCents, p.imageSrc, p.imageSrcSet, p.imageAvifSrcSet, p.imageWidth, p.imageHeight],
      );
    } else {
      const created = await client.query(
        'INSERT INTO "Product" (id, name, description, "priceInCents", "imageSrc", "imageSrcSet", "imageAvifSrcSet", "imageWidth", "imageHeight", "createdAt", "updatedAt") VALUES ($9, $1,$2,$3,$4,$5,$6,$7,$8, now(), now()) RETURNING id',
        [p.name, p.description, p.priceInCents, p.imageSrc, p.imageSrcSet, p.imageAvifSrcSet, p.imageWidth, p.imageHeight, uuidv7()],
      );
      id = created.rows[0].id;
    }
    await client.query(
      'INSERT INTO "Inventory" ("productId","onHand","reserved") VALUES ($1,$2,$3) ON CONFLICT ("productId") DO UPDATE SET "onHand"=EXCLUDED."onHand", "reserved"=EXCLUDED."reserved"',
      [id, p.onHand, p.reserved],
    );
    console.log('seed ok', p.name);
  }
  await client.end();
})().catch((e) => { console.error(e); process.exit(1); });
JS
)

OVERRIDES="$(SEED_JS="$SEED_JS" CATALOG_B64="$CATALOG_B64" node -e '
process.stdout.write(JSON.stringify({
  containerOverrides: [{
    name: "api",
    command: ["node", "-e", process.env.SEED_JS],
    environment: [{ name: "CATALOG_B64", value: process.env.CATALOG_B64 }],
  }],
}));
')"

TASK_ARN="$(aws ecs run-task \
  --cluster "$ECS_CLUSTER" \
  --launch-type FARGATE \
  --task-definition "$TASK_DEF" \
  --network-configuration "awsvpcConfiguration={subnets=[${SUBNET_A},${SUBNET_B}],securityGroups=[${ECS_SG}],assignPublicIp=ENABLED}" \
  --overrides "$OVERRIDES" \
  --query 'tasks[0].taskArn' --output text)"
echo "==> Tarea seed ${TASK_ARN}"
aws ecs wait tasks-stopped --cluster "$ECS_CLUSTER" --tasks "$TASK_ARN"
aws ecs describe-tasks --cluster "$ECS_CLUSTER" --tasks "$TASK_ARN" \
  --query 'tasks[0].containers[0].{exit:exitCode,reason:reason}' --output json
aws logs tail "/ecs/${PROJECT_NAME}-api" --since 5m --format short | rg 'seed ok|Error|error' || true
