import React, { useEffect, useRef, useState } from 'react';
import { useChat } from '../context/ChatContext';
import {
  X,
  Camera,
  User,
  Phone,
  FileText,
  Check,
  RotateCcw,
  ShieldCheck,
  AtSign,
  Mail,
  QrCode,
  Upload,
  Lock,
} from 'lucide-react';

const AVATAR_COLORS = [
  { id: 'emerald', hex: '#00a884', label: 'أخضر واتساب' },
  { id: 'sky', hex: '#0284c7', label: 'أزرق' },
  { id: 'indigo', hex: '#6366f1', label: 'نيلي' },
  { id: 'amber', hex: '#d97706', label: 'ذهبي' },
  { id: 'rose', hex: '#e11d48', label: 'وردي' },
  { id: 'slate', hex: '#334155', label: 'داكن' },
];

const BIO_PRESETS = [
  'متوفر | مبرمج ومتحمس لتقنيات التشفير 🔒',
  'متاح للدردشة والمكالمات المشفرة 💬',
  'في العمل حالياً 💼',
  'مشغول، سأرد لاحقاً ⏳',
  'أستخدم واتساب أكرم الآمن 🛡️',
];

const detectSvgColor = (avatarUrl: string): string | null => {
  if (!avatarUrl.startsWith('data:image/svg+xml')) return null;
  const matched = AVATAR_COLORS.find(c =>
    avatarUrl.includes(encodeURIComponent(c.hex)) || avatarUrl.includes(c.hex)
  );
  return matched ? matched.hex : '#00a884';
};

