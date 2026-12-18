export type ProductImage = {
  src: string;
  webpSrcSet: string;
  avifSrcSet: string;
  width: number;
  height: number;
};

export type Product = {
  id: string;
  name: string;
  description: string;
  priceInCents: number;
  availableUnits: number;
  image: ProductImage;
};
