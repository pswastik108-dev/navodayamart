import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { MessageSquare, Plus, Send } from 'lucide-react';
import {
  ChatMessage,
  ComplaintStatus,
  Conversation,
  PageRoute,
  SellerStore,
  UserProfile,
} from '../types.ts';
import {
  createHelpDeskConversation,
  markConversationRead,
  sendHelpDeskMessage,
  subscribeMessages,
  updateConversationStatus,
} from '../lib/firestoreService.ts';

interface HelpDeskProps {
  firebaseUser: User | null;
  profile: UserProfile | null;
  isOwner: boolean;
  conversations: Conversation[];
  sellers: SellerStore[];
  prefillTicket: { sellerId: string; sellerName: string; subject: string; orderNumber?: string } | null;
  onClearPrefill: () => void;
  onNavigate: (page: PageRoute) => void;
}

export const HelpDeskPage: React.FC<HelpDeskProps> = ({
  firebaseUser,
  profile,
  isOwner,
  conversations,
  sellers,
  prefillTicket,
  onClearPrefill,
  onNavigate,
}) => {
  const actorRole: 'customer' | 'seller' | 'owner' = isOwner
    ? 'owner'
    : profile?.role === 'seller'
      ? 'seller'
      : 'customer';

  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [replyText, setReplyText] = useState('');
  const [showNewForm, setShowNewForm] = useState(Boolean(prefillTicket));

  const [targetSellerId, setTargetSellerId] = useState(
    prefillTicket?.sellerId || 'owner_platform_support'
  );
  const [subject, setSubject] = useState(prefillTicket?.subject || '');
  const [orderNumber, setOrderNumber] = useState(prefillTicket?.orderNumber || '');
  const [firstMessage, setFirstMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (prefillTicket) {
      setTargetSellerId(prefillTicket.sellerId);
      setSubject(prefillTicket.subject);
      setOrderNumber(prefillTicket.orderNumber || '');
      setShowNewForm(true);
    }
  }, [prefillTicket]);

  const selectedConv = conversations.find((c) => c.id === selectedConvId) || conversations[0] || null;

  useEffect(() => {
    if (!selectedConv) {
      setMessages([]);
      return;
    }
    const unsub = subscribeMessages(selectedConv.id, setMessages);
    const hasUnread =
      (actorRole === 'customer' && selectedConv.unreadByCustomer) ||
      (actorRole === 'seller' && selectedConv.unreadBySeller) ||
      (actorRole === 'owner' && selectedConv.unreadByOwner);
    if (hasUnread) {
      markConversationRead(selectedConv.id, actorRole).catch(() => {});
    }
    return () => unsub();
  }, [selectedConv?.id, actorRole]);

  if (!firebaseUser) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <MessageSquare className="w-10 h-10 text-[#0F2A4A] mx-auto" />
        <h1 className="font-display text-2xl font-bold text-[#0F2A4A]">NAVODAYA MART Help Desk</h1>
        <p className="text-sm text-slate-600">
          Sign in as a Customer or Seller to message sellers, report issues, or contact the platform owner.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('login')}
          className="px-6 py-3 rounded-xl bg-[#0F2A4A] text-white text-sm font-semibold"
        >
          Sign In to Open Help Desk
        </button>
      </div>
    );
  }

  const handleCreateConversation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !firstMessage.trim()) return;
    setBusy(true);
    try {
      const chosenSeller = sellers.find((s) => s.sellerId === targetSellerId);
      const sellerName =
        targetSellerId === 'owner_platform_support'
          ? 'Platform Owner Support'
          : chosenSeller?.storeName || prefillTicket?.sellerName || 'Campus Seller';

      const newId = await createHelpDeskConversation({
        customerId: actorRole === 'seller' ? 'owner_platform_support' : firebaseUser.uid,
        customerName: profile?.displayName || firebaseUser.displayName || 'Campus Member',
        sellerId: actorRole === 'seller' ? firebaseUser.uid : targetSellerId,
        sellerName: actorRole === 'seller' ? chosenSeller?.storeName || 'Seller' : sellerName,
        subject: subject.trim(),
        orderNumber: orderNumber.trim(),
        initialMessage: firstMessage.trim(),
        senderUid: firebaseUser.uid,
        senderName: profile?.displayName || firebaseUser.displayName || 'User',
        senderRole: actorRole,
      });

      setSelectedConvId(newId);
      setShowNewForm(false);
      setSubject('');
      setOrderNumber('');
      setFirstMessage('');
      onClearPrefill();
    } finally {
      setBusy(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedConv || !replyText.trim()) return;
    const text = replyText.trim();
    setReplyText('');
    await sendHelpDeskMessage({
      conv: selectedConv,
      senderUid: firebaseUser.uid,
      senderName: profile?.displayName || firebaseUser.displayName || (isOwner ? 'Owner' : 'User'),
      senderRole: actorRole,
      text,
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-medium text-amber-800">
            Real-Time Support · Customers, Sellers &amp; Owner
          </p>
          <h1 className="font-display text-3xl font-bold text-[#0F2A4A]">Help Desk &amp; Complaints</h1>
        </div>

        <button
          type="button"
          onClick={() => setShowNewForm((v) => !v)}
          className="px-4 py-2.5 rounded-lg bg-[#0F2A4A] text-white text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>{showNewForm ? 'Close Ticket Form' : 'New Ticket / Message'}</span>
        </button>
      </div>

      {showNewForm && (
        <form
          onSubmit={handleCreateConversation}
          className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
        >
          <h2 className="font-display text-lg font-bold text-slate-900">
            Start a Conversation or Report an Issue
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Recipient</label>
              <select
                value={targetSellerId}
                onChange={(e) => setTargetSellerId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
              >
                <option value="owner_platform_support">Platform Owner (Complaint / Support)</option>
                {sellers.map((s) => (
                  <option key={s.sellerId} value={s.sellerId}>
                    Seller: {s.storeName}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Subject *</label>
              <input
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Uniform size, delivery, payment query..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Order ID (Optional)</label>
              <input
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="NM-2026..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">Message *</label>
            <textarea
              required
              rows={3}
              value={firstMessage}
              onChange={(e) => setFirstMessage(e.target.value)}
              placeholder="Describe your question or issue clearly..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="px-5 py-2.5 rounded-lg bg-[#0F2A4A] text-white text-xs font-semibold"
          >
            {busy ? 'Creating...' : 'Send Message'}
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Conversation List */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 font-display text-sm font-bold text-slate-900">
            Conversations ({conversations.length})
          </div>
          <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
            {conversations.length === 0 ? (
              <p className="p-6 text-xs text-slate-500 text-center">
                No conversations yet. Create a new ticket above.
              </p>
            ) : (
              conversations.map((c) => {
                const unread =
                  (actorRole === 'customer' && c.unreadByCustomer) ||
                  (actorRole === 'seller' && c.unreadBySeller) ||
                  (actorRole === 'owner' && c.unreadByOwner);
                const active = selectedConv?.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedConvId(c.id)}
                    className={`w-full text-left p-4 space-y-1 transition-colors ${
                      active ? 'bg-slate-100' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#0F2A4A] truncate">{c.subject}</span>
                      <span className="font-medium text-slate-500 shrink-0">{c.complaintStatus}</span>
                    </div>
                    <p className="text-xs text-slate-600 truncate">
                      {c.customerName} ↔ {c.sellerName}
                    </p>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="truncate">{c.lastMessage}</span>
                      {unread && <span className="font-semibold text-amber-700 shrink-0">Unread</span>}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Active Chat Thread */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl flex flex-col min-h-[520px]">
          {!selectedConv ? (
            <div className="flex-1 flex items-center justify-center p-8 text-sm text-slate-500">
              Select a conversation to view real-time messages.
            </div>
          ) : (
            <>
              <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900">
                    {selectedConv.subject}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {selectedConv.customerName} · {selectedConv.sellerName}
                    {selectedConv.orderNumber ? ` · Order ${selectedConv.orderNumber}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {(['Open', 'In Progress', 'Resolved'] as ComplaintStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => updateConversationStatus(selectedConv.id, st)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${
                        selectedConv.complaintStatus === st
                          ? 'bg-[#0F2A4A] text-white border-[#0F2A4A]'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 p-5 space-y-3 overflow-y-auto max-h-[380px] bg-slate-50/50">
                {messages.map((m) => {
                  const mine = m.senderUid === firebaseUser.uid;
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[80%] rounded-xl px-4 py-2.5 text-sm ${
                          mine
                            ? 'bg-[#0F2A4A] text-white'
                            : 'bg-white border border-slate-200 text-slate-900'
                        }`}
                      >
                        <p className="text-[11px] opacity-75 mb-0.5">
                          {m.senderName} ({m.senderRole})
                        </p>
                        <p className="leading-relaxed">{m.text}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <form
                onSubmit={handleSendReply}
                className="p-4 border-t border-slate-200 flex gap-3 items-center"
              >
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write a real-time message..."
                  className="flex-1 px-4 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
                <button
                  type="submit"
                  disabled={!replyText.trim()}
                  className="px-5 py-2.5 rounded-lg bg-[#0F2A4A] text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send</span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
