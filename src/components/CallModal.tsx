import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useChat } from '../context/ChatContext';
import {
  Phone,
  PhoneOff,
  Video,
  VideoOff,
  Mic,
  MicOff,
  Lock,
  Maximize2,
  Minimize2,
  ShieldCheck,
  SwitchCamera,
  LayoutGrid,
  Columns2,
  Sparkles,
  User,
} from 'lucide-react';

export const CallModal: React.FC = () => {
  const { callSession, answerCall, endCall, toggleMute, toggleVideo, userProfile, appPreferences } = useChat();
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const [hasMediaPermission, setHasMediaPermission] = useState<boolean | null>(null);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [callDuration, setCallDuration] = useState<number>(0);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [audioLevel, setAudioLevel] = useState<number>(0);
  const [videoLayout, setVideoLayout] = useState<'grid' | 'pip' | 'swap'>('grid');
  const animationFrameRef = useRef<number | null>(null);

  // Callback ref to guarantee local video srcObject assignment when element mounts
  const setLocalVideoNode = useCallback((node: HTMLVideoElement | null) => {
    localVideoRef.current = node;
    if (node && localStreamRef.current) {
      node.srcObject = localStreamRef.current;
      node.play().catch(() => {});
    }
  }, []);

  // Call duration counter
  useEffect(() => {
    let interval: number | null = null;
    if (callSession?.connectedAt) {
      interval = window.setInterval(() => {
        setCallDuration(Math.floor((Date.now() - (callSession.connectedAt || Date.now())) / 1000));
      }, 1000);
    } else {
      setCallDuration(0);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [callSession?.connectedAt]);

  const isCallActive = Boolean(callSession?.isActive);
  const callType = callSession?.type;
  const isIncomingCall = Boolean(callSession?.isIncoming);

  // Request actual camera and microphone media streams without restarting on mute/video toggles
  const setupMedia = useCallback(async () => {
    if (!isCallActive || isIncomingCall || !callType) return;

    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        if (localStreamRef.current) {
          localStreamRef.current.getTracks().forEach(t => t.stop());
        }
        if (audioCtxRef.current) {
          audioCtxRef.current.close().catch(() => {});
          audioCtxRef.current = null;
        }
        if (animationFrameRef.current) {
          cancelAnimationFrame(animationFrameRef.current);
          animationFrameRef.current = null;
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          video:
            callType === 'video'
              ? {
                  facingMode: { ideal: facingMode },
                  width: { ideal: appPreferences.lowDataForCalls ? 640 : 1280 },
                  height: { ideal: appPreferences.lowDataForCalls ? 360 : 720 },
                  frameRate: appPreferences.lowDataForCalls ? { ideal: 15, max: 20 } : undefined,
                }
              : false,
          audio: true,
        });

        localStreamRef.current = stream;
        setHasMediaPermission(true);

        if (localVideoRef.current && callType === 'video') {
          localVideoRef.current.srcObject = stream;
          localVideoRef.current.play().catch(() => {});
        }

        // Audio level analysis
        try {
          const AudioCtx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          const audioCtx = new AudioCtx();
          audioCtxRef.current = audioCtx;
          const analyser = audioCtx.createAnalyser();
          const microphone = audioCtx.createMediaStreamSource(stream);
          microphone.connect(analyser);
          analyser.fftSize = 256;
          const bufferLength = analyser.frequencyBinCount;
          const dataArray = new Uint8Array(bufferLength);

          let lastLevel = 0;
          const checkLevel = () => {
            analyser.getByteFrequencyData(dataArray);
            let sum = 0;
            for (let i = 0; i < bufferLength; i++) {
              sum += dataArray[i];
            }
            const average = sum / bufferLength;
            const rounded = Math.min(100, Math.round(average * 2));
            if (Math.abs(rounded - lastLevel) >= 5) {
              lastLevel = rounded;
              setAudioLevel(rounded);
            }
            animationFrameRef.current = requestAnimationFrame(checkLevel);
          };
          checkLevel();
        } catch {
          // Audio level analysis fallback
        }
      }
    } catch (err) {
      console.warn('Camera/Mic permission fallback:', err);
      setHasMediaPermission(false);
    }
  }, [isCallActive, callType, isIncomingCall, facingMode, appPreferences.lowDataForCalls]);

  useEffect(() => {
    setupMedia();

    return () => {
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach(track => track.stop());
        localStreamRef.current = null;
      }
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, [setupMedia]);

  // Flip front/back camera on mobile
  const handleSwitchCamera = useCallback(() => {
    setFacingMode(prev => (prev === 'user' ? 'environment' : 'user'));
  }, []);

  // Handle mute/video toggles on actual stream
  useEffect(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach(track => {
        track.enabled = !callSession?.isMuted;
      });
      localStreamRef.current.getVideoTracks().forEach(track => {
        track.enabled = !callSession?.isVideoOff;
      });
    }
  }, [callSession?.isMuted, callSession?.isVideoOff]);

  if (!callSession || !callSession.isActive) return null;

  const { contact, type, isIncoming, isConnecting, isMuted, isVideoOff } = callSession;

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Toggle layout mode between Grid (Split) and PiP (Picture-in-Picture)
  const toggleLayoutMode = () => {
    setVideoLayout(prev => (prev === 'grid' ? 'pip' : prev === 'pip' ? 'swap' : 'grid'));
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0b141a]/95 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 select-none animate-in fade-in duration-200">
      <div
        className={`w-full ${
          isFullScreen ? 'h-full max-w-none' : 'max-w-4xl h-[620px]'
        } bg-[#111b21] rounded-3xl overflow-hidden border border-[#222d34] shadow-2xl flex flex-col relative transition-all`}
      >
        {/* Top Header Bar */}
        <div className="p-4 flex items-center justify-between z-30 bg-gradient-to-b from-black/80 via-black/40 to-transparent">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-full bg-[#00a884]/20 text-[#00a884] border border-[#00a884]/40">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <div className="flex flex-col">
              <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                واتساب أكرم
                <span className="text-[10px] text-[#00a884] font-normal font-mono flex items-center gap-1">
                  <Lock className="w-2.5 h-2.5" />
                  E2EE DTLS-SRTP
                </span>
              </span>
              <span className="text-[11px] text-[#8696a0]">
                {type === 'video' ? 'مكالمة فيديو مشفرة بين الطرفين' : 'مكالمة صوتية مشفرة'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {type === 'video' && !isIncoming && (
              <button
                onClick={toggleLayoutMode}
                title="تغيير طريقة العرض (جنباً إلى جنب / صورة داخل صورة)"
                className="px-2.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs flex items-center gap-1.5 transition-colors"
              >
                {videoLayout === 'grid' ? (
                  <>
                    <Columns2 className="w-3.5 h-3.5 text-[#00a884]" />
                    <span className="hidden sm:inline">شاشة منقسمة (50-50)</span>
                  </>
                ) : (
                  <>
                    <LayoutGrid className="w-3.5 h-3.5 text-[#00a884]" />
                    <span className="hidden sm:inline">صورة داخل صورة (PiP)</span>
                  </>
                )}
              </button>
            )}

            <button
              onClick={() => setIsFullScreen(!isFullScreen)}
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
              title={isFullScreen ? 'تصغير' : 'ملء الشاشة'}
            >
              {isFullScreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* INCOMING CALL SCREEN */}
        {isIncoming ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center z-10">
            <div className="relative mb-6">
              <div className="w-32 h-32 rounded-full ring-4 ring-[#00a884] ring-offset-4 ring-offset-[#111b21] overflow-hidden animate-pulse shadow-2xl">
                <img
                  src={contact.avatar}
                  alt={contact.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <span className="absolute -bottom-2 right-1/2 translate-x-1/2 px-3.5 py-1 bg-[#00a884] text-white text-xs font-semibold rounded-full shadow-lg whitespace-nowrap">
                مكالمة فيديو واردة
              </span>
            </div>

            <h2 className="text-2xl font-bold text-white mb-1">{contact.name}</h2>
            <p className="text-xs text-[#8696a0] mb-8 font-mono">{contact.phone}</p>

            <div className="flex items-center gap-10">
              {/* Decline Button */}
              <button
                onClick={endCall}
                className="flex flex-col items-center gap-2 group"
              >
                <div className="w-16 h-16 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center shadow-lg shadow-rose-600/30 transition-transform active:scale-95">
                  <PhoneOff className="w-7 h-7" />
                </div>
                <span className="text-xs text-[#8696a0] group-hover:text-white">رفض</span>
              </button>

              {/* Accept Button */}
              <button
                onClick={answerCall}
                className="flex flex-col items-center gap-2 group"
              >
                <div className="w-16 h-16 rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white flex items-center justify-center shadow-lg shadow-[#00a884]/30 animate-bounce transition-transform active:scale-95">
                  {type === 'video' ? <Video className="w-7 h-7" /> : <Phone className="w-7 h-7" />}
                </div>
                <span className="text-xs text-[#00a884] font-semibold">رد وتشغيل الكاميرا</span>
              </button>
            </div>
          </div>
        ) : (
          /* ACTIVE / CONNECTED / OUTGOING CALL VIEW */
          <div className="flex-1 relative flex flex-col items-center justify-center overflow-hidden">
            {type === 'video' ? (
              /* DUAL-PARTY VIDEO CALL INTERFACE */
              <div className="w-full h-full relative flex flex-col sm:flex-row bg-[#080d11] overflow-hidden">
                {/* MODE A: SPLIT SCREEN (50% Remote Party, 50% Local Party) */}
                {videoLayout === 'grid' && (
                  <div className="w-full h-full grid grid-rows-2 sm:grid-rows-1 sm:grid-cols-2 gap-2 p-2 relative">
                    {/* PARTY 1: REMOTE CONTACT STREAM */}
                    <div className="relative w-full h-full rounded-2xl overflow-hidden bg-[#182229] border border-[#222d34] flex items-center justify-center shadow-lg group">
                      <div className="w-full h-full relative flex items-center justify-center bg-gradient-to-b from-[#111b21] to-[#1f2c34]">
                        {/* Remote Avatar and Encrypted Connection Indicator */}
                        <div className="relative flex flex-col items-center justify-center">
                          <div className="w-28 sm:w-36 h-28 sm:h-36 rounded-full ring-4 ring-[#00a884] overflow-hidden shadow-2xl">
                            <img
                              src={contact.avatar}
                              alt={contact.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="flex items-center gap-1.5 mt-3 text-[11px] text-[#8696a0]">
                            <Lock className="w-3 h-3 text-[#00a884]" />
                            <span>{isConnecting ? 'بانتظار رد الطرف الآخر...' : 'قناة فيديو مشفرة'}</span>
                          </div>
                        </div>

                        {/* Remote Stream Badges */}
                        <div className="absolute top-3 right-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md text-[11px] text-white">
                          <span className="w-2 h-2 rounded-full bg-[#00a884] animate-ping" />
                          <span>{contact.name}</span>
                        </div>

                        <div className="absolute bottom-3 right-3 text-[10px] text-[#8696a0] bg-black/60 px-2 py-0.5 rounded backdrop-blur-md">
                          كاميرا 1080p · مشفرة
                        </div>
                      </div>
                    </div>

                    {/* PARTY 2: LOCAL USER STREAM (YOUR CAMERA) */}
                    <div className="relative w-full h-full rounded-2xl overflow-hidden bg-[#182229] border border-[#222d34] flex items-center justify-center shadow-lg group">
                      {hasMediaPermission && !isVideoOff ? (
                        <video
                          ref={setLocalVideoNode}
                          autoPlay
                          playsInline
                          muted
                          className={`w-full h-full object-cover ${
                            facingMode === 'user' ? 'transform -scale-x-100' : ''
                          } ${appPreferences.privacyCameraEffects ? 'brightness-105 contrast-105 saturate-110' : ''}`}
                        />
                      ) : (
                        /* Simulated Local Video Feed when Camera is off or denied */
                        <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-b from-[#111b21] to-[#1f2c34] text-white p-4">
                          <div
                            className="w-28 sm:w-36 h-28 sm:h-36 rounded-full ring-4 ring-indigo-500 overflow-hidden shadow-2xl transition-transform duration-200 mb-3"
                            style={{
                              transform: `scale(${1 + audioLevel * 0.002})`,
                              boxShadow: `0 0 ${15 + audioLevel * 0.4}px rgba(99, 102, 241, 0.4)`,
                            }}
                          >
                            <img
                              src={userProfile.avatar}
                              alt={userProfile.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <span className="text-xs text-[#8696a0]">
                            {isVideoOff ? 'الكاميرا مغلقة مؤقتاً' : `أنت (${userProfile.name})`}
                          </span>
                        </div>
                      )}

                      {/* Local Stream Badges */}
                      <div className="absolute top-3 right-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md text-[11px] text-white">
                        <User className="w-3 h-3 text-[#00a884]" />
                        <span>أنت ({userProfile.name})</span>
                        {isMuted && <MicOff className="w-3 h-3 text-rose-500" />}
                      </div>

                      <div className="absolute bottom-3 right-3 text-[10px] text-[#8696a0] bg-black/60 px-2 py-0.5 rounded backdrop-blur-md flex items-center gap-1">
                        {appPreferences.privacyCameraEffects && <Sparkles className="w-2.5 h-2.5 text-[#00a884]" />}
                        <span>
                          {hasMediaPermission
                            ? appPreferences.lowDataForCalls
                              ? 'كاميرا موفّرة للبيانات'
                              : 'كاميرا حية مباشرة'
                            : 'الكاميرا متوقفة'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* MODE B: PICTURE-IN-PICTURE (Remote Main + Local in Corner) */}
                {videoLayout !== 'grid' && (
                  <div className="w-full h-full relative flex items-center justify-center bg-black">
                    {/* Main Background View */}
                    <div className="w-full h-full relative flex items-center justify-center bg-gradient-to-b from-[#111b21] to-[#182229]">
                      {videoLayout === 'pip' ? (
                        /* Remote in Main */
                        <div className="flex flex-col items-center justify-center text-center">
                          <div className="w-36 sm:w-48 h-36 sm:h-48 rounded-full ring-4 ring-[#00a884] overflow-hidden shadow-2xl mb-4">
                            <img
                              src={contact.avatar}
                              alt={contact.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <h3 className="text-xl font-bold text-white">{contact.name}</h3>
                          <span className="text-xs text-[#00a884] font-mono mt-1">
                            {isConnecting ? 'جاري الاتصال والرنين...' : `متصل · ${formatTimer(callDuration)}`}
                          </span>
                        </div>
                      ) : (
                        /* Local in Main */
                        hasMediaPermission && !isVideoOff ? (
                          <video
                            ref={setLocalVideoNode}
                            autoPlay
                            playsInline
                            muted
                            className={`w-full h-full object-cover ${
                              facingMode === 'user' ? 'transform -scale-x-100' : ''
                            } ${appPreferences.privacyCameraEffects ? 'brightness-105 contrast-105 saturate-110' : ''}`}
                          />
                        ) : (
                          <div className="flex flex-col items-center justify-center text-center">
                            <img
                              src={userProfile.avatar}
                              alt={userProfile.name}
                              className="w-36 h-36 rounded-full ring-4 ring-indigo-500 mb-3 object-cover shadow-2xl"
                            />
                            <h3 className="text-lg font-bold text-white">أنت ({userProfile.name})</h3>
                          </div>
                        )
                      )}
                    </div>

                    {/* Corner Overlay PiP Window */}
                    <div
                      onClick={toggleLayoutMode}
                      className="absolute top-4 left-4 w-32 sm:w-44 h-44 sm:h-56 rounded-2xl overflow-hidden border-2 border-[#00a884] shadow-2xl bg-slate-900 z-30 cursor-pointer transition-transform hover:scale-105 active:scale-95"
                      title="انقر لتبديل العرض"
                    >
                      {videoLayout === 'pip' ? (
                        /* Local in PiP */
                        hasMediaPermission && !isVideoOff ? (
                          <video
                            ref={setLocalVideoNode}
                            autoPlay
                            playsInline
                            muted
                            className={`w-full h-full object-cover ${
                              facingMode === 'user' ? 'transform -scale-x-100' : ''
                            } ${appPreferences.privacyCameraEffects ? 'brightness-105 contrast-105 saturate-110' : ''}`}
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center bg-[#202c33] text-center p-2 text-white">
                            <img
                              src={userProfile.avatar}
                              alt={userProfile.name}
                              className="w-14 h-14 rounded-full ring-2 ring-indigo-500 mb-1 object-cover"
                            />
                            <span className="text-[10px] text-[#8696a0]">أنت</span>
                          </div>
                        )
                      ) : (
                        /* Remote in PiP */
                        <div className="w-full h-full flex flex-col items-center justify-center bg-[#182229] text-center p-2 text-white">
                          <img
                            src={contact.avatar}
                            alt={contact.name}
                            className="w-14 h-14 rounded-full ring-2 ring-[#00a884] mb-1 object-cover"
                          />
                          <span className="text-[10px] text-white truncate max-w-[100px]">
                            {contact.name}
                          </span>
                        </div>
                      )}
                      <span className="absolute bottom-1 right-2 text-[9px] bg-black/70 text-white px-1 rounded">
                        تبديل
                      </span>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* AUDIO CALL INTERFACE */
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center z-10">
                <div className="relative mb-6">
                  <div
                    className="w-36 h-36 rounded-full flex items-center justify-center ring-4 ring-[#00a884] overflow-hidden transition-all duration-100 shadow-2xl"
                    style={{
                      transform: `scale(${1 + audioLevel * 0.003})`,
                      boxShadow: `0 0 ${20 + audioLevel}px rgba(0, 168, 132, 0.4)`,
                    }}
                  >
                    <img
                      src={contact.avatar}
                      alt={contact.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>

                <h2 className="text-2xl font-bold text-white mb-1">{contact.name}</h2>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs text-[#00a884] font-medium font-mono">
                    {isConnecting ? 'جاري الاتصال والرنين...' : `مكالمة جارية · ${formatTimer(callDuration)}`}
                  </span>
                </div>

                {/* Audio visualizer bars */}
                <div className="flex items-center gap-1.5 h-8 my-4">
                  {[20, 45, 80, 60, 100, 75, 40, 90, 65, 30].map((h, i) => (
                    <div
                      key={i}
                      className="w-1.5 bg-[#00a884] rounded-full transition-all duration-75"
                      style={{
                        height: isConnecting ? '20%' : `${Math.max(15, (h * (audioLevel + 30)) / 100)}%`,
                      }}
                    />
                  ))}
                </div>

                <div className="flex items-center gap-2 text-xs text-[#8696a0] bg-[#182229] px-3.5 py-1.5 rounded-full border border-[#222d34]">
                  <Lock className="w-3.5 h-3.5 text-[#00a884]" />
                  <span>تشفير صوتي ثنائي النواة عالي النقاء</span>
                </div>
              </div>
            )}

            {/* Bottom Controls Bar */}
            <div className="w-full p-4 bg-gradient-to-t from-black/90 via-black/60 to-transparent flex items-center justify-center gap-3 sm:gap-6 z-30">
              {/* Mute Button */}
              <button
                onClick={toggleMute}
                className={`p-3.5 rounded-full transition-all active:scale-95 ${
                  isMuted ? 'bg-rose-600 text-white' : 'bg-white/20 hover:bg-white/30 text-white'
                }`}
                title={isMuted ? 'إلغاء كتم الصوت' : 'كتم الصوت'}
              >
                {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>

              {/* Video Toggle Button (for video call) */}
              {type === 'video' && (
                <button
                  onClick={toggleVideo}
                  className={`p-3.5 rounded-full transition-all active:scale-95 ${
                    isVideoOff ? 'bg-rose-600 text-white' : 'bg-white/20 hover:bg-white/30 text-white'
                  }`}
                  title={isVideoOff ? 'تشغيل الكاميرا' : 'إيقاف الكاميرا'}
                >
                  {isVideoOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
                </button>
              )}

              {/* Switch Camera Button (Front/Rear on Mobile) */}
              {type === 'video' && (
                <button
                  onClick={handleSwitchCamera}
                  className="p-3.5 rounded-full bg-white/20 hover:bg-white/30 text-white transition-all active:scale-95"
                  title="تبديل الكاميرا (أمامية / خلفية)"
                >
                  <SwitchCamera className="w-5 h-5" />
                </button>
              )}

              {/* Toggle Split/PiP Layout Button */}
              {type === 'video' && (
                <button
                  onClick={toggleLayoutMode}
                  className="p-3.5 rounded-full bg-white/20 hover:bg-white/30 text-white transition-all active:scale-95"
                  title="تبديل نمط عرض الشاشة"
                >
                  <Columns2 className="w-5 h-5" />
                </button>
              )}

              {/* End Call Button */}
              <button
                onClick={endCall}
                className="p-4 rounded-full bg-rose-600 hover:bg-rose-700 text-white shadow-xl shadow-rose-600/40 transition-transform active:scale-95"
                title="إنهاء المكالمة"
              >
                <PhoneOff className="w-6 h-6" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
