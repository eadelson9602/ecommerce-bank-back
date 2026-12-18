# Infra AWS ecommerce-bank

Stacks CloudFormation (región `us-east-1`, profile SSO `administrator`):

| Stack                    | Template         | Rol                                                        |
| ------------------------ | ---------------- | ---------------------------------------------------------- |
| `ecommerce-bank-network` | `network.yaml`   | VPC, subnets, security groups                              |
| `ecommerce-bank-rds`     | `rds.yaml`       | Postgres 16 `db.t4g.micro`                                 |
| `ecommerce-bank-media`   | `media-cdn.yaml` | S3 + CloudFront media                                      |
| `ecommerce-bank-spa`     | `spa-cdn.yaml`   | S3 + CloudFront SPA; `/api/*` va al ALB en el mismo origen |
| `ecommerce-bank-ecs`     | `ecs-api.yaml`   | ECS Fargate + ALB + CloudFront API                         |

## SSO

```bash
aws sso login --profile administrator
export AWS_PROFILE=administrator
```

## Despliegue completo

Desde la raíz del API (lee `.env` para `CARD_GATEWAY_*`):

```bash
chmod +x infra/*.sh
./infra/deploy.sh
```

Luego:

```bash
# Media del catálogo (requiere public/media)
./infra/sync-media.sh

# SPA Vue + Vite (repo ecommerce-bank, clonado en ../ecommerce-vite; otra ruta con FRONT_ROOT)
./infra/sync-spa.sh
```

En el día a día la SPA la publica el CD del repo del front al hacer push a `main`.

Las URLs quedan en `infra/outputs.env`.

## Actualizar solo la imagen del API

```bash
source infra/outputs.env
aws ecr get-login-password | docker login --username AWS --password-stdin "${ECR_URI%%/*}"
docker build -t ecommerce-bank-api:latest .
docker tag ecommerce-bank-api:latest "${ECR_URI}:latest"
docker push "${ECR_URI}:latest"
aws ecs update-service --cluster "$ECS_CLUSTER" --service "$ECS_SERVICE" --force-new-deployment
```

## Notas

- La imagen se construye para `linux/amd64` (Fargate). En Apple Silicon `deploy.sh` ya lo fuerza.
- `DATABASE_URL` usa `sslmode=no-verify`: RDS presenta una CA propia de AWS que la imagen no trae.
- Las fotos del catálogo se llaman con el SHA-256 de su contenido. `sync-media.sh` las sube con `Cache-Control: public, max-age=31536000, immutable` y reescribe ese metadato, con su `Content-Type`, en las que ya estaban en el bucket.
- RDS vive en subnets privadas. Para sembrar datos usa `seed-ecs.sh` (tarea Fargate puntual), no abras el puerto 5432.
- Rol OIDC de GitHub Actions: `ecommerce-bank-github-actions` (ECR, ECS, S3, CloudFront). GitHub firma el `sub` con IDs inmutables (`repo:eadelson9602@209254873/ecommerce-bank@1501487163:*` y `repo:eadelson9602@209254873/ecommerce-bank-back@1501298044:*`). Si se recrea un repo, su ID cambia y hay que actualizar la confianza del rol (`gh api repos/<owner>/<repo>/actions/oidc/customization/sub`).
