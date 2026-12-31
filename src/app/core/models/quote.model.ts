export const QUOTE_STATUS = {
  Pending: 'pending',
  Approved: 'approved',
  Rejected: 'rejected',
  Completed: 'completed',
  Cancelled: 'cancelled',
} as const;

export type QuoteStatus = (typeof QUOTE_STATUS)[keyof typeof QUOTE_STATUS] | (string & {});

export const PAYMENT_METHOD = {
  Unpaid: 'unpaid',
  Cash: 'cash',
  Card: 'card',
  Transfer: 'transfer',
} as const;

export type PaymentMethod = (typeof PAYMENT_METHOD)[keyof typeof PAYMENT_METHOD] | (string & {});

export interface IDeliveryAddress {
  street: string;
  unit?: string;
  city: string;
  zipCode: string;
  notes?: string;
}

export interface IQuoteProduct {
  productId: string;
  name?: string;
  quantity: number;
  size?: number;
  unitPrice?: number;
  addons?: unknown[];
}

export interface IQuoteComment {
  authorId?: string;
  message: string;
  createdAt?: string;
}

export interface IQuote {
  id?: string;
  _id?: string;
  userId: string;
  status?: QuoteStatus;
  requestedPeople: number;
  dietaryNotes?: string;
  products: IQuoteProduct[];
  deliveryAddress: IDeliveryAddress;
  deliveryDate: string | Date;
  initialPrice: number;
  deliveryFee?: number;
  discount?: number;
  finalPrice: number;
  paidAmount?: number;
  paymentMethod?: PaymentMethod;
  receiptNote?: string;
  validUntil?: string | Date;
  comments?: IQuoteComment[];
  createdAt?: string;
  updatedAt?: string;
}

export type ICreateQuotePayload = Omit<IQuote, 'id' | '_id' | 'createdAt' | 'updatedAt'>;

export type IUpdateQuotePayload = Partial<ICreateQuotePayload>;

export interface IQuoteInitialInfo {
  customerName: string;
  deliveryDate: string;
  requestedPeople: number;
  deliveryAddress: IDeliveryAddress;
}
