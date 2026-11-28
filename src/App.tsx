import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  Address,
  CartItem,
  Category,
  Conversation,
  NotificationItem,
  Order,
  PageRoute,
  PlatformSettings,
  Product,
  SellerStore,
  UserProfile,
} from './types.ts';
import { auth, OWNER_EMAIL } from './lib/firebase.ts';
import {
  DEFAULT_PLATFORM_SETTINGS,
  SEED_CATEGORIES,
  SEED_PRODUCTS,
  SEED_SELLERS,
} from './data/seedCatalog.ts';
import {
  ensureOwnerSeedCatalog,
  fetchUserProfile,
  removeCartItem,
  subscribeApprovedProducts,
  subscribeConversations,
  subscribeCustomerOrders,
  subscribePlatformSettings,
  subscribePublicSellers,
  subscribeUserAddresses,
  subscribeUserCart,
  subscribeUserNotifications,
  subscribeUserWishlist,
  toggleWishlistProduct,
  upsertCartItem,
} from './lib/firestoreService.ts';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { Navbar } from './components/Navbar.tsx';
import { Footer } from './components/Footer.tsx';
import { StorefrontPages } from './pages/StorefrontPages.tsx';
import { AuthPage } from './pages/AuthPage.tsx';
import { CartCheckoutPages } from './pages/CartCheckoutPages.tsx';
import { UserDashboardPages } from './pages/UserDashboardPages.tsx';
import { SellerDashboardPage } from './pages/SellerDashboardPage.tsx';
import { OwnerDashboardPage } from './pages/OwnerDashboardPage.tsx';
import { HelpDeskPage } from './pages/HelpDeskPage.tsx';
import { InfoPages } from './pages/InfoPages.tsx';
import { applyDynamicSeo, pathToRoute, routeToPath } from './lib/seo.ts';

