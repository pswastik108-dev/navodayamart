export type UserRole = 'visitor' | 'customer' | 'seller' | 'owner';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  role: 'customer' | 'seller';
  accountStatus: 'active' | 'suspended';
  otpVerified: boolean;
  createdAt?: any;
  updatedAt?: any;
}

export interface SellerStore {
  sellerId: string;
  ownerUid: string;
  storeName: string;
  description?: string;
  city?: string;
  district?: string;
  isVerified: boolean;
  status: 'active' | 'suspended';
  createdAt?: any;
  updatedAt?: any;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  sortOrder: number;
}

export type DiscountType = 'percent' | 'fixed';

export interface Product {
  id: string;
  sellerId: string;
  sellerName: string;
  name: string;
  description: string;
  category: string;
  images: string[];
  sizes: string[];
  keywords?: string[];
  stock: number;
  sellingPrice: number;
  discountType: DiscountType;
  discountValue: number;
  finalPrice: number;
  deliveryCharge: number;
  deliveryEstimate: string;
  approvalStatus: 'pending' | 'approved' | 'rejected';
  isAvailable: boolean;
  createdAt?: any;
  updatedAt?: any;
}

export interface ProductFinancial {
  productId: string;
  sellerId: string;
  buyingPrice: number;
  estimatedProfit: number;
  updatedAt?: any;
}

export interface Address {
  id: string;
  uid: string;
  fullName: string;
  mobile: string;
  email: string;
  houseStreet: string;
  areaPostOffice: string;
  cityDistrict: string;
  state: string;
  pinCode: string;
  landmark?: string;
  instructions?: string;
  isDefault: boolean;
  createdAt?: any;
}

export interface CartItem {
  id: string;
  productId: string;
  name: string;
  image?: string;
  size: string;
  sellerId: string;
  sellerName: string;
  sellingPrice: number;
  finalPrice: number;
  discountAmount: number;
  deliveryCharge: number;
  quantity: number;
  addedAt?: any;
}

export type OrderStatus =
  | 'Order Placed'
  | 'Accepted'
  | 'Processing'
  | 'Packed'
  | 'Shipped / Out for Delivery'
  | 'Delivered'
  | 'Cancelled';

export type PaymentMethod = 'COD' | 'UPI' | 'RAZORPAY';
export type PaymentStatus = 'cod_pending' | 'verification_pending' | 'paid' | 'failed' | 'refunded';

export interface OrderItemSummary {
  productId: string;
  name: string;
  image: string;
  size: string;
  sellerId: string;
  sellerName: string;
  quantity: number;
  sellingPrice: number;
  discountAmount: number;
  finalPrice: number;
  deliveryCharge: number;
}

export interface OrderStatusEvent {
  status: OrderStatus;
  note: string;
  actorRole: 'customer' | 'seller' | 'owner';
  timestampIso: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  sellerIds: string[];
  items: OrderItemSummary[];
  shippingAddress: {
    fullName: string;
    mobile: string;
    email: string;
    houseStreet: string;
    areaPostOffice: string;
    cityDistrict: string;
    state: string;
    pinCode: string;
    landmark?: string;
    instructions?: string;
  };
  originalAmount: number;
  discountTotal: number;
  subtotal: number;
  deliveryCharges: number;
  taxAmount: number;
  totalPayable: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  utrReference?: string;
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
  orderStatus: OrderStatus;
  statusHistory: OrderStatusEvent[];
  createdAt?: any;
  updatedAt?: any;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  customerId: string;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  utrReference?: string;
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
  verifiedBy?: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface NotificationItem {
  id: string;
  recipientUid: string;
  recipientRole: 'customer' | 'seller' | 'owner';
  title: string;
  message: string;
  type: 'order' | 'payment' | 'support' | 'system';
  relatedId?: string;
  isRead: boolean;
  createdAt?: any;
}

export type ComplaintStatus = 'Open' | 'In Progress' | 'Resolved';

export interface Conversation {
  id: string;
  customerId: string;
  customerName: string;
  sellerId: string;
  sellerName: string;
  subject: string;
  orderNumber?: string;
  complaintStatus: ComplaintStatus;
  lastMessage: string;
  lastSenderRole: 'customer' | 'seller' | 'owner';
  unreadByCustomer: boolean;
  unreadBySeller: boolean;
  unreadByOwner: boolean;
  createdAt?: any;
  updatedAt?: any;
}

export interface ChatMessage {
  id: string;
  convId: string;
  senderUid: string;
  senderName: string;
  senderRole: 'customer' | 'seller' | 'owner';
  text: string;
  createdAt?: any;
}

export interface PlatformSettings {
  defaultDeliveryCharge: number;
  freeDeliveryThreshold: number;
  taxPercentage: number;
  upiId: string;
  storeNotice?: string;
  supportEmail?: string;
  supportPhone?: string;
  updatedAt?: any;
}

export type PageRoute =
  | 'home'
  | 'products'
  | 'categories'
  | 'product-detail'
  | 'search'
  | 'cart'
  | 'checkout'
  | 'login'
  | 'user-dashboard'
  | 'seller-dashboard'
  | 'owner-dashboard'
  | 'orders'
  | 'order-tracking'
  | 'wishlist'
  | 'help-desk'
  | 'about'
  | 'contact'
  | 'privacy'
  | 'terms';
