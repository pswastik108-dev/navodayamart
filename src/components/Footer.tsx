import React from 'react';
import { PageRoute } from '../types.ts';

interface FooterProps {
  onNavigate: (page: PageRoute) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  return (
    <footer className="bg-[#0F2A4A] text-slate-200 mt-20 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-slate-700/70">
          <div className="md:col-span-5 space-y-3">
            <h2 className="font-display text-xl font-bold tracking-tight text-white">
              NAVODAYA MART
            </h2>
            <p className="text-sm font-semibold tracking-wide text-amber-300">
              JAWAHAR NAVODAYA VIDYALAYA, DAKSHIN DINAJPUR
            </p>
            <div className="pt-2 space-y-1 text-sm text-slate-300">
              <p>
                <span className="text-slate-400">Submitted By:</span>{' '}
                <span className="font-medium text-white">SWASTIK PRADHAN</span>
              </p>
              <p>
                <span className="text-slate-400">Guided By:</span>{' '}
                <span className="font-medium text-white">PRANITA SHARMA</span>
              </p>
              <p>
                <span className="text-slate-400">Principal:</span>{' '}
                <span className="font-medium text-white">SANDIP DUTTA</span>
              </p>
              <p>
                <span className="text-slate-400">Academic Session:</span>{' '}
                <span className="font-medium text-white tabular-nums">2026–27</span>
              </p>
            </div>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="text-sm font-semibold text-white">Marketplace</h3>
            <ul className="space-y-2 text-sm text-slate-300">
              <li>
                <button type="button" onClick={() => onNavigate('products')} className="hover:text-white transition-colors">
                  All Products
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('categories')} className="hover:text-white transition-colors">
                  Categories
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('orders')} className="hover:text-white transition-colors">
                  My Orders
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('order-tracking')} className="hover:text-white transition-colors">
                  Order Tracking
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('wishlist')} className="hover:text-white transition-colors">
                  Wishlist
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h3 className="text-sm font-semibold text-white">Portals</h3>
            <ul className="space-y-2 text-sm text-slate-300">
              <li>
                <button type="button" onClick={() => onNavigate('products')} className="hover:text-white transition-colors">
                  Visitor Corner
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('user-dashboard')} className="hover:text-white transition-colors">
                  User Corner
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('seller-dashboard')} className="hover:text-white transition-colors">
                  Seller Corner
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('help-desk')} className="hover:text-white transition-colors">
                  Help Desk
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h3 className="text-sm font-semibold text-white">Information</h3>
            <ul className="space-y-2 text-sm text-slate-300">
              <li>
                <button type="button" onClick={() => onNavigate('about')} className="hover:text-white transition-colors">
                  About Us
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('contact')} className="hover:text-white transition-colors">
                  Contact Us
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('privacy')} className="hover:text-white transition-colors">
                  Privacy Policy
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('terms')} className="hover:text-white transition-colors">
                  Terms &amp; Conditions
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-400">
          <p>© 2026–27 NAVODAYA MART · Jawahar Navodaya Vidyalaya, Dakshin Dinajpur. All rights reserved.</p>
          <p className="tabular-nums">Official UPI: 7001830925@fam · Currency: INR (₹)</p>
        </div>
      </div>
    </footer>
  );
};
