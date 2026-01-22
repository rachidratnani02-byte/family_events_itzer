
export enum UserRole {
  ADMIN = 'ADMIN',
  SELLER = 'SELLER'
}

export enum Category {
  ACCESSORIES = 'Accessories',
  MAKEUP = 'Makeup',
  ENGAGEMENT = 'Engagement',
  BABY_SHOWER = 'Baby Shower',
  BIRTHDAY = 'Birthday',
  WEDDING = 'Wedding',
  PERFUMES = 'Perfumes',
  FURNITURE = 'Furniture'
}

export enum SaleStatus {
  COMPLETED = 'COMPLETED',
  CANCELED = 'CANCELED'
}

export type Language = 'EN' | 'FR' | 'AR';

export interface User {
  id: string;
  username: string;
  password: string;
  role: UserRole;
  active: boolean;
  isApproved: boolean; // Added for manager approval flow
}

export enum NotificationType {
  REFUND = 'REFUND',
  REGISTRATION = 'REGISTRATION'
}

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  timestamp: number;
  read: boolean;
  data?: any;
}

export interface Product {
  id: string;
  name: string;
  category: Category;
  purchasePrice: number;
  sellingPrice: number;
  stock: number;
  lowStockThreshold: number;
  imageUrl: string;
  isRental?: boolean;
  rentalCount?: number;
}

export interface SaleItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
}

export interface Sale {
  id: string;
  timestamp: number;
  items: SaleItem[];
  totalAmount: number;
  receivedAmount: number;
  changeAmount: number;
  status: SaleStatus;
  sellerId: string;
  sellerName: string;
  type: 'SALE' | 'RENTAL';
  cancelReason?: string;
  canceledAt?: number;
}

export interface ActivityLog {
  id: string;
  userId: string;
  username: string;
  action: string;
  timestamp: number;
}
