import React, { useState } from 'react';
import { useChat } from '../context/ChatContext';
import {
  HardDrive,
  CheckCircle2,
  MessageSquare,
  Sparkles,
  PieChart as PieChartIcon,
} from 'lucide-react';
import { clearServiceWorkerCaches } from '../services/storageAnalyticsService';
import { StorageStatsModal } from './StorageStatsModal';

export const StorageUsageStats: React.FC = () => {
  const { messages } = useChat();
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const totalMessagesCount = Object.values(messages).reduce(
    (acc, msgs) => acc + (Array.isArray(msgs) ? msgs.length : 0),
    0
  );

  const handleClearSwCaches = async () => {
    try {
      await clearServiceWorkerCaches();
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map(r => r.unregister()));
      }
      setSuccessMsg('تم مسح ذاكرة التخزين المؤقت لـ Service Worker و Workbox وإلغاء تسجيل الخدمة بنجاح.');
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch {
      setSuccessMsg('حدث خطأ أثناء مسح التخزين المؤقت.');
    }
  };

  return (
    <div className="space-y-4 select-none">
      {successMsg && (
        <div className="p-3 rounded-xl bg-[#00a884]/15 border border-[#00a884]/35 text-xs text-[#00a884] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Top Status Card matching reference image */}
      <div className="p-5 rounded-2xl bg-[#111b21] border border-[#2a3942] text-center space-y-2.5 shadow-lg">
        <div className="w-10 h-10 rounded-xl bg-[#202c33] border border-[#374248] text-[#00a884] flex items-center justify-center mx-auto">
          <MessageSquare className="w-5 h-5" />
        </div>
        <p className="text-xs text-[#8696a0]">
          {totalMessagesCount === 0
            ? 'لا توجد رسائل أو محادثات مخزنة حالياً.'
            : `لديك ${totalMessagesCount} رسالة مخزنة في المحادثات.`}
        </p>
      </div>

      {/* Three Feature Cards Matching Reference Image */}
      <div className="space-y-3">
        {/* Card 1: Storage Stats Overview */}
        <div className="p-4 rounded-2xl bg-[#111b21] border border-[#2a3942] flex items-center justify-between gap-3 shadow-lg">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-12 h-12 rounded-xl bg-[#202c33] border border-[#374248] text-sky-400 flex items-center justify-center shrink-0">
              <HardDrive className="w-6 h-6" />
            </div>
            <div className="min-w-0 flex-1">
              <h4 className="text-sm font-bold text-[#e9edef] leading-snug">إحصائيات التخزين المحلي</h4>
              <p className="text-xs text-[#8696a0] leading-relaxed mt-0.5">متابعة حجم التطبيق الفعلي والموارد المخبأة</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="px-4 py-2 rounded-full bg-sky-500 hover:bg-sky-600 active:scale-95 text-white text-xs font-bold shrink-0 transition-all shadow-md shadow-sky-500/20"
          >
            عرض الإحصائيات
          </button>
        </div>

        {/* Card 2: Chats Storage Management */}
        <div className="p-4 rounded-2xl bg-[#111b21] border border-[#2a3942] flex items-center justify-between gap-3 shadow-lg">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-12 h-12 rounded-xl bg-[#202c33] border border-[#374248] text-[#00a884] flex items-center justify-center shrink-0">
              <PieChartIcon className="w-6 h-6" />
            </div>
            <div className="min-w-0 flex-1">
              <h4 className="text-sm font-bold text-[#e9edef] leading-snug">حجم التخزين لكل محادثة</h4>
              <p className="text-xs text-[#8696a0] leading-relaxed mt-0.5">عرض حجم كل محادثة والوسائط وتنظيف القديم</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="px-4 py-2 rounded-full bg-[#00a884] hover:bg-[#008f6f] active:scale-95 text-white text-xs font-bold shrink-0 transition-all shadow-md shadow-[#00a884]/20"
          >
            إدارة المحادثات
          </button>
        </div>

        {/* Card 3: Service Worker Cache Refresh & Fix */}
        <div className="p-4 rounded-2xl bg-[#111b21] border border-[#2a3942] flex items-center justify-between gap-3 shadow-lg">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-12 h-12 rounded-xl bg-[#202c33] border border-[#374248] text-amber-400 flex items-center justify-center shrink-0">
              <Sparkles className="w-6 h-6" />
            </div>
            <div className="min-w-0 flex-1">
              <h4 className="text-sm font-bold text-[#e9edef] leading-snug">تحديث ذاكرة Service Worker</h4>
              <p className="text-xs text-[#8696a0] leading-relaxed mt-0.5">مسح الكاش يدوياً وإعادة جلب أحدث إصدار</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleClearSwCaches()}
            className="px-4 py-2 rounded-full bg-amber-600 hover:bg-amber-700 active:scale-95 text-white text-xs font-bold shrink-0 transition-all shadow-md shadow-amber-600/20"
          >
            إصلاح وتحديث
          </button>
        </div>
      </div>

      <StorageStatsModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
    </div>
  );
};
