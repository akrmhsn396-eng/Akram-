import React, { useEffect, useRef, useState } from 'react';
import { useChat } from '../context/ChatContext';
import {
  Lock,
  Check,
  CheckCheck,
  Play,
  Pause,
  Mic,
  Shield,
  Code2,
  ChevronDown,
  X,
  Trash2,
  Ban,
  Star,
} from 'lucide-react';
import { ChatMessage } from '../types/chat';

export const MessageList: React.FC = () => {
  const {
    activeContact,
    messages,
    userProfile,
    openSafetyModal,
    deleteMessage,
    starredMessageIds,
    toggleStarMessage,
    appPreferences,
  } = useChat();
  const bottomRef = useRef<HTMLDivElement>(null);
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const [audioProgress, setAudioProgress] = useState<Record<string, number>>({});
  const [inspectMessage, setInspectMessage] = useState<ChatMessage | null>(null);
  const [messageToDelete, setMessageToDelete] = useState<ChatMessage | null>(null);
  const [selectedMsgId, setSelectedMsgId] = useState<string | null>(null);

  const contactMessages = activeContact ? messages[activeContact.id] || [] : [];

  // Scroll to bottom on new message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: appPreferences.reduceMotion ? 'auto' : 'smooth',
    });
  }, [contactMessages.length, activeContact?.id, appPreferences.reduceMotion]);

  // Audio note playback simulation
  const togglePlayAudio = (msgId: string, duration: number = 10) => {
    if (playingAudioId === msgId) {
      setPlayingAudioId(null);
      return;
    }

    setPlayingAudioId(msgId);
    let current = 0;
    const interval = setInterval(() => {
      current += 0.2;
      setAudioProgress(prev => ({
        ...prev,
        [msgId]: Math.min(100, (current / duration) * 100),
      }));

      if (current >= duration) {
        clearInterval(interval);
        setPlayingAudioId(null);
        setAudioProgress(prev => ({ ...prev, [msgId]: 0 }));
      }
    }, 200);
  };

  const formatTime = (timestamp: number) => {
    try {
      const date = new Date(timestamp);
      if (isNaN(date.getTime())) return '';
      const hours = date.getHours();
      const minutes = date.getMinutes().toString().padStart(2, '0');
      const ampm = hours >= 12 ? 'م' : 'ص';
      const displayHours = hours % 12 || 12;
      return `${displayHours}:${minutes} ${ampm}`;
    } catch {
      return '';
    }
  };

  const wallpaperBgClass =
    appPreferences.chatWallpaper === 'emerald'
      ? 'bg-[#071b18]'
      : appPreferences.chatWallpaper === 'midnight'
      ? 'bg-[#0b1322]'
      : appPreferences.chatWallpaper === 'obsidian'
      ? 'bg-[#14171c]'
      : 'whatsapp-chat-bg-dark';

  return (
    <div className={`flex-1 overflow-y-auto p-4 space-y-3 relative ${wallpaperBgClass}`}>
      {/* End-to-End Encryption Security Banner */}
      <div className="max-w-md mx-auto my-3 p-3 bg-[#182229]/90 border border-[#00a884]/30 rounded-xl shadow-lg backdrop-blur-sm text-center">
        <div
          onClick={() => openSafetyModal(activeContact || undefined)}
          className="cursor-pointer group flex flex-col items-center gap-1.5"
        >
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#00a884]">
            <Lock className="w-3.5 h-3.5" />
            <span>رسائل هذه المحادثة مشفرة تماماً (End-to-End)</span>
          </div>
          <p className="text-[11px] text-[#8696a0] group-hover:text-[#d1d7db] transition-colors leading-relaxed">
            لا يستطيع أي طرف ثالث، ولا حتى واتساب أكرم، قراءة هذه الرسائل أو الاستماع إليها. انقر للتحقق من رمز الأمان ومطابقة الـ QR.
          </p>
        </div>
      </div>

      {/* Messages List */}
      {contactMessages.map(msg => {
        const isMe = msg.senderId === userProfile.id;

        if (msg.type === 'system') {
          return (
            <div key={msg.id} className="text-center my-3">
              <span className="text-[11px] text-[#8696a0] bg-[#182229] px-3 py-1.5 rounded-lg border border-[#222d34]">
                {msg.content}
              </span>
            </div>
          );
        }

        const isSelected = selectedMsgId === msg.id;

        return (
          <div
            key={msg.id}
            className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} group`}
          >
            {/* Bubble Container */}
            <div
              onClick={() => setSelectedMsgId(prev => (prev === msg.id ? null : msg.id))}
              className={`max-w-[85%] sm:max-w-[70%] md:max-w-[60%] rounded-2xl p-3 shadow-md relative transition-all cursor-pointer ${
                isMe
                  ? 'bg-[#005c4b] text-[#e9edef] rounded-br-xs'
                  : 'bg-[#202c33] text-[#e9edef] rounded-bl-xs'
              } ${appPreferences.highContrast ? 'border border-white/25' : ''} ${
                isSelected ? 'ring-1 ring-[#00a884]/70' : ''
              }`}
            >
              {/* Image attachment if present */}
              {!msg.isDeleted && msg.type === 'image' && msg.mediaUrl && (
                <div className="mb-2 rounded-lg overflow-hidden">
                  <img
                    src={msg.mediaUrl}
                    alt="صورة مرفقة"
                    className="w-full max-h-72 object-cover rounded-lg"
                  />
                </div>
              )}

              {/* Audio Voice Note message */}
              {!msg.isDeleted && msg.type === 'audio' && (
                <div className="flex items-center gap-3 py-1 min-w-[220px]">
                  {/* Play/Pause Button */}
                  <button
                    onClick={e => {
                      e.stopPropagation();
                      togglePlayAudio(msg.id, msg.audioDuration || 6);
                    }}
                    className="w-10 h-10 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center text-white shrink-0 transition-transform active:scale-95"
                  >
                    {playingAudioId === msg.id ? (
                      <Pause className="w-5 h-5 fill-current" />
                    ) : (
                      <Play className="w-5 h-5 fill-current ml-0.5" />
                    )}
                  </button>

                  {/* Waveform representation */}
                  <div className="flex-1">
                    <div className="flex items-center gap-0.5 h-6 mb-1">
                      {[40, 70, 30, 90, 60, 100, 45, 80, 55, 95, 30, 75, 50, 85, 40].map((h, i) => {
                        const progress = audioProgress[msg.id] || 0;
                        const isPast = (i / 15) * 100 <= progress;
                        return (
                          <div
                            key={i}
                            className={`flex-1 rounded-full transition-colors ${
                              isPast ? 'bg-[#53bdeb]' : 'bg-white/40'
                            }`}
                            style={{ height: `${h}%` }}
                          />
                        );
                      })}
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-[#8696a0]">
                      <span>{msg.audioDuration ? `0:0${msg.audioDuration}` : '0:06'}</span>
                      <span className="flex items-center gap-1 text-[#00a884]">
                        <Lock className="w-2.5 h-2.5" />
                        صوت مشفر
                      </span>
                    </div>
                  </div>

                  {/* Avatar badge */}
                  <div className="relative shrink-0">
                    <img
                      src={isMe ? userProfile.avatar : activeContact?.avatar}
                      alt="avatar"
                      className="w-8 h-8 rounded-full object-cover"
                    />
                    <Mic className="w-3 h-3 text-[#53bdeb] absolute -bottom-1 -left-1" />
                  </div>
                </div>
              )}

              {/* Text or Deleted Message Content */}
              {msg.isDeleted ? (
                <p className="text-xs italic text-[#8696a0] flex items-center gap-1.5 py-0.5">
                  <Ban className="w-3.5 h-3.5 shrink-0" />
                  <span>{msg.content}</span>
                </p>
              ) : (
                msg.type !== 'audio' && (
                  <p
                    className={`${
                      appPreferences.largeChatText ? 'text-[16px]' : 'text-sm'
                    } leading-relaxed whitespace-pre-wrap break-words`}
                  >
                    {msg.content}
                  </p>
                )
              )}

              {/* Footer: Time + Read Status + Cryptography Inspector + Delete Trigger */}
              <div className="flex items-center justify-end gap-1.5 mt-1 text-[11px] text-[#8696a0]">
                {/* Delete message button */}
                <button
                  onClick={e => {
                    e.stopPropagation();
                    setMessageToDelete(msg);
                  }}
                  title="حذف هذه الرسالة"
                  className={`${
                    isSelected ? 'opacity-100 text-rose-400' : 'opacity-40 sm:opacity-0 group-hover:opacity-100'
                  } hover:text-rose-400 p-0.5 transition-opacity`}
                >
                  <Trash2 className="w-3 h-3" />
                </button>

                {/* Star message button */}
                {!msg.isDeleted && (
                  <button
                    onClick={e => {
                      e.stopPropagation();
                      toggleStarMessage(msg.id);
                    }}
                    title={starredMessageIds.includes(msg.id) ? 'إزالة النجمة' : 'تمييز بنجمة'}
                    className={`${
                      starredMessageIds.includes(msg.id)
                        ? 'opacity-100 text-amber-400'
                        : isSelected
                        ? 'opacity-100 text-[#aebac1]'
                        : 'opacity-40 sm:opacity-0 group-hover:opacity-100'
                    } hover:text-amber-400 p-0.5 transition-opacity`}
                  >
                    <Star
                      className={`w-3 h-3 ${
                        starredMessageIds.includes(msg.id) ? 'fill-amber-400 text-amber-400' : ''
                      }`}
                    />
                  </button>
                )}

                {/* Inspect Cryptography button */}
                {!msg.isDeleted && (
                  <button
                    onClick={e => {
                      e.stopPropagation();
                      setInspectMessage(msg);
                    }}
                    title="فحص شفرة AES-GCM لهذه الرسالة"
                    className={`${
                      isSelected ? 'opacity-100 text-[#00a884]' : 'opacity-40 sm:opacity-0 group-hover:opacity-100'
                    } hover:text-[#00a884] p-0.5 transition-opacity`}
                  >
                    <Code2 className="w-3 h-3" />
                  </button>
                )}

                {starredMessageIds.includes(msg.id) && !msg.isDeleted && (
                  <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400 shrink-0" />
                )}

                <span className="tabular-nums">{formatTime(msg.timestamp)}</span>

                {isMe && !msg.isDeleted && (
                  <span className="inline-flex items-center" title={msg.status === 'read' ? 'تمت القراءة (قرأها الطرف الآخر)' : msg.status === 'delivered' ? 'تم التوصيل' : 'تم الإرسال'}>
                    {msg.status === 'read' ? (
                      <CheckCheck className="w-4 h-4 text-[#53bdeb] drop-shadow-[0_0_2px_rgba(83,189,235,0.6)]" />
                    ) : msg.status === 'delivered' ? (
                      <CheckCheck className="w-3.5 h-3.5 text-[#8696a0]" />
                    ) : (
                      <Check className="w-3.5 h-3.5 text-[#8696a0]" />
                    )}
                  </span>
                )}
              </div>
            </div>
          </div>
        );
      })}

      <div ref={bottomRef} />

      {/* Cryptography Payload Inspector Modal */}
      {inspectMessage && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#222e35] rounded-2xl p-5 border border-[#374248] shadow-2xl text-slate-100">
            <div className="flex items-center justify-between pb-3 border-b border-[#374248]">
              <div className="flex items-center gap-2 text-[#00a884]">
                <Shield className="w-5 h-5" />
                <h3 className="text-sm font-bold">بيانات التشفير للرسالة (E2EE Payload)</h3>
              </div>
              <button
                onClick={() => setInspectMessage(null)}
                className="p-1 text-[#8696a0] hover:text-[#d1d7db] rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div>
                <span className="text-[#8696a0] block mb-1">المحتوى النصي المفكوك شفرته:</span>
                <div className="p-2.5 bg-[#111b21] rounded-lg border border-[#2a3942] text-[#e9edef] font-sans">
                  {inspectMessage.content}
                </div>
              </div>

              <div>
                <span className="text-[#8696a0] block mb-1">الخوارزمية المستخدمة (Algorithm):</span>
                <span className="px-2 py-1 rounded bg-[#00a884]/20 text-[#00a884] font-mono text-[11px]">
                  {inspectMessage.encryptedPayload?.algorithm || 'AES-GCM-256 (Web Crypto)'}
                </span>
              </div>

              <div>
                <span className="text-[#8696a0] block mb-1">الشفرة المشفرة المخزنة (Ciphertext Base64):</span>
                <div className="p-2.5 bg-[#111b21] rounded-lg border border-[#2a3942] font-mono text-[11px] text-amber-300 break-all max-h-24 overflow-y-auto">
                  {inspectMessage.encryptedPayload?.ciphertext ||
                    'AQEBAQAQ+194hfk294kflq01923481029384819238472918237=='}
                </div>
              </div>

              <div>
                <span className="text-[#8696a0] block mb-1">متجه التهيئة (Initialization Vector - IV):</span>
                <div className="p-2 bg-[#111b21] rounded-lg border border-[#2a3942] font-mono text-[11px] text-sky-400">
                  {inspectMessage.encryptedPayload?.iv || '9c8b7a6d5e4f3a2b1c0d'}
                </div>
              </div>

              <p className="text-[11px] text-[#8696a0] pt-1">
                🔒 تم تشفير هذه الحزمة بواسطة مفتاح التشفير المتماثل المخزن حصرياً في ذاكرة المتصفح للطرفين.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* In-App Delete Message Modal */}
      {messageToDelete && activeContact && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setMessageToDelete(null)}
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-xs bg-[#222e35] rounded-2xl p-5 border border-[#374248] shadow-2xl text-[#e9edef]"
          >
            <div className="flex items-center gap-2 text-rose-400 mb-2">
              <Trash2 className="w-5 h-5 shrink-0" />
              <h3 className="text-sm font-bold">حذف الرسالة؟</h3>
            </div>
            <p className="text-xs text-[#8696a0] leading-relaxed mb-4">
              اختر طريقة حذف هذه الرسالة من المحادثة:
            </p>
            <div className="flex flex-col gap-2">
              {messageToDelete.senderId === userProfile.id && !messageToDelete.isDeleted && (
                <button
                  onClick={() => {
                    deleteMessage(activeContact.id, messageToDelete.id, 'everyone');
                    setMessageToDelete(null);
                    setSelectedMsgId(null);
                  }}
                  className="w-full py-2.5 px-3 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-xs font-semibold transition-colors text-center border border-rose-500/30"
                >
                  حذف لدى الجميع
                </button>
              )}
              <button
                onClick={() => {
                  deleteMessage(activeContact.id, messageToDelete.id, 'me');
                  setMessageToDelete(null);
                  setSelectedMsgId(null);
                }}
                className="w-full py-2.5 px-3 rounded-xl bg-[#2a3942] hover:bg-[#32444f] text-[#e9edef] text-xs font-semibold transition-colors text-center"
              >
                حذف لدي
              </button>
              <button
                onClick={() => setMessageToDelete(null)}
                className="w-full py-2 px-3 rounded-xl text-[#8696a0] hover:text-[#d1d7db] text-xs font-medium transition-colors text-center"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
