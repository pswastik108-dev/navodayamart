import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  CheckCircle2,
  Database,
  Lock,
  MessageSquare,
  Settings,
  ShieldCheck,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import {
  Order,
  OrderStatus,
  PageRoute,
  PaymentRecord,
  PlatformSettings,
  Product,
  SellerStore,
  UserProfile,
} from '../types.ts';
import { OWNER_EMAIL } from '../lib/firebase.ts';
import { formatINR } from '../lib/pricing.ts';
import {
  deleteProductWithFinancials,
  ensureOwnerSeedCatalog,
  savePlatformSettings,
  subscribeAllOrdersForOwner,
  subscribeAllPaymentsForOwner,
  subscribeAllProductsForOwner,
  subscribeAllSellersForOwner,
  subscribeAllUsersForOwner,
  updateOrderStatus,
  updateProductApproval,
  updateSellerAdminState,
  updateUserAccountStatus,
  verifyOrderPaymentByOwner,
} from '../lib/firestoreService.ts';

interface OwnerDashboardProps {
  firebaseUser: User | null;
  isOwner: boolean;
  settings: PlatformSettings;
  onNavigate: (page: PageRoute) => void;
}

const ORDER_STATUSES: OrderStatus[] = [
  'Order Placed',
  'Accepted',
  'Processing',
  'Packed',
  'Shipped / Out for Delivery',
  'Delivered',
  'Cancelled',
];

