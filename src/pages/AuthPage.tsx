import React, { useEffect, useState } from 'react';
import { signInWithPopup, signOut, User } from 'firebase/auth';
import { CheckCircle2, KeyRound, Mail, Phone, ShieldCheck, Store, UserCheck } from 'lucide-react';
import { auth, googleAuthProvider, OWNER_EMAIL } from '../lib/firebase.ts';
import { upsertUserProfile } from '../lib/firestoreService.ts';
import { PageRoute, UserProfile } from '../types.ts';

interface AuthPageProps {
  firebaseUser: User | null;
  profile: UserProfile | null;
  onProfileSaved: () => void;
  onNavigate: (page: PageRoute) => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({
  firebaseUser,
  profile,
  onProfileSaved,
  onNavigate,
}) => {
  const [role, setRole] = useState<'customer' | 'seller'>(profile?.role || 'customer');
  const [displayName, setDisplayName] = useState(profile?.displayName || firebaseUser?.displayName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [storeName, setStoreName] = useState('');
  const [city, setCity] = useState('Balurghat');
  const [district, setDistrict] = useState('Dakshin Dinajpur');

  // Genuine OTP state
  const [otpChannel, setOtpChannel] = useState<'email' | 'sms'>('email');
  const [otpTarget, setOtpTarget] = useState(firebaseUser?.email || '');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState<boolean>(Boolean(profile?.otpVerified));
  const [cooldown, setCooldown] = useState<number>(0);
  const [expiryLeft, setExpiryLeft] = useState<number>(0);

  const [capabilities, setCapabilities] = useState<{
    emailOtpReady: boolean;
    smsOtpReady: boolean;
  }>({ emailOtpReady: false, smsOtpReady: false });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    fetch('/api/capabilities')
      .then((r) => r.json())
      .then((d) => setCapabilities({ emailOtpReady: Boolean(d.emailOtpReady), smsOtpReady: Boolean(d.smsOtpReady) }))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (firebaseUser) {
      if (!displayName) setDisplayName(firebaseUser.displayName || 'Campus User');
      if (!otpTarget && otpChannel === 'email') setOtpTarget(firebaseUser.email || '');
    }
  }, [firebaseUser, otpChannel]);

  useEffect(() => {
    if (profile) {
      setRole(profile.role);
      setDisplayName(profile.displayName);
      setPhone(profile.phone || '');
      setOtpVerified(profile.otpVerified);
    }
  }, [profile]);