export const ProfileEditModal: React.FC = () => {
  const {
    userProfile,
    appPreferences,
    isPhoneVerified,
    verifiedPhone,
    isProfileModalOpen,
    setIsProfileModalOpen,
    setIsAuthScreenOpen,
    openSafetyModal,
    updateUserProfile,
    resetUserProfile,
    createAvatarFromInitials,
  } = useChat();

  const [name, setName] = useState(userProfile.name);
  const [phone, setPhone] = useState(verifiedPhone || userProfile.phone);
  const [username, setUsername] = useState(userProfile.username || appPreferences.username || '');
  const [email, setEmail] = useState(userProfile.email || appPreferences.recoveryEmail || '');
  const [about, setAbout] = useState(userProfile.about);
  const [status, setStatus] = useState<'online' | 'offline'>(userProfile.status);
  const [avatar, setAvatar] = useState(userProfile.avatar);
  const [activeSwatchHex, setActiveSwatchHex] = useState<string | null>(() =>
    detectSvgColor(userProfile.avatar)
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isProfileModalOpen) {
      setName(userProfile.name);
      setPhone(verifiedPhone || userProfile.phone);
      setUsername(userProfile.username || appPreferences.username || '');
      setEmail(userProfile.email || appPreferences.recoveryEmail || '');
      setAbout(userProfile.about);
      setStatus(userProfile.status);
      setAvatar(userProfile.avatar);
      setActiveSwatchHex(detectSvgColor(userProfile.avatar));
      setErrorMsg(null);
    }
  }, [
    isProfileModalOpen,
    userProfile,
    verifiedPhone,
    appPreferences.username,
    appPreferences.recoveryEmail,
  ]);

  if (!isProfileModalOpen) return null;

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorMsg('يرجى اختيار ملف صورة صالح (JPG أو PNG أو WebP).');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          const size = 256;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          if (!ctx) return;

          // Center-crop square
          const minDim = Math.min(img.width, img.height);
          const sx = (img.width - minDim) / 2;
          const sy = (img.height - minDim) / 2;
          ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);
          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.85);
          setAvatar(compressedDataUrl);
          setActiveSwatchHex(null);
          setErrorMsg(null);
        } catch {
          setErrorMsg('تعذر معالجة الصورة المختارة.');
        }
      };
      img.onerror = () => setErrorMsg('تعذر قراءة ملف الصورة.');
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
  };

  const handleNameChange = (nextName: string) => {
    setName(nextName);
    if (errorMsg) setErrorMsg(null);
    if (activeSwatchHex && avatar.startsWith('data:image/svg+xml')) {
      setAvatar(createAvatarFromInitials(nextName.trim() || '؟', activeSwatchHex));
    }
  };

  const isUsernameValid =
    Boolean(username.trim()) &&
    /^[a-z0-9._]{3,30}$/.test(username.trim().toLowerCase()) &&
    !username.trim().startsWith('.') &&
    !username.trim().endsWith('.') &&
    !username.trim().includes('..');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('الاسم الشخصي مطلوب.');
      return;
    }
    if (!phone.trim()) {
      setErrorMsg('رقم الهاتف مطلوب.');
      return;
    }

    const cleanedUsername = username.trim().toLowerCase();
    if (cleanedUsername) {
      if (!/^[a-z0-9._]{3,30}$/.test(cleanedUsername)) {
        setErrorMsg(
          'اسم المستخدم يجب أن يكون بين 3 و30 حرفاً (أحرف إنجليزية صغيرة، أرقام، _ أو . فقط).'
        );
        return;
      }
      if (
        cleanedUsername.startsWith('.') ||
        cleanedUsername.endsWith('.') ||
        cleanedUsername.includes('..')
      ) {
        setErrorMsg('لا يمكن أن يبدأ اسم المستخدم أو ينتهي بنقطة أو يحتوي نقطتين متتاليتين.');
        return;
      }
    }

    const cleanedEmail = email.trim();
    if (cleanedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanedEmail)) {
      setErrorMsg('يرجى إدخال عنوان بريد إلكتروني صحيح.');
      return;
    }

    updateUserProfile({
      name: name.trim(),
      phone: phone.trim(),
      about: about.trim() || 'أستخدم واتساب أكرم 🔒',
      status,
      avatar,
      username: cleanedUsername,
      email: cleanedEmail,
    });
    setIsProfileModalOpen(false);
  };

  const handleReset = () => {
    resetUserProfile();
    setIsProfileModalOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4 select-none"
      onClick={() => setIsProfileModalOpen(false)}
    >
      <div
        onClick={e => e.stopPropagation()}
        className="settings-theme-scope w-full max-w-md bg-[#222e35] light:bg-white rounded-3xl border border-[#374248] light:border-slate-200 shadow-2xl text-[#e9edef] light:text-slate-900 max-h-[92dvh] flex flex-col overflow-hidden"
      >
        {/* Fixed Header */}
        <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2 border-b border-[#374248] light:border-slate-200 bg-[#1c272d] light:bg-slate-50 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <User className="w-5 h-5 text-[#00a884] shrink-0" />
            <h2 className="text-[15px] sm:text-base font-bold truncate whitespace-nowrap">
              تعديل الملف الشخصي
            </h2>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setIsProfileModalOpen(false);
                openSafetyModal();
              }}
              className="px-2.5 py-1.5 rounded-xl bg-[#00a884]/15 hover:bg-[#00a884]/25 border border-[#00a884]/30 text-[#00a884] text-[11px] font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors"
              title="عرض رمز الأمان والـ QR"
            >
              <QrCode className="w-3.5 h-3.5 shrink-0" />
              <span>رمز QR</span>
            </button>
            <button
              type="button"
              onClick={() => setIsProfileModalOpen(false)}
              className="p-1.5 text-[#8696a0] hover:text-[#e9edef] light:hover:text-slate-900 hover:bg-[#2a3942] light:hover:bg-slate-200 rounded-full transition-colors"
              title="إغلاق"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-4">
            {/* Avatar Editor */}
            <div className="flex flex-col items-center gap-3">
              <div className="relative group">
                <img
                  src={avatar}
                  alt={name}
                  className="w-24 h-24 rounded-full object-cover ring-4 ring-[#00a884]/40 shadow-lg"
                />
                <span
                  className={`absolute top-1 right-1 w-4 h-4 rounded-full ring-2 ring-[#222e35] light:ring-white ${
                    status === 'online' ? 'bg-[#00a884]' : 'bg-[#8696a0]'
                  }`}
                  title={status === 'online' ? 'متصل' : 'مخفي'}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute bottom-0 left-0 w-8 h-8 rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white flex items-center justify-center shadow-lg transition-transform active:scale-95 ring-2 ring-[#222e35] light:ring-white"
                  title="تغيير الصورة الشخصية"
                >
                  <Camera className="w-4 h-4" />
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
              </div>

              {/* Quick SVG Initials Swatches & Upload Chip */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                {AVATAR_COLORS.map(c => {
                  const isActive = activeSwatchHex === c.hex;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      title={`شعار باللون ${c.label}`}
                      onClick={() => {
                        setActiveSwatchHex(c.hex);
                        setAvatar(createAvatarFromInitials(name.trim() || '؟', c.hex));
                      }}
                      className={`w-6 h-6 rounded-full border-2 transition-transform hover:scale-110 ${
                        isActive
                          ? 'border-white light:border-slate-900 scale-110 ring-2 ring-[#00a884]'
                          : 'border-white/25 light:border-slate-300'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  );
                })}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#111b21] light:bg-slate-100 border border-[#374248] light:border-slate-300 hover:border-[#00a884] text-[11px] text-[#00a884] font-semibold transition-colors"
                >
                  <Upload className="w-3 h-3" />
                  <span>رفع صورة</span>
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-300 light:text-rose-700 text-center font-medium">
                {errorMsg}
              </div>
            )}

            {/* Full Name */}
            <div>
              <label className="text-xs text-[#8696a0] light:text-slate-600 flex items-center gap-1.5 mb-1.5">
                <User className="w-3.5 h-3.5 text-[#00a884]" />
                الاسم الظاهر لجهات الاتصال
              </label>
              <input
                type="text"
                required
                maxLength={40}
                value={name}
                onChange={e => handleNameChange(e.target.value)}
                placeholder="اكتب اسمك الكامل"
                className="w-full bg-[#111b21] light:bg-slate-50 border border-[#374248] light:border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-[#e9edef] light:text-slate-900 focus:outline-none focus:border-[#00a884]"
              />
            </div>

            {/* Username & Email Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-[#8696a0] light:text-slate-600 flex items-center justify-between gap-1.5 mb-1.5">
                  <span className="flex items-center gap-1.5">
                    <AtSign className="w-3.5 h-3.5 text-[#00a884]" />
                    اسم المستخدم
                  </span>
                  {isUsernameValid && (
                    <span className="text-[10px] text-[#00a884] flex items-center gap-0.5 font-semibold">
                      <Check className="w-3 h-3" />
                      صالح
                    </span>
                  )}
                </label>
                <div
                  className="flex items-center bg-[#111b21] light:bg-slate-50 border border-[#374248] light:border-slate-300 focus-within:border-[#00a884] rounded-xl px-3 py-2.5"
                  dir="ltr"
                >
                  <span className="text-[#00a884] font-bold text-xs mr-1">@</span>
                  <input
                    type="text"
                    maxLength={30}
                    value={username}
                    onChange={e => {
                      setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''));
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="username"
                    className="w-full bg-transparent text-xs font-mono text-[#e9edef] light:text-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-[#8696a0] light:text-slate-600 flex items-center gap-1.5 mb-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#00a884]" />
                  بريد استعادة الحساب
                </label>
                <input
                  type="email"
                  dir="ltr"
                  value={email}
                  onChange={e => {
                    setEmail(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="name@example.com"
                  className="w-full bg-[#111b21] light:bg-slate-50 border border-[#374248] light:border-slate-300 rounded-xl px-3 py-2.5 text-xs font-mono text-left text-[#e9edef] light:text-slate-900 focus:outline-none focus:border-[#00a884]"
                />
              </div>
            </div>

            {/* Phone */}
            <div>
              <label className="text-xs text-[#8696a0] light:text-slate-600 flex items-center justify-between gap-1.5 mb-1.5">
                <span className="flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-[#00a884]" />
                  رقم الهاتف
                </span>
                <div className="flex items-center gap-1.5">
                  {(userProfile.isCloudRegistered || isPhoneVerified) && (
                    <>
                      <span className="text-[10px] text-[#00a884] bg-[#00a884]/15 px-2 py-0.5 rounded-full font-semibold whitespace-nowrap">
                        رقم موثّق
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setIsProfileModalOpen(false);
                          setIsAuthScreenOpen(true);
                        }}
                        className="text-[11px] text-[#00a884] bg-[#111b21] light:bg-slate-100 border border-[#2a3942] light:border-slate-300 hover:border-[#00a884] px-2.5 py-0.5 rounded-full font-semibold whitespace-nowrap transition-colors"
                      >
                        تغيير الرقم
                      </button>
                    </>
                  )}
                </div>
              </label>
              <div className="relative flex items-center">
                <input
                  type="tel"
                  required
                  dir="ltr"
                  readOnly={Boolean(userProfile.isCloudRegistered)}
                  value={phone}
                  onChange={e => {
                    if (!userProfile.isCloudRegistered) {
                      setPhone(e.target.value);
                    }
                  }}
                  placeholder="+967 7XXXXXXXX"
                  className={`w-full bg-[#111b21] light:bg-slate-50 border border-[#374248] light:border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-mono text-left focus:outline-none ${
                    userProfile.isCloudRegistered
                      ? 'text-[#aebac1] light:text-slate-600 pr-9 cursor-not-allowed'
                      : 'text-[#e9edef] light:text-slate-900 focus:border-[#00a884]'
                  }`}
                />
                {userProfile.isCloudRegistered && (
                  <Lock className="w-3.5 h-3.5 text-[#00a884] absolute right-3 pointer-events-none" />
                )}
              </div>
            </div>

            {/* About / Bio */}
            <div>
              <label className="text-xs text-[#8696a0] light:text-slate-600 flex items-center gap-1.5 mb-1.5">
                <FileText className="w-3.5 h-3.5 text-[#00a884]" />
                الحالة النصية (الأخبار)
              </label>
              <textarea
                rows={2}
                maxLength={120}
                value={about}
                onChange={e => setAbout(e.target.value)}
                placeholder="اكتب نبذة قصيرة أو حالة..."
                className="w-full bg-[#111b21] light:bg-slate-50 border border-[#374248] light:border-slate-300 rounded-xl px-3.5 py-2 text-xs text-[#e9edef] light:text-slate-900 focus:outline-none focus:border-[#00a884] resize-none"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {BIO_PRESETS.map(preset => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAbout(preset)}
                    className="text-[10px] px-2 py-1 rounded-lg bg-[#111b21] light:bg-slate-100 hover:bg-[#2a3942] light:hover:bg-slate-200 text-[#aebac1] light:text-slate-700 border border-[#2a3942] light:border-slate-200 transition-colors"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {/* Online Visibility Toggle */}
            <div className="p-3 rounded-xl bg-[#111b21] light:bg-slate-50 border border-[#2a3942] light:border-slate-200 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-xs font-semibold text-[#e9edef] light:text-slate-900 block">
                  حالة الظهور
                </span>
                <span className="text-[11px] text-[#8696a0] light:text-slate-500 block truncate">
                  {status === 'online'
                    ? 'يظهر للآخرين أنك متصل الآن'
                    : 'إخفاء حالة الاتصال (غير متصل)'}
                </span>
              </div>
              <div className="flex items-center bg-[#202c33] light:bg-slate-200 p-1 rounded-lg text-[11px] shrink-0">
                <button
                  type="button"
                  onClick={() => setStatus('online')}
                  className={`px-2.5 py-1 rounded-md transition-colors ${
                    status === 'online'
                      ? 'bg-[#00a884] text-white font-semibold'
                      : 'text-[#8696a0] light:text-slate-600'
                  }`}
                >
                  متصل
                </button>
                <button
                  type="button"
                  onClick={() => setStatus('offline')}
                  className={`px-2.5 py-1 rounded-md transition-colors ${
                    status === 'offline'
                      ? 'bg-[#374248] light:bg-slate-700 text-white font-semibold'
                      : 'text-[#8696a0] light:text-slate-600'
                  }`}
                >
                  مخفي
                </button>
              </div>
            </div>

            {/* Identity Footer Info */}
            <div className="flex items-center gap-2 text-[11px] text-[#8696a0] light:text-slate-500 px-1">
              <ShieldCheck className="w-4 h-4 text-[#00a884] shrink-0" />
              <span>تتم مزامنة ملفك تلقائياً مع الإعدادات، الحالات، المحادثات، ورمز الأمان.</span>
            </div>
          </div>

          {/* Fixed Action Footer */}
          <div className="px-4 sm:px-5 py-3 flex items-center justify-between gap-2 border-t border-[#374248] light:border-slate-200 bg-[#1c272d] light:bg-slate-50 shrink-0">
            <button
              type="button"
              onClick={handleReset}
              className="px-2.5 py-2 rounded-xl text-xs text-[#8696a0] light:text-slate-600 hover:text-rose-400 flex items-center gap-1.5 whitespace-nowrap transition-colors"
              title="استعادة البيانات الافتراضية"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>استعادة الافتراضي</span>
            </button>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsProfileModalOpen(false)}
                className="px-3 py-2 rounded-xl text-xs text-[#8696a0] light:text-slate-600 hover:text-[#e9edef] light:hover:text-slate-900 whitespace-nowrap transition-colors"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#00a884] hover:bg-[#008f6f] text-white text-xs font-semibold flex items-center gap-1.5 shadow-md whitespace-nowrap transition-colors"
              >
                <Check className="w-4 h-4 shrink-0" />
                <span>حفظ التغييرات</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
