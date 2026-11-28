import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { signOut } from 'firebase/auth';
import {
  Bell,
  CheckCircle2,
  Heart,
  LogOut,
  MapPin,
  MessageSquare,
  Package,
  Plus,
  Search,
  Trash2,
  Truck,
} from 'lucide-react';
import {
  Address,
  NotificationItem,
  Order,
  OrderStatus,
  PageRoute,
  Product,
  UserProfile,
} from '../types.ts';
import { auth } from '../lib/firebase.ts';
import { formatINR } from '../lib/pricing.ts';
import {
  deleteAddress,
  makeSafeId,
  markNotificationRead,
  saveAddress,
  updateOrderStatus,
} from '../lib/firestoreService.ts';
import { ProductCard } from '../components/ProductCard.tsx';

interface UserDashboardProps {
  page: 'user-dashboard' | 'orders' | 'order-tracking' | 'wishlist';
  firebaseUser: User | null;
  profile: UserProfile | null;
  orders: Order[];
  addresses: Address[];
  notifications: NotificationItem[];
  wishlistIds: string[];
  products: Product[];
  selectedOrderId: string | null;
  onSelectOrder: (orderId: string) => void;
  onNavigate: (page: PageRoute) => void;
  onSelectProduct: (p: Product) => void;
  onAddToCart: (p: Product, size: string, qty: number) => void;
  onToggleWishlist: (productId: string) => void;
  onContactSeller: (sellerId: string, sellerName: string, subject: string, orderNumber?: string) => void;
}

const TRACKING_STEPS: OrderStatus[] = [
  'Order Placed',
  'Accepted',
  'Processing',
  'Packed',
  'Shipped / Out for Delivery',
  'Delivered',
];

