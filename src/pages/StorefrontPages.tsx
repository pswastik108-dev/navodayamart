import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Heart,
  MessageSquare,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Store,
  Truck,
} from 'lucide-react';
import { Category, PageRoute, Product, SellerStore } from '../types.ts';
import { ProductCard } from '../components/ProductCard.tsx';
import { formatINR } from '../lib/pricing.ts';
import {
  IMG_BOOKS,
  IMG_HERO,
  IMG_NUTRITION,
  IMG_STATIONERY,
  IMG_TSHIRTS,
  IMG_UNIFORM,
} from '../data/seedCatalog.ts';

interface StorefrontProps {
  page: PageRoute;
  products: Product[];
  categories: Category[];
  sellers: SellerStore[];
  selectedProduct: Product | null;
  searchQuery: string;
  selectedCategory: string;
  wishlistIds: string[];
  onSearchChange: (q: string) => void;
  onCategoryChange: (cat: string) => void;
  onNavigate: (page: PageRoute) => void;
  onSelectProduct: (p: Product) => void;
  onAddToCart: (p: Product, size: string, qty: number) => void;
  onBuyNow: (p: Product, size: string, qty: number) => void;
  onToggleWishlist: (productId: string) => void;
  onContactSeller: (sellerId: string, sellerName: string, subject: string) => void;
}

const CATEGORY_IMAGES: Record<string, string> = {
  'JNV School Uniforms': IMG_UNIFORM,
  'House T-Shirts': IMG_TSHIRTS,
  'Academic Books': IMG_BOOKS,
  'Stationery & Geometry': IMG_STATIONERY,
  'Dry Fruits & Juices': IMG_NUTRITION,
};

