import React, { useState } from 'react';
import { Heart, ShoppingBag, Package } from 'lucide-react';
import { Product } from '../types.ts';
import { formatINR } from '../lib/pricing.ts';

interface ProductCardProps {
  product: Product;
  isWishlisted: boolean;
  onSelect: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onToggleWishlist: (productId: string) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  isWishlisted,
  onSelect,
  onQuickAdd,
  onToggleWishlist,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const hasDiscount = product.finalPrice < product.sellingPrice;
  const discountLabel =
    product.discountType === 'percent' && product.discountValue > 0
      ? `${product.discountValue}% off`
      : hasDiscount
        ? `Save ${formatINR(product.sellingPrice - product.finalPrice)}`
        : '';

  const outOfStock = !product.isAvailable || product.stock <= 0;

  return (
    <article className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
        {!imgFailed && product.images?.[0] ? (
          <img
            src={product.images[0]}
            alt={product.name}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            onClick={() => onSelect(product)}
            className="w-full h-full object-cover cursor-pointer transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div
            onClick={() => onSelect(product)}
            className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-500 p-4 cursor-pointer"
          >
            <Package className="w-8 h-8 mb-2 text-[#0F2A4A]/60" />
            <span className="text-xs font-medium text-center line-clamp-2">{product.name}</span>
          </div>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleWishlist(product.id);
          }}
          aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          className="absolute top-3 right-3 w-10 h-10 rounded-lg bg-white/95 border border-slate-200 flex items-center justify-center text-slate-700 hover:text-rose-600 transition-colors"
        >
          <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-rose-600 text-rose-600' : ''}`} />
        </button>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 truncate">
            <span className="font-medium text-slate-700">{product.category}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{product.sellerName}</span>
          </div>

          <h3
            onClick={() => onSelect(product)}
            className="font-display text-base font-semibold text-slate-900 leading-snug line-clamp-2 cursor-pointer hover:text-[#0F2A4A]"
          >
            {product.name}
          </h3>

          <p className="text-xs text-slate-500">
            Sizes: {product.sizes.slice(0, 4).join(', ')}
            {product.sizes.length > 4 ? ` +${product.sizes.length - 4}` : ''}
            <span aria-hidden="true"> · </span>
            {outOfStock ? (
              <span className="text-rose-700 font-medium">Out of stock</span>
            ) : (
              <span>{product.stock} in stock</span>
            )}
          </p>
        </div>

        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-baseline gap-2 tabular-nums">
              <span className="text-base font-bold text-slate-900">{formatINR(product.finalPrice)}</span>
              {hasDiscount && (
                <span className="text-xs text-slate-400 line-through">
                  {formatINR(product.sellingPrice)}
                </span>
              )}
            </div>
            {discountLabel ? (
              <p className="text-xs font-medium text-amber-700 tabular-nums">{discountLabel}</p>
            ) : (
              <p className="text-xs text-slate-500">
                {product.deliveryCharge === 0 ? 'Free campus delivery' : `+${formatINR(product.deliveryCharge)} delivery`}
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={outOfStock}
            onClick={() => onQuickAdd(product)}
            className="px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 flex items-center gap-1.5 bg-[#0F2A4A] text-white hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-500 transition-colors min-h-[40px]"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>{outOfStock ? 'Unavailable' : 'Add'}</span>
          </button>
        </div>
      </div>
    </article>
  );
};
