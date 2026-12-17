export type CardCharge = {
  reference: string;
  amountInCents: number;
  currency: 'COP';
  customerEmail: string;
  cardToken: string;
  acceptanceToken: string;
  installments: 1;
};

export type GatewayTransaction = {
  id: string;
  reference: string;
  status: 'PENDING' | 'APPROVED' | 'DECLINED' | 'VOIDED' | 'ERROR';
  threeDsHtml?: string | null;
};
