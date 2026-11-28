import { CartItem, DiscountType, PlatformSettings } from '../types.ts';

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: safe % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function computeFinalPrice(
  sellingPrice: number,
  discountType: DiscountType,
  discountValue: number
): { discountAmount: number; finalPrice: number } {
  const sp = Math.max(0, Number(sellingPrice) || 0);
  const dv = Math.max(0, Number(discountValue) || 0);
  let discountAmount = 0;

  if (discountType === 'percent') {
    const pct = Math.min(95, dv);
    discountAmount = Math.round((sp * pct) / 100);
  } else {
    discountAmount = Math.min(sp - 1, Math.round(dv));
  }

  const finalPrice = Math.max(1, Math.round(sp - discountAmount));
  return { discountAmount: Math.max(0, sp - finalPrice), finalPrice };
}

export function computeEstimatedProfit(finalPrice: number, buyingPrice: number): number {
  return Math.round((Number(finalPrice) || 0) - (Number(buyingPrice) || 0));
}

export interface CheckoutSummary {
  originalAmount: number;
  discountTotal: number;
  subtotal: number;
  deliveryCharges: number;
  taxAmount: number;
  totalPayable: number;
}

export function computeCheckoutTotals(
  items: CartItem[],
  settings: PlatformSettings
): CheckoutSummary {
  let originalAmount = 0;
  let discountTotal = 0;
  let subtotal = 0;
  let itemDelivery = 0;

  for (const item of items) {
    const qty = Math.max(1, item.quantity);
    originalAmount += item.sellingPrice * qty;
    discountTotal += item.discountAmount * qty;
    subtotal += item.finalPrice * qty;
    itemDelivery = Math.max(itemDelivery, item.deliveryCharge || 0);
  }

  const baseDelivery = itemDelivery > 0 ? itemDelivery : settings.defaultDeliveryCharge;
  const deliveryCharges =
    subtotal === 0 || subtotal >= settings.freeDeliveryThreshold ? 0 : baseDelivery;

  const taxAmount = Math.round((subtotal * (settings.taxPercentage || 0)) / 100);
  const totalPayable = Math.max(0, subtotal + deliveryCharges + taxAmount);

  return {
    originalAmount: Math.round(originalAmount),
    discountTotal: Math.round(discountTotal),
    subtotal: Math.round(subtotal),
    deliveryCharges: Math.round(deliveryCharges),
    taxAmount: Math.round(taxAmount),
    totalPayable: Math.round(totalPayable),
  };
}

export async function compressImageFile(file: File, maxWidth = 800, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
