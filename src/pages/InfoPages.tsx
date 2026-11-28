import React from 'react';
import { PageRoute } from '../types.ts';

interface InfoPagesProps {
  page: 'about' | 'contact' | 'privacy' | 'terms';
  onNavigate: (page: PageRoute) => void;
}

export const InfoPages: React.FC<InfoPagesProps> = ({ page, onNavigate }) => {
  if (page === 'about') {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
        <div className="border-b border-slate-200 pb-6 space-y-2">
          <p className="text-xs font-medium text-amber-800">
            Jawahar Navodaya Vidyalaya, Dakshin Dinajpur
          </p>
          <h1 className="font-display text-3xl font-bold text-[#0F2A4A]">About NAVODAYA MART</h1>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-8 space-y-5 text-sm text-slate-700 leading-relaxed">
          <p>
            NAVODAYA MART is a full-stack multi-vendor campus e-commerce platform built for students,
            parents, and local vendors serving Jawahar Navodaya Vidyalaya, Dakshin Dinajpur during
            the 2026–27 academic session.
          </p>
          <p>
            The marketplace organizes verified sellers for JNV boys and girls school uniforms,
            Aravali/Nilgiri/Shivalik/Udaigiri house sports t-shirts, NCERT academic textbooks,
            practical notebooks, precision geometry boxes, pens, colour pencils, dry fruits, and
            natural fruit juices.
          </p>
          <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <p className="text-slate-500">Submitted By</p>
              <p className="font-semibold text-slate-900">SWASTIK PRADHAN</p>
              <p className="text-slate-500 pt-2">Guided By</p>
              <p className="font-semibold text-slate-900">PRANITA SHARMA</p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <p className="text-slate-500">Principal</p>
              <p className="font-semibold text-slate-900">SANDIP DUTTA</p>
              <p className="text-slate-500 pt-2">Academic Session</p>
              <p className="font-semibold text-slate-900 tabular-nums">2026–27</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (page === 'contact') {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
        <div className="border-b border-slate-200 pb-6 space-y-2">
          <p className="text-xs font-medium text-amber-800">Campus Support</p>
          <h1 className="font-display text-3xl font-bold text-[#0F2A4A]">Contact Us</h1>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-8 space-y-6 text-sm text-slate-700">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <p className="text-xs text-slate-500">Institution</p>
              <p className="font-semibold text-slate-900 mt-1">
                Jawahar Navodaya Vidyalaya, Dakshin Dinajpur, West Bengal
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Platform Owner &amp; UPI Verification</p>
              <p className="font-semibold text-slate-900 mt-1">pswastik108@gmail.com</p>
              <p className="font-mono text-xs text-slate-600 mt-0.5">UPI: 7001830925@fam</p>
            </div>
          </div>
          <div className="pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => onNavigate('help-desk')}
              className="px-5 py-2.5 rounded-lg bg-[#0F2A4A] text-white text-xs font-semibold"
            >
              Open Live Help Desk
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (page === 'privacy') {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
        <div className="border-b border-slate-200 pb-6">
          <h1 className="font-display text-3xl font-bold text-[#0F2A4A]">Privacy Policy</h1>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-8 space-y-4 text-sm text-slate-700 leading-relaxed">
          <p>
            Customer profile data, mobile numbers, email addresses, and saved delivery addresses are
            strictly isolated to the owning user and the authorized platform owner via database
            security rules.
          </p>
          <p>
            Seller buying costs and profit calculations are stored in private subcollections and are
            never exposed to visitors or customers.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="border-b border-slate-200 pb-6">
        <h1 className="font-display text-3xl font-bold text-[#0F2A4A]">Terms &amp; Conditions</h1>
      </div>
      <div className="bg-white border border-slate-200 rounded-2xl p-8 space-y-4 text-sm text-slate-700 leading-relaxed">
        <p>
          All transactions are priced in Indian Rupees (₹). Online UPI payments to 7001830925@fam
          require valid UTR verification prior to marking payment status as Paid. Cash on Delivery
          orders remain pending payment collection until confirmed upon delivery.
        </p>
        <p>
          Sellers are responsible for accurate stock, sizing, pricing, and prompt dispatch of
          approved listings.
        </p>
      </div>
    </div>
  );
};