function MainApp() {
  const [page, setPage] = useState<PageRoute>(() => pathToRoute(window.location.pathname).page);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const [cloudProducts, setCloudProducts] = useState<Product[]>([]);
  const [cloudSellers, setCloudSellers] = useState<SellerStore[]>([]);
  const [categories] = useState<Category[]>(SEED_CATEGORIES);
  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_PLATFORM_SETTINGS);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [prefillTicket, setPrefillTicket] = useState<{
    sellerId: string;
    sellerName: string;
    subject: string;
    orderNumber?: string;
  } | null>(null);
  const [toast, setToast] = useState<string>('');

  const isOwner = Boolean(
    firebaseUser?.email === OWNER_EMAIL && firebaseUser?.emailVerified
  );

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 3200);
  };

  // Merge Firestore products with starter JNV catalog (Firestore overrides by id)
  const products = useMemo(() => {
    const byId = new Map<string, Product>();
    for (const sp of SEED_PRODUCTS) byId.set(sp.id, sp);
    for (const cp of cloudProducts) byId.set(cp.id, cp);
    return Array.from(byId.values());
  }, [cloudProducts]);

  const sellers = useMemo(() => {
    const byId = new Map<string, SellerStore>();
    for (const ss of SEED_SELLERS) byId.set(ss.sellerId, ss);
    for (const cs of cloudSellers) byId.set(cs.sellerId, cs);
    return Array.from(byId.values());
  }, [cloudSellers]);

  // Public catalog listeners
  useEffect(() => {
    const u1 = subscribeApprovedProducts(setCloudProducts);
    const u2 = subscribePublicSellers(setCloudSellers);
    const u3 = subscribePlatformSettings(setSettings);
    return () => {
      u1();
      u2();
      u3();
    };
  }, []);

  // Auth listener
  const reloadProfile = async (uid: string) => {
    try {
      const prof = await fetchUserProfile(uid);
      setProfile(prof);
    } catch {
      // ignore if not registered yet
    }
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setFirebaseUser(u);
      if (u) {
        await reloadProfile(u.uid);
        if (u.email === OWNER_EMAIL && u.emailVerified) {
          ensureOwnerSeedCatalog(u.email);
        }
      } else {
        setProfile(null);
        setCart([]);
        setWishlistIds([]);
        setAddresses([]);
        setOrders([]);
        setNotifications([]);
        setConversations([]);
      }
    });
    return () => unsub();
  }, []);

  // User-scoped real-time listeners
  useEffect(() => {
    if (!firebaseUser) return;
    const uCart = subscribeUserCart(firebaseUser.uid, setCart);
    const uWish = subscribeUserWishlist(firebaseUser.uid, setWishlistIds);
    const uAddr = subscribeUserAddresses(firebaseUser.uid, setAddresses);
    const uOrders = subscribeCustomerOrders(firebaseUser.uid, setOrders);
    const uNotif = subscribeUserNotifications(firebaseUser.uid, isOwner, setNotifications);
    const convRole = isOwner ? 'owner' : profile?.role === 'seller' ? 'seller' : 'customer';
    const uConv = subscribeConversations(firebaseUser.uid, convRole, setConversations);
    return () => {
      uCart();
      uWish();
      uAddr();
      uOrders();
      uNotif();
      uConv();
    };
  }, [firebaseUser?.uid, profile?.role, isOwner]);

  // Resolve direct /product/<id> URLs and browser back/forward navigation
  useEffect(() => {
    const parsed = pathToRoute(window.location.pathname);
    if (parsed.page === 'product-detail' && parsed.productId) {
      const match = products.find((p) => p.id === parsed.productId);
      if (match) setSelectedProduct(match);
    }
  }, [products]);

  useEffect(() => {
    const onPopState = () => {
      const parsed = pathToRoute(window.location.pathname);
      setPage(parsed.page);
      if (parsed.page === 'product-detail' && parsed.productId) {
        const match = products.find((p) => p.id === parsed.productId);
        if (match) setSelectedProduct(match);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [products]);

  // Apply dynamic SEO title, meta tags, canonical URL, and Schema.org JSON-LD
  useEffect(() => {
    applyDynamicSeo({
      page,
      selectedProduct,
      products,
      searchQuery,
    });
  }, [page, selectedProduct, products, searchQuery]);

  const navigate = (next: PageRoute, productForPath?: Product | null) => {
    setPage(next);
    const targetPath = routeToPath(next, (productForPath ?? selectedProduct)?.id);
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddToCart = async (product: Product, size: string, qty: number) => {
    if (!firebaseUser) {
      showToast('Please sign in to add items to your cart.');
      navigate('login');
      return;
    }
    const safeSize = size || product.sizes[0] || 'Standard';
    const cartItemId = `${product.id}_${safeSize}`.replace(/[^a-zA-Z0-9_-]/g, '_');
    const existing = cart.find((c) => c.id === cartItemId);
    const nextQty = Math.min(product.stock, (existing?.quantity || 0) + qty);
    if (nextQty <= 0) {
      showToast('This item is currently out of stock.');
      return;
    }

    await upsertCartItem(firebaseUser.uid, {
      id: cartItemId,
      productId: product.id,
      name: product.name,
      image: product.images?.[0] || '',
      size: safeSize,
      sellerId: product.sellerId,
      sellerName: product.sellerName,
      sellingPrice: product.sellingPrice,
      finalPrice: product.finalPrice,
      discountAmount: Math.max(0, product.sellingPrice - product.finalPrice),
      deliveryCharge: product.deliveryCharge,
      quantity: nextQty,
    });
    showToast(`Added ${product.name} (${safeSize}) to cart.`);
  };

  const handleBuyNow = async (product: Product, size: string, qty: number) => {
    await handleAddToCart(product, size, qty);
    if (firebaseUser) navigate('checkout');
  };

  const handleToggleWishlist = async (productId: string) => {
    if (!firebaseUser) {
      showToast('Sign in to save items to your wishlist.');
      navigate('login');
      return;
    }
    const exists = wishlistIds.includes(productId);
    await toggleWishlistProduct(firebaseUser.uid, productId, exists);
    showToast(exists ? 'Removed from wishlist.' : 'Saved to wishlist.');
  };

  const handleContactSeller = (
    sellerId: string,
    sellerName: string,
    subject: string,
    orderNumber?: string
  ) => {
    setPrefillTicket({ sellerId, sellerName, subject, orderNumber });
    navigate('help-desk');
  };

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);
  const unreadNotifCount = notifications.filter((n) => !n.isRead).length;
  const unreadHelpCount = conversations.filter((c) => {
    if (isOwner) return c.unreadByOwner;
    if (profile?.role === 'seller') return c.unreadBySeller;
    return c.unreadByCustomer;
  }).length;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar
        currentPage={page}
        onNavigate={navigate}
        cartCount={cartCount}
        unreadHelpCount={unreadHelpCount}
        unreadNotifCount={unreadNotifCount}
        isSignedIn={Boolean(firebaseUser)}
        isOwner={isOwner}
        userName={profile?.displayName || firebaseUser?.displayName || undefined}
      />

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#0F2A4A] text-white px-4 py-3 rounded-xl shadow-lg text-xs font-medium max-w-sm">
          {toast}
        </div>
      )}

      <main className="flex-1">
        {(page === 'home' ||
          page === 'products' ||
          page === 'categories' ||
          page === 'search' ||
          page === 'product-detail') && (
          <StorefrontPages
            page={page}
            products={products}
            categories={categories}
            sellers={sellers}
            selectedProduct={selectedProduct}
            searchQuery={searchQuery}
            selectedCategory={selectedCategory}
            wishlistIds={wishlistIds}
            onSearchChange={setSearchQuery}
            onCategoryChange={setSelectedCategory}
            onNavigate={navigate}
            onSelectProduct={(p) => {
              setSelectedProduct(p);
              navigate('product-detail', p);
            }}
            onAddToCart={handleAddToCart}
            onBuyNow={handleBuyNow}
            onToggleWishlist={handleToggleWishlist}
            onContactSeller={handleContactSeller}
          />
        )}

        {page === 'login' && (
          <AuthPage
            firebaseUser={firebaseUser}
            profile={profile}
            onProfileSaved={() => firebaseUser && reloadProfile(firebaseUser.uid)}
            onNavigate={navigate}
          />
        )}

        {(page === 'cart' || page === 'checkout') && (
          <CartCheckoutPages
            page={page}
            firebaseUser={firebaseUser}
            profile={profile}
            cart={cart}
            products={products}
            addresses={addresses}
            settings={settings}
            onUpdateQty={(item, nextQty) =>
              firebaseUser && upsertCartItem(firebaseUser.uid, { ...item, quantity: nextQty })
            }
            onRemoveItem={(id) => firebaseUser && removeCartItem(firebaseUser.uid, id)}
            onNavigate={navigate}
            onOrderCreated={(orderId) => {
              setSelectedOrderId(orderId);
              navigate('order-tracking');
            }}
          />
        )}

        {(page === 'user-dashboard' ||
          page === 'orders' ||
          page === 'order-tracking' ||
          page === 'wishlist') && (
          <UserDashboardPages
            page={page}
            firebaseUser={firebaseUser}
            profile={profile}
            orders={orders}
            addresses={addresses}
            notifications={notifications}
            wishlistIds={wishlistIds}
            products={products}
            selectedOrderId={selectedOrderId}
            onSelectOrder={setSelectedOrderId}
            onNavigate={navigate}
            onSelectProduct={(p) => {
              setSelectedProduct(p);
              navigate('product-detail', p);
            }}
            onAddToCart={handleAddToCart}
            onToggleWishlist={handleToggleWishlist}
            onContactSeller={handleContactSeller}
          />
        )}

        {page === 'seller-dashboard' && (
          <SellerDashboardPage
            firebaseUser={firebaseUser}
            profile={profile}
            categories={categories}
            sellers={sellers}
            isOwner={isOwner}
            onNavigate={navigate}
            onProfileRefresh={() => firebaseUser && reloadProfile(firebaseUser.uid)}
          />
        )}

        {page === 'owner-dashboard' && (
          <OwnerDashboardPage
            firebaseUser={firebaseUser}
            isOwner={isOwner}
            settings={settings}
            onNavigate={navigate}
          />
        )}

        {page === 'help-desk' && (
          <HelpDeskPage
            firebaseUser={firebaseUser}
            profile={profile}
            isOwner={isOwner}
            conversations={conversations}
            sellers={sellers}
            prefillTicket={prefillTicket}
            onClearPrefill={() => setPrefillTicket(null)}
            onNavigate={navigate}
          />
        )}

        {(page === 'about' || page === 'contact' || page === 'privacy' || page === 'terms') && (
          <InfoPages page={page} onNavigate={navigate} />
        )}
      </main>

      <Footer onNavigate={navigate} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
