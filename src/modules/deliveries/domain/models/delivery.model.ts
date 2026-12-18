export type DeliveryStatus = 'ASIGNADA';

export type DeliveryLine = {
  productId: string;
  quantity: number;
};

export type Delivery = {
  id: string;
  reference: string;
  status: DeliveryStatus;
  addressLine: string | null;
  city: string | null;
  region: string | null;
  shippingMethod: string | null;
  lines: readonly DeliveryLine[];
};
