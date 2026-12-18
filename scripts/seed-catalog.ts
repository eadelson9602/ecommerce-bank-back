import { readFileSync } from 'node:fs';
import { db } from '../src/prisma/db.js';

type SeedProduct = {
  name: string;
  description: string;
  priceInCents: number;
  onHand: number;
  reserved: number;
  imageSrc: string;
  imageSrcSet: string;
  imageAvifSrcSet: string;
  imageWidth: number;
  imageHeight: number;
};

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL no está configurada');

await db.connect({ url });
try {
  for (const product of readCatalog()) {
    await upsertProduct(product);
  }
} finally {
  await db.close();
}

function readCatalog(): SeedProduct[] {
  const raw = readFileSync(new URL('../src/catalog/catalog-media.json', import.meta.url), 'utf8');
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) throw new Error('El manifiesto del catálogo no es una lista');
  return parsed.map(asSeedProduct);
}

async function upsertProduct(product: SeedProduct): Promise<void> {
  const current = await db.orm.public.Product.where((row) => row.name.eq(product.name)).first();
  if (!current) {
    await insertProduct(product);
    return;
  }
  await db.orm.public.Product.where({ id: current.id }).update(productFields(product));
  await upsertInventory(String(current.id), product);
}

async function insertProduct(product: SeedProduct): Promise<void> {
  const created = await db.orm.public.Product.create(productFields(product));
  await db.orm.public.Inventory.create({
    productId: created.id,
    onHand: product.onHand,
    reserved: product.reserved,
  });
}

async function upsertInventory(productId: string, product: SeedProduct): Promise<void> {
  const stock = await db.orm.public.Inventory.first({ productId });
  if (!stock) {
    await db.orm.public.Inventory.create({
      productId,
      onHand: product.onHand,
      reserved: product.reserved,
    });
    return;
  }
  await db.orm.public.Inventory.where({ productId }).update({
    onHand: product.onHand,
    reserved: product.reserved,
  });
}

function productFields(product: SeedProduct) {
  return {
    name: product.name,
    description: product.description,
    priceInCents: product.priceInCents,
    imageSrc: product.imageSrc,
    imageSrcSet: product.imageSrcSet,
    imageAvifSrcSet: product.imageAvifSrcSet,
    imageWidth: product.imageWidth,
    imageHeight: product.imageHeight,
  };
}

function asSeedProduct(value: unknown): SeedProduct {
  if (!value || typeof value !== 'object') throw new Error('Producto de seed inválido');
  return value as SeedProduct;
}
