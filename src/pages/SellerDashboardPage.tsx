import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  CheckCircle2,
  Edit3,
  ImagePlus,
  MessageSquare,
  Package,
  Plus,
  Store,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import {
  Category,
  DiscountType,
  Order,
  OrderStatus,
  PageRoute,
  Product,
  ProductFinancial,
  SellerStore,
  UserProfile,
} from '../types.ts';
import {
  compressImageFile,
  computeEstimatedProfit,
  computeFinalPrice,
  formatINR,
} from '../lib/pricing.ts';
import {
  deleteProductWithFinancials,
  fetchPrivateFinancial,
  makeSafeId,
  saveProductWithFinancials,
  subscribeSellerOrders,
  subscribeSellerProducts,
  updateOrderStatus,
  upsertUserProfile,
} from '../lib/firestoreService.ts';
import { IMG_UNIFORM } from '../data/seedCatalog.ts';

interface SellerDashboardProps {
  firebaseUser: User | null;
  profile: UserProfile | null;
  categories: Category[];
  sellers: SellerStore[];
  isOwner: boolean;
  onNavigate: (page: PageRoute) => void;
  onProfileRefresh: () => void;
}

const PRESET_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '28', '30', '32', '34', '36', 'Standard'];
const SELLER_ORDER_FLOW: OrderStatus[] = [
  'Accepted',
  'Processing',
  'Packed',
  'Shipped / Out for Delivery',
  'Delivered',
];

