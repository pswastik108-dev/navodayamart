import React, { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { PageRoute } from '../types.ts';

interface NavbarProps {
  currentPage: PageRoute;
  onNavigate: (page: PageRoute) => void;
  cartCount: number;
  unreadHelpCount: number;
  unreadNotifCount: number;
  isSignedIn: boolean;
  isOwner: boolean;
  userName?: string;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentPage,
  onNavigate,
  cartCount,
  unreadHelpCount,
  unreadNotifCount,
  isSignedIn,
  isOwner,
  userName,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: { label: string; page: PageRoute; badge?: number }[] = [
    { label: 'Visitor Corner', page: 'products' },
    { label: 'User Corner', page: 'user-dashboard', badge: unreadNotifCount },
    { label: 'Seller Corner', page: 'seller-dashboard' },
    { label: 'Help Desk', page: 'help-desk', badge: unreadHelpCount },
  ];

  if (isOwner) {
    navItems.push({ label: 'Owner Corner', page: 'owner-dashboard' });
  }

  const handleNav = (page: PageRoute) => {
    onNavigate(page);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="font-display text-lg font-bold tracking-tight text-[#0F2A4A] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F2A4A]"
        >
          NAVODAYA MART
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600">
          {navItems.map((item) => {
            const active = currentPage === item.page;
            return (
              <button
                key={item.page}
                type="button"
                onClick={() => handleNav(item.page)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'text-[#0F2A4A] border-[#0F2A4A] font-semibold'
                    : 'border-transparent hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
                {item.badge && item.badge > 0 ? (
                  <span className="ml-1.5 text-xs font-mono font-semibold text-amber-700 tabular-nums">
                    ({item.badge})
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleNav('cart')}
            className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
          >
            <ShoppingBag className="w-4 h-4 text-[#0F2A4A]" />
            <span className="tabular-nums">Cart ({cartCount})</span>
          </button>

          <button
            type="button"
            onClick={() => handleNav(isSignedIn ? 'user-dashboard' : 'login')}
            className="px-4 py-2 rounded-lg bg-[#0F2A4A] text-white text-xs font-medium hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 min-h-[40px] max-w-[160px] truncate"
          >
            {isSignedIn ? (userName ? userName.split(' ')[0] : 'Account') : 'Sign In'}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
          {navItems.map((item) => (
            <button
              key={item.page}
              type="button"
              onClick={() => handleNav(item.page)}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium flex items-center justify-between ${
                currentPage === item.page
                  ? 'bg-slate-100 text-[#0F2A4A] font-semibold'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span>{item.label}</span>
              {item.badge && item.badge > 0 ? (
                <span className="text-xs font-mono text-amber-700 tabular-nums">{item.badge} new</span>
              ) : null}
            </button>
          ))}
          <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleNav('cart')}
              className="px-3 py-2.5 rounded-lg border border-slate-200 text-sm font-medium text-slate-800"
            >
              Cart ({cartCount})
            </button>
            <button
              type="button"
              onClick={() => handleNav('order-tracking')}
              className="px-3 py-2.5 rounded-lg border border-slate-200 text-sm font-medium text-slate-800"
            >
              Track Order
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
