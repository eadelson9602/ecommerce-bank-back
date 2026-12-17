export type CheckoutLine = {
  productId: string;
  quantity: number;
};

export type CheckoutSession = {
  id: string;
  lines: readonly CheckoutLine[];
};
