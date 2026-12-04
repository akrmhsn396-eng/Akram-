import React, { useState } from 'react';
import { useChat } from '../context/ChatContext';
import { X, Send, Palette, Lock, Image as ImageIcon, Video, Film, Sparkles } from 'lucide-react';

export const AddStatusModal: React.FC = () => {
  const { isAddStatusModalOpen, setIsAddStatusModalOpen, addStatusStory } = useChat();
  const [mediaType, setMediaType] = useState<'text' | 'image' | 'video'>('text');
  const [text, setText] = useState('');
  const [selectedBg, setSelectedBg] = useState('from-emerald-700 to-teal-900');
  const [mediaUrl, setMediaUrl] = useState('');
  const [videoDuration, setVideoDuration] = useState<number>(30); // Default 30s, up to 180s (3 mins)

  const bgOptions = [
    { label: 'زمردي واتساب', gradient: 'from-emerald-700 to-teal-900' },
    { label: 'أزرق محيطي', gradient: 'from-blue-700 to-indigo-950' },
    { label: 'بنفسجي ملكي', gradient: 'from-purple-800 to-indigo-900' },
    { label: 'أحمر قرمزي', gradient: 'from-rose-800 to-red-950' },
    { label: 'كهرماني دافئ', gradient: 'from-amber-700 to-orange-950' },
    { label: 'فحمي داكن', gradient: 'from-slate-800 to-slate-950' },
  ];

  const sampleImages = [
    'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=800&auto=format&fit=crop&q=80',
  ];

  const sampleVideos = [
    { title: 'مشهد طبيعي ومحاكاة تقنية (15 ثانية)', url: 'https://assets.mixkit.co/videos/preview/mixkit-digital-animation-of-screens-and-numbers-31910-large.mp4', duration: 15 },
    { title: 'جولة في كود الأمان وتشفير البيانات (45 ثانية)', url: 'https://assets.mixkit.co/videos/preview/mixkit-hands-typing-on-a-laptop-keyboard-close-up-4593-large.mp4', duration: 45 },
    { title: 'فيديو توضيحي طويل (دقيقة ونصف - 90 ثانية)', url: 'https://assets.mixkit.co/videos/preview/mixkit-futuristic-city-with-flying-vehicles-41584-large.mp4', duration: 90 },
    { title: 'فيديو الحالة الكامل (3 دقائق - 180 ثانية)', url: 'https://assets.mixkit.co/videos/preview/mixkit-software-developer-working-late-at-night-42861-large.mp4', duration: 180 },
  ];

  if (!isAddStatusModalOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mediaType === 'text' && !text.trim()) return;
    if (mediaType === 'image' && !mediaUrl) return;
    if (mediaType === 'video' && !mediaUrl) return;

    if (mediaType === 'image') {
      addStatusStory(text.trim() || 'صورة حالة مشفرة', selectedBg, mediaUrl, undefined, 'image');
    } else if (mediaType === 'video') {
      addStatusStory(text.trim() || 'مقطع فيديو مشفر (حتى 3 دقائق)', selectedBg, undefined, mediaUrl, 'video', videoDuration);
    } else {
      addStatusStory(text.trim(), selectedBg);
    }

    setText('');
    setMediaUrl('');
    setMediaType('text');
    setIsAddStatusModalOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 select-none animate-in fade-in duration-150">
      <div className="w-full max-w-md bg-[#222e35] rounded-3xl p-5 border border-[#374248] shadow-2xl text-slate-100 flex flex-col max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#374248]">
          <h2 className="text-base font-bold text-[#e9edef] flex items-center gap-2">
            <Palette className="w-4 h-4 text-[#00a884]" />
            إضافة حالة جديدة (صور أو فيديو حتى 3 دقائق)
          </h2>
          <button
            onClick={() => setIsAddStatusModalOpen(false)}
            className="p-1.5 text-[#8696a0] hover:text-[#d1d7db] rounded-full"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Media Type Switcher Tabs */}
        <div className="flex items-center bg-[#111b21] p-1 rounded-xl my-3 text-xs font-medium">
          <button
            type="button"
            onClick={() => { setMediaType('text'); setMediaUrl(''); }}
            className={`flex-1 py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
              mediaType === 'text' ? 'bg-[#00a884] text-white shadow-sm' : 'text-[#8696a0] hover:text-[#d1d7db]'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>نص وخلفية</span>
          </button>
          <button
            type="button"
            onClick={() => { setMediaType('image'); setMediaUrl(sampleImages[0]); }}
            className={`flex-1 py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
              mediaType === 'image' ? 'bg-[#00a884] text-white shadow-sm' : 'text-[#8696a0] hover:text-[#d1d7db]'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>صورة</span>
          </button>
          <button
            type="button"
            onClick={() => { setMediaType('video'); setMediaUrl(sampleVideos[0].url); setVideoDuration(sampleVideos[0].duration); }}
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
                🎥 فيديو ({Math.floor(videoDuration / 60)}:{(videoDuration % 60).toString().padStart(2, '0')})
              </span>
            </div>
          )}

          <div className="relative z-10 bg-black/40 backdrop-blur-xs px-4 py-2 rounded-xl max-w-[90%]">
            <p className="text-sm sm:text-base font-bold text-white leading-relaxed break-words">
              {text || (mediaType === 'video' ? 'مقطع فيديو مشفر' : mediaType === 'image' ? 'صورة حالة' : 'اكتب نص حالتك هنا...')}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Media Type Specific Selectors */}
          {mediaType === 'image' && (
            <div>
              <span className="text-xs text-[#8696a0] block mb-1.5">اختر صورة جاهزة:</span>
              <div className="grid grid-cols-3 gap-2">
                {sampleImages.map((img, idx) => (
                  <div
                    key={idx}
                    onClick={() => setMediaUrl(img)}
                    className={`h-16 rounded-xl overflow-hidden border-2 cursor-pointer transition-all ${
                      mediaUrl === img ? 'border-[#00a884] scale-105 shadow-lg' : 'border-transparent opacity-60 hover:opacity-100'
                    }`}
                  >
                    <img src={img} alt="sample" className="w-full h-full object-cover" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {mediaType === 'video' && (
            <div className="space-y-2">
              <span className="text-xs text-[#8696a0] block font-medium">اختر مقطع فيديو (يدعم حتى 3 دقائق):</span>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {sampleVideos.map((vid, idx) => (
                  <div
                    key={idx}
                    onClick={() => {
                      setMediaUrl(vid.url);
                      setVideoDuration(vid.duration);
                    }}
                    className={`p-2.5 rounded-xl border cursor-pointer transition-all flex items-center justify-between text-xs ${
                      mediaUrl === vid.url
                        ? 'bg-[#00a884]/20 border-[#00a884] text-white font-semibold'
                        : 'bg-[#111b21] border-[#374248] text-[#8696a0] hover:text-[#d1d7db]'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <Film className="w-4 h-4 text-[#00a884] shrink-0" />
                      <span className="truncate">{vid.title}</span>
                    </div>
                    <span className="font-mono text-[10px] bg-black/40 px-2 py-0.5 rounded shrink-0">
                      {Math.floor(vid.duration / 60)}:{(vid.duration % 60).toString().padStart(2, '0')}
                    </span>
                  </div>
                ))}
              </div>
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
              onClick={() => setIsAddStatusModalOpen(false)}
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