export const StorefrontPages: React.FC<StorefrontProps> = ({
  page,
  products,
  categories,
  sellers,
  selectedProduct,
  searchQuery,
  selectedCategory,
  wishlistIds,
  onSearchChange,
  onCategoryChange,
  onNavigate,
  onSelectProduct,
  onAddToCart,
  onBuyNow,
  onToggleWishlist,
  onContactSeller,
}) => {
  const [minPrice, setMinPrice] = useState<string>('');
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [minDiscount, setMinDiscount] = useState<number>(0);
  const [inStockOnly, setInStockOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<'newest' | 'price-asc' | 'price-desc' | 'discount'>('newest');
  const [selectedSellerFilter, setSelectedSellerFilter] = useState<string>('all');

  // PDP state
  const [pdpSize, setPdpSize] = useState<string>('');
  const [pdpQty, setPdpQty] = useState<number>(1);
  const [pdpImageIdx, setPdpImageIdx] = useState<number>(0);

  const approvedProducts = useMemo(
    () => products.filter((p) => p.approvalStatus === 'approved'),
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const minP = minPrice ? Number(minPrice) : 0;
    const maxP = maxPrice ? Number(maxPrice) : Infinity;

    const list = approvedProducts.filter((p) => {
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (selectedSellerFilter !== 'all' && p.sellerId !== selectedSellerFilter) return false;
      if (inStockOnly && (!p.isAvailable || p.stock <= 0)) return false;
      if (p.finalPrice < minP || p.finalPrice > maxP) return false;

      const discPct =
        p.sellingPrice > 0 ? Math.round(((p.sellingPrice - p.finalPrice) / p.sellingPrice) * 100) : 0;
      if (minDiscount > 0 && discPct < minDiscount) return false;

      if (q) {
        const haystack = [
          p.name,
          p.category,
          p.sellerName,
          p.description,
          ...(p.keywords || []),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'price-asc') sorted.sort((a, b) => a.finalPrice - b.finalPrice);
    else if (sortBy === 'price-desc') sorted.sort((a, b) => b.finalPrice - a.finalPrice);
    else if (sortBy === 'discount') {
      sorted.sort((a, b) => {
        const da = (a.sellingPrice - a.finalPrice) / Math.max(1, a.sellingPrice);
        const db = (b.sellingPrice - b.finalPrice) / Math.max(1, b.sellingPrice);
        return db - da;
      });
    }
    return sorted;
  }, [
    approvedProducts,
    searchQuery,
    selectedCategory,
    selectedSellerFilter,
    inStockOnly,
    minPrice,
    maxPrice,
    minDiscount,
    sortBy,
  ]);

  const handleHeroSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onNavigate('search');
  };

  // =========================================================================
  // HOME PAGE
  // =========================================================================
  if (page === 'home') {
    const featured = approvedProducts.slice(0, 6);

    return (
      <div className="space-y-16">
        {/* Section 1: Storefront Hero */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 flex flex-col justify-between gap-8">
              <div className="space-y-5">
                <p className="text-xs font-medium tracking-wide text-amber-800">
                  Jawahar Navodaya Vidyalaya, Dakshin Dinajpur · Campus Marketplace
                </p>
                <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#0F2A4A] leading-[1.1]">
                  Official school uniforms, academic books &amp; study essentials.
                </h1>
                <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                  Browse verified campus sellers for JNV boys and girls dresses, house t-shirts,
                  NCERT textbook sets, geometry instruments, and hostel nutrition—with transparent
                  INR pricing and live order tracking.
                </p>

                <form onSubmit={handleHeroSearchSubmit} className="pt-2">
                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => onSearchChange(e.target.value)}
                        placeholder="Search JNV uniform, NCERT books, geometry box, almonds..."
                        className="w-full pl-10 pr-4 py-3 rounded-lg border border-slate-300 bg-slate-50 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0F2A4A] focus:bg-white"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-6 py-3 rounded-lg bg-[#0F2A4A] text-white text-sm font-medium hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
                    >
                      Search Catalog
                    </button>
                  </div>
                </form>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    onCategoryChange('All');
                    onNavigate('products');
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-600 text-white text-sm font-medium hover:bg-amber-700 transition-colors min-h-[42px]"
                >
                  <span>Browse Visitor Corner</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('categories')}
                  className="px-5 py-2.5 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors min-h-[42px]"
                >
                  Explore Categories
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('seller-dashboard')}
                  className="text-sm font-medium text-[#0F2A4A] hover:underline px-2 py-2"
                >
                  Become a Seller
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 min-h-[320px]">
              <img
                src={IMG_HERO}
                alt="NAVODAYA MART official JNV school uniforms, textbooks, and geometry instruments"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          {/* 4-Column Campus Category Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
            {categories.slice(0, 4).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  onCategoryChange(cat.name);
                  onNavigate('products');
                }}
                className="text-left bg-white border border-slate-200 rounded-xl p-4 hover:border-[#0F2A4A] transition-colors flex flex-col justify-between gap-2"
              >
                <span className="font-display text-sm font-semibold text-slate-900">{cat.name}</span>
                <span className="text-xs text-slate-500 line-clamp-2">{cat.description}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Section 2: Featured Campus Collection */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <p className="text-xs font-medium text-slate-500">Curated Campus Essentials</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                Featured Products
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                onCategoryChange('All');
                onNavigate('products');
              }}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F2A4A] hover:underline"
            >
              <span>View all {approvedProducts.length} items</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {featured.map((prod) => (
              <ProductCard
                key={prod.id}
                product={prod}
                isWishlisted={wishlistIds.includes(prod.id)}
                onSelect={(p) => {
                  setPdpSize(p.sizes[0] || 'Standard');
                  setPdpQty(1);
                  setPdpImageIdx(0);
                  onSelectProduct(p);
                }}
                onQuickAdd={(p) => onAddToCart(p, p.sizes[0] || 'Standard', 1)}
                onToggleWishlist={onToggleWishlist}
              />
            ))}
          </div>
        </section>

        {/* Section 3: Verified Sellers & Campus Trust */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <p className="text-xs font-medium text-amber-800">Multi-Vendor Campus Network</p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                  Trusted Campus Sellers &amp; Transparent Ordering
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Every product on NAVODAYA MART is listed by registered campus and local Dakshin
                  Dinajpur vendors and reviewed by the platform owner before appearing in the catalog.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('help-desk')}
                className="px-4 py-2.5 rounded-lg border border-slate-300 text-sm font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                Open Help Desk
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {sellers.slice(0, 3).map((s) => (
                <div
                  key={s.sellerId}
                  className="border border-slate-200 rounded-xl p-5 bg-slate-50/70 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-500">
                        {s.city || 'Balurghat'} · {s.district || 'Dakshin Dinajpur'}
                      </span>
                      {s.isVerified && (
                        <span className="text-xs font-medium text-emerald-700 inline-flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" />
                          Verified
                        </span>
                      )}
                    </div>
                    <h3 className="font-display text-base font-semibold text-slate-900">
                      {s.storeName}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{s.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSellerFilter(s.sellerId);
                      onCategoryChange('All');
                      onNavigate('products');
                    }}
                    className="text-xs font-semibold text-[#0F2A4A] hover:underline text-left"
                  >
                    Browse seller products →
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Section 4: Campus Shopping Guide & FAQ (Aligned with FAQPage Schema) */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="border-t border-slate-200 pt-10 space-y-6">
            <div className="space-y-1">
              <p className="text-xs font-medium text-slate-500">Frequently Asked Questions</p>
              <h2 className="font-display text-2xl font-bold text-slate-900">
                JNV Campus Ordering, Uniforms &amp; Payment Guide
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
                <h3 className="font-display text-base font-semibold text-slate-900">
                  What items are available on NAVODAYA MART?
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Shop JNV boys and girls school dresses, navy winter blazers, Aravali, Nilgiri,
                  Shivalik, and Udaigiri house t-shirts, Class 10 &amp; 12 NCERT academic books,
                  practical notebooks, geometry boxes, pens, colour pencils, almonds, cashews,
                  golden raisins, and fruit juices.
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
                <h3 className="font-display text-base font-semibold text-slate-900">
                  How do Online UPI and Cash on Delivery work?
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Checkout supports Cash on Delivery (COD) and direct UPI payment to 7001830925@fam
                  with a scannable QR code. Enter your 12-digit UTR reference so the owner can
                  verify and confirm payment before dispatch.
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
                <h3 className="font-display text-base font-semibold text-slate-900">
                  How can local sellers join NAVODAYA MART?
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Open Seller Corner to register your storefront, upload product images, specify
                  sizes, stock, delivery rates, and discounts, and manage live order fulfillment and
                  Help Desk messages.
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  }

  // =========================================================================
  // CATEGORIES PAGE
  // =========================================================================
  if (page === 'categories') {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div className="space-y-2 border-b border-slate-200 pb-6">
          <p className="text-xs font-medium text-slate-500">Directory</p>
          <h1 className="font-display text-3xl font-bold text-slate-900">Shop by Category</h1>
          <p className="text-sm text-slate-600">
            Select a category to browse JNV school uniforms, house t-shirts, textbooks, stationery,
            and nutrition packs.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {categories.map((cat) => {
            const count = approvedProducts.filter((p) => p.category === cat.name).length;
            const img = CATEGORY_IMAGES[cat.name] || IMG_HERO;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  onCategoryChange(cat.name);
                  onNavigate('products');
                }}
                className="text-left bg-white border border-slate-200 rounded-xl overflow-hidden hover:-translate-y-0.5 hover:shadow-md transition-all flex flex-col"
              >
                <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                  <img
                    src={img}
                    alt={cat.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-lg font-semibold text-slate-900">{cat.name}</h2>
                    <span className="text-xs font-mono text-slate-500 tabular-nums">{count} items</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{cat.description}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // =========================================================================
  // PRODUCT DETAIL PAGE (PDP)
  // =========================================================================
  if (page === 'product-detail' && selectedProduct) {
    const activeSize = pdpSize && selectedProduct.sizes.includes(pdpSize)
      ? pdpSize
      : selectedProduct.sizes[0] || 'Standard';
    const images = selectedProduct.images?.length ? selectedProduct.images : [IMG_HERO];
    const activeImg = images[pdpImageIdx] || images[0];
    const isWishlisted = wishlistIds.includes(selectedProduct.id);
    const outOfStock = !selectedProduct.isAvailable || selectedProduct.stock <= 0;
    const discountPct =
      selectedProduct.sellingPrice > 0
        ? Math.round(
            ((selectedProduct.sellingPrice - selectedProduct.finalPrice) /
              selectedProduct.sellingPrice) *
              100
          )
        : 0;

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
        <button
          type="button"
          onClick={() => onNavigate('products')}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Catalog</span>
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left Sticky Image Gallery */}
          <div className="lg:col-span-6 space-y-4 lg:sticky lg:top-24">
            <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-slate-200 bg-white">
              <img
                src={activeImg}
                alt={selectedProduct.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            {images.length > 1 && (
              <div className="flex gap-3 overflow-x-auto pb-1">
                {images.map((img, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setPdpImageIdx(i)}
                    className={`w-20 h-16 rounded-lg overflow-hidden border-2 shrink-0 ${
                      i === pdpImageIdx ? 'border-[#0F2A4A]' : 'border-slate-200'
                    }`}
                  >
                    <img src={img} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Contiguous Purchase Module */}
          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="space-y-2 border-b border-slate-100 pb-5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-medium text-[#0F2A4A]">{selectedProduct.category}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <Store className="w-3.5 h-3.5" />
                  {selectedProduct.sellerName}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-slate-400">ID: {selectedProduct.id}</span>
              </div>

              <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                {selectedProduct.name}
              </h1>

              <div className="flex items-baseline gap-3 pt-2 tabular-nums">
                <span className="text-3xl font-bold text-slate-900">
                  {formatINR(selectedProduct.finalPrice)}
                </span>
                {selectedProduct.finalPrice < selectedProduct.sellingPrice && (
                  <>
                    <span className="text-base text-slate-400 line-through">
                      {formatINR(selectedProduct.sellingPrice)}
                    </span>
                    <span className="text-sm font-semibold text-amber-700">
                      Save {formatINR(selectedProduct.sellingPrice - selectedProduct.finalPrice)} ({discountPct}% off)
                    </span>
                  </>
                )}
              </div>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed">{selectedProduct.description}</p>

            {/* Size / Variant Selector */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800">Select Size / Variant</span>
                <span className="text-slate-500 tabular-nums">
                  {outOfStock ? 'Currently out of stock' : `${selectedProduct.stock} units available`}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {selectedProduct.sizes.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setPdpSize(sz)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors min-h-[40px] ${
                      activeSize === sz
                        ? 'bg-[#0F2A4A] text-white border-[#0F2A4A]'
                        : 'bg-white text-slate-700 border-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>

            {/* Quantity & Delivery Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-800 block">Quantity</span>
                <div className="inline-flex items-center border border-slate-300 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setPdpQty((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="p-2.5 text-slate-700 hover:bg-slate-50 min-h-[40px] min-w-[40px] flex items-center justify-center"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-4 text-sm font-semibold tabular-nums">{pdpQty}</span>
                  <button
                    type="button"
                    onClick={() => setPdpQty((q) => Math.min(selectedProduct.stock || 1, q + 1))}
                    aria-label="Increase quantity"
                    className="p-2.5 text-slate-700 hover:bg-slate-50 min-h-[40px] min-w-[40px] flex items-center justify-center"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                  <Truck className="w-3.5 h-3.5 text-[#0F2A4A]" />
                  <span>{selectedProduct.deliveryEstimate}</span>
                </div>
                <p className="text-xs text-slate-600 tabular-nums">
                  {selectedProduct.deliveryCharge === 0
                    ? 'Free delivery on this item'
                    : `Delivery fee: ${formatINR(selectedProduct.deliveryCharge)}`}
                </p>
              </div>
            </div>

            {/* Primary Buy Actions */}
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                disabled={outOfStock}
                onClick={() => onAddToCart(selectedProduct, activeSize, pdpQty)}
                className="flex-1 px-5 py-3 rounded-lg bg-[#0F2A4A] text-white text-sm font-medium hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-500 transition-colors flex items-center justify-center gap-2 min-h-[44px]"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>{outOfStock ? 'Out of Stock' : 'Add to Cart'}</span>
              </button>
              <button
                type="button"
                disabled={outOfStock}
                onClick={() => onBuyNow(selectedProduct, activeSize, pdpQty)}
                className="flex-1 px-5 py-3 rounded-lg bg-amber-600 text-white text-sm font-medium hover:bg-amber-700 disabled:bg-slate-200 disabled:text-slate-500 transition-colors min-h-[44px]"
              >
                Buy Now
              </button>
              <button
                type="button"
                onClick={() => onToggleWishlist(selectedProduct.id)}
                aria-label="Toggle wishlist"
                className="px-4 py-3 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 flex items-center justify-center min-h-[44px]"
              >
                <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-rose-600 text-rose-600' : ''}`} />
              </button>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
              <p className="text-xs text-slate-500">Questions about sizing, bulk school orders, or delivery?</p>
              <button
                type="button"
                onClick={() =>
                  onContactSeller(
                    selectedProduct.sellerId,
                    selectedProduct.sellerName,
                    `Inquiry: ${selectedProduct.name}`
                  )
                }
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F2A4A] hover:underline whitespace-nowrap shrink-0"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Message Seller</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // ALL PRODUCTS / VISITOR CORNER / SEARCH RESULTS
  // =========================================================================
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-amber-800">
            Visitor Corner · Browse freely, sign in to checkout
          </p>
          <h1 className="font-display text-3xl font-bold text-slate-900">
            {page === 'search' && searchQuery
              ? `Search results for "${searchQuery}"`
              : selectedCategory === 'All'
                ? 'All Campus Products'
                : selectedCategory}
          </h1>
        </div>

        <div className="w-full lg:w-96 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search by product, category, seller, keyword..."
            className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-[#0F2A4A]"
          />
        </div>
      </div>

      {/* Category Segmented Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {['All', ...categories.map((c) => c.name)].map((catName) => (
          <button
            key={catName}
            type="button"
            onClick={() => onCategoryChange(catName)}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors min-h-[40px] ${
              selectedCategory === catName
                ? 'bg-[#0F2A4A] text-white border-[#0F2A4A]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {catName}
          </button>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-600 flex items-center gap-1">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Price Range (₹)
          </label>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={0}
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              placeholder="Min"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs tabular-nums"
            />
            <span className="text-slate-400">-</span>
            <input
              type="number"
              min={0}
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="Max"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs tabular-nums"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-600 block">Discount</label>
          <select
            value={minDiscount}
            onChange={(e) => setMinDiscount(Number(e.target.value))}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white min-h-[38px]"
          >
            <option value={0}>All Discounts</option>
            <option value={5}>5% or more</option>
            <option value={10}>10% or more</option>
            <option value={15}>15% or more</option>
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-600 block">Seller</label>
          <select
            value={selectedSellerFilter}
            onChange={(e) => setSelectedSellerFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white min-h-[38px]"
          >
            <option value="all">All Verified Sellers</option>
            {sellers.map((s) => (
              <option key={s.sellerId} value={s.sellerId}>
                {s.storeName}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-600 block">Sort By</label>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white min-h-[38px]"
          >
            <option value="newest">New Arrivals</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="discount">Highest Discount</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
              className="rounded border-slate-300 text-[#0F2A4A]"
            />
            <span>In Stock Only</span>
          </label>
          <button
            type="button"
            onClick={() => {
              onSearchChange('');
              onCategoryChange('All');
              setMinPrice('');
              setMaxPrice('');
              setMinDiscount(0);
              setInStockOnly(false);
              setSelectedSellerFilter('all');
              setSortBy('newest');
            }}
            className="text-xs font-medium text-[#0F2A4A] hover:underline"
          >
            Reset
          </button>
        </div>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span className="tabular-nums">Showing {filteredProducts.length} products</span>
      </div>

      {filteredProducts.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
          <p className="font-display text-lg font-semibold text-slate-900">No matching products found</p>
          <p className="text-sm text-slate-500">
            Try clearing your search keywords or broadening the price and category filters.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProducts.map((prod) => (
            <ProductCard
              key={prod.id}
              product={prod}
              isWishlisted={wishlistIds.includes(prod.id)}
              onSelect={(p) => {
                setPdpSize(p.sizes[0] || 'Standard');
                setPdpQty(1);
                setPdpImageIdx(0);
                onSelectProduct(p);
              }}
              onQuickAdd={(p) => onAddToCart(p, p.sizes[0] || 'Standard', 1)}
              onToggleWishlist={onToggleWishlist}
            />
          ))}
        </div>
      )}
    </div>
  );
};
