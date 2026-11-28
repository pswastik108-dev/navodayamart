import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  Address,
  CartItem,
  Category,
  ChatMessage,
  ComplaintStatus,
  Conversation,
  NotificationItem,
  Order,
  OrderStatus,
  OrderStatusEvent,
  PaymentMethod,
  PaymentRecord,
  PaymentStatus,
  PlatformSettings,
  Product,
  ProductFinancial,
  SellerStore,
  UserProfile,
} from '../types.ts';
import { db, handleFirestoreError, OperationType, OWNER_EMAIL } from './firebase.ts';
import {
  DEFAULT_PLATFORM_SETTINGS,
  OWNER_SEED_BUYING_PRICES,
  SEED_CATEGORIES,
  SEED_PRODUCTS,
  SEED_SELLERS,
} from '../data/seedCatalog.ts';

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export async function ensureOwnerSeedCatalog(userEmail?: string | null): Promise<void> {
  if (userEmail !== OWNER_EMAIL) return;
  try {
    const existingProducts = await getDocs(collection(db, 'products'));
    if (existingProducts.empty) {
      const batch = writeBatch(db);
      for (const cat of SEED_CATEGORIES) {
        batch.set(doc(db, 'categories', cat.id), cat);
      }
      for (const seller of SEED_SELLERS) {
        batch.set(doc(db, 'sellers', seller.sellerId), {
          ...seller,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const prod of SEED_PRODUCTS) {
        batch.set(doc(db, 'products', prod.id), {
          ...prod,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        const bp = OWNER_SEED_BUYING_PRICES[prod.id] ?? Math.round(prod.finalPrice * 0.72);
        batch.set(doc(db, 'products', prod.id, 'privateFinancials', 'cost'), {
          productId: prod.id,
          sellerId: prod.sellerId,
          buyingPrice: bp,
          estimatedProfit: Math.round(prod.finalPrice - bp),
          updatedAt: serverTimestamp(),
        });
      }
      batch.set(doc(db, 'settings', 'platform'), {
        ...DEFAULT_PLATFORM_SETTINGS,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    }
  } catch (err) {
    console.error('Owner catalog sync skipped/error:', err);
  }
}

// =========================================================================
// Profiles & Sellers
// =========================================================================
export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function upsertUserProfile(profile: {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  role: 'customer' | 'seller';
  otpVerified: boolean;
  storeName?: string;
  city?: string;
  district?: string;
}): Promise<void> {
  const path = `users/${profile.uid}`;
  try {
    const ref = doc(db, 'users', profile.uid);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        displayName: profile.displayName.slice(0, 100),
        phone: (profile.phone || '').slice(0, 20),
        role: profile.role,
        otpVerified: profile.otpVerified,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid: profile.uid,
        displayName: profile.displayName.slice(0, 100),
        email: profile.email.slice(0, 160),
        phone: (profile.phone || '').slice(0, 20),
        role: profile.role,
        accountStatus: 'active',
        otpVerified: profile.otpVerified,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (profile.role === 'seller') {
      const sellerRef = doc(db, 'sellers', profile.uid);
      const sellerSnap = await getDoc(sellerRef);
      const storeName = (profile.storeName || `${profile.displayName}'s Campus Store`).slice(0, 120);
      if (sellerSnap.exists()) {
        await updateDoc(sellerRef, {
          storeName,
          city: (profile.city || 'Balurghat').slice(0, 80),
          district: (profile.district || 'Dakshin Dinajpur').slice(0, 80),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(sellerRef, {
          sellerId: profile.uid,
          ownerUid: profile.uid,
          storeName,
          description: 'Verified campus seller on NAVODAYA MART.',
          city: (profile.city || 'Balurghat').slice(0, 80),
          district: (profile.district || 'Dakshin Dinajpur').slice(0, 80),
          isVerified: false,
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateUserAccountStatus(
  uid: string,
  accountStatus: 'active' | 'suspended'
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      accountStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateSellerAdminState(
  sellerId: string,
  updates: { status?: 'active' | 'suspended'; isVerified?: boolean }
): Promise<void> {
  const path = `sellers/${sellerId}`;
  try {
    await updateDoc(doc(db, 'sellers', sellerId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// =========================================================================
// Products & Private Financials
// =========================================================================
export async function saveProductWithFinancials(
  product: Omit<Product, 'createdAt' | 'updatedAt'>,
  buyingPrice: number,
  isNew: boolean,
  isAdminUser: boolean
): Promise<void> {
  const path = `products/${product.id}`;
  try {
    const prodRef = doc(db, 'products', product.id);
    const finRef = doc(db, 'products', product.id, 'privateFinancials', 'cost');
    const estimatedProfit = Math.round(product.finalPrice - buyingPrice);

    if (isNew) {
      await setDoc(prodRef, {
        ...product,
        approvalStatus: isAdminUser ? 'approved' : 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(prodRef, {
        name: product.name,
        description: product.description,
        category: product.category,
        images: product.images,
        sizes: product.sizes,
        keywords: product.keywords || [],
        stock: product.stock,
        sellingPrice: product.sellingPrice,
        discountType: product.discountType,
        discountValue: product.discountValue,
        finalPrice: product.finalPrice,
        deliveryCharge: product.deliveryCharge,
        deliveryEstimate: product.deliveryEstimate,
        isAvailable: product.isAvailable,
        updatedAt: serverTimestamp(),
      });
    }

    await setDoc(finRef, {
      productId: product.id,
      sellerId: product.sellerId,
      buyingPrice,
      estimatedProfit,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateProductApproval(
  productId: string,
  approvalStatus: 'approved' | 'rejected' | 'pending'
): Promise<void> {
  const path = `products/${productId}`;
  try {
    await updateDoc(doc(db, 'products', productId), {
      approvalStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteProductWithFinancials(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    try {
      await deleteDoc(doc(db, 'products', productId, 'privateFinancials', 'cost'));
    } catch {
      // ignore if financial doc doesn't exist
    }
    await deleteDoc(doc(db, 'products', productId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchPrivateFinancial(productId: string): Promise<ProductFinancial | null> {
  const path = `products/${productId}/privateFinancials/cost`;
  try {
    const snap = await getDoc(doc(db, 'products', productId, 'privateFinancials', 'cost'));
    return snap.exists() ? (snap.data() as ProductFinancial) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

// =========================================================================
// Cart, Wishlist & Addresses
// =========================================================================
export async function upsertCartItem(uid: string, item: Omit<CartItem, 'addedAt'>): Promise<void> {
  const path = `users/${uid}/cart/${item.id}`;
  try {
    const ref = doc(db, 'users', uid, 'cart', item.id);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        quantity: item.quantity,
        finalPrice: item.finalPrice,
        sellingPrice: item.sellingPrice,
        discountAmount: item.discountAmount,
        deliveryCharge: item.deliveryCharge,
      });
    } else {
      await setDoc(ref, {
        ...item,
        addedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function removeCartItem(uid: string, cartItemId: string): Promise<void> {
  const path = `users/${uid}/cart/${cartItemId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'cart', cartItemId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function clearUserCart(uid: string, itemIds: string[]): Promise<void> {
  const path = `users/${uid}/cart`;
  try {
    const batch = writeBatch(db);
    for (const id of itemIds) {
      batch.delete(doc(db, 'users', uid, 'cart', id));
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function toggleWishlistProduct(uid: string, productId: string, exists: boolean): Promise<void> {
  const path = `users/${uid}/wishlist/${productId}`;
  try {
    const ref = doc(db, 'users', uid, 'wishlist', productId);
    if (exists) {
      await deleteDoc(ref);
    } else {
      await setDoc(ref, { productId, addedAt: serverTimestamp() });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveAddress(uid: string, addr: Omit<Address, 'createdAt'>): Promise<void> {
  const path = `users/${uid}/addresses/${addr.id}`;
  try {
    const ref = doc(db, 'users', uid, 'addresses', addr.id);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        fullName: addr.fullName,
        mobile: addr.mobile,
        email: addr.email,
        houseStreet: addr.houseStreet,
        areaPostOffice: addr.areaPostOffice,
        cityDistrict: addr.cityDistrict,
        state: addr.state,
        pinCode: addr.pinCode,
        landmark: addr.landmark || '',
        instructions: addr.instructions || '',
        isDefault: addr.isDefault,
      });
    } else {
      await setDoc(ref, {
        ...addr,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteAddress(uid: string, addressId: string): Promise<void> {
  const path = `users/${uid}/addresses/${addressId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'addresses', addressId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// =========================================================================
// Orders, Payments & Notifications
// =========================================================================
export async function createOrderTransaction(params: {
  order: Omit<Order, 'createdAt' | 'updatedAt'>;
  payment: Omit<PaymentRecord, 'createdAt' | 'updatedAt'>;
  cartItemIds: string[];
}): Promise<void> {
  const path = `orders/${params.order.id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', params.order.id), {
      ...params.order,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'payments', params.payment.id), {
      ...params.payment,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Customer notification
    const custNotifId = makeSafeId('notif');
    batch.set(doc(db, 'notifications', custNotifId), {
      id: custNotifId,
      recipientUid: params.order.customerId,
      recipientRole: 'customer',
      title: `Order ${params.order.orderNumber} Placed`,
      message: `Your order for ₹${params.order.totalPayable} (${params.order.paymentMethod}) has been placed.`,
      type: 'order',
      relatedId: params.order.id,
      isRead: false,
      createdAt: serverTimestamp(),
    });

    // Seller notifications
    for (const sId of params.order.sellerIds) {
      const sellerNotifId = makeSafeId('notif');
      batch.set(doc(db, 'notifications', sellerNotifId), {
        id: sellerNotifId,
        recipientUid: sId,
        recipientRole: 'seller',
        title: `New Order ${params.order.orderNumber}`,
        message: `Customer ${params.order.customerName} placed an order containing your items.`,
        type: 'order',
        relatedId: params.order.id,
        isRead: false,
        createdAt: serverTimestamp(),
      });
    }

    // Owner notification
    const ownerNotifId = makeSafeId('notif');
    batch.set(doc(db, 'notifications', ownerNotifId), {
      id: ownerNotifId,
      recipientUid: 'owner_admin',
      recipientRole: 'owner',
      title: `New Order ${params.order.orderNumber}`,
      message: `Order ₹${params.order.totalPayable} via ${params.order.paymentMethod} (${params.order.paymentStatus}).`,
      type: 'order',
      relatedId: params.order.id,
      isRead: false,
      createdAt: serverTimestamp(),
    });

    // Clear cart
    for (const cId of params.cartItemIds) {
      batch.delete(doc(db, 'users', params.order.customerId, 'cart', cId));
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateOrderStatus(
  order: Order,
  nextStatus: OrderStatus,
  actorRole: 'customer' | 'seller' | 'owner',
  note: string
): Promise<void> {
  const path = `orders/${order.id}`;
  try {
    const nextEvent: OrderStatusEvent = {
      status: nextStatus,
      note,
      actorRole,
      timestampIso: new Date().toISOString(),
    };
    await updateDoc(doc(db, 'orders', order.id), {
      orderStatus: nextStatus,
      statusHistory: [...order.statusHistory, nextEvent],
      updatedAt: serverTimestamp(),
    });

    const notifId = makeSafeId('notif');
    await setDoc(doc(db, 'notifications', notifId), {
      id: notifId,
      recipientUid: order.customerId,
      recipientRole: 'customer',
      title: `Order ${order.orderNumber}: ${nextStatus}`,
      message: note || `Your order status updated to ${nextStatus}.`,
      type: 'order',
      relatedId: order.id,
      isRead: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function verifyOrderPaymentByOwner(
  orderId: string,
  paymentId: string,
  customerId: string,
  orderNumber: string,
  nextStatus: PaymentStatus,
  verifiedByEmail: string
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', orderId), {
      paymentStatus: nextStatus,
      updatedAt: serverTimestamp(),
    });
    if (paymentId) {
      batch.update(doc(db, 'payments', paymentId), {
        status: nextStatus,
        verifiedBy: verifiedByEmail,
        updatedAt: serverTimestamp(),
      });
    }
    const notifId = makeSafeId('notif');
    batch.set(doc(db, 'notifications', notifId), {
      id: notifId,
      recipientUid: customerId,
      recipientRole: 'customer',
      title: nextStatus === 'paid' ? `Payment Verified for ${orderNumber}` : `Payment Update for ${orderNumber}`,
      message:
        nextStatus === 'paid'
          ? `Your payment for order ${orderNumber} has been verified and confirmed.`
          : `Payment status updated to ${nextStatus}.`,
      type: 'payment',
      relatedId: orderId,
      isRead: false,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function markNotificationRead(notifId: string): Promise<void> {
  const path = `notifications/${notifId}`;
  try {
    await updateDoc(doc(db, 'notifications', notifId), { isRead: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// =========================================================================
// Help Desk Conversations & Messages
// =========================================================================
export async function createHelpDeskConversation(params: {
  customerId: string;
  customerName: string;
  sellerId: string;
  sellerName: string;
  subject: string;
  orderNumber?: string;
  initialMessage: string;
  senderUid: string;
  senderName: string;
  senderRole: 'customer' | 'seller' | 'owner';
}): Promise<string> {
  const convId = makeSafeId('conv');
  const msgId = makeSafeId('msg');
  const path = `conversations/${convId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'conversations', convId), {
      id: convId,
      customerId: params.customerId,
      customerName: params.customerName.slice(0, 100),
      sellerId: params.sellerId,
      sellerName: params.sellerName.slice(0, 120),
      subject: params.subject.slice(0, 200),
      orderNumber: (params.orderNumber || '').slice(0, 40),
      complaintStatus: 'Open',
      lastMessage: params.initialMessage.slice(0, 500),
      lastSenderRole: params.senderRole,
      unreadByCustomer: params.senderRole !== 'customer',
      unreadBySeller: params.senderRole !== 'seller',
      unreadByOwner: params.senderRole !== 'owner',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'conversations', convId, 'messages', msgId), {
      id: msgId,
      convId,
      senderUid: params.senderUid,
      senderName: params.senderName.slice(0, 100),
      senderRole: params.senderRole,
      text: params.initialMessage.slice(0, 1500),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return convId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function sendHelpDeskMessage(params: {
  conv: Conversation;
  senderUid: string;
  senderName: string;
  senderRole: 'customer' | 'seller' | 'owner';
  text: string;
}): Promise<void> {
  const msgId = makeSafeId('msg');
  const path = `conversations/${params.conv.id}/messages/${msgId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'conversations', params.conv.id, 'messages', msgId), {
      id: msgId,
      convId: params.conv.id,
      senderUid: params.senderUid,
      senderName: params.senderName.slice(0, 100),
      senderRole: params.senderRole,
      text: params.text.slice(0, 1500),
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'conversations', params.conv.id), {
      lastMessage: params.text.slice(0, 500),
      lastSenderRole: params.senderRole,
      unreadByCustomer: params.senderRole !== 'customer',
      unreadBySeller: params.senderRole !== 'seller',
      unreadByOwner: params.senderRole !== 'owner',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateConversationStatus(
  convId: string,
  complaintStatus: ComplaintStatus
): Promise<void> {
  const path = `conversations/${convId}`;
  try {
    await updateDoc(doc(db, 'conversations', convId), {
      complaintStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function markConversationRead(
  convId: string,
  role: 'customer' | 'seller' | 'owner'
): Promise<void> {
  const path = `conversations/${convId}`;
  try {
    const field =
      role === 'customer'
        ? { unreadByCustomer: false }
        : role === 'seller'
          ? { unreadBySeller: false }
          : { unreadByOwner: false };
    await updateDoc(doc(db, 'conversations', convId), {
      ...field,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function savePlatformSettings(settings: PlatformSettings): Promise<void> {
  const path = 'settings/platform';
  try {
    await setDoc(doc(db, 'settings', 'platform'), {
      ...settings,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// =========================================================================
// Live Subscriptions
// =========================================================================
export function subscribeApprovedProducts(
  onData: (products: Product[]) => void
): () => void {
  const q = query(collection(db, 'products'), where('approvalStatus', '==', 'approved'));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as Product);
      onData(items);
    },
    (err) => {
      console.warn('Products listener notice:', err.message);
    }
  );
}

export function subscribeAllProductsForOwner(
  onData: (products: Product[]) => void
): () => void {
  return onSnapshot(
    collection(db, 'products'),
    (snap) => onData(snap.docs.map((d) => d.data() as Product)),
    (err) => handleFirestoreError(err, OperationType.LIST, 'products')
  );
}

export function subscribeSellerProducts(
  sellerId: string,
  onData: (products: Product[]) => void
): () => void {
  const q = query(collection(db, 'products'), where('sellerId', '==', sellerId));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => d.data() as Product)),
    (err) => handleFirestoreError(err, OperationType.LIST, 'products')
  );
}

export function subscribePublicSellers(onData: (sellers: SellerStore[]) => void): () => void {
  const q = query(collection(db, 'sellers'), where('status', '==', 'active'));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => d.data() as SellerStore)),
    (err) => console.warn('Sellers listener notice:', err.message)
  );
}

export function subscribePlatformSettings(onData: (s: PlatformSettings) => void): () => void {
  return onSnapshot(
    doc(db, 'settings', 'platform'),
    (snap) => {
      if (snap.exists()) {
        onData(snap.data() as PlatformSettings);
      }
    },
    (err) => console.warn('Settings listener notice:', err.message)
  );
}

export function subscribeUserCart(uid: string, onData: (items: CartItem[]) => void): () => void {
  const path = `users/${uid}/cart`;
  return onSnapshot(
    collection(db, 'users', uid, 'cart'),
    (snap) => onData(snap.docs.map((d) => d.data() as CartItem)),
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function subscribeUserWishlist(uid: string, onData: (ids: string[]) => void): () => void {
  const path = `users/${uid}/wishlist`;
  return onSnapshot(
    collection(db, 'users', uid, 'wishlist'),
    (snap) => onData(snap.docs.map((d) => d.id)),
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function subscribeUserAddresses(uid: string, onData: (items: Address[]) => void): () => void {
  const path = `users/${uid}/addresses`;
  return onSnapshot(
    collection(db, 'users', uid, 'addresses'),
    (snap) => onData(snap.docs.map((d) => d.data() as Address)),
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function subscribeCustomerOrders(uid: string, onData: (orders: Order[]) => void): () => void {
  const q = query(collection(db, 'orders'), where('customerId', '==', uid));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => d.data() as Order)),
    (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
  );
}

export function subscribeSellerOrders(sellerId: string, onData: (orders: Order[]) => void): () => void {
  const q = query(collection(db, 'orders'), where('sellerIds', 'array-contains', sellerId));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => d.data() as Order)),
    (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
  );
}

export function subscribeAllOrdersForOwner(onData: (orders: Order[]) => void): () => void {
  return onSnapshot(
    collection(db, 'orders'),
    (snap) => onData(snap.docs.map((d) => d.data() as Order)),
    (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
  );
}

export function subscribeAllPaymentsForOwner(onData: (payments: PaymentRecord[]) => void): () => void {
  return onSnapshot(
    collection(db, 'payments'),
    (snap) => onData(snap.docs.map((d) => d.data() as PaymentRecord)),
    (err) => handleFirestoreError(err, OperationType.LIST, 'payments')
  );
}

export function subscribeAllUsersForOwner(onData: (users: UserProfile[]) => void): () => void {
  return onSnapshot(
    collection(db, 'users'),
    (snap) => onData(snap.docs.map((d) => d.data() as UserProfile)),
    (err) => handleFirestoreError(err, OperationType.LIST, 'users')
  );
}

export function subscribeAllSellersForOwner(onData: (sellers: SellerStore[]) => void): () => void {
  return onSnapshot(
    collection(db, 'sellers'),
    (snap) => onData(snap.docs.map((d) => d.data() as SellerStore)),
    (err) => handleFirestoreError(err, OperationType.LIST, 'sellers')
  );
}

export function subscribeUserNotifications(
  uid: string,
  isOwnerUser: boolean,
  onData: (items: NotificationItem[]) => void
): () => void {
  const q = isOwnerUser
    ? collection(db, 'notifications')
    : query(collection(db, 'notifications'), where('recipientUid', '==', uid));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => d.data() as NotificationItem)),
    (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
  );
}

export function subscribeConversations(
  uid: string,
  role: 'customer' | 'seller' | 'owner',
  onData: (items: Conversation[]) => void
): () => void {
  const q =
    role === 'owner'
      ? collection(db, 'conversations')
      : role === 'seller'
        ? query(collection(db, 'conversations'), where('sellerId', '==', uid))
        : query(collection(db, 'conversations'), where('customerId', '==', uid));

  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => d.data() as Conversation)),
    (err) => handleFirestoreError(err, OperationType.LIST, 'conversations')
  );
}

export function subscribeMessages(
  convId: string,
  onData: (items: ChatMessage[]) => void
): () => void {
  const path = `conversations/${convId}/messages`;
  const q = query(collection(db, 'conversations', convId, 'messages'), orderBy('createdAt', 'asc'));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => d.data() as ChatMessage)),
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}