export const UserDashboardPages: React.FC<UserDashboardProps> = ({
  page,
  firebaseUser,
  profile,
  orders,
  addresses,
  notifications,
  wishlistIds,
  products,
  selectedOrderId,
  onSelectOrder,
  onNavigate,
  onSelectProduct,
  onAddToCart,
  onToggleWishlist,
  onContactSeller,
}) => {
  const [trackingQuery, setTrackingQuery] = useState('');
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [fullName, setFullName] = useState(profile?.displayName || '');
  const [mobile, setMobile] = useState(profile?.phone || '');
  const [email, setEmail] = useState(firebaseUser?.email || '');
  const [houseStreet, setHouseStreet] = useState('');
  const [areaPostOffice, setAreaPostOffice] = useState('');
  const [cityDistrict, setCityDistrict] = useState('Dakshin Dinajpur');
  const [stateName, setStateName] = useState('West Bengal');
  const [pinCode, setPinCode] = useState('');
  const [landmark, setLandmark] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const sortedOrders = useMemo(() => {
    return [...orders].sort((a, b) => {
      const ta = a.statusHistory?.[0]?.timestampIso || '';
      const tb = b.statusHistory?.[0]?.timestampIso || '';
      return tb.localeCompare(ta);
    });
  }, [orders]);

  if (!firebaseUser) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#0F2A4A]">Sign In Required</h1>
        <p className="text-sm text-slate-600">
          Please sign in to access your User Corner, saved addresses, wishlist, and live order tracking.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('login')}
          className="px-6 py-3 rounded-xl bg-[#0F2A4A] text-white text-sm font-semibold"
        >
          Go to Login / Register
        </button>
      </div>
    );
  }

  // =========================================================================
  // WISHLIST PAGE
  // =========================================================================
  if (page === 'wishlist') {
    const wishProducts = products.filter((p) => wishlistIds.includes(p.id));
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div className="border-b border-slate-200 pb-6 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Saved Items</p>
            <h1 className="font-display text-3xl font-bold text-slate-900">Your Wishlist</h1>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('products')}
            className="text-sm font-medium text-[#0F2A4A] hover:underline"
          >
            Browse Products →
          </button>
        </div>

        {wishProducts.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-3">
            <Heart className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="font-display text-lg font-semibold text-slate-900">Your wishlist is empty</p>
            <p className="text-sm text-slate-500">Save uniforms, books, and study items to compare later.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {wishProducts.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                isWishlisted={true}
                onSelect={onSelectProduct}
                onQuickAdd={(prod) => onAddToCart(prod, prod.sizes[0] || 'Standard', 1)}
                onToggleWishlist={onToggleWishlist}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // ORDER TRACKING PAGE
  // =========================================================================
  if (page === 'order-tracking') {
    const trackedOrder =
      sortedOrders.find(
        (o) =>
          o.id === selectedOrderId ||
          (trackingQuery && o.orderNumber.toLowerCase() === trackingQuery.trim().toLowerCase())
      ) || sortedOrders[0];

    const stepIndex = trackedOrder ? TRACKING_STEPS.indexOf(trackedOrder.orderStatus) : -1;

    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
          <div>
            <p className="text-xs font-medium text-amber-800">Real-Time Fulfillment Updates</p>
            <h1 className="font-display text-3xl font-bold text-slate-900">Order Tracking</h1>
          </div>
          <div className="flex gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={trackingQuery}
                onChange={(e) => setTrackingQuery(e.target.value)}
                placeholder="Order ID e.g. NM-2026..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
              />
            </div>
          </div>
        </div>

        {!trackedOrder ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-3">
            <Truck className="w-10 h-10 text-slate-400 mx-auto" />
            <p className="font-display text-lg font-semibold text-slate-900">No orders to track yet</p>
            <button
              type="button"
              onClick={() => onNavigate('products')}
              className="px-5 py-2.5 rounded-lg bg-[#0F2A4A] text-white text-sm font-medium"
            >
              Start Shopping
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
                <div className="space-y-1">
                  <p className="text-xs font-mono text-slate-500">Order ID: {trackedOrder.orderNumber}</p>
                  <h2 className="font-display text-2xl font-bold text-[#0F2A4A]">
                    Status: {trackedOrder.orderStatus}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Payment: {trackedOrder.paymentMethod} ·{' '}
                    <span className="font-semibold text-slate-800">
                      {trackedOrder.paymentStatus === 'paid'
                        ? 'Verified & Paid'
                        : trackedOrder.paymentStatus === 'cod_pending'
                          ? 'Cash on Delivery Pending'
                          : trackedOrder.paymentStatus === 'verification_pending'
                            ? 'Payment Verification Pending'
                            : trackedOrder.paymentStatus}
                    </span>
                    {trackedOrder.utrReference ? ` · UTR: ${trackedOrder.utrReference}` : ''}
                  </p>
                </div>

                <div className="text-right tabular-nums">
                  <p className="text-xs text-slate-500">Total Payable</p>
                  <p className="text-2xl font-bold text-slate-900">{formatINR(trackedOrder.totalPayable)}</p>
                </div>
              </div>

              {/* 6-Stage Stepper */}
              {trackedOrder.orderStatus === 'Cancelled' ? (
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800 font-medium">
                  This order has been cancelled.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  {TRACKING_STEPS.map((step, idx) => {
                    const completed = idx <= stepIndex;
                    return (
                      <div
                        key={step}
                        className={`p-3 rounded-xl border text-xs space-y-1.5 ${
                          completed
                            ? 'border-[#0F2A4A] bg-slate-50 text-[#0F2A4A]'
                            : 'border-slate-200 bg-white text-slate-400'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-semibold">0{idx + 1}</span>
                          {completed && <CheckCircle2 className="w-4 h-4 text-emerald-700" />}
                        </div>
                        <p className="font-semibold leading-snug">{step}</p>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Timeline Log */}
              <div className="space-y-3 pt-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Live Status History
                </h3>
                <div className="space-y-2">
                  {[...(trackedOrder.statusHistory || [])].reverse().map((ev, i) => (
                    <div
                      key={i}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs py-2 border-b border-slate-100 last:border-0"
                    >
                      <div>
                        <span className="font-semibold text-slate-900">{ev.status}</span>
                        <span className="text-slate-500"> — {ev.note}</span>
                      </div>
                      <span className="font-mono text-slate-400 tabular-nums">
                        {new Date(ev.timestampIso).toLocaleString('en-IN')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                {['Order Placed', 'Accepted'].includes(trackedOrder.orderStatus) && (
                  <button
                    type="button"
                    disabled={busyId === trackedOrder.id}
                    onClick={async () => {
                      setBusyId(trackedOrder.id);
                      try {
                        await updateOrderStatus(
                          trackedOrder,
                          'Cancelled',
                          'customer',
                          'Cancelled by customer before dispatch.'
                        );
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    className="px-4 py-2 rounded-lg border border-rose-300 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                  >
                    Cancel Order
                  </button>
                )}
                {trackedOrder.items[0] && (
                  <button
                    type="button"
                    onClick={() =>
                      onContactSeller(
                        trackedOrder.items[0].sellerId,
                        trackedOrder.items[0].sellerName,
                        `Support for Order ${trackedOrder.orderNumber}`,
                        trackedOrder.orderNumber
                      )
                    }
                    className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Message Seller / Help Desk</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // MY ORDERS PAGE
  // =========================================================================
  if (page === 'orders') {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div className="border-b border-slate-200 pb-6 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Purchase History</p>
            <h1 className="font-display text-3xl font-bold text-slate-900">My Orders</h1>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('user-dashboard')}
            className="text-sm font-medium text-[#0F2A4A] hover:underline"
          >
            ← Back to User Corner
          </button>
        </div>

        {sortedOrders.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-3">
            <Package className="w-10 h-10 text-slate-400 mx-auto" />
            <p className="font-display text-lg font-semibold text-slate-900">No orders placed yet</p>
          </div>
        ) : (
          <div className="space-y-4">
            {sortedOrders.map((ord) => (
              <div
                key={ord.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-[#0F2A4A]">{ord.orderNumber}</span>
                    <span aria-hidden="true">·</span>
                    <span>{ord.orderStatus}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {ord.paymentMethod} ({ord.paymentStatus})
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900">
                    {ord.items.map((i) => `${i.name} (${i.size} × ${i.quantity})`).join(', ')}
                  </p>
                  <p className="text-xs text-slate-500">
                    Deliver to: {ord.shippingAddress.houseStreet}, {ord.shippingAddress.cityDistrict} -{' '}
                    {ord.shippingAddress.pinCode}
                  </p>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <span className="text-lg font-bold text-slate-900 tabular-nums">
                    {formatINR(ord.totalPayable)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectOrder(ord.id);
                      onNavigate('order-tracking');
                    }}
                    className="px-4 py-2 rounded-lg bg-[#0F2A4A] text-white text-xs font-semibold hover:bg-slate-800"
                  >
                    Track Live
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // USER CORNER DASHBOARD
  // =========================================================================
  const handleSaveNewAddr = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = makeSafeId('addr');
    await saveAddress(firebaseUser.uid, {
      id,
      uid: firebaseUser.uid,
      fullName: fullName.trim() || profile?.displayName || 'Customer',
      mobile: mobile.trim(),
      email: email.trim() || firebaseUser.email || '',
      houseStreet: houseStreet.trim(),
      areaPostOffice: areaPostOffice.trim(),
      cityDistrict: cityDistrict.trim(),
      state: stateName.trim(),
      pinCode: pinCode.trim(),
      landmark: landmark.trim(),
      instructions: '',
      isDefault: addresses.length === 0,
    });
    setShowAddrForm(false);
    setHouseStreet('');
    setAreaPostOffice('');
    setPinCode('');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-medium text-amber-800">User Corner · Customer Dashboard</p>
          <h1 className="font-display text-3xl font-bold text-[#0F2A4A]">
            Welcome, {profile?.displayName || firebaseUser.displayName || 'Customer'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {firebaseUser.email} {profile?.phone ? `· ${profile.phone}` : ''} ·{' '}
            {profile?.otpVerified ? 'Verified Account' : 'Email Verified'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onNavigate('login')}
            className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Edit Profile / OTP
          </button>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="px-4 py-2 rounded-lg border border-rose-200 text-xs font-semibold text-rose-700 hover:bg-rose-50 inline-flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('orders')}
          className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-[#0F2A4A] transition-colors"
        >
          <p className="text-xs text-slate-500">Total Orders</p>
          <p className="font-display text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {sortedOrders.length}
          </p>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('wishlist')}
          className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-[#0F2A4A] transition-colors"
        >
          <p className="text-xs text-slate-500">Wishlist Items</p>
          <p className="font-display text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {wishlistIds.length}
          </p>
        </button>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Saved Addresses</p>
          <p className="font-display text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {addresses.length}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('help-desk')}
          className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-[#0F2A4A] transition-colors"
        >
          <p className="text-xs text-slate-500">Help Desk Support</p>
          <p className="font-display text-base font-bold text-[#0F2A4A] mt-2">
            Contact Seller / Owner →
          </p>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Recent Orders */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="font-display text-lg font-bold text-slate-900">Recent Orders</h2>
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className="text-xs font-semibold text-[#0F2A4A] hover:underline"
            >
              View All
            </button>
          </div>

          {sortedOrders.length === 0 ? (
            <p className="text-sm text-slate-500 py-6">No orders placed yet.</p>
          ) : (
            <div className="space-y-3">
              {sortedOrders.slice(0, 4).map((ord) => (
                <div
                  key={ord.id}
                  className="p-4 rounded-xl border border-slate-200 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-mono font-semibold text-[#0F2A4A]">{ord.orderNumber}</p>
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {ord.items.length} item(s) · {ord.orderStatus}
                    </p>
                    <p className="text-xs text-slate-500">
                      {ord.paymentMethod} ({ord.paymentStatus})
                    </p>
                  </div>
                  <div className="text-right shrink-0 space-y-1">
                    <p className="text-sm font-bold text-slate-900 tabular-nums">
                      {formatINR(ord.totalPayable)}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectOrder(ord.id);
                        onNavigate('order-tracking');
                      }}
                      className="text-xs font-semibold text-[#0F2A4A] hover:underline block ml-auto"
                    >
                      Track
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Notifications & Saved Addresses */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Bell className="w-4 h-4 text-[#0F2A4A]" />
              <h2 className="font-display text-lg font-bold text-slate-900">Notifications</h2>
            </div>
            {notifications.length === 0 ? (
              <p className="text-xs text-slate-500">No notifications yet.</p>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {notifications.slice(0, 8).map((n) => (
                  <div
                    key={n.id}
                    onClick={() => !n.isRead && markNotificationRead(n.id)}
                    className={`p-3 rounded-lg border text-xs cursor-pointer ${
                      n.isRead ? 'border-slate-100 bg-white text-slate-600' : 'border-amber-200 bg-amber-50/40 text-slate-900'
                    }`}
                  >
                    <p className="font-semibold">{n.title}</p>
                    <p className="mt-0.5">{n.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#0F2A4A]" />
                <h2 className="font-display text-lg font-bold text-slate-900">Saved Addresses</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAddrForm((v) => !v)}
                className="text-xs font-semibold text-[#0F2A4A] inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>

            {showAddrForm && (
              <form onSubmit={handleSaveNewAddr} className="space-y-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                <input
                  required
                  placeholder="Full Name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                />
                <input
                  required
                  placeholder="Mobile Number"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                />
                <input
                  required
                  placeholder="House / Street / Village"
                  value={houseStreet}
                  onChange={(e) => setHouseStreet(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                />
                <input
                  required
                  placeholder="Area & Post Office"
                  value={areaPostOffice}
                  onChange={(e) => setAreaPostOffice(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    required
                    placeholder="City / District"
                    value={cityDistrict}
                    onChange={(e) => setCityDistrict(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                  <input
                    required
                    placeholder="PIN Code"
                    maxLength={6}
                    value={pinCode}
                    onChange={(e) => setPinCode(e.target.value.replace(/\D/g, ''))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2 rounded-lg bg-[#0F2A4A] text-white text-xs font-semibold"
                >
                  Save Address
                </button>
              </form>
            )}

            <div className="space-y-2.5">
              {addresses.map((addr) => (
                <div
                  key={addr.id}
                  className="p-3 rounded-xl border border-slate-200 flex items-start justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-900">{addr.fullName}</p>
                    <p className="text-slate-600">
                      {addr.houseStreet}, {addr.areaPostOffice}
                    </p>
                    <p className="text-slate-500">
                      {addr.cityDistrict}, {addr.state} - {addr.pinCode}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteAddress(firebaseUser.uid, addr.id)}
                    aria-label="Delete address"
                    className="p-1.5 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
