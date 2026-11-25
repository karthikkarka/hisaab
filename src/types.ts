export type TransactionType = 'credit' | 'payment';

export interface Customer {
  phone: string; // 10 digits
  name: string;
  createdAt?: number; // timestamp ms for ordering
}

export interface Entry {
  id?: number;
  phone: string;
  type: TransactionType;
  amount: number;
  date: string; // YYYY-MM-DD
  note: string;
  screenshot?: string; // base64 or blob URL
  createdAt?: number; // timestamp ms for precise newest-first ordering
}

export interface ShopData {
  shop: string;
  customers: Customer[];
  entries: {
    phone: string;
    type: TransactionType;
    amount: number;
    date: string;
    note: string;
    screenshot?: string;
  }[];
}

export interface CustomerBalance {
  customer: Customer;
  totalCredit: number;
  totalPayment: number;
  balance: number; // credit - payment
  lastPaymentDate?: string;
  lastCreditDate?: string;
  latestActivityTime?: number;
  daysSinceLastPayment: number;
  entryCount: number;
}

export type Language = 'en' | 'hi' | 'te';
