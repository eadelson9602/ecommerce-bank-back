export type DeliveryStatus = 'ASIGNADA';

export type DeliveryLine = {
  productId: string;
  quantity: number;
};

export type Delivery = {
  id: string;
  reference: string;
  status: DeliveryStatus;
  lines: readonly DeliveryLine[];
};
