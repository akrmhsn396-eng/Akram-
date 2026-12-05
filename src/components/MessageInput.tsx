import React, { useState, useRef, useEffect } from 'react';
import { useChat } from '../context/ChatContext';
import {
  Smile,
  Paperclip,
  Mic,
  Send,
  Trash2,
  Image as ImageIcon,
  FileText,
  Lock,
  Ban,
} from 'lucide-react';

export const MessageInput: React.FC = () => {
  const { sendMessage, activeContact, appPreferences, toggleBlockContact } = useChat();
  const [inputText, setInputText] = useState('');
  const [isEmojiPickerOpen, setIsEmojiPickerOpen] = useState(false);
  const [isAttachMenuOpen, setIsAttachMenuOpen] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const timerRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Popular quick emojis
  const emojis = ['😀', '😂', '🔒', '👍', '❤️', '🔥', '👏', '🚀', '✨', '🤝', '🎉', '☕'];

  // Handle voice recording timer
  useEffect(() => {
    if (isRecording) {
      setRecordingSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordingSeconds(prev => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isRecording]);

  const handleSendText = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputText.trim()) return;

    sendMessage(inputText.trim(), 'text');
    setInputText('');
    setIsEmojiPickerOpen(false);
    setIsAttachMenuOpen(false);
  };

  const handleSendVoiceNote = () => {
    const duration = Math.max(2, recordingSeconds);
    sendMessage('ملاحظة صوتية مشفرة', 'audio', undefined, duration);
    setIsRecording(false);
    setRecordingSeconds(0);
  };

  const handleCancelRecording = () => {
    setIsRecording(false);
    setRecordingSeconds(0);
  };

  const handleImageFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        sendMessage(file.name, 'image', reader.result);
        setIsAttachMenuOpen(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDocumentFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const sizeKB = Math.max(1, Math.round(file.size / 1024));
    sendMessage(`مستند مرفق: ${file.name} (${sizeKB} KB)`, 'text');
    setIsAttachMenuOpen(false);
  };

  const formatSeconds = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const secs = sec % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  if (!activeContact) return null;

  const isContactBlocked =
    !activeContact.isGroup && appPreferences.blockedContactIds.includes(activeContact.id);

  if (isContactBlocked) {
    return (
      <div className="bg-[#202c33] p-3 safe-pb border-t border-[#222d34] flex items-center justify-between gap-3 select-none">
        <div className="flex items-center gap-2 text-xs text-[#aebac1]">
          <Ban className="w-4 h-4 text-rose-400 shrink-0" />
          <span>لقد قمت بحظر جهة الاتصال هذه.</span>
        </div>
        <button
          type="button"
          onClick={() => toggleBlockContact(activeContact.id)}
          className="px-3.5 py-1.5 rounded-xl bg-[#00a884] hover:bg-[#008f6f] text-white text-xs font-semibold shrink-0 transition-colors"
        >
          إلغاء الحظر
        </button>
      </div>
    );
  }

  return (
    <div className="bg-[#202c33] dark:bg-[#202c33] p-3 safe-pb border-t border-[#222d34] relative select-none">
      {/* Hidden Real File Inputs */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        onChange={handleImageFileSelect}
        className="hidden"
      />
      <input
        ref={fileInputRef}
        type="file"
        onChange={handleDocumentFileSelect}
        className="hidden"
      />

      {/* Emoji Picker Popover */}
      {isEmojiPickerOpen && (
        <div className="absolute bottom-16 right-4 p-3 bg-[#233138] rounded-2xl shadow-2xl border border-[#374248] z-30 flex flex-wrap gap-2 max-w-xs animate-in fade-in duration-150">
          {emojis.map((emoji, idx) => (
            <button
              key={idx}
              onClick={() => {
                setInputText(prev => prev + emoji);
                inputRef.current?.focus();
              }}
              className="text-xl p-1.5 hover:bg-[#374248] rounded-lg transition-transform active:scale-125"
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      {/* Attachment Popover */}
      {isAttachMenuOpen && (
        <div className="absolute bottom-16 right-14 p-2 bg-[#233138] rounded-2xl shadow-2xl border border-[#374248] z-30 flex flex-col gap-1 w-52 text-xs text-[#d1d7db] animate-in fade-in duration-150">
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            className="flex items-center gap-2.5 px-3 py-2 hover:bg-[#182229] rounded-lg transition-colors text-right"
          >
            <div className="w-8 h-8 rounded-full bg-emerald-600/30 text-emerald-400 flex items-center justify-center">
              <ImageIcon className="w-4 h-4" />
            </div>
            <span>اختيار صورة من الجهاز</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2.5 px-3 py-2 hover:bg-[#182229] rounded-lg transition-colors text-right"
          >
            <div className="w-8 h-8 rounded-full bg-indigo-600/30 text-indigo-400 flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
            <span>إرفاق ملف أو مستند</span>
          </button>
        </div>
      )}

      {/* Recording State UI */}
      {isRecording ? (
        <div className="flex items-center justify-between bg-[#111b21] rounded-2xl px-4 py-2 border border-[#00a884]/40">
          <div className="flex items-center gap-3">
            <span className="w-3 h-3 rounded-full bg-red-500 animate-pulse" />
            <span className="text-sm font-mono text-[#e9edef] tabular-nums font-semibold">
              {formatSeconds(recordingSeconds)}
            </span>
            <span className="text-xs text-[#8696a0] flex items-center gap-1">
              <Lock className="w-3 h-3 text-[#00a884]" />
              جاري تسجيل رسالة صوتية مشفرة...
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCancelRecording}
              className="p-2 text-[#8696a0] hover:text-rose-500 transition-colors"
              title="إلغاء التسجيل"
            >
              <Trash2 className="w-5 h-5" />
            </button>
            <button
              onClick={handleSendVoiceNote}
              className="w-9 h-9 rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white flex items-center justify-center shadow-md transition-transform active:scale-95"
              title="إرسال الصوت"
            >
              <Send className="w-4 h-4 rotate-180" />
            </button>
          </div>
        </div>
      ) : (
        /* Regular Input State */
        <form onSubmit={handleSendText} className="flex items-center gap-2">
          {/* Emojis Toggle */}
          <button
            type="button"
            onClick={() => {
              setIsEmojiPickerOpen(!isEmojiPickerOpen);
              setIsAttachMenuOpen(false);
            }}
            className="p-2 text-[#8696a0] hover:text-[#d1d7db] transition-colors"
            title="رموز تعبيرية"
          >
            <Smile className="w-5 h-5" />
          </button>

          {/* Attach Button */}
          <button
            type="button"
            onClick={() => {
              setIsAttachMenuOpen(!isAttachMenuOpen);
              setIsEmojiPickerOpen(false);
            }}
            className="p-2 text-[#8696a0] hover:text-[#d1d7db] transition-colors"
            title="إرفاق ملف أو صورة"
          >
            <Paperclip className="w-5 h-5" />
          </button>

          {/* Text Input */}
          <input
            ref={inputRef}
            type="text"
            value={inputText}
            onChange={e => setInputText(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && !appPreferences.enterIsSend) {
                e.preventDefault();
              }
            }}
            placeholder="اكتب رسالة مشفرة بين الطرفين..."
            className="flex-1 bg-[#2a3942] rounded-xl px-4 py-2.5 text-sm text-[#e9edef] placeholder-[#8696a0] focus:outline-none focus:ring-1 focus:ring-[#00a884]"
          />

          {/* Voice Record / Send Button */}
          {inputText.trim().length > 0 ? (
            <button
              type="submit"
              className="w-10 h-10 rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white flex items-center justify-center shrink-0 shadow-md transition-transform active:scale-95"
              title="إرسال الرسالة المشفرة"
            >
              <Send className="w-4 h-4 rotate-180" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIsRecording(true)}
              className="w-10 h-10 rounded-full hover:bg-[#2a3942] text-[#8696a0] hover:text-[#00a884] flex items-center justify-center shrink-0 transition-colors"
              title="تسجيل رسالة صوتية"
            >
              <Mic className="w-5 h-5" />
            </button>
          )}
        </form>
      )}
    </div>
  );
};