export const SellerDashboardPage: React.FC<SellerDashboardProps> = ({
  firebaseUser,
  profile,
  categories,
  sellers,
  isOwner,
  onNavigate,
  onProfileRefresh,
}) => {
  const [tab, setTab] = useState<'overview' | 'products' | 'orders'>('overview');
  const [sellerProducts, setSellerProducts] = useState<Product[]>([]);
  const [financials, setFinancials] = useState<Record<string, ProductFinancial>>({});
  const [sellerOrders, setSellerOrders] = useState<Order[]>([]);

  // Quick seller onboarding
  const [regStoreName, setRegStoreName] = useState('');
  const [regCity, setRegCity] = useState('Balurghat');
  const [regDistrict, setRegDistrict] = useState('Dakshin Dinajpur');
  const [regBusy, setRegBusy] = useState(false);

  // Add/Edit Product form
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState(categories[0]?.name || 'JNV School Uniforms');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState(IMG_UNIFORM);
  const [selectedSizes, setSelectedSizes] = useState<string[]>(['M', 'L']);
  const [customSize, setCustomSize] = useState('');
  const [stock, setStock] = useState<number>(25);
  const [buyingPrice, setBuyingPrice] = useState<number>(500);
  const [sellingPrice, setSellingPrice] = useState<number>(700);
  const [discountType, setDiscountType] = useState<DiscountType>('percent');
  const [discountValue, setDiscountValue] = useState<number>(10);
  const [deliveryCharge, setDeliveryCharge] = useState<number>(0);
  const [deliveryEstimate, setDeliveryEstimate] = useState('2-3 Days');
  const [isAvailable, setIsAvailable] = useState(true);
  const [keywordsText, setKeywordsText] = useState('');
  const [saving, setSaving] = useState(false);
  const [formMsg, setFormMsg] = useState('');
  const [formErr, setFormErr] = useState('');

  const sellerStore = useMemo(
    () => sellers.find((s) => s.sellerId === firebaseUser?.uid),
    [sellers, firebaseUser?.uid]
  );

  const isRegisteredSeller = Boolean(
    firebaseUser && (profile?.role === 'seller' || sellerStore || isOwner)
  );

  useEffect(() => {
    if (!firebaseUser || !isRegisteredSeller) return;
    const unsubProds = subscribeSellerProducts(firebaseUser.uid, (list) => {
      setSellerProducts(list);
      list.forEach((p) => {
        fetchPrivateFinancial(p.id)
          .then((fin) => {
            if (fin) {
              setFinancials((prev) => ({ ...prev, [p.id]: fin }));
            }
          })
          .catch(() => {});
      });
    });
    const unsubOrders = subscribeSellerOrders(firebaseUser.uid, setSellerOrders);
    return () => {
      unsubProds();
      unsubOrders();
    };
  }, [firebaseUser?.uid, isRegisteredSeller]);

  const livePricing = computeFinalPrice(sellingPrice, discountType, discountValue);
  const liveProfit = computeEstimatedProfit(livePricing.finalPrice, buyingPrice);

  const sellerStats = useMemo(() => {
    let totalRevenue = 0;
    let totalUnits = 0;
    let estProfit = 0;

    for (const ord of sellerOrders) {
      if (ord.orderStatus === 'Cancelled') continue;
      for (const item of ord.items) {
        if (item.sellerId === firebaseUser?.uid) {
          totalRevenue += item.finalPrice * item.quantity;
          totalUnits += item.quantity;
          const fin = financials[item.productId];
          const unitProfit = fin ? fin.estimatedProfit : Math.round(item.finalPrice * 0.25);
          estProfit += unitProfit * item.quantity;
        }
      }
    }

    return {
      totalRevenue,
      totalUnits,
      estProfit,
      activeListings: sellerProducts.filter((p) => p.approvalStatus === 'approved').length,
    };
  }, [sellerOrders, sellerProducts, financials, firebaseUser?.uid]);

  if (!firebaseUser) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <Store className="w-10 h-10 text-[#0F2A4A] mx-auto" />
        <h1 className="font-display text-2xl font-bold text-[#0F2A4A]">Seller Corner</h1>
        <p className="text-sm text-slate-600">
          Anyone can register as a verified seller on NAVODAYA MART to list uniforms, academic books,
          stationery, or nutrition packs. Sign in to create your store.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('login')}
          className="px-6 py-3 rounded-xl bg-[#0F2A4A] text-white text-sm font-semibold"
        >
          Sign In / Register as Seller
        </button>
      </div>
    );
  }

  if (!isRegisteredSeller) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!regStoreName.trim()) return;
            setRegBusy(true);
            try {
              await upsertUserProfile({
                uid: firebaseUser.uid,
                displayName: profile?.displayName || firebaseUser.displayName || 'Seller',
                email: firebaseUser.email || '',
                phone: profile?.phone || '',
                role: 'seller',
                otpVerified: true,
                storeName: regStoreName.trim(),
                city: regCity.trim(),
                district: regDistrict.trim(),
              });
              onProfileRefresh();
            } finally {
              setRegBusy(false);
            }
          }}
          className="bg-white border border-slate-200 rounded-2xl p-8 space-y-5"
        >
          <p className="text-xs font-medium text-amber-800">Open Your Storefront</p>
          <h1 className="font-display text-2xl font-bold text-[#0F2A4A]">
            Register as a NAVODAYA MART Seller
          </h1>
          <p className="text-sm text-slate-600">
            Activate your Seller Dashboard to upload product images, set sizes, delivery charges,
            buying/selling prices, and track sales profit.
          </p>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">Store / Shop Name *</label>
            <input
              required
              value={regStoreName}
              onChange={(e) => setRegStoreName(e.target.value)}
              placeholder="e.g. Dakshin Dinajpur Stationery Mart"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">City</label>
              <input
                value={regCity}
                onChange={(e) => setRegCity(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">District</label>
              <input
                value={regDistrict}
                onChange={(e) => setRegDistrict(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={regBusy}
            className="w-full py-3 rounded-xl bg-[#0F2A4A] text-white text-sm font-semibold hover:bg-slate-800"
          >
            {regBusy ? 'Creating Seller Dashboard...' : 'Create My Seller Dashboard'}
          </button>
        </form>
      </div>
    );
  }

  const resetProductForm = () => {
    setEditingId(null);
    setName('');
    setCategory(categories[0]?.name || 'JNV School Uniforms');
    setDescription('');
    setImageUrl(IMG_UNIFORM);
    setSelectedSizes(['M', 'L']);
    setStock(25);
    setBuyingPrice(500);
    setSellingPrice(700);
    setDiscountType('percent');
    setDiscountValue(10);
    setDeliveryCharge(0);
    setDeliveryEstimate('2-3 Days');
    setIsAvailable(true);
    setKeywordsText('');
    setFormErr('');
  };

  const handleEditProduct = (p: Product) => {
    setEditingId(p.id);
    setName(p.name);
    setCategory(p.category);
    setDescription(p.description);
    setImageUrl(p.images[0] || IMG_UNIFORM);
    setSelectedSizes(p.sizes);
    setStock(p.stock);
    setBuyingPrice(financials[p.id]?.buyingPrice ?? Math.round(p.finalPrice * 0.7));
    setSellingPrice(p.sellingPrice);
    setDiscountType(p.discountType);
    setDiscountValue(p.discountValue);
    setDeliveryCharge(p.deliveryCharge);
    setDeliveryEstimate(p.deliveryEstimate);
    setIsAvailable(p.isAvailable);
    setKeywordsText((p.keywords || []).join(', '));
    setShowForm(true);
    setTab('products');
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 720, 0.75);
      setImageUrl(compressed);
    } catch (err: any) {
      setFormErr(err?.message || 'Could not process image');
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !description.trim()) {
      setFormErr('Product name and description are required.');
      return;
    }
    if (selectedSizes.length === 0) {
      setFormErr('Select at least one size or variant.');
      return;
    }
    setFormErr('');
    setFormMsg('');
    setSaving(true);
    try {
      const id = editingId || makeSafeId('prod');
      const sellerDisplayName =
        sellerStore?.storeName || profile?.displayName || firebaseUser.displayName || 'Seller';
      const keywords = keywordsText
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean)
        .slice(0, 12);

      await saveProductWithFinancials(
        {
          id,
          sellerId: firebaseUser.uid,
          sellerName: sellerDisplayName,
          name: name.trim(),
          description: description.trim(),
          category,
          images: [imageUrl || IMG_UNIFORM],
          sizes: selectedSizes.slice(0, 10),
          keywords,
          stock: Math.max(0, Number(stock)),
          sellingPrice: Math.max(1, Number(sellingPrice)),
          discountType,
          discountValue: Math.max(0, Number(discountValue)),
          finalPrice: livePricing.finalPrice,
          deliveryCharge: Math.max(0, Number(deliveryCharge)),
          deliveryEstimate: deliveryEstimate.trim() || '2-3 Days',
          approvalStatus: isOwner ? 'approved' : 'pending',
          isAvailable,
        },
        Math.max(0, Number(buyingPrice)),
        !editingId,
        isOwner
      );

      setFormMsg(
        editingId
          ? 'Product updated successfully.'
          : isOwner
            ? 'Product published directly to catalog.'
            : 'Product submitted for Owner approval.'
      );
      setShowForm(false);
      resetProductForm();
    } catch (err: any) {
      setFormErr(err?.message || 'Failed to save product.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-medium text-amber-800">
            Seller Corner · {sellerStore?.storeName || profile?.displayName}
          </p>
          <h1 className="font-display text-3xl font-bold text-[#0F2A4A]">Seller Dashboard</h1>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              resetProductForm();
              setShowForm(true);
              setTab('products');
            }}
            className="px-4 py-2.5 rounded-lg bg-[#0F2A4A] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-800"
          >
            <Plus className="w-4 h-4" />
            <span>Add Product</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('help-desk')}
            className="px-4 py-2.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
          >
            <MessageSquare className="w-4 h-4" />
            <span>Help Desk</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex gap-2 border-b border-slate-200 pb-3">
        {(
          [
            ['overview', 'Sales & Profit Overview'],
            ['products', `My Products (${sellerProducts.length})`],
            ['orders', `Customer Orders (${sellerOrders.length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
              tab === key ? 'bg-[#0F2A4A] text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {formMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
          {formMsg}
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Gross Sales Revenue</p>
          <p className="font-display text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {formatINR(sellerStats.totalRevenue)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Private Estimated Profit</p>
          <p className="font-display text-2xl font-bold text-emerald-700 tabular-nums mt-1">
            {formatINR(sellerStats.estProfit)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Units Ordered</p>
          <p className="font-display text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {sellerStats.totalUnits}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Approved Listings</p>
          <p className="font-display text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {sellerStats.activeListings} / {sellerProducts.length}
          </p>
        </div>
      </div>

      {tab === 'products' && (
        <div className="space-y-6">
          {showForm && (
            <form
              onSubmit={handleSaveProduct}
              className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <h2 className="font-display text-xl font-bold text-[#0F2A4A]">
                  {editingId ? 'Edit Product' : 'Add New Product'}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    resetProductForm();
                  }}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-900"
                >
                  Cancel
                </button>
              </div>

              {formErr && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                  {formErr}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Product Name *</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. JNV Boys Official Uniform Shirt"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Category *</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5 md:col-span-2">
                  <label className="text-xs font-semibold text-slate-700">Description *</label>
                  <textarea
                    required
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Fabric quality, academic edition, pack contents..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                  />
                </div>

                {/* Image Upload */}
                <div className="space-y-2 md:col-span-2">
                  <label className="text-xs font-semibold text-slate-700 block">
                    Product Image (Upload Photo or Provide URL)
                  </label>
                  <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
                    <div className="w-28 h-20 rounded-xl border border-slate-200 overflow-hidden bg-slate-100 shrink-0">
                      <img src={imageUrl} alt="Preview" className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 space-y-2 w-full">
                      <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                        <ImagePlus className="w-4 h-4" />
                        <span>Upload Product Image</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleImageUpload}
                          className="hidden"
                        />
                      </label>
                      <input
                        type="text"
                        value={imageUrl}
                        onChange={(e) => setImageUrl(e.target.value)}
                        placeholder="Or paste image URL"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono"
                      />
                    </div>
                  </div>
                </div>

                {/* Sizes */}
                <div className="space-y-2 md:col-span-2">
                  <label className="text-xs font-semibold text-slate-700 block">
                    Available Sizes / Variants *
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {PRESET_SIZES.map((sz) => {
                      const active = selectedSizes.includes(sz);
                      return (
                        <button
                          key={sz}
                          type="button"
                          onClick={() =>
                            setSelectedSizes((prev) =>
                              prev.includes(sz) ? prev.filter((x) => x !== sz) : [...prev, sz]
                            )
                          }
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                            active
                              ? 'bg-[#0F2A4A] text-white border-[#0F2A4A]'
                              : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          {sz}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex gap-2 pt-1 max-w-xs">
                    <input
                      type="text"
                      value={customSize}
                      onChange={(e) => setCustomSize(e.target.value)}
                      placeholder="Custom size e.g. 500g"
                      className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const v = customSize.trim();
                        if (v && !selectedSizes.includes(v)) {
                          setSelectedSizes((prev) => [...prev, v]);
                          setCustomSize('');
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                    >
                      Add Size
                    </button>
                  </div>
                </div>

                {/* Pricing & Profit Calculation */}
                <div className="md:col-span-2 bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-[#0F2A4A]" />
                    <h3 className="text-sm font-bold text-slate-900">
                      Pricing &amp; Automatic Profit Calculation (Buying Price stays private)
                    </h3>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700">Buying Price (₹) *</label>
                      <input
                        type="number"
                        min={0}
                        required
                        value={buyingPrice}
                        onChange={(e) => setBuyingPrice(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm tabular-nums"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700">Selling Price (₹) *</label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={sellingPrice}
                        onChange={(e) => setSellingPrice(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm tabular-nums"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700">Discount Type</label>
                      <select
                        value={discountType}
                        onChange={(e) => setDiscountType(e.target.value as DiscountType)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                      >
                        <option value="percent">Percentage (%)</option>
                        <option value="fixed">Fixed Amount (₹)</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700">Discount Value</label>
                      <input
                        type="number"
                        min={0}
                        value={discountValue}
                        onChange={(e) => setDiscountValue(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4 pt-2 border-t border-slate-200 text-xs tabular-nums">
                    <div>
                      <span className="text-slate-500 block">Discount Deduction</span>
                      <span className="font-bold text-amber-700 text-sm">
                        -{formatINR(livePricing.discountAmount)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Customer Final Price</span>
                      <span className="font-bold text-[#0F2A4A] text-base">
                        {formatINR(livePricing.finalPrice)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Estimated Profit / Unit</span>
                      <span
                        className={`font-bold text-base ${
                          liveProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {formatINR(liveProfit)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Available Stock *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={stock}
                    onChange={(e) => setStock(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm tabular-nums"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Delivery Charge (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={deliveryCharge}
                    onChange={(e) => setDeliveryCharge(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm tabular-nums"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Delivery Estimate</label>
                  <input
                    type="text"
                    value={deliveryEstimate}
                    onChange={(e) => setDeliveryEstimate(e.target.value)}
                    placeholder="e.g. 2-3 Days"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Search Keywords (comma separated)</label>
                  <input
                    type="text"
                    value={keywordsText}
                    onChange={(e) => setKeywordsText(e.target.value)}
                    placeholder="jnv, dress, school, cotton"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={isAvailable}
                    onChange={(e) => setIsAvailable(e.target.checked)}
                  />
                  <span>Product Available for Purchase</span>
                </label>

                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-3 rounded-xl bg-[#0F2A4A] text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingId ? 'Update Product' : 'Submit Product'}
                </button>
              </div>
            </form>
          )}

          {/* Inventory List */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-3.5 px-4 font-semibold">Product</th>
                    <th className="py-3.5 px-4 font-semibold">Sizes / Stock</th>
                    <th className="py-3.5 px-4 font-semibold">Buying Cost</th>
                    <th className="py-3.5 px-4 font-semibold">Final Price</th>
                    <th className="py-3.5 px-4 font-semibold">Est. Profit</th>
                    <th className="py-3.5 px-4 font-semibold">Status</th>
                    <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {sellerProducts.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-500">
                        No products listed yet. Click Add Product to upload your first item.
                      </td>
                    </tr>
                  ) : (
                    sellerProducts.map((p) => {
                      const fin = financials[p.id];
                      return (
                        <tr key={p.id} className="hover:bg-slate-50/70">
                          <td className="py-3.5 px-4">
                            <p className="font-semibold text-slate-900">{p.name}</p>
                            <p className="text-slate-500">{p.category}</p>
                          </td>
                          <td className="py-3.5 px-4">
                            <p>{p.sizes.join(', ')}</p>
                            <p className="text-slate-500">{p.stock} units</p>
                          </td>
                          <td className="py-3.5 px-4 font-medium text-slate-700">
                            {fin ? formatINR(fin.buyingPrice) : '—'}
                          </td>
                          <td className="py-3.5 px-4 font-bold text-slate-900">
                            {formatINR(p.finalPrice)}
                          </td>
                          <td className="py-3.5 px-4 font-semibold text-emerald-700">
                            {fin ? formatINR(fin.estimatedProfit) : '—'}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`font-semibold ${
                                p.approvalStatus === 'approved'
                                  ? 'text-emerald-700'
                                  : p.approvalStatus === 'rejected'
                                    ? 'text-rose-700'
                                    : 'text-amber-700'
                              }`}
                            >
                              {p.approvalStatus}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right space-x-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleEditProduct(p)}
                              className="p-1.5 text-slate-600 hover:text-[#0F2A4A]"
                              aria-label="Edit product"
                            >
                              <Edit3 className="w-4 h-4 inline" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteProductWithFinancials(p.id)}
                              className="p-1.5 text-slate-400 hover:text-rose-600"
                              aria-label="Delete product"
                            >
                              <Trash2 className="w-4 h-4 inline" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {(tab === 'orders' || tab === 'overview') && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Orders Requiring Fulfillment
            </h2>
            <span className="text-xs text-slate-500 tabular-nums">{sellerOrders.length} total</span>
          </div>

          {sellerOrders.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500">
              <Package className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              No customer orders received yet.
            </div>
          ) : (
            <div className="space-y-4">
              {sellerOrders.map((ord) => {
                const sellerItems = ord.items.filter((i) => i.sellerId === firebaseUser.uid);
                return (
                  <div
                    key={ord.id}
                    className="border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono font-semibold text-[#0F2A4A]">
                          {ord.orderNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-slate-800">{ord.orderStatus}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {ord.paymentMethod} ({ord.paymentStatus})
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-slate-900">
                        {sellerItems.map((i) => `${i.name} (${i.size} × ${i.quantity})`).join(', ')}
                      </p>
                      <p className="text-xs text-slate-500">
                        Ship to: {ord.customerName} ({ord.customerPhone}) — {ord.shippingAddress.houseStreet},{' '}
                        {ord.shippingAddress.cityDistrict} {ord.shippingAddress.pinCode}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {ord.orderStatus !== 'Delivered' && ord.orderStatus !== 'Cancelled' ? (
                        SELLER_ORDER_FLOW.map((st) => (
                          <button
                            key={st}
                            type="button"
                            disabled={ord.orderStatus === st}
                            onClick={() =>
                              updateOrderStatus(
                                ord,
                                st,
                                'seller',
                                `Updated to ${st} by seller.`
                              )
                            }
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border ${
                              ord.orderStatus === st
                                ? 'bg-[#0F2A4A] text-white border-[#0F2A4A]'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            {st}
                          </button>
                        ))
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="w-4 h-4" />
                          {ord.orderStatus}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
