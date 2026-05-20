export type Category = string;

export interface CustomizationOption {
  id: string;
  name: string;
  price: number;
}

export interface MenuItem {
  id: string;
  name: string;
  price: number;
  category: Category;
  description: string;
  image?: string;
  customizations?: CustomizationOption[];
  discount?: number;
  discountType?: 'percentage' | 'fixed';
  metadata?: Record<string, string>;
}

export interface OrderItem {
  id: string;
  menuItemId: string;
  quantity: number;
  price: number;
  name: string;
  selectedCustomizations?: CustomizationOption[];
  discount?: number;
  discountType?: 'percentage' | 'fixed';
}

export type BillStatus = 'open' | 'paid' | 'cancelled';

export interface Bill {
  id: string;
  tableId: string;
  items: OrderItem[];
  status: BillStatus;
  subtotal: number;
  total: number;
  paymentMethod?: 'cash' | 'upi' | 'card';
  customerName?: string;
  customerId?: string;
  createdAt: number;
  paidAt?: number;
}

export interface Table {
  id: string;
  label: string;
  status: 'available' | 'occupied' | 'needs-cleaning';
  currentBillId?: string;
  assistanceRequest?: 'waiter' | 'water' | 'bill' | null;
  assistanceClearedAt?: number;
}

export interface Settings {
  restaurantName: string;
  tagline: string;
  address: string;
  upiId: string;
  logoUrl: string;
  currency: string;
  footerText: string;
}
