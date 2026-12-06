import React, { useState } from 'react';
import { useChat } from '../context/ChatContext';
import {
  Phone,
  Video,
  MoreVertical,
  ShieldCheck,
  Lock,
  ArrowRight,
  Maximize,
  Minimize,
  Trash2,
  Ban,
  Timer,
} from 'lucide-react';
import { useFullscreen } from '../hooks/useFullscreen';

interface ChatHeaderProps {
  onBackToSidebar?: () => void;
}

export const ChatHeader: React.FC<ChatHeaderProps> = ({ onBackToSidebar }) => {
  const { activeContact, startCall, openSafetyModal, deleteChat, appPreferences, toggleBlockContact, theme } = useChat();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isDeleteChatModalOpen, setIsDeleteChatModalOpen] = useState(false);
  const [headerNotice, setHeaderNotice] = useState<string | null>(null);
  const { isFullscreen, toggleFullscreen } = useFullscreen();

  if (!activeContact) return null;

  const isLight = theme === 'light';
  const isBlocked =
    !activeContact.isGroup && appPreferences.blockedContactIds.includes(activeContact.id);

  const handleCallAttempt = (type: 'audio' | 'video') => {
    if (isBlocked) {
      setHeaderNotice('جهة الاتصال محظورة — قم بإلغاء الحظر من القائمة لإجراء المكالمة.');
      setTimeout(() => setHeaderNotice(null), 3200);
      return;
    }
    startCall(activeContact, type);
  };

  return (
    <header
      className={`h-16 px-4 flex items-center justify-between border-b select-none shrink-0 z-20 safe-pt relative ${
        isLight
          ? 'bg-[#f0f2f5] text-slate-600 border-slate-200'
          : 'bg-[#202c33] text-[#aebac1] border-[#222d34]'
      }`}
    >
      {headerNotice && (
        <div className="absolute top-[68px] left-1/2 -translate-x-1/2 z-40 px-3.5 py-2 rounded-xl bg-amber-500/95 text-white text-xs font-semibold shadow-xl whitespace-nowrap max-w-[92vw] truncate">
          {headerNotice}
        </div>
      )}

      {/* Contact Profile & Status */}
      <div className="flex items-center gap-3 min-w-0">
        {/* Mobile Back Button */}
        {onBackToSidebar && (
          <button
            onClick={onBackToSidebar}
            className={`md:hidden p-1.5 -mr-1 rounded-full transition-colors ${
              isLight ? 'hover:bg-slate-200 text-slate-600' : 'hover:bg-[#374248] text-[#aebac1]'
            }`}
            title="الرجوع للقائمة"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
        )}

        {/* Avatar */}
        <div
          onClick={() => openSafetyModal(activeContact)}
          className="relative cursor-pointer shrink-0"
          title="عرض معلومات التشفير والحساب"
        >
          <img
            src={activeContact.avatar}
            alt={activeContact.name}
            className="w-10 h-10 rounded-full object-cover"
          />
          {activeContact.isOnline && !isBlocked && (
            <span
              className={`absolute bottom-0 left-0 w-2.5 h-2.5 rounded-full bg-[#00a884] ring-2 ${
                isLight ? 'ring-[#f0f2f5]' : 'ring-[#202c33]'
              }`}
            />
          )}
        </div>

        {/* Name and Online indicator */}
        <div
          onClick={() => openSafetyModal(activeContact)}
          className="cursor-pointer min-w-0"
        >
          <div className="flex items-center gap-1.5">
            <h2 className={`text-sm font-semibold truncate ${isLight ? 'text-slate-900' : 'text-[#e9edef]'}`}>
              {activeContact.name}
            </h2>
            {isBlocked && (
              <span className="text-[10px] text-amber-400 bg-amber-500/15 px-1.5 py-0.5 rounded-full border border-amber-500/30 font-medium shrink-0">
                محظور
              </span>
            )}
            <button
              onClick={(e) => {
                e.stopPropagation();
                openSafetyModal(activeContact);
              }}
              title="محادثة مشفرة تماماً - انقر للتحقق من رمز الأمان"
              className="hidden sm:flex items-center gap-1 text-[10px] text-[#00a884] bg-[#00a884]/15 px-2 py-0.5 rounded-full border border-[#00a884]/30 font-medium shrink-0"
            >
              <Lock className="w-2.5 h-2.5" />
              <span>مشفرة بالكامل</span>
            </button>
            {appPreferences.disappearingTimer !== 'off' && (
              <span
                title="الرسائل ذاتية الاختفاء مفعّلة"
                className="hidden md:inline-flex items-center gap-1 text-[10px] text-[#00a884] bg-[#00a884]/10 px-1.5 py-0.5 rounded-full shrink-0"
              >
                <Timer className="w-2.5 h-2.5" />
                <span>مؤقتة</span>
              </span>
            )}
          </div>
          <span className="text-xs text-[#8696a0] block truncate">
            {isBlocked
              ? 'جهة اتصال محظورة'
              : activeContact.username
              ? `@${activeContact.username} · ${activeContact.isOnline ? 'متصل الآن' : activeContact.lastSeen}`
              : activeContact.isOnline
              ? 'متصل الآن'
              : activeContact.lastSeen}
          </span>
        </div>
      </div>

      {/* Action Buttons: Audio Call, Video Call, Safety Modal, Menu */}
      <div className="flex items-center gap-1 sm:gap-2">
        {/* Fullscreen Button */}
        <button
          onClick={toggleFullscreen}
          title={isFullscreen ? 'الخروج من ملء الشاشة' : 'تشغيل بملء الشاشة على الجوال'}
          className={`p-2.5 rounded-full hover:text-[#00a884] transition-colors ${
            isLight ? 'hover:bg-slate-200 text-slate-600' : 'hover:bg-[#374248] text-[#aebac1]'
          }`}
        >
          {isFullscreen ? <Minimize className="w-5 h-5 text-[#00a884]" /> : <Maximize className="w-5 h-5" />}
        </button>

        {/* Video Call */}
        <button
          onClick={() => handleCallAttempt('video')}
          title={isBlocked ? 'جهة الاتصال محظورة' : 'مكالمة فيديو مشفرة'}
          className={`p-2.5 rounded-full transition-colors ${
            isBlocked
              ? 'opacity-50 text-[#8696a0]'
              : isLight
              ? 'hover:bg-slate-200 text-slate-600 hover:text-[#00a884]'
              : 'hover:bg-[#374248] text-[#aebac1] hover:text-[#00a884]'
          }`}
        >
          <Video className="w-5 h-5" />
        </button>

        {/* Audio Call */}
        <button
          onClick={() => handleCallAttempt('audio')}
          title={isBlocked ? 'جهة الاتصال محظورة' : 'مكالمة صوتية مشفرة'}
          className={`p-2.5 rounded-full transition-colors ${
            isBlocked
              ? 'opacity-50 text-[#8696a0]'
              : isLight
              ? 'hover:bg-slate-200 text-slate-600 hover:text-[#00a884]'
              : 'hover:bg-[#374248] text-[#aebac1] hover:text-[#00a884]'
          }`}
        >
          <Phone className="w-4 h-4" />
        </button>

        {/* Safety Number Button */}
        <button
          onClick={() => openSafetyModal(activeContact)}
          title="التحقق من رمز أمان التشفير (Safety Number)"
          className={`p-2.5 rounded-full hover:text-[#00a884] transition-colors ${
            isLight ? 'hover:bg-slate-200 text-slate-600' : 'hover:bg-[#374248] text-[#aebac1]'
          }`}
        >
          <ShieldCheck className="w-5 h-5 text-[#00a884]" />
        </button>

        {/* Menu dropdown */}
        <div className="relative">
          <button
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className={`p-2.5 rounded-full transition-colors ${
              isLight ? 'hover:bg-slate-200 text-slate-600' : 'hover:bg-[#374248] text-[#aebac1]'
            }`}
          >
            <MoreVertical className="w-5 h-5" />
          </button>

          {isMenuOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setIsMenuOpen(false)} />
              <div
                className={`absolute left-0 top-12 w-52 rounded-xl shadow-xl border py-2 z-50 text-xs ${
                  isLight
                    ? 'bg-white border-slate-200 text-slate-700'
                    : 'bg-[#233138] border-[#374248] text-[#d1d7db]'
                }`}
              >
                <button
                  onClick={() => {
                    openSafetyModal(activeContact);
                    setIsMenuOpen(false);
                  }}
                  className={`w-full text-right px-4 py-2 flex items-center gap-2 ${
                    isLight ? 'hover:bg-slate-100' : 'hover:bg-[#182229]'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5 text-[#00a884]" />
                  فحص رمز أمان التشفير
                </button>
                <button
                  onClick={() => {
                    startCall(activeContact, 'video');
                    setIsMenuOpen(false);
                  }}
                  className={`w-full text-right px-4 py-2 flex items-center gap-2 ${
                    isLight ? 'hover:bg-slate-100' : 'hover:bg-[#182229]'
                  }`}
                >
                  <Video className="w-3.5 h-3.5" />
                  مكالمة فيديو
                </button>
                <button
                  onClick={() => {
                    startCall(activeContact, 'audio');
                    setIsMenuOpen(false);
                  }}
                  className={`w-full text-right px-4 py-2 flex items-center gap-2 ${
                    isLight ? 'hover:bg-slate-100' : 'hover:bg-[#182229]'
                  }`}
                >
                  <Phone className="w-3.5 h-3.5" />
                  مكالمة صوتية
                </button>
                {!activeContact.isGroup && (
                  <button
                    onClick={() => {
                      toggleBlockContact(activeContact.id);
                      setIsMenuOpen(false);
                    }}
                    className={`w-full text-right px-4 py-2 flex items-center gap-2 ${
                      isLight ? 'hover:bg-slate-100 text-amber-600' : 'hover:bg-[#182229] text-amber-300'
                    }`}
                  >
                    <Ban className="w-3.5 h-3.5" />
                    {isBlocked ? 'إلغاء حظر جهة الاتصال' : 'حظر جهة الاتصال'}
                  </button>
                )}
                <button
                  onClick={() => {
                    setIsMenuOpen(false);
                    setIsDeleteChatModalOpen(true);
                  }}
                  className={`w-full text-right px-4 py-2 text-rose-400 flex items-center gap-2 border-t mt-1 pt-2 ${
                    isLight ? 'hover:bg-slate-100 border-slate-200' : 'hover:bg-[#182229] border-[#374248]'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  حذف المحادثة بالكامل
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* In-App Delete Chat Confirmation Modal */}
      {isDeleteChatModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setIsDeleteChatModalOpen(false)}
        >
          <div
            onClick={e => e.stopPropagation()}
            className={`w-full max-w-xs rounded-2xl p-5 border shadow-2xl ${
              isLight
                ? 'bg-white border-slate-200 text-slate-900'
                : 'bg-[#222e35] border-[#374248] text-[#e9edef]'
            }`}
          >
            <div className="flex items-center gap-2 text-rose-500 mb-2">
              <Trash2 className="w-5 h-5 shrink-0" />
              <h3 className="text-sm font-bold">حذف المحادثة بالكامل؟</h3>
            </div>
            <p className={`text-xs leading-relaxed mb-4 ${isLight ? 'text-slate-600' : 'text-[#8696a0]'}`}>
              سيتم حذف جميع الرسائل المشفرة في محادثتك مع{' '}
              <span className={`font-semibold ${isLight ? 'text-slate-900' : 'text-[#e9edef]'}`}>{activeContact.name}</span>{' '}
              من هذا الجهاز نهائياً.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                onClick={() => setIsDeleteChatModalOpen(false)}
                className={`px-4 py-2 rounded-xl text-xs transition-colors ${
                  isLight ? 'text-slate-600 hover:text-slate-900' : 'text-[#8696a0] hover:text-[#d1d7db]'
                }`}
              >
                إلغاء
              </button>
              <button
                onClick={() => {
                  deleteChat(activeContact.id);
                  setIsDeleteChatModalOpen(false);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition-colors"
              >
                حذف المحادثة
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
