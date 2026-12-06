import React, { useRef, useState } from 'react';
import { useChat } from '../context/ChatContext';
import { X, Send, Palette, Lock, Image as ImageIcon, Film, Upload } from 'lucide-react';

export const AddStatusModal: React.FC = () => {
  const { isAddStatusModalOpen, setIsAddStatusModalOpen, addStatusStory } = useChat();
  const [mediaType, setMediaType] = useState<'text' | 'image' | 'video'>('text');
  const [text, setText] = useState('');
  const [selectedBg, setSelectedBg] = useState('from-emerald-700 to-teal-900');
  const [mediaUrl, setMediaUrl] = useState('');
  const [videoDuration, setVideoDuration] = useState<number>(15);
  const [mediaError, setMediaError] = useState<string | null>(null);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  const bgOptions = [
    { label: 'زمردي واتساب', gradient: 'from-emerald-700 to-teal-900' },
    { label: 'أزرق محيطي', gradient: 'from-blue-700 to-indigo-950' },
    { label: 'بنفسجي ملكي', gradient: 'from-purple-800 to-indigo-900' },
    { label: 'أحمر قرمزي', gradient: 'from-rose-800 to-red-950' },
    { label: 'كهرماني دافئ', gradient: 'from-amber-700 to-orange-950' },
    { label: 'فحمي داكن', gradient: 'from-slate-800 to-slate-950' },
  ];

  if (!isAddStatusModalOpen) return null;

  const closeAndReset = () => {
    if (mediaType === 'video' && mediaUrl.startsWith('blob:')) {
      URL.revokeObjectURL(mediaUrl);
    }
    setText('');
    setMediaUrl('');
    setMediaError(null);
    setMediaType('text');
    setIsAddStatusModalOpen(false);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setMediaError('يرجى اختيار ملف صورة صالح.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const img = new Image();
      img.onload = () => {
        const maxDim = 1280;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setMediaUrl(reader.result as string);
          setMediaError(null);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        setMediaUrl(canvas.toDataURL('image/jpeg', 0.82));
        setMediaError(null);
      };
      img.onerror = () => {
        setMediaUrl(reader.result as string);
        setMediaError(null);
      };
      img.src = reader.result;
    };
    reader.onerror = () => setMediaError('تعذر قراءة الصورة المختارة.');
    reader.readAsDataURL(file);
  };

  const handleVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      setMediaError('يرجى اختيار ملف فيديو صالح.');
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const probe = document.createElement('video');
    probe.preload = 'metadata';
    probe.onloadedmetadata = () => {
      const durationSec = Math.round(probe.duration || 15);
      if (durationSec > 180) {
        URL.revokeObjectURL(objectUrl);
        setMediaError('الحد الأقصى لمدة فيديو الحالة هو 3 دقائق (180 ثانية).');
        setMediaUrl('');
        return;
      }
      setVideoDuration(Math.max(1, durationSec));
      setMediaUrl(objectUrl);
      setMediaError(null);
    };
    probe.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setMediaError('تعذر قراءة بيانات مقطع الفيديو.');
    };
    probe.src = objectUrl;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mediaType === 'text' && !text.trim()) return;
    if (mediaType === 'image' && !mediaUrl) {
      setMediaError('يرجى اختيار صورة من جهازك أولاً.');
      return;
    }
    if (mediaType === 'video' && !mediaUrl) {
      setMediaError('يرجى اختيار مقطع فيديو من جهازك أولاً.');
      return;
    }

    if (mediaType === 'image') {
      addStatusStory(text.trim() || 'صورة حالة', selectedBg, mediaUrl, undefined, 'image');
    } else if (mediaType === 'video') {
      addStatusStory(text.trim() || 'فيديو حالة', selectedBg, undefined, mediaUrl, 'video', videoDuration);
    } else {
      addStatusStory(text.trim(), selectedBg);
    }

    setText('');
    setMediaUrl('');
    setMediaError(null);
    setMediaType('text');
    setIsAddStatusModalOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 select-none animate-in fade-in duration-150">
      <div className="settings-theme-scope w-full max-w-md bg-[#222e35] rounded-3xl p-5 border border-[#374248] shadow-2xl text-slate-100 flex flex-col max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#374248]">
          <h2 className="text-base font-bold text-[#e9edef] flex items-center gap-2">
            <Palette className="w-4 h-4 text-[#00a884]" />
            إضافة حالة جديدة (صور أو فيديو حتى 3 دقائق)
          </h2>
          <button
            onClick={closeAndReset}
            className="p-1.5 text-[#8696a0] hover:text-[#d1d7db] rounded-full"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Media Type Switcher Tabs */}
        <div className="flex items-center bg-[#111b21] p-1 rounded-xl my-3 text-xs font-medium">
          <button
            type="button"
            onClick={() => {
              setMediaType('text');
              setMediaUrl('');
              setMediaError(null);
            }}
            className={`flex-1 py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
              mediaType === 'text' ? 'bg-[#00a884] text-white shadow-sm' : 'text-[#8696a0] hover:text-[#d1d7db]'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>نص وخلفية</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMediaType('image');
              setMediaUrl('');
              setMediaError(null);
            }}
            className={`flex-1 py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
              mediaType === 'image' ? 'bg-[#00a884] text-white shadow-sm' : 'text-[#8696a0] hover:text-[#d1d7db]'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>صورة</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMediaType('video');
              setMediaUrl('');
              setMediaError(null);
            }}
            className={`flex-1 py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
              mediaType === 'video' ? 'bg-[#00a884] text-white shadow-sm' : 'text-[#8696a0] hover:text-[#d1d7db]'
            }`}
          >
            <Film className="w-3.5 h-3.5" />
            <span>فيديو (3 د)</span>
          </button>
        </div>

        {/* Live Preview Card */}
        <div
          className={`w-full h-48 rounded-2xl mb-4 p-4 flex flex-col items-center justify-center text-center shadow-inner transition-all bg-gradient-to-br ${selectedBg} relative overflow-hidden`}
        >
          {mediaType === 'image' && mediaUrl && (
            <img
              src={mediaUrl}
              alt="معاينة الصورة"
              className="absolute inset-0 w-full h-full object-cover opacity-90"
            />
          )}

          {mediaType === 'video' && mediaUrl && (
            <div className="absolute inset-0 bg-black flex items-center justify-center">
              <video
                src={mediaUrl}
                autoPlay
                loop
                muted
                playsInline
                className="w-full h-full object-cover opacity-85"
              />
              <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-black/70 text-[10px] text-white font-mono">
                {Math.floor(videoDuration / 60)}:{(videoDuration % 60).toString().padStart(2, '0')}
              </span>
            </div>
          )}

          <div className="relative z-10 bg-black/40 backdrop-blur-xs px-4 py-2 rounded-xl max-w-[90%]">
            <p className="text-sm sm:text-base font-bold text-white leading-relaxed break-words">
              {text ||
                (mediaType === 'video'
                  ? mediaUrl
                    ? 'معاينة الفيديو'
                    : 'اختر فيديو من جهازك (حتى 3 دقائق)'
                  : mediaType === 'image'
                  ? mediaUrl
                    ? 'معاينة الصورة'
                    : 'اختر صورة من جهازك'
                  : 'اكتب نص حالتك هنا...')}
            </p>
          </div>
        </div>

        {mediaError && (
          <div className="mb-3 p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200 text-center">
            {mediaError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Device Upload Pickers */}
          {mediaType === 'image' && (
            <div>
              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                className="w-full py-2.5 px-3 rounded-xl bg-[#111b21] hover:bg-[#1a272f] border border-dashed border-[#00a884]/60 text-xs text-[#00a884] font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <Upload className="w-4 h-4" />
                <span>{mediaUrl ? 'تغيير الصورة المختارة' : 'اختيار صورة من جهازك'}</span>
              </button>
            </div>
          )}

          {mediaType === 'video' && (
            <div>
              <input
                ref={videoInputRef}
                type="file"
                accept="video/*"
                onChange={handleVideoUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => videoInputRef.current?.click()}
                className="w-full py-2.5 px-3 rounded-xl bg-[#111b21] hover:bg-[#1a272f] border border-dashed border-[#00a884]/60 text-xs text-[#00a884] font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <Upload className="w-4 h-4" />
                <span>{mediaUrl ? 'تغيير مقطع الفيديو' : 'اختيار فيديو من جهازك (حتى 3 دقائق)'}</span>
              </button>
            </div>
          )}

          {/* Text Input */}
          <div>
            <textarea
              rows={2}
              placeholder={mediaType === 'video' ? 'تعليق توضيحي على الفيديو...' : 'بماذا تفكر الآن؟...'}
              value={text}
              onChange={e => setText(e.target.value)}
              className="w-full bg-[#111b21] border border-[#374248] rounded-xl p-3 text-sm text-[#e9edef] placeholder-[#8696a0] focus:outline-none focus:border-[#00a884] resize-none"
            />
          </div>

          {/* Background Color Palette Selector (for text stories) */}
          {mediaType === 'text' && (
            <div>
              <span className="text-xs text-[#8696a0] block mb-2 font-medium">لون الخلفية:</span>
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {bgOptions.map((opt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedBg(opt.gradient)}
                    className={`w-8 h-8 rounded-full bg-gradient-to-br ${opt.gradient} shrink-0 transition-transform ${
                      selectedBg === opt.gradient
                        ? 'ring-2 ring-white scale-110 shadow-lg'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                    title={opt.label}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Privacy Notice */}
          <div className="flex items-center gap-1.5 text-[11px] text-[#8696a0] bg-[#111b21] p-2.5 rounded-xl border border-[#2a3942]">
            <Lock className="w-3.5 h-3.5 text-[#00a884] shrink-0" />
            <span>حالتك ومقاطع الفيديو مشفرة تماماً وتختفي تلقائياً بعد 24 ساعة.</span>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={closeAndReset}
              className="px-4 py-2 text-xs text-[#8696a0] hover:text-[#d1d7db] transition-colors"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 bg-[#00a884] hover:bg-[#008f6f] text-white text-xs font-semibold rounded-xl transition-all shadow-md flex items-center gap-1.5 active:scale-95"
            >
              <Send className="w-3.5 h-3.5 rotate-180" />
              <span>نشر الحالة المشفرة</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
