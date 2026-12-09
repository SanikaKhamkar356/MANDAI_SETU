import { useCallback, useEffect, useState } from 'react';
import { Loader2, MessageSquare, Send, ShieldAlert } from 'lucide-react';
import { Modal } from '../ui/Primitives';
import { useApp } from '../../context/AppContext';
import {
  listInquiryMessages,
  sendInquiryMessage,
} from '../../services/buyerMarketplaceService';
import type { InquiryMessage, MarketplaceInquiry } from '../../types/mandisetu';

export function InquiryModal({
  inquiry,
  onClose,
}: {
  inquiry: MarketplaceInquiry | null;
  onClose: () => void;
}) {
  const { profile, pushToast } = useApp();
  const [messages, setMessages] = useState<InquiryMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  const loadMsgs = useCallback(async () => {
    if (!inquiry) return;
    setLoading(true);
    try {
      const list = await listInquiryMessages(inquiry.id);
      setMessages(list);
    } catch (err) {
      pushToast(
        'Could not load inquiry messages',
        err instanceof Error ? err.message : 'Error',
        'warning'
      );
    } finally {
      setLoading(false);
    }
  }, [inquiry, pushToast]);

  useEffect(() => {
    loadMsgs();
  }, [loadMsgs]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inquiry || !text.trim()) return;
    setSending(true);
    try {
      const msg = await sendInquiryMessage(inquiry, text, profile);
      setMessages((prev) => [...prev, msg]);
      setText('');
    } catch (err) {
      pushToast('Send Failed', err instanceof Error ? err.message : 'Error', 'warning');
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal
      open={Boolean(inquiry)}
      onClose={onClose}
      title={`Secure Inquiry · ${inquiry?.reqCode ?? ''}`}
      subtitle={
        inquiry
          ? `${inquiry.buyerBusinessName} ↔ ${inquiry.sellerName} (${inquiry.commodity})`
          : undefined
      }
    >
      <div className="space-y-3">
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-[11px] text-emerald-950 flex items-start gap-2">
          <ShieldAlert className="h-3.5 w-3.5 text-emerald-700 shrink-0 mt-0.5" />
          <span>
            Private 1-to-1 inquiry channel. Personal phone numbers, email addresses, and bank details are hidden from public listings.
          </span>
        </div>

        <div className="rounded-xl border border-[#E3DEC9] bg-[#FAF9F5] p-3 h-56 overflow-y-auto space-y-2">
          {loading ? (
            <div className="h-full flex items-center justify-center text-xs text-[#5A7264]">
              <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> Loading messages...
            </div>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center text-xs text-[#5A7264]">
              <MessageSquare className="h-5 w-5 mb-1 text-emerald-700" />
              <p>Start a secure inquiry about quality, moisture, packaging, or pickup schedule.</p>
            </div>
          ) : (
            messages.map((m) => {
              const isMe = m.senderUid === profile.uid;
              return (
                <div
                  key={m.id}
                  className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-3 py-2 text-xs space-y-0.5 ${
                      isMe
                        ? 'bg-[#0B3B24] text-white'
                        : 'bg-white border border-[#DED8C8] text-[#11241A]'
                    }`}
                  >
                    <div
                      className={`text-[10px] font-bold ${
                        isMe ? 'text-emerald-200' : 'text-[#5A7264]'
                      }`}
                    >
                      {m.senderLabel} · {m.senderRole.toUpperCase()}
                    </div>
                    <p>{m.text}</p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <form onSubmit={handleSend} className="flex items-center gap-2">
          <input
            type="text"
            maxLength={500}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Ask about delivery terms, grading, or schedule..."
            className="flex-1 min-h-[42px] px-3.5 rounded-xl border border-[#CFC9B8] bg-white text-xs font-semibold"
          />
          <button
            type="submit"
            disabled={sending || !text.trim()}
            className="min-h-[42px] px-4 rounded-xl bg-[#0B3B24] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            <span>Send</span>
          </button>
        </form>
      </div>
    </Modal>
  );
}
