import React, { useEffect, useState } from 'react';
import { useChat } from '../context/ChatContext';
import {
  X,
  QrCode,
  CheckCircle,
  Copy,
  Check,
  ShieldCheck,
  ScanLine,
} from 'lucide-react';
import { cryptoService } from '../services/cryptoService';

export const SafetyNumberModal: React.FC = () => {
  const { isSafetyModalOpen, setIsSafetyModalOpen, selectedContactForSafety, userProfile } = useChat();
  const [copied, setCopied] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [activeTab, setActiveTab] = useState<'qr' | 'digits'>('qr');

  useEffect(() => {
    setIsVerified(false);
    setCopied(false);
  }, [selectedContactForSafety?.id, isSafetyModalOpen]);

  if (!isSafetyModalOpen || !selectedContactForSafety) return null;

  const contact = selectedContactForSafety;
  const isSelf =
    contact.id === userProfile.id || Boolean(userProfile.uid && contact.id === userProfile.uid);
  const safetyNumber = contact.safetyNumber;
  const qrMatrix = cryptoService.generateQrMatrix(safetyNumber);

  // Group 60 digits into 4 rows of 3 blocks (each block is 5 digits)
  const blocks = safetyNumber.split(' ');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(safetyNumber.replace(/\s+/g, ''));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors in restricted contexts
    }
  };

  const handleConfirmMatch = () => {
    setIsVerified(true);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 select-none animate-in fade-in duration-150">
      <div className="settings-theme-scope w-full max-w-md bg-[#222e35] rounded-3xl p-6 border border-[#374248] shadow-2xl text-slate-100 flex flex-col max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#374248]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#00a884]" />
            <h2 className="text-base font-bold text-[#e9edef]">
              {isSelf ? 'رمز الأمان والهوية المشفرة الخاص بي' : 'التحقق من رمز أمان التشفير'}
            </h2>
          </div>
          <button
            onClick={() => setIsSafetyModalOpen(false)}
            className="p-1.5 text-[#8696a0] hover:text-[#d1d7db] rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Contact Header */}
        <div className="flex items-center gap-3 my-4 p-3 bg-[#111b21] rounded-2xl border border-[#2a3942]">
          <img
            src={contact.avatar}
            alt={contact.name}
            className="w-12 h-12 rounded-full object-cover ring-2 ring-[#00a884]/40"
          />
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-[#e9edef] truncate">{contact.name}</h3>
            <div className="flex flex-wrap items-center gap-2 mt-0.5">
              <span className="text-xs text-[#8696a0] font-mono" dir="ltr">{contact.phone}</span>
              {(contact.username || (isSelf && userProfile.username)) && (
                <span className="text-[11px] font-mono text-[#00a884]" dir="ltr">
                  @{contact.username || userProfile.username}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Informational Notice */}
        <p className="text-xs text-[#8696a0] leading-relaxed mb-4 text-center">
          {isSelf ? (
            <>
              هذا هو رمز الأمان العام المرتبط بملفك الشخصي (<span className="text-[#e9edef] font-medium">{contact.name}</span>). يمكن لجهات اتصالك مسح الرمز للتحقق من هويتك المشفرة.
            </>
          ) : (
            <>
              الرسائل والمكالمات مع <span className="text-[#e9edef] font-medium">{contact.name}</span> مشفرة تماماً طرفاً لطرف (E2EE). للتحقق من أمان المحادثة، امسح الرمز أو طابق الأرقام أدناه.
            </>
          )}
        </p>

        {/* Segmented Control: QR / Digits */}
        <div className="flex items-center bg-[#111b21] p-1 rounded-xl mb-4 text-xs font-medium">
          <button
            onClick={() => setActiveTab('qr')}
            className={`flex-1 py-1.5 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'qr'
                ? 'bg-[#00a884] text-white shadow-sm'
                : 'text-[#8696a0] hover:text-[#d1d7db]'
            }`}
          >
            <QrCode className="w-4 h-4" />
            <span>رمز الـ QR</span>
          </button>
          <button
            onClick={() => setActiveTab('digits')}
            className={`flex-1 py-1.5 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'digits'
                ? 'bg-[#00a884] text-white shadow-sm'
                : 'text-[#8696a0] hover:text-[#d1d7db]'
            }`}
          >
            <ScanLine className="w-4 h-4" />
            <span>أرقام الأمان (60 رقماً)</span>
          </button>
        </div>

        {/* TAB 1: QR CODE */}
        {activeTab === 'qr' && (
          <div className="flex flex-col items-center justify-center p-4 bg-white rounded-2xl shadow-inner mx-auto mb-4">
            <svg
              viewBox={`0 0 ${qrMatrix.length} ${qrMatrix.length}`}
              className="w-48 h-48 sm:w-56 sm:h-56"
              shapeRendering="crispEdges"
            >
              {qrMatrix.map((row, y) =>
                row.map((isDark, x) => (
                  <rect
                    key={`${x}-${y}`}
                    x={x}
                    y={y}
                    width={1}
                    height={1}
                    fill={isDark ? '#0b141a' : '#ffffff'}
                  />
                ))
              )}
            </svg>
            <span className="text-[10px] text-slate-500 font-mono mt-2">
              Akram-WhatsApp-E2EE-Verified
            </span>
          </div>
        )}

        {/* TAB 2: 60-DIGIT SAFETY NUMBER */}
        {activeTab === 'digits' && (
          <div className="grid grid-cols-3 gap-2 p-3 bg-[#111b21] rounded-2xl border border-[#2a3942] mb-4">
            {blocks.map((block, idx) => (
              <div
                key={idx}
                className="text-center font-mono text-xs sm:text-sm font-semibold tracking-wider text-[#00a884] py-1 px-1 bg-[#182229] rounded border border-[#2a3942]"
              >
                {block}
              </div>
            ))}
          </div>
        )}

        {/* Verification Status Banner */}
        {isVerified ? (
          <div className="flex items-center gap-2 p-3 bg-[#00a884]/20 border border-[#00a884] rounded-xl text-xs text-[#00a884] mb-4">
            <CheckCircle className="w-4 h-4 shrink-0" />
            <span className="font-semibold">
              تم التحقق من تطابق رقم الأمان بنجاح! هذه المحادثة آمنة 100%.
            </span>
          </div>
        ) : (
          <button
            onClick={handleConfirmMatch}
            className="w-full py-2.5 px-4 bg-[#00a884] hover:bg-[#008f6f] text-white text-xs font-semibold rounded-xl transition-all shadow-md mb-3 flex items-center justify-center gap-2 active:scale-[0.98]"
          >
            <ScanLine className="w-4 h-4" />
            <span>تأكيد مطابقة رمز الأمان</span>
          </button>
        )}

        {/* Copy Button */}
        <div className="flex items-center justify-between text-xs text-[#8696a0] pt-2 border-t border-[#374248]">
          <span className="font-mono text-[11px] truncate max-w-[200px]">
            {contact.publicKeyFingerprint}
          </span>
          <button
            onClick={handleCopy}
            className="flex items-center gap-1.5 text-[#00a884] hover:underline"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>تم النسخ!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>نسخ الأرقام</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