export const OwnerDashboardPage: React.FC<OwnerDashboardProps> = ({
  firebaseUser,
  isOwner,
  settings,
  onNavigate,
}) => {
  const [tab, setTab] = useState<'overview' | 'products' | 'orders' | 'users' | 'settings'>('overview');
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [sellers, setSellers] = useState<SellerStore[]>([]);

  const [formSettings, setFormSettings] = useState<PlatformSettings>(settings);
  const [statusNotice, setStatusNotice] = useState('');

  useEffect(() => {
    setFormSettings(settings);
  }, [settings]);

  useEffect(() => {
    if (!isOwner) return;
    const u1 = subscribeAllProductsForOwner(setProducts);
    const u2 = subscribeAllOrdersForOwner(setOrders);
    const u3 = subscribeAllPaymentsForOwner(setPayments);
    const u4 = subscribeAllUsersForOwner(setUsers);
    const u5 = subscribeAllSellersForOwner(setSellers);
    return () => {
      u1();
      u2();
      u3();
      u4();
      u5();
    };
  }, [isOwner]);

  const metrics = useMemo(() => {
    const validOrders = orders.filter((o) => o.orderStatus !== 'Cancelled');
    const totalSales = validOrders.reduce((acc, o) => acc + o.totalPayable, 0);
    const verifiedRevenue = validOrders
      .filter((o) => o.paymentStatus === 'paid')
      .reduce((acc, o) => acc + o.totalPayable, 0);
    const pendingApprovals = products.filter((p) => p.approvalStatus === 'pending').length;
    const pendingPayments = payments.filter((p) => p.status === 'verification_pending').length;
    return { totalSales, verifiedRevenue, pendingApprovals, pendingPayments };
  }, [orders, products, payments]);

  if (!firebaseUser || !isOwner) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <Lock className="w-10 h-10 text-rose-700 mx-auto" />
        <h1 className="font-display text-2xl font-bold text-slate-900">
          Private Owner Corner Restricted
        </h1>
        <p className="text-sm text-slate-600">
          Administrative access is restricted exclusively to the verified platform owner account (
          {OWNER_EMAIL}).
        </p>
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="px-6 py-3 rounded-xl bg-[#0F2A4A] text-white text-sm font-semibold"
        >
          Return to Home
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-semibold text-amber-800">
            Private Owner Administration · {firebaseUser.email}
          </p>
          <h1 className="font-display text-3xl font-bold text-[#0F2A4A]">Owner Corner</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={async () => {
              await ensureOwnerSeedCatalog(firebaseUser.email);
              setStatusNotice('Catalog and settings synchronized with Firestore.');
            }}
            className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
          >
            <Database className="w-3.5 h-3.5" />
            <span>Sync Starter Catalog</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('help-desk')}
            className="px-4 py-2 rounded-lg bg-[#0F2A4A] text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>All Help Desk Chats</span>
          </button>
        </div>
      </div>

      {statusNotice && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
          {statusNotice}
        </div>
      )}

      {/* Overview KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Total Order Volume</p>
          <p className="font-display text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {formatINR(metrics.totalSales)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Verified Paid Revenue</p>
          <p className="font-display text-2xl font-bold text-emerald-700 tabular-nums mt-1">
            {formatINR(metrics.verifiedRevenue)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Pending Product Approvals</p>
          <p className="font-display text-2xl font-bold text-amber-700 tabular-nums mt-1">
            {metrics.pendingApprovals}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">UPI Payments to Verify</p>
          <p className="font-display text-2xl font-bold text-[#0F2A4A] tabular-nums mt-1">
            {metrics.pendingPayments}
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {(
          [
            ['overview', 'Overview'],
            ['products', `Products (${products.length})`],
            ['orders', `Orders & Payments (${orders.length})`],
            ['users', `Users (${users.length}) & Sellers (${sellers.length})`],
            ['settings', 'Delivery & Platform Settings'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold ${
              tab === k
                ? 'bg-[#0F2A4A] text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* PRODUCTS TAB */}
      {(tab === 'products' || tab === 'overview') && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Product Moderation &amp; Approvals
            </h2>
            <span className="text-xs text-slate-500 tabular-nums">{products.length} listings</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3 px-4 font-semibold">Product</th>
                  <th className="py-3 px-4 font-semibold">Seller</th>
                  <th className="py-3 px-4 font-semibold">Final Price</th>
                  <th className="py-3 px-4 font-semibold">Stock</th>
                  <th className="py-3 px-4 font-semibold">Approval</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {products.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">{p.name}</p>
                      <p className="text-slate-500">{p.category}</p>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{p.sellerName}</td>
                    <td className="py-3 px-4 font-bold text-slate-900">{formatINR(p.finalPrice)}</td>
                    <td className="py-3 px-4">{p.stock}</td>
                    <td className="py-3 px-4 font-semibold">
                      <span
                        className={
                          p.approvalStatus === 'approved'
                            ? 'text-emerald-700'
                            : p.approvalStatus === 'rejected'
                              ? 'text-rose-700'
                              : 'text-amber-700'
                        }
                      >
                        {p.approvalStatus}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      {p.approvalStatus !== 'approved' && (
                        <button
                          type="button"
                          onClick={() => updateProductApproval(p.id, 'approved')}
                          className="px-2.5 py-1 rounded bg-emerald-700 text-white font-semibold"
                        >
                          Approve
                        </button>
                      )}
                      {p.approvalStatus !== 'rejected' && (
                        <button
                          type="button"
                          onClick={() => updateProductApproval(p.id, 'rejected')}
                          className="px-2.5 py-1 rounded border border-amber-300 text-amber-800 font-semibold"
                        >
                          Reject
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => deleteProductWithFinancials(p.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600"
                        aria-label="Remove product"
                      >
                        <Trash2 className="w-4 h-4 inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ORDERS & PAYMENT VERIFICATION TAB */}
      {(tab === 'orders' || tab === 'overview') && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Orders &amp; Payment Verification (UPI 7001830925@fam &amp; COD)
            </h2>
          </div>

          <div className="space-y-4">
            {orders.length === 0 ? (
              <p className="text-sm text-slate-500">No orders placed yet.</p>
            ) : (
              orders.map((ord) => {
                const payDoc = payments.find((p) => p.orderId === ord.id);
                return (
                  <div
                    key={ord.id}
                    className="border border-slate-200 rounded-xl p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono font-bold text-[#0F2A4A]">{ord.orderNumber}</span>
                          <span>·</span>
                          <span className="font-semibold text-slate-900">{ord.customerName}</span>
                          <span>({ord.customerPhone})</span>
                        </div>
                        <p className="text-xs text-slate-600">
                          Method: <span className="font-semibold">{ord.paymentMethod}</span> · Status:{' '}
                          <span
                            className={`font-semibold ${
                              ord.paymentStatus === 'paid'
                                ? 'text-emerald-700'
                                : ord.paymentStatus === 'failed'
                                  ? 'text-rose-700'
                                  : 'text-amber-700'
                            }`}
                          >
                            {ord.paymentStatus}
                          </span>
                          {ord.utrReference ? (
                            <span className="ml-2 font-mono text-slate-800">
                              UTR: {ord.utrReference}
                            </span>
                          ) : null}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-bold text-slate-900 tabular-nums mr-2">
                          {formatINR(ord.totalPayable)}
                        </span>
                        {ord.paymentStatus !== 'paid' && (
                          <button
                            type="button"
                            onClick={() =>
                              verifyOrderPaymentByOwner(
                                ord.id,
                                payDoc?.id || '',
                                ord.customerId,
                                ord.orderNumber,
                                'paid',
                                firebaseUser.email || OWNER_EMAIL
                              )
                            }
                            className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Verify &amp; Mark Paid</span>
                          </button>
                        )}
                        {ord.paymentStatus === 'verification_pending' && (
                          <button
                            type="button"
                            onClick={() =>
                              verifyOrderPaymentByOwner(
                                ord.id,
                                payDoc?.id || '',
                                ord.customerId,
                                ord.orderNumber,
                                'failed',
                                firebaseUser.email || OWNER_EMAIL
                              )
                            }
                            className="px-3 py-1.5 rounded-lg border border-rose-300 text-rose-700 text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Reject UTR</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                      <span className="text-xs font-medium text-slate-500 mr-1">Order Status:</span>
                      {ORDER_STATUSES.map((st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={ord.orderStatus === st}
                          onClick={() =>
                            updateOrderStatus(ord, st, 'owner', `Order marked ${st} by Owner.`)
                          }
                          className={`px-2.5 py-1 rounded text-xs font-medium border ${
                            ord.orderStatus === st
                              ? 'bg-[#0F2A4A] text-white border-[#0F2A4A]'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* USERS & SELLERS TAB */}
      {tab === 'users' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Users className="w-4 h-4 text-[#0F2A4A]" />
              <h2 className="font-display text-lg font-bold text-slate-900">Registered Accounts</h2>
            </div>
            <div className="space-y-3">
              {users.map((u) => (
                <div
                  key={u.uid}
                  className="p-3.5 rounded-xl border border-slate-200 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-900">
                      {u.displayName} ({u.role})
                    </p>
                    <p className="text-slate-500">{u.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateUserAccountStatus(
                        u.uid,
                        u.accountStatus === 'active' ? 'suspended' : 'active'
                      )
                    }
                    className={`px-3 py-1.5 rounded-lg font-semibold border ${
                      u.accountStatus === 'active'
                        ? 'border-rose-200 text-rose-700 hover:bg-rose-50'
                        : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                    }`}
                  >
                    {u.accountStatus === 'active' ? 'Suspend' : 'Reactivate'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <ShieldCheck className="w-4 h-4 text-[#0F2A4A]" />
              <h2 className="font-display text-lg font-bold text-slate-900">Seller Stores</h2>
            </div>
            <div className="space-y-3">
              {sellers.map((s) => (
                <div
                  key={s.sellerId}
                  className="p-3.5 rounded-xl border border-slate-200 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-900">{s.storeName}</p>
                    <p className="text-slate-500">
                      {s.city}, {s.district} · {s.status}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => updateSellerAdminState(s.sellerId, { isVerified: !s.isVerified })}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 font-semibold text-slate-700"
                    >
                      {s.isVerified ? 'Unverify' : 'Verify Store'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateSellerAdminState(s.sellerId, {
                          status: s.status === 'active' ? 'suspended' : 'active',
                        })
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-rose-200 font-semibold text-rose-700"
                    >
                      {s.status === 'active' ? 'Suspend' : 'Activate'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS TAB */}
      {tab === 'settings' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await savePlatformSettings(formSettings);
            setStatusNotice('Platform delivery charges, GST, and UPI settings updated.');
          }}
          className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 max-w-2xl space-y-5"
        >
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Settings className="w-4 h-4 text-[#0F2A4A]" />
            <h2 className="font-display text-lg font-bold text-slate-900">
              Platform Delivery &amp; Payment Settings
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Default Delivery (₹)</label>
              <input
                type="number"
                min={0}
                value={formSettings.defaultDeliveryCharge}
                onChange={(e) =>
                  setFormSettings({ ...formSettings, defaultDeliveryCharge: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Free Delivery Above (₹)</label>
              <input
                type="number"
                min={0}
                value={formSettings.freeDeliveryThreshold}
                onChange={(e) =>
                  setFormSettings({ ...formSettings, freeDeliveryThreshold: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Tax / GST (%)</label>
              <input
                type="number"
                min={0}
                value={formSettings.taxPercentage}
                onChange={(e) =>
                  setFormSettings({ ...formSettings, taxPercentage: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">Official Merchant UPI ID</label>
            <input
              type="text"
              value={formSettings.upiId}
              onChange={(e) => setFormSettings({ ...formSettings, upiId: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">Storefront Notice</label>
            <input
              type="text"
              value={formSettings.storeNotice || ''}
              onChange={(e) => setFormSettings({ ...formSettings, storeNotice: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>

          <button
            type="submit"
            className="px-6 py-3 rounded-xl bg-[#0F2A4A] text-white text-sm font-semibold hover:bg-slate-800"
          >
            Save Platform Settings
          </button>
        </form>
      )}
    </div>
  );
};
