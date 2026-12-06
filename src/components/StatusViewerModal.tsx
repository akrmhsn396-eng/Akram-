import React, { useEffect, useState, useRef } from 'react';
import { useChat } from '../context/ChatContext';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Lock,
  Eye,
  Trash2,
  Send,
  Pause,
  Play,
  Check,
  ChevronUp,
  Smile,
  ShieldCheck,
} from 'lucide-react';

export const StatusViewerModal: React.FC = () => {
  const {
    stories,
    activeStoryIndex,
    setActiveStoryIndex,
    markStoryViewed,
    userProfile,
    replyToStory,
    deleteStatusStory,
  } = useChat();

  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [showViewersDrawer, setShowViewersDrawer] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [replySuccessToast, setReplySuccessToast] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const currentStory = activeStoryIndex !== null ? stories[activeStoryIndex] : null;
  const currentStoryId = currentStory?.id;
  const isMyStory = Boolean(
    currentStory &&
      (currentStory.contactId === userProfile.id ||
        (userProfile.uid && currentStory.contactId === userProfile.uid))
  );
  const isVideoStory = Boolean(currentStory?.mediaType === 'video' || currentStory?.videoUrl);

  // Mark viewed once when story opens without re-render loop
  useEffect(() => {
    if (currentStoryId) {
      markStoryViewed(currentStoryId);
      setProgress(0);
    }
  }, [currentStoryId, markStoryViewed]);

  // Sync HTMLVideoElement play/pause state with viewer pause/drawer
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    if (isPaused || showViewersDrawer) {
      vid.pause();
    } else {
      vid.play().catch(() => undefined);
    }
  }, [isPaused, showViewersDrawer, currentStoryId]);

  // Story progress timer for non-video stories (video stories drive progress via onTimeUpdate/onEnded)
  const storyDurationSec = currentStory?.videoDuration || 5;
  useEffect(() => {
    if (activeStoryIndex === null || isPaused || showViewersDrawer || isVideoStory) {
      return;
    }

    const totalMs = Math.max(3000, storyDurationSec * 1000);
    const tickMs = 100;
    const step = (100 * tickMs) / totalMs;
    const interval = setInterval(() => {
      setProgress(prev => {
        if (prev + step >= 100) {
          if (activeStoryIndex < stories.length - 1) {
            setActiveStoryIndex(activeStoryIndex + 1);
          } else {
            setActiveStoryIndex(null);
          }
          return 0;
        }
        return prev + step;
      });
    }, tickMs);

    return () => clearInterval(interval);
  }, [activeStoryIndex, stories.length, setActiveStoryIndex, isPaused, showViewersDrawer, isVideoStory, storyDurationSec]);

  if (!currentStory) return null;

  const viewersList = currentStory.viewers || [];

  const handleNext = () => {
    if (activeStoryIndex !== null && activeStoryIndex < stories.length - 1) {
      setActiveStoryIndex(activeStoryIndex + 1);
      setShowViewersDrawer(false);
    } else {
      setActiveStoryIndex(null);
    }
  };

  const handlePrev = () => {
    if (activeStoryIndex !== null && activeStoryIndex > 0) {
      setActiveStoryIndex(activeStoryIndex - 1);
      setShowViewersDrawer(false);
    }
  };

  const handleSendReply = async (e?: React.FormEvent, customText?: string) => {
    if (e) e.preventDefault();
    const textToSend = customText || replyText.trim();
    if (!textToSend || !currentStory) return;

    await replyToStory(currentStory.contactId, currentStory.text || 'صورة', textToSend);
    setReplyText('');
    setReplySuccessToast(`تم إرسال الرد المشفر: "${textToSend}" 🔒`);
    setTimeout(() => setReplySuccessToast(null), 2500);
  };

  const handleQuickReaction = (emoji: string) => {
    handleSendReply(undefined, emoji);
  };

  const formatViewedTime = (timestamp: number) => {
    const diff = Math.floor((Date.now() - timestamp) / 1000 / 60);
    if (diff < 1) return 'الآن';
    if (diff < 60) return `منذ ${diff} دقيقة`;
    const hours = Math.floor(diff / 60);
    return `منذ ${hours} ساعة`;
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center select-none animate-in fade-in duration-150">
      <div
        className="w-full max-w-md h-[95vh] max-h-[780px] relative rounded-3xl overflow-hidden shadow-2xl flex flex-col bg-slate-900 border border-slate-800"
        onMouseDown={() => setIsPaused(true)}
        onMouseUp={() => setIsPaused(false)}
        onTouchStart={() => setIsPaused(true)}
        onTouchEnd={() => setIsPaused(false)}
      >
        {/* Story Progress Indicators at Top */}
        <div className="absolute top-3 left-4 right-4 z-30 flex items-center gap-1.5">
          {stories.map((story, idx) => (
            <div
              key={story.id}
              className="flex-1 h-1 bg-white/30 rounded-full overflow-hidden"
            >
              <div
                className="h-full bg-white transition-all duration-75 rounded-full"
                style={{
                  width:
                    idx < (activeStoryIndex || 0)
                      ? '100%'
                      : idx === activeStoryIndex
                      ? `${progress}%`
                      : '0%',
                }}
              />
            </div>
          ))}
        </div>

        {/* Story Author Header */}
        <div className="absolute top-6 left-4 right-4 z-30 flex items-center justify-between text-white">
          <div className="flex items-center gap-3">
            <img
              src={currentStory.contactAvatar}
              alt={currentStory.contactName}
              className="w-10 h-10 rounded-full object-cover ring-2 ring-[#00a884]"
            />
            <div>
              <span className="text-sm font-bold block">{currentStory.contactName}</span>
              <span className="text-[10px] text-white/70 flex items-center gap-1">
                <Lock className="w-2.5 h-2.5 text-[#00a884]" />
                حالة مشفرة ومؤقتة (24 ساعة)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Play/Pause Toggle */}
            <button
              onClick={e => {
                e.stopPropagation();
                setIsPaused(!isPaused);
              }}
              className="p-1.5 rounded-full bg-black/40 hover:bg-black/60 text-white transition-colors"
              title={isPaused ? 'استئناف' : 'إيقاف مؤقت'}
            >
              {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>

            {/* Close Button */}
            <button
              onClick={e => {
                e.stopPropagation();
                setActiveStoryIndex(null);
              }}
              className="p-1.5 rounded-full bg-black/40 hover:bg-black/60 text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Story Content Area */}
        <div
          className={`flex-1 flex flex-col items-center justify-center p-4 sm:p-8 text-center bg-gradient-to-br ${
            currentStory.backgroundColor || 'from-emerald-800 to-teal-950'
          } relative overflow-hidden`}
        >
          {currentStory.mediaType === 'video' || currentStory.videoUrl ? (
            <div className="relative w-full h-full flex flex-col items-center justify-center">
              <video
                ref={videoRef}
                src={currentStory.videoUrl}
                autoPlay
                playsInline
                muted={false}
                className="max-h-[65vh] w-full object-contain rounded-2xl shadow-2xl bg-black"
                onTimeUpdate={e => {
                  const vid = e.currentTarget;
                  if (vid.duration > 0) {
                    setProgress(Math.min(100, (vid.currentTime / vid.duration) * 100));
                  }
                }}
                onEnded={handleNext}
              />
              {currentStory.text && (
                <p className="mt-3 text-xs sm:text-sm text-white font-medium bg-black/60 backdrop-blur-md px-4 py-2 rounded-xl">
                  {currentStory.text}
                </p>
              )}
            </div>
          ) : currentStory.imageUrl ? (
            <div className="relative w-full h-full flex flex-col items-center justify-center">
              <img
                src={currentStory.imageUrl}
                alt="Story"
                className="max-h-[60vh] object-contain rounded-2xl shadow-2xl"
              />
              {currentStory.text && (
                <p className="mt-4 text-sm sm:text-base text-white font-medium bg-black/50 backdrop-blur-md px-4 py-2 rounded-xl">
                  {currentStory.text}
                </p>
              )}
            </div>
          ) : (
            <div className="p-6">
              <p className="text-xl sm:text-2xl font-bold text-white leading-relaxed drop-shadow-md">
                {currentStory.text}
              </p>
            </div>
          )}
        </div>

        {/* Navigation Touch Zones / Buttons */}
        <button
          onClick={e => {
            e.stopPropagation();
            handlePrev();
          }}
          className="absolute left-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/30 hover:bg-black/50 text-white z-20 transition-transform active:scale-90"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>

        <button
          onClick={e => {
            e.stopPropagation();
            handleNext();
          }}
          className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/30 hover:bg-black/50 text-white z-20 transition-transform active:scale-90"
        >
          <ChevronRight className="w-6 h-6" />
        </button>

        {/* Reply Toast Notification */}
        {replySuccessToast && (
          <div className="absolute top-20 left-4 right-4 z-40 bg-[#00a884] text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xl flex items-center justify-center gap-2 animate-in fade-in slide-in-from-top-2 duration-200">
            <Check className="w-4 h-4" />
            <span>{replySuccessToast}</span>
          </div>
        )}

        {/* BOTTOM AREA: MY STORY VIEWS BAR vs CONTACT REPLY BAR */}
        {isMyStory ? (
          /* MY STORY: VIEWS COUNT TRIGGER */
          <div
            onClick={e => {
              e.stopPropagation();
              setShowViewersDrawer(true);
            }}
            className="p-3 bg-black/60 backdrop-blur-md border-t border-white/10 flex items-center justify-between text-white cursor-pointer hover:bg-black/80 transition-colors z-20"
          >
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4 text-[#00a884]" />
              <span className="text-xs font-semibold">
                {viewersList.length > 0
                  ? `شاهد حالتك ${viewersList.length} من جهات الاتصال`
                  : 'لا توجد مشاهدات حتى الآن'}
              </span>
            </div>
            <div className="flex items-center gap-1 text-xs text-[#00a884]">
              <span>من شاهدها؟</span>
              <ChevronUp className="w-4 h-4" />
            </div>
          </div>
        ) : (
          /* CONTACT STORY: QUICK REACTIONS & DIRECT REPLY BAR */
          <div
            onClick={e => e.stopPropagation()}
            className="p-3 bg-black/70 backdrop-blur-md border-t border-white/10 z-20 space-y-2"
          >
            {/* Quick Emoji Reactions */}
            <div className="flex items-center justify-around py-1">
              {['❤️', '😂', '😮', '👏', '🔥', '🙏'].map(emoji => (
                <button
                  key={emoji}
                  onClick={() => handleQuickReaction(emoji)}
                  className="text-2xl hover:scale-125 transition-transform active:scale-95"
                  title={`إرسال تفاعل ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>

            {/* Direct Reply Form */}
            <form onSubmit={handleSendReply} className="flex items-center gap-2">
              <input
                type="text"
                placeholder={`رد على ${currentStory.contactName}...`}
                value={replyText}
                onChange={e => setReplyText(e.target.value)}
                onFocus={() => setIsPaused(true)}
                onBlur={() => setIsPaused(false)}
                className="flex-1 bg-white/15 border border-white/20 rounded-full px-4 py-2 text-xs text-white placeholder-white/60 focus:outline-none focus:ring-1 focus:ring-[#00a884]"
              />
              <button
                type="submit"
                disabled={!replyText.trim()}
                className="p-2.5 rounded-full bg-[#00a884] hover:bg-[#008f6f] disabled:opacity-40 text-white transition-all shadow-md active:scale-95 shrink-0"
              >
                <Send className="w-3.5 h-3.5 rotate-180" />
              </button>
            </form>
          </div>
        )}

        {/* MY STORY: VIEWERS BOTTOM DRAWER */}
        {showViewersDrawer && isMyStory && (
          <div
            onClick={e => e.stopPropagation()}
            className="absolute inset-x-0 bottom-0 max-h-[70%] bg-[#1e2a30] rounded-t-3xl border-t border-[#374248] shadow-2xl z-40 p-4 flex flex-col text-slate-100 animate-in slide-in-from-bottom duration-200"
          >
            {/* Grab handle */}
            <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mb-3" />

            <div className="flex items-center justify-between pb-3 border-b border-[#2d3b43]">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-[#00a884]" />
                <h3 className="text-sm font-bold text-[#e9edef]">
                  المشاهدات ({viewersList.length})
                </h3>
              </div>

              <div className="flex items-center gap-2">
                {/* Delete story button */}
                <button
                  onClick={() => deleteStatusStory(currentStory.id)}
                  className="p-1.5 text-[#8696a0] hover:text-rose-500 rounded-lg transition-colors"
                  title="حذف هذه الحالة"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setShowViewersDrawer(false)}
                  className="p-1 text-[#8696a0] hover:text-[#d1d7db] rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Viewers List */}
            <div className="flex-1 overflow-y-auto divide-y divide-[#2a3942] my-2">
              {viewersList.length > 0 ? (
                viewersList.map(viewer => (
                  <div
                    key={viewer.contactId}
                    className="flex items-center justify-between py-2.5 px-1 hover:bg-[#25323a] rounded-lg transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={viewer.contactAvatar}
                        alt={viewer.contactName}
                        className="w-10 h-10 rounded-full object-cover"
                      />
                      <div>
                        <span className="text-sm font-medium text-[#e9edef] block">
                          {viewer.contactName}
                        </span>
                        <span className="text-[11px] text-[#8696a0] tabular-nums">
                          {formatViewedTime(viewer.viewedAt)}
                        </span>
                      </div>
                    </div>
                    <span className="text-[10px] text-[#00a884] bg-[#00a884]/15 px-2 py-0.5 rounded-full font-mono">
                      مشفر
                    </span>
                  </div>
                ))
              ) : (
                <div className="p-8 text-center text-xs text-[#8696a0]">
                  لم يشاهد أحد حالتك بعد.
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-[#2d3b43] text-center text-[10px] text-[#8696a0] flex items-center justify-center gap-1">
              <ShieldCheck className="w-3 h-3 text-[#00a884]" />
              <span>قائمة المشاهدات سرية ومشفرة ولا تظهر إلا لك.</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
