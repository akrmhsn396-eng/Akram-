import React, { useState } from 'react';
import { useChat } from '../context/ChatContext';
import {
  Phone,
  Video,
  Search,
  MoreVertical,
  ShieldCheck,
  Lock,
  ArrowRight,
  Info,
  Maximize,
  Minimize,
  Trash2,
} from 'lucide-react';
import { useFullscreen } from '../hooks/useFullscreen';

interface ChatHeaderProps {
  onBackToSidebar?: () => void;
}

export const ChatHeader: React.FC<ChatHeaderProps> = ({ onBackToSidebar }) => {
  const { activeContact, startCall, openSafetyModal, deleteChat } = useChat();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { isFullscreen, toggleFullscreen } = useFullscreen();

  if (!activeContact) return null;

  return (
    <header className="h-16 px-4 flex items-center justify-between bg-[#202c33] dark:bg-[#202c33] text-[#aebac1] border-b border-[#222d34] select-none shrink-0 z-20 safe-pt">
      {/* Contact Profile & Status */}
      <div className="flex items-center gap-3 min-w-0">
        {/* Mobile Back Button */}
        {onBackToSidebar && (
          <button
            onClick={onBackToSidebar}
            className="md:hidden p-1.5 -mr-1 hover:bg-[#374248] rounded-full text-[#aebac1] transition-colors"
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
          {activeContact.isOnline && (
            <span className="absolute bottom-0 left-0 w-2.5 h-2.5 rounded-full bg-[#00a884] ring-2 ring-[#202c33]" />
          )}
        </div>

        {/* Name and Online indicator */}
        <div
          onClick={() => openSafetyModal(activeContact)}
          className="cursor-pointer min-w-0"
        >
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-[#e9edef] truncate">
              {activeContact.name}
            </h2>
            <button
              onClick={(e) => {
                e.stopPropagation();
                openSafetyModal(activeContact);
              }}
              title="محادثة مشفرة تماماً - انقر للتحقق من رمز الأمان"
              className="hidden sm:flex items-center gap-1 text-[10px] text-[#00a884] bg-[#00a884]/15 px-2 py-0.5 rounded-full border border-[#00a884]/30 font-medium"
            >
              <Lock className="w-2.5 h-2.5" />
              <span>مشفرة بالكامل</span>
            </button>
          </div>
          <span className="text-xs text-[#8696a0] block truncate">
            {activeContact.isOnline ? 'متصل الآن' : activeContact.lastSeen}
          </span>
        </div>
      </div>

      {/* Action Buttons: Audio Call, Video Call, Safety Modal, Menu */}
      <div className="flex items-center gap-1 sm:gap-2">
        {/* Fullscreen Button */}
        <button
          onClick={toggleFullscreen}
          title={isFullscreen ? 'الخروج من ملء الشاشة' : 'تشغيل بملء الشاشة على الجوال'}
          className="p-2.5 hover:bg-[#374248] rounded-full text-[#aebac1] hover:text-[#00a884] transition-colors"
        >
          {isFullscreen ? <Minimize className="w-5 h-5 text-[#00a884]" /> : <Maximize className="w-5 h-5" />}
        </button>

        {/* Video Call */}
        <button
          onClick={() => startCall(activeContact, 'video')}
          title="مكالمة فيديو مشفرة"
          className="p-2.5 hover:bg-[#374248] rounded-full text-[#aebac1] hover:text-[#00a884] transition-colors"
        >
          <Video className="w-5 h-5" />
        </button>

        {/* Audio Call */}
        <button
          onClick={() => startCall(activeContact, 'audio')}
          title="مكالمة صوتية مشفرة"
          className="p-2.5 hover:bg-[#374248] rounded-full text-[#aebac1] hover:text-[#00a884] transition-colors"
        >
          <Phone className="w-4 h-4" />
        </button>

        {/* Safety Number Button */}
        <button
          onClick={() => openSafetyModal(activeContact)}
          title="التحقق من رمز أمان التشفير (Safety Number)"
          className="p-2.5 hover:bg-[#374248] rounded-full text-[#aebac1] hover:text-[#00a884] transition-colors"
        >
          <ShieldCheck className="w-5 h-5 text-[#00a884]" />
        </button>

        {/* Menu dropdown */}
        <div className="relative">
          <button
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="p-2.5 hover:bg-[#374248] rounded-full text-[#aebac1] transition-colors"
          >
            <MoreVertical className="w-5 h-5" />
          </button>

          {isMenuOpen && (
            <div className="absolute left-0 top-12 w-48 bg-[#233138] rounded-xl shadow-xl border border-[#374248] py-2 z-50 text-xs text-[#d1d7db]">
              <button
                onClick={() => {
                  openSafetyModal(activeContact);
                  setIsMenuOpen(false);
                }}
                className="w-full text-right px-4 py-2 hover:bg-[#182229] flex items-center gap-2"
              >
                <Lock className="w-3.5 h-3.5 text-[#00a884]" />
                فحص رمز أمان التشفير
              </button>
              <button
                onClick={() => {
                  startCall(activeContact, 'video');
                  setIsMenuOpen(false);
                }}
                className="w-full text-right px-4 py-2 hover:bg-[#182229] flex items-center gap-2"
              >
                <Video className="w-3.5 h-3.5" />
                مكالمة فيديو
              </button>
              <button
                onClick={() => {
                  startCall(activeContact, 'audio');
                  setIsMenuOpen(false);
                }}
                className="w-full text-right px-4 py-2 hover:bg-[#182229] flex items-center gap-2"
              >
                <Phone className="w-3.5 h-3.5" />
                مكالمة صوتية
              </button>
              <button
                onClick={() => {
                  if (confirm(`هل أنت متأكد من حذف محادثة ${activeContact.name} بالكامل؟`)) {
                    deleteChat(activeContact.id);
                  }
                  setIsMenuOpen(false);
                }}
                className="w-full text-right px-4 py-2 hover:bg-[#182229] text-rose-400 flex items-center gap-2 border-t border-[#374248] mt-1 pt-2"
              >
                <Trash2 className="w-3.5 h-3.5" />
                حذف المحادثة بالكامل
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
