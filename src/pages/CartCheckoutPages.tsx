import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  MapPin,
  Minus,
  Plus,
  QrCode,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
} from 'lucide-react';
import {
  Address,
  CartItem,
  Order,
  PageRoute,
  PaymentMethod,
  PlatformSettings,
  Product,
  UserProfile,
} from '../types.ts';
import { computeCheckoutTotals, formatINR } from '../lib/pricing.ts';
import {
  createOrderTransaction,
  makeSafeId,
  saveAddress,
} from '../lib/firestoreService.ts';

interface CartCheckoutProps {
  page: 'cart' | 'checkout';
  firebaseUser: User | null;
  profile: UserProfile | null;
  cart: CartItem[];
  products: Product[];
  addresses: Address[];
  settings: PlatformSettings;
  onUpdateQty: (item: CartItem, nextQty: number) => void;
  onRemoveItem: (cartItemId: string) => void;
  onNavigate: (page: PageRoute) => void;
  onOrderCreated: (orderId: string) => void;
}

export const CartCheckoutPages: React.FC<CartCheckoutProps> = ({
  page,
  firebaseUser,
  profile,
  cart,
  products,
  addresses,
  settings,
  onUpdateQty,
  onRemoveItem,
  onNavigate,
  onOrderCreated,
}) => {
  const summary = computeCheckoutTotals(cart, settings);

  const [selectedAddressId, setSelectedAddressId] = useState<string>('new');
  const [fullName, setFullName] = useState(profile?.displayName || firebaseUser?.displayName || '');
  const [mobile, setMobile] = useState(profile?.phone || '');
  const [email, setEmail] = useState(firebaseUser?.email || '');
  const [houseStreet, setHouseStreet] = useState('');
  const [areaPostOffice, setAreaPostOffice] = useState('');
  const [cityDistrict, setCityDistrict] = useState('Dakshin Dinajpur');
  const [stateName, setStateName] = useState('West Bengal');
  const [pinCode, setPinCode] = useState('');
  const [landmark, setLandmark] = useState('');
  const [instructions, setInstructions] = useState('');
  const [saveNewAddress, setSaveNewAddress] = useState(true);

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [utrReference, setUtrReference] = useState('');
  const [upiQrData, setUpiQrData] = useState<{
    qrDataUrl: string;
    upiUri: string;
    upiId: string;
  } | null>(null);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [razorpayReady, setRazorpayReady] = useState(false);

  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState('');
  const [placedOrderNumber, setPlacedOrderNumber] = useState<string | null>(null);
  const [placedOrderId, setPlacedOrderId] = useState<string | null>(null);

  useEffect(() => {
    if (addresses.length > 0 && selectedAddressId === 'new') {
      const def = addresses.find((a) => a.isDefault) || addresses[0];
      setSelectedAddressId(def.id);
      setFullName(def.fullName);
      setMobile(def.mobile);
      setEmail(def.email);
      setHouseStreet(def.houseStreet);
      setAreaPostOffice(def.areaPostOffice);
      setCityDistrict(def.cityDistrict);
      setStateName(def.state);
      setPinCode(def.pinCode);
      setLandmark(def.landmark || '');
      setInstructions(def.instructions || '');
    }
  }, [addresses]);

  useEffect(() => {
    if (page === 'checkout' && summary.totalPayable > 0) {
      const upiId = settings.upiId || '7001830925@fam';
      const ref = `NM${Date.now().toString().slice(-6)}`;
      fetch(
        `/api/payments/upi-qr?amount=${encodeURIComponent(summary.totalPayable)}&ref=${encodeURIComponent(ref)}&upiId=${encodeURIComponent(upiId)}`
      )
        .then((r) => r.json())
        .then((d) => {
          if (d.qrDataUrl) setUpiQrData(d);
        })
        .catch(() => {});

      fetch('/api/capabilities')
        .then((r) => r.json())
        .then((d) => setRazorpayReady(Boolean(d.razorpayReady)))
        .catch(() => {});
    }
  }, [page, summary.totalPayable, settings.upiId]);

  const handleSelectAddress = (addrId: string) => {
    setSelectedAddressId(addrId);
    if (addrId === 'new') {
      setFullName(profile?.displayName || firebaseUser?.displayName || '');
      setMobile(profile?.phone || '');
      setEmail(firebaseUser?.email || '');
      setHouseStreet('');
      setAreaPostOffice('');
      setCityDistrict('Dakshin Dinajpur');
      setStateName('West Bengal');
      setPinCode('');
      setLandmark('');
      setInstructions('');
      return;
    }
    const found = addresses.find((a) => a.id === addrId);
    if (found) {
      setFullName(found.fullName);
      setMobile(found.mobile);
      setEmail(found.email);
      setHouseStreet(found.houseStreet);
      setAreaPostOffice(found.areaPostOffice);
      setCityDistrict(found.cityDistrict);
      setStateName(found.state);
      setPinCode(found.pinCode);
      setLandmark(found.landmark || '');
      setInstructions(found.instructions || '');
    }
  };

  const handleCopyUpi = async () => {
    const upi = settings.upiId || '7001830925@fam';
    await navigator.clipboard.writeText(upi);
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 2000);
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      onNavigate('login');
      return;
    }
    if (cart.length === 0) {
      setError('Your shopping cart is empty.');
      return;
    }
    if (!fullName.trim() || !mobile.trim() || !email.trim() || !houseStreet.trim() || !areaPostOffice.trim() || !cityDistrict.trim() || !stateName.trim() || !pinCode.trim()) {
      setError('Please complete all required delivery address fields.');
      return;
    }
    if (paymentMethod === 'UPI' && utrReference.trim().length < 8) {
      setError('Please enter a valid UPI Transaction / UTR Reference ID (minimum 8 characters) after completing payment.');
      return;
    }

    // Stock check against live products
    for (const item of cart) {
      const liveProd = products.find((p) => p.id === item.productId);
      if (liveProd && liveProd.stock < item.quantity) {
        setError(`Only ${liveProd.stock} unit(s) available for ${item.name}. Please adjust quantity.`);
        return;
      }
    }

    setError('');
    setPlacing(true);

    try {
      const orderId = makeSafeId('ord');
      const paymentId = makeSafeId('pay');
      const nowDate = new Date();
      const yyyymmdd = nowDate.toISOString().slice(0, 10).replace(/-/g, '');
      const orderNumber = `NM-${yyyymmdd}-${Math.floor(1000 + Math.random() * 9000)}`;

      let gatewayOrderId = '';
      if (paymentMethod === 'RAZORPAY' && razorpayReady) {
        const token = await firebaseUser.getIdToken();
        const rzpResp = await fetch('/api/payments/razorpay/create-order', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ amount: summary.totalPayable, receipt: orderNumber }),
        });
        const rzpData = await rzpResp.json();
        if (!rzpResp.ok) {
          throw new Error(rzpData.error || 'Razorpay gateway initialization failed');
        }
        gatewayOrderId = rzpData.orderId || '';
      }

      if (saveNewAddress && selectedAddressId === 'new') {
        const addrId = makeSafeId('addr');
        await saveAddress(firebaseUser.uid, {
          id: addrId,
          uid: firebaseUser.uid,
          fullName: fullName.trim(),
          mobile: mobile.trim(),
          email: email.trim(),
          houseStreet: houseStreet.trim(),
          areaPostOffice: areaPostOffice.trim(),
          cityDistrict: cityDistrict.trim(),
          state: stateName.trim(),
          pinCode: pinCode.trim(),
          landmark: landmark.trim(),
          instructions: instructions.trim(),
          isDefault: addresses.length === 0,
        });
      }

      const sellerIds = Array.from(new Set(cart.map((c) => c.sellerId)));
      const initialPaymentStatus = paymentMethod === 'COD' ? 'cod_pending' : 'verification_pending';

      const orderPayload: Omit<Order, 'createdAt' | 'updatedAt'> = {
        id: orderId,
        orderNumber,
        customerId: firebaseUser.uid,
        customerName: fullName.trim(),
        customerEmail: email.trim(),
        customerPhone: mobile.trim(),
        sellerIds,
        items: cart.map((c) => ({
          productId: c.productId,
          name: c.name,
          image: c.image || '',
          size: c.size,
          sellerId: c.sellerId,
          sellerName: c.sellerName,
          quantity: c.quantity,
          sellingPrice: c.sellingPrice,
          discountAmount: c.discountAmount,
          finalPrice: c.finalPrice,
          deliveryCharge: c.deliveryCharge,
        })),
        shippingAddress: {
          fullName: fullName.trim(),
          mobile: mobile.trim(),
          email: email.trim(),
          houseStreet: houseStreet.trim(),
          areaPostOffice: areaPostOffice.trim(),
          cityDistrict: cityDistrict.trim(),
          state: stateName.trim(),
          pinCode: pinCode.trim(),
          landmark: landmark.trim(),
          instructions: instructions.trim(),
        },
        originalAmount: summary.originalAmount,
        discountTotal: summary.discountTotal,
        subtotal: summary.subtotal,
        deliveryCharges: summary.deliveryCharges,
        taxAmount: summary.taxAmount,
        totalPayable: summary.totalPayable,
        paymentMethod,
        paymentStatus: initialPaymentStatus,
        utrReference: paymentMethod === 'UPI' ? utrReference.trim() : '',
        gatewayOrderId,
        gatewayPaymentId: '',
        orderStatus: 'Order Placed',
        statusHistory: [
          {
            status: 'Order Placed',
            note:
              paymentMethod === 'COD'
                ? 'Order placed with Cash on Delivery.'
                : `Order placed via ${paymentMethod}. Awaiting payment verification.`,
            actorRole: 'customer',
            timestampIso: nowDate.toISOString(),
          },
        ],
      };

      await createOrderTransaction({
        order: orderPayload,
        payment: {
          id: paymentId,
          orderId,
          orderNumber,
          customerId: firebaseUser.uid,
          amount: summary.totalPayable,
          method: paymentMethod,
          status: initialPaymentStatus,
          utrReference: paymentMethod === 'UPI' ? utrReference.trim() : '',
          gatewayOrderId,
          gatewayPaymentId: '',
          verifiedBy: '',
        },
        cartItemIds: cart.map((c) => c.id),
      });

      // Dispatch email/SMS notification if SMTP/Twilio configured
      try {
        const token = await firebaseUser.getIdToken();
        await fetch('/api/notifications/dispatch', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            email: email.trim(),
            phone: mobile.trim(),
            subject: `NAVODAYA MART — Order ${orderNumber} Confirmed`,
            message: `Thank you ${fullName.trim()}! Your NAVODAYA MART order ${orderNumber} of ${formatINR(summary.totalPayable)} (${paymentMethod}) has been placed.`,
          }),
        });
      } catch {
        // Optional external SMTP/SMS dispatch
      }

      setPlacedOrderId(orderId);
      setPlacedOrderNumber(orderNumber);
    } catch (err: any) {
      setError(err?.message || 'Unable to place order. Please review your details and try again.');
    } finally {
      setPlacing(false);
    }
  };

  // Order Confirmation State
  if (placedOrderNumber && placedOrderId) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 text-center space-y-6">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">
              Order Recorded in Database
            </p>
            <h1 className="font-display text-3xl font-bold text-[#0F2A4A]">
              Order {placedOrderNumber} Placed
            </h1>
            <p className="text-sm text-slate-600">
              {paymentMethod === 'COD'
                ? 'Your Cash on Delivery order is confirmed and awaiting seller acceptance.'
                : 'Your UTR reference has been recorded. Payment status remains Pending Verification until confirmed by the platform owner.'}
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onOrderCreated(placedOrderId)}
              className="px-6 py-3 rounded-xl bg-[#0F2A4A] text-white text-sm font-semibold hover:bg-slate-800"
            >
              Track Order Live
            </button>
            <button
              type="button"
              onClick={() => onNavigate('products')}
              className="px-6 py-3 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // SHOPPING CART VIEW
  // =========================================================================
  if (page === 'cart') {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div className="border-b border-slate-200 pb-6 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500">Shopping Bag</p>
            <h1 className="font-display text-3xl font-bold text-slate-900">Your Cart</h1>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('products')}
            className="text-sm font-medium text-[#0F2A4A] hover:underline"
          >
            Continue Shopping →
          </button>
        </div>

        {cart.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-4">
            <ShoppingBag className="w-10 h-10 text-slate-400 mx-auto" />
            <h2 className="font-display text-xl font-semibold text-slate-900">Your cart is empty</h2>
            <p className="text-sm text-slate-500">
              Explore JNV school uniforms, academic books, geometry kits, and hostel snacks.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('products')}
              className="px-6 py-3 rounded-xl bg-[#0F2A4A] text-white text-sm font-semibold hover:bg-slate-800"
            >
              Browse Products
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-8 space-y-4">
              {cart.map((item) => {
                const liveProd = products.find((p) => p.id === item.productId);
                const maxStock = liveProd ? liveProd.stock : 99;
                return (
                  <div
                    key={item.id}
                    className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-20 h-16 rounded-lg bg-slate-100 overflow-hidden shrink-0 border border-slate-200">
                        {item.image ? (
                          <img
                            src={item.image}
                            alt={item.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : null}
                      </div>
                      <div className="min-w-0 space-y-1">
                        <h3 className="font-display text-base font-semibold text-slate-900 truncate">
                          {item.name}
                        </h3>
                        <p className="text-xs text-slate-500">
                          Size: <span className="font-medium text-slate-700">{item.size}</span>
                          <span aria-hidden="true"> · </span>
                          {item.sellerName}
                        </p>
                        <div className="flex items-baseline gap-2 tabular-nums">
                          <span className="text-sm font-bold text-slate-900">
                            {formatINR(item.finalPrice)}
                          </span>
                          {item.discountAmount > 0 && (
                            <span className="text-xs text-slate-400 line-through">
                              {formatINR(item.sellingPrice)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 self-end sm:self-center">
                      <div className="inline-flex items-center border border-slate-300 rounded-lg">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item, Math.max(1, item.quantity - 1))}
                          aria-label="Decrease quantity"
                          className="p-2 text-slate-700 hover:bg-slate-50 min-h-[38px] min-w-[38px] flex items-center justify-center"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-3 text-sm font-semibold tabular-nums">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateQty(item, Math.min(maxStock, item.quantity + 1))
                          }
                          aria-label="Increase quantity"
                          className="p-2 text-slate-700 hover:bg-slate-50 min-h-[38px] min-w-[38px] flex items-center justify-center"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="text-right min-w-[80px] tabular-nums">
                        <p className="text-sm font-bold text-slate-900">
                          {formatINR(item.finalPrice * item.quantity)}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.id)}
                        aria-label="Remove item"
                        className="p-2 text-slate-400 hover:text-rose-600 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-6 space-y-5 lg:sticky lg:top-24">
              <h2 className="font-display text-lg font-bold text-slate-900 border-b border-slate-100 pb-3">
                Price Breakdown
              </h2>
              <dl className="space-y-2.5 text-sm tabular-nums">
                <div className="flex justify-between text-slate-600">
                  <dt>Original Amount</dt>
                  <dd>{formatINR(summary.originalAmount)}</dd>
                </div>
                <div className="flex justify-between text-emerald-700">
                  <dt>Total Discount</dt>
                  <dd>-{formatINR(summary.discountTotal)}</dd>
                </div>
                <div className="flex justify-between text-slate-800 font-medium pt-1 border-t border-slate-100">
                  <dt>Subtotal</dt>
                  <dd>{formatINR(summary.subtotal)}</dd>
                </div>
                <div className="flex justify-between text-slate-600">
                  <dt>Delivery Charges</dt>
                  <dd>{summary.deliveryCharges === 0 ? 'Free' : formatINR(summary.deliveryCharges)}</dd>
                </div>
                <div className="flex justify-between text-slate-600">
                  <dt>Applicable GST ({settings.taxPercentage}%)</dt>
                  <dd>{formatINR(summary.taxAmount)}</dd>
                </div>
                <div className="flex justify-between text-base font-bold text-[#0F2A4A] pt-3 border-t border-slate-200">
                  <dt>Final Payable</dt>
                  <dd>{formatINR(summary.totalPayable)}</dd>
                </div>
              </dl>

              <p className="text-xs text-slate-500">
                Free campus delivery on orders above {formatINR(settings.freeDeliveryThreshold)}.
              </p>

              <button
                type="button"
                onClick={() => (firebaseUser ? onNavigate('checkout') : onNavigate('login'))}
                className="w-full py-3.5 rounded-xl bg-[#0F2A4A] text-white text-sm font-semibold hover:bg-slate-800 transition-colors min-h-[46px]"
              >
                {firebaseUser ? 'Proceed to Checkout' : 'Sign In to Checkout'}
              </button>
            </aside>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // CHECKOUT VIEW
  // =========================================================================
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="border-b border-slate-200 pb-6 flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">Secure Order Placement</p>
          <h1 className="font-display text-3xl font-bold text-slate-900">Checkout</h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('cart')}
          className="text-sm font-medium text-[#0F2A4A] hover:underline"
        >
          ← Edit Cart
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800">
          {error}
        </div>
      )}

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* Saved Address Picker */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <MapPin className="w-4 h-4 text-[#0F2A4A]" />
              <h2 className="font-display text-lg font-bold text-slate-900">
                1. Delivery &amp; Address Details
              </h2>
            </div>

            {addresses.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-700">Saved Addresses</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {addresses.map((addr) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => handleSelectAddress(addr.id)}
                      className={`p-3.5 rounded-xl border text-left text-xs space-y-1 transition-colors ${
                        selectedAddressId === addr.id
                          ? 'border-[#0F2A4A] bg-slate-50'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <p className="font-semibold text-slate-900">{addr.fullName}</p>
                      <p className="text-slate-600 line-clamp-1">
                        {addr.houseStreet}, {addr.areaPostOffice}
                      </p>
                      <p className="text-slate-500">
                        {addr.cityDistrict}, {addr.state} - {addr.pinCode}
                      </p>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => handleSelectAddress('new')}
                    className={`p-3.5 rounded-xl border text-left text-xs font-semibold flex items-center justify-center ${
                      selectedAddressId === 'new'
                        ? 'border-[#0F2A4A] bg-slate-50 text-[#0F2A4A]'
                        : 'border-dashed border-slate-300 text-slate-600 hover:border-slate-400'
                    }`}
                  >
                    + Enter New Delivery Address
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Full Name *</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Mobile Number *</label>
                <input
                  type="tel"
                  required
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-semibold text-slate-700">Email Address *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-semibold text-slate-700">
                  House / Hostel Number &amp; Street / Village *
                </label>
                <input
                  type="text"
                  required
                  value={houseStreet}
                  onChange={(e) => setHouseStreet(e.target.value)}
                  placeholder="e.g. JNV Campus Hostel / House No. 14, College Road"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Area / Locality &amp; Post Office *</label>
                <input
                  type="text"
                  required
                  value={areaPostOffice}
                  onChange={(e) => setAreaPostOffice(e.target.value)}
                  placeholder="e.g. Khadimpur PO"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">City / Town &amp; District *</label>
                <input
                  type="text"
                  required
                  value={cityDistrict}
                  onChange={(e) => setCityDistrict(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">State *</label>
                <input
                  type="text"
                  required
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">PIN Code *</label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="733101"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Landmark</label>
                <input
                  type="text"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  placeholder="Near Vidyalaya Main Gate"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Delivery Instructions</label>
                <input
                  type="text"
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="Call before arrival"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>

            {selectedAddressId === 'new' && (
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveNewAddress}
                  onChange={(e) => setSaveNewAddress(e.target.checked)}
                />
                <span>Save this delivery address for future orders</span>
              </label>
            )}
          </div>

          {/* Payment Method Selection */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <CreditCard className="w-4 h-4 text-[#0F2A4A]" />
              <h2 className="font-display text-lg font-bold text-slate-900">
                2. Payment Method
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPaymentMethod('UPI')}
                className={`p-4 rounded-xl border text-left space-y-1 ${
                  paymentMethod === 'UPI'
                    ? 'border-[#0F2A4A] bg-slate-50'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <QrCode className="w-4 h-4 text-[#0F2A4A]" />
                  <span>Online UPI Payment</span>
                </div>
                <p className="text-xs text-slate-600">
                  Pay via QR / UPI ID ({settings.upiId || '7001830925@fam'}) with UTR verification.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('COD')}
                className={`p-4 rounded-xl border text-left space-y-1 ${
                  paymentMethod === 'COD'
                    ? 'border-[#0F2A4A] bg-slate-50'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Truck className="w-4 h-4 text-[#0F2A4A]" />
                  <span>Cash on Delivery (COD)</span>
                </div>
                <p className="text-xs text-slate-600">
                  Pay in cash when your order is delivered at the campus or address.
                </p>
              </button>
            </div>

            {paymentMethod === 'UPI' && (
              <div className="border border-slate-200 rounded-xl p-5 bg-slate-50/70 space-y-5">
                <div className="flex flex-col sm:flex-row gap-6 items-center">
                  <div className="bg-white p-3 rounded-xl border border-slate-200 shrink-0">
                    {upiQrData?.qrDataUrl ? (
                      <img
                        src={upiQrData.qrDataUrl}
                        alt="NAVODAYA MART UPI QR Code"
                        className="w-44 h-44"
                      />
                    ) : (
                      <div className="w-44 h-44 flex items-center justify-center text-xs text-slate-400">
                        Generating QR...
                      </div>
                    )}
                  </div>

                  <div className="space-y-3 flex-1 w-full">
                    <div>
                      <p className="text-xs text-slate-500">Official Merchant UPI ID</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="font-mono text-base font-bold text-[#0F2A4A]">
                          {settings.upiId || '7001830925@fam'}
                        </span>
                        <button
                          type="button"
                          onClick={handleCopyUpi}
                          className="px-2.5 py-1 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1"
                        >
                          {copiedUpi ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedUpi ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                    </div>

                    <div>
                      <p className="text-xs text-slate-500">Exact Payable Amount</p>
                      <p className="text-2xl font-bold text-slate-900 tabular-nums">
                        {formatINR(summary.totalPayable)}
                      </p>
                    </div>

                    {upiQrData?.upiUri && (
                      <a
                        href={upiQrData.upiUri}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F2A4A] text-white text-xs font-semibold hover:bg-slate-800"
                      >
                        <span>Open UPI App</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5 pt-2 border-t border-slate-200">
                  <label className="text-xs font-semibold text-slate-800 block">
                    Enter 12-Digit UPI Transaction / UTR Reference Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={utrReference}
                    onChange={(e) => setUtrReference(e.target.value)}
                    placeholder="e.g. 432918475612"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm font-mono"
                  />
                  <p className="text-xs text-slate-500">
                    Your order will be placed as Payment Verification Pending and confirmed once the
                    UTR reference is verified against the merchant account.
                  </p>
                </div>

                {razorpayReady && (
                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-3">
                    <span className="text-xs text-slate-600">
                      Automated Razorpay gateway active
                    </span>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('RAZORPAY')}
                      className="text-xs font-semibold text-[#0F2A4A] hover:underline"
                    >
                      Use Razorpay Gateway
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Order Summary Sidebar */}
        <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-5 lg:sticky lg:top-24">
          <h2 className="font-display text-lg font-bold text-slate-900 border-b border-slate-100 pb-3">
            Order Summary ({cart.length} items)
          </h2>

          <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
            {cart.map((c) => (
              <div key={c.id} className="flex justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 truncate">{c.name}</p>
                  <p className="text-slate-500">
                    Size {c.size} × {c.quantity}
                  </p>
                </div>
                <span className="font-semibold text-slate-900 tabular-nums shrink-0">
                  {formatINR(c.finalPrice * c.quantity)}
                </span>
              </div>
            ))}
          </div>

          <dl className="space-y-2 text-sm border-t border-slate-100 pt-4 tabular-nums">
            <div className="flex justify-between text-slate-600">
              <dt>Original Amount</dt>
              <dd>{formatINR(summary.originalAmount)}</dd>
            </div>
            <div className="flex justify-between text-emerald-700">
              <dt>Discount Savings</dt>
              <dd>-{formatINR(summary.discountTotal)}</dd>
            </div>
            <div className="flex justify-between text-slate-800 font-medium">
              <dt>Subtotal</dt>
              <dd>{formatINR(summary.subtotal)}</dd>
            </div>
            <div className="flex justify-between text-slate-600">
              <dt>Delivery Charges</dt>
              <dd>{summary.deliveryCharges === 0 ? 'Free' : formatINR(summary.deliveryCharges)}</dd>
            </div>
            <div className="flex justify-between text-slate-600">
              <dt>GST / Tax ({settings.taxPercentage}%)</dt>
              <dd>{formatINR(summary.taxAmount)}</dd>
            </div>
            <div className="flex justify-between text-lg font-bold text-[#0F2A4A] pt-3 border-t border-slate-200">
              <dt>Final Payable</dt>
              <dd>{formatINR(summary.totalPayable)}</dd>
            </div>
          </dl>

          <button
            type="submit"
            disabled={placing || cart.length === 0}
            className="w-full py-3.5 rounded-xl bg-[#0F2A4A] text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50 transition-colors flex items-center justify-center gap-2 min-h-[48px]"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>
              {placing
                ? 'Placing Order...'
                : paymentMethod === 'COD'
                  ? `Place COD Order (${formatINR(summary.totalPayable)})`
                  : `Submit Order & Verify Payment (${formatINR(summary.totalPayable)})`}
            </span>
          </button>
        </aside>
      </form>
    </div>
  );
};