  useEffect(() => {
    if (cooldown <= 0 && expiryLeft <= 0) return;
    const t = setInterval(() => {
      setCooldown((c) => Math.max(0, c - 1));
      setExpiryLeft((e) => Math.max(0, e - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [cooldown, expiryLeft]);

  const isOwnerEmail = firebaseUser?.email === OWNER_EMAIL && firebaseUser?.emailVerified;

  const handleGoogleSignIn = async () => {
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      setDisplayName(cred.user.displayName || 'Campus Member');
      setOtpTarget(cred.user.email || '');
      setNotice('Google account verified. Complete your profile or OTP check below.');
    } catch (err: any) {
      if (err?.code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        setError(
          `Domain "${host}" must be added to Firebase Console -> Authentication -> Settings -> Authorized domains (project gen-lang-client-0324602727) before Google Sign-In works.`
        );
      } else {
        setError(err?.message || 'Sign-in failed. Please allow the sign-in popup and try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async () => {
    if (!firebaseUser) {
      setError('Please sign in with Google first to link your verified identity.');
      return;
    }
    const target = otpChannel === 'email' ? otpTarget.trim() : phone.trim();
    if (!target) {
      setError(otpChannel === 'email' ? 'Enter an email address for OTP.' : 'Enter a 10-digit mobile number for SMS OTP.');
      return;
    }

    setError('');
    setNotice('');
    setLoading(true);
    try {
      const token = await firebaseUser.getIdToken();
      const resp = await fetch('/api/otp/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ channel: otpChannel, target }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || 'Failed to send OTP');
        return;
      }
      setOtpSent(true);
      setCooldown(data.resendCooldownSeconds || 45);
      setExpiryLeft(data.expiresInSeconds || 300);
      setNotice(`6-digit OTP dispatched to ${target}.`);
    } catch (err: any) {
      setError(err?.message || 'Network error while dispatching OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!firebaseUser) return;
    const target = otpChannel === 'email' ? otpTarget.trim() : phone.trim();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const token = await firebaseUser.getIdToken();
      const resp = await fetch('/api/otp/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ channel: otpChannel, target, code: otpCode.trim() }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || 'OTP verification failed');
        return;
      }
      setOtpVerified(true);
      setNotice('OTP verified successfully.');
    } catch (err: any) {
      setError(err?.message || 'OTP verification failed');
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    if (!displayName.trim()) {
      setError('Full name is required.');
      return;
    }
    if (role === 'seller' && !storeName.trim()) {
      setError('Please enter your Seller Store Name.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      await upsertUserProfile({
        uid: firebaseUser.uid,
        displayName: displayName.trim(),
        email: firebaseUser.email || '',
        phone: phone.trim(),
        role,
        otpVerified: otpVerified || Boolean(firebaseUser.emailVerified),
        storeName: storeName.trim(),
        city: city.trim(),
        district: district.trim(),
      });
      onProfileSaved();
      if (isOwnerEmail) {
        onNavigate('owner-dashboard');
      } else if (role === 'seller') {
        onNavigate('seller-dashboard');
      } else {
        onNavigate('user-dashboard');
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to save profile.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 space-y-8">
        <div className="space-y-2 border-b border-slate-100 pb-6">
          <p className="text-xs font-medium text-amber-800">Account Verification &amp; Onboarding</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F2A4A]">
            Sign In or Register on NAVODAYA MART
          </h1>
          <p className="text-sm text-slate-600">
            Customers and Sellers authenticate with verified Google Sign-In and optional SMS/Email
            OTP verification. Owner administration remains strictly private.
          </p>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800">
            {error}
          </div>
        )}
        {notice && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
            {notice}
          </div>
        )}

        {!firebaseUser ? (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="border border-slate-200 rounded-xl p-4 space-y-1">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <UserCheck className="w-4 h-4 text-[#0F2A4A]" />
                  <span>User Corner (Customer)</span>
                </div>
                <p className="text-xs text-slate-600">
                  Manage addresses, wishlist, cart, UPI/COD checkout, and real-time order tracking.
                </p>
              </div>
              <div className="border border-slate-200 rounded-xl p-4 space-y-1">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Store className="w-4 h-4 text-[#0F2A4A]" />
                  <span>Seller Corner (Merchant)</span>
                </div>
                <p className="text-xs text-slate-600">
                  List uniforms, books &amp; stationery, upload images, set buying/selling prices &amp; manage orders.
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleSignIn}
              className="w-full py-3.5 px-6 rounded-xl bg-[#0F2A4A] text-white text-sm font-semibold hover:bg-slate-800 transition-colors flex items-center justify-center gap-3 min-h-[48px]"
            >
              <ShieldCheck className="w-5 h-5" />
              <span>{loading ? 'Connecting...' : 'Continue with Verified Google Account'}</span>
            </button>

            <p className="text-xs text-slate-500 text-center">
              Visitors can continue browsing all products without signing in via the Visitor Corner.
            </p>
          </div>
        ) : (
          <form onSubmit={handleCompleteRegistration} className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div>
                <p className="text-xs text-slate-500">Signed in as</p>
                <p className="text-sm font-semibold text-slate-900">{firebaseUser.email}</p>
                {isOwnerEmail && (
                  <p className="text-xs font-semibold text-amber-700 mt-0.5">
                    Verified Platform Owner Account
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => signOut(auth)}
                className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-white"
              >
                Switch Account
              </button>
            </div>

            {/* Public Role Selection (Strictly Customer or Seller — never Owner) */}
            {!isOwnerEmail && (
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-800 block">
                  Select Account Type
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setRole('customer')}
                    className={`p-4 rounded-xl border text-left transition-colors ${
                      role === 'customer'
                        ? 'border-[#0F2A4A] bg-slate-50'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <p className="text-sm font-semibold text-slate-900">Customer Account</p>
                    <p className="text-xs text-slate-600 mt-1">Shop, track orders, and manage addresses.</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('seller')}
                    className={`p-4 rounded-xl border text-left transition-colors ${
                      role === 'seller'
                        ? 'border-[#0F2A4A] bg-slate-50'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <p className="text-sm font-semibold text-slate-900">Seller Account</p>
                    <p className="text-xs text-slate-600 mt-1">Sell products, manage stock &amp; view profits.</p>
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-800 block">Full Name</label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-800 block">Mobile Number</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 9876543210"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>

            {role === 'seller' && !isOwnerEmail && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="space-y-1.5 sm:col-span-1">
                  <label className="text-xs font-semibold text-slate-800 block">Store Name *</label>
                  <input
                    type="text"
                    required
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                    placeholder="e.g. Balurghat Uniform House"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-800 block">City / Town</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-800 block">District</label>
                  <input
                    type="text"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                  />
                </div>
              </div>
            )}

            {/* Genuine OTP Verification Panel */}
            <div className="border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[#0F2A4A]" />
                  <h2 className="text-sm font-semibold text-slate-900">
                    OTP Verification (Email or SMS)
                  </h2>
                </div>
                {otpVerified ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="w-4 h-4" />
                    OTP Verified
                  </span>
                ) : (
                  <span className="text-xs text-slate-500">
                    Google Email Verified · Optional 2FA OTP
                  </span>
                )}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setOtpChannel('email')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border ${
                    otpChannel === 'email'
                      ? 'bg-[#0F2A4A] text-white border-[#0F2A4A]'
                      : 'bg-white text-slate-700 border-slate-300'
                  }`}
                >
                  <Mail className="w-3.5 h-3.5" />
                  Email OTP {capabilities.emailOtpReady ? '' : '(SMTP Secret Needed)'}
                </button>
                <button
                  type="button"
                  onClick={() => setOtpChannel('sms')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border ${
                    otpChannel === 'sms'
                      ? 'bg-[#0F2A4A] text-white border-[#0F2A4A]'
                      : 'bg-white text-slate-700 border-slate-300'
                  }`}
                >
                  <Phone className="w-3.5 h-3.5" />
                  SMS OTP {capabilities.smsOtpReady ? '' : '(Twilio Secret Needed)'}
                </button>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type={otpChannel === 'email' ? 'email' : 'tel'}
                  value={otpChannel === 'email' ? otpTarget : phone}
                  onChange={(e) =>
                    otpChannel === 'email' ? setOtpTarget(e.target.value) : setPhone(e.target.value)
                  }
                  placeholder={otpChannel === 'email' ? 'Enter email address' : 'Enter 10-digit mobile'}
                  className="flex-1 px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
                />
                <button
                  type="button"
                  disabled={loading || cooldown > 0}
                  onClick={handleSendOtp}
                  className="px-4 py-2 rounded-lg border border-[#0F2A4A] text-[#0F2A4A] text-xs font-semibold hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  {cooldown > 0 ? `Resend in ${cooldown}s` : otpSent ? 'Resend OTP' : 'Send OTP'}
                </button>
              </div>

              {otpSent && !otpVerified && (
                <div className="flex flex-col sm:flex-row gap-3 items-center pt-1">
                  <input
                    type="text"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="Enter 6-digit OTP"
                    className="flex-1 px-3.5 py-2 rounded-lg border border-slate-300 text-sm font-mono tracking-widest"
                  />
                  <button
                    type="button"
                    disabled={loading || otpCode.length !== 6}
                    onClick={handleVerifyOtp}
                    className="px-5 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50"
                  >
                    Verify OTP
                  </button>
                  {expiryLeft > 0 && (
                    <span className="text-xs font-mono text-slate-500 tabular-nums">
                      Expires in {Math.floor(expiryLeft / 60)}:{String(expiryLeft % 60).padStart(2, '0')}
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-3 rounded-xl bg-[#0F2A4A] text-white text-sm font-semibold hover:bg-slate-800 transition-colors min-h-[44px]"
              >
                {loading
                  ? 'Saving Account...'
                  : isOwnerEmail
                    ? 'Enter Owner Dashboard'
                    : role === 'seller'
                      ? 'Save & Open Seller Dashboard'
                      : 'Save & Open User Dashboard'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
