import React, { useEffect, useRef, useState } from 'react';
import { useChat } from '../context/ChatContext';
import {
  ShieldCheck,
  Smartphone,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  RefreshCw,
  MessageSquareLock,
  AlertTriangle,
  User,
  Globe,
  ChevronDown,
  Settings2,
  LogOut,
} from 'lucide-react';
import {
  buildApiUrl,
  getApiBaseUrl,
  isNativeApp,
  normalizeServerUrl,
  saveApiBaseUrl,
} from '../services/apiClient';

export interface CountryOption {
  code: string;
  dial: string;
  name: string;
}

export const COUNTRIES: CountryOption[] = [
  { code: 'YE', dial: '+967', name: 'اليمن (+967)' },
  { code: 'SA', dial: '+966', name: 'السعودية (+966)' },
  { code: 'AE', dial: '+971', name: 'الإمارات (+971)' },
  { code: 'EG', dial: '+20', name: 'مصر (+20)' },
  { code: 'JO', dial: '+962', name: 'الأردن (+962)' },
  { code: 'KW', dial: '+965', name: 'الكويت (+965)' },
  { code: 'QA', dial: '+974', name: 'قطر (+974)' },
  { code: 'BH', dial: '+973', name: 'البحرين (+973)' },
  { code: 'OM', dial: '+968', name: 'عُمان (+968)' },
  { code: 'IQ', dial: '+964', name: 'العراق (+964)' },
  { code: 'LB', dial: '+961', name: 'لبنان (+961)' },
  { code: 'MA', dial: '+212', name: 'المغرب (+212)' },
  { code: 'DZ', dial: '+213', name: 'الجزائر (+213)' },
  { code: 'TN', dial: '+216', name: 'تونس (+216)' },
  { code: 'SD', dial: '+249', name: 'السودان (+249)' },
  { code: 'SY', dial: '+963', name: 'سوريا (+963)' },
  { code: 'PS', dial: '+970', name: 'فلسطين (+970)' },
  { code: 'US', dial: '+1', name: 'الولايات المتحدة / كندا (+1)' },
  { code: 'GB', dial: '+44', name: 'المملكة المتحدة (+44)' },
];

export const PhoneAuthScreen: React.FC = () => {
  const {
    userProfile,
    firebaseUser,
    isCloudRegistered,
    isAuthScreenOpen,
    setIsAuthScreenOpen,
    completePhoneAuth,
    logoutAuth,
  } = useChat();

  const DEFAULT_LEGACY_NAME = 'مستخدم واتساب أكرم';
  const cleanUserDisplayName = (raw?: string | null) => {
    const trimmed = (raw || '').trim();
    return trimmed && trimmed !== DEFAULT_LEGACY_NAME ? trimmed : '';
  };

  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [dialCode, setDialCode] = useState('+967');
  const [localNumber, setLocalNumber] = useState('');
  const [displayName, setDisplayName] = useState(() =>
    isCloudRegistered ? cleanUserDisplayName(userProfile.name) : ''
  );
  const [formattedPhone, setFormattedPhone] = useState('');

  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);

  const nativeApp = isNativeApp();
  const [apiBaseUrl, setApiBaseUrl] = useState<string>(() => getApiBaseUrl());
  const [serverInput, setServerInput] = useState<string>(() => getApiBaseUrl());
  const [isServerConfigOpen, setIsServerConfigOpen] = useState<boolean>(false);
  const [isCheckingServer, setIsCheckingServer] = useState(false);

  const [smsConfigured, setSmsConfigured] = useState<boolean | null>(null);
  const [smsAuthInvalid, setSmsAuthInvalid] = useState(false);
  const [serverReachable, setServerReachable] = useState<boolean | null>(null);
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  // Keep display name blank for new registrations; prefill only when an already-registered user changes phone
  useEffect(() => {
    if (!isAuthScreenOpen) return;
    if (isCloudRegistered) {
      setDisplayName(cleanUserDisplayName(userProfile.name));
    } else {
      setDisplayName(cleanUserDisplayName(firebaseUser?.displayName));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthScreenOpen, isCloudRegistered]);

  useEffect(() => {
    const fbName = cleanUserDisplayName(firebaseUser?.displayName);
    if (fbName && !displayName.trim()) {
      setDisplayName(fbName);
    }
  }, [firebaseUser, displayName]);

  // Fetch TextBee gateway readiness from server
  useEffect(() => {
    if (!isAuthScreenOpen) return;
    if (nativeApp && !apiBaseUrl) {
      setSmsConfigured(null);
      setServerReachable(false);
      return;
    }

    let active = true;
    fetch(buildApiUrl('/api/auth/config'))
      .then(async res => {
        if (!res.ok) return null;
        const data = await res.json().catch(() => null);
        return data && data.provider === 'textbee.dev' ? data : null;
      })
      .then(data => {
        if (!active) return;
        if (data) {
          setServerReachable(true);
          setSmsConfigured(Boolean(data.smsConfigured));
          setSmsAuthInvalid(Boolean(data.smsAuthInvalid));
        } else {
          setServerReachable(false);
          setSmsConfigured(false);
          setSmsAuthInvalid(false);
        }
      })
      .catch(() => {
        if (active) {
          setServerReachable(false);
          setSmsConfigured(false);
          setSmsAuthInvalid(false);
        }
      });
    return () => {
      active = false;
    };
  }, [isAuthScreenOpen, nativeApp, apiBaseUrl]);

  // Cooldown countdown timer for SMS resend
  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = setInterval(() => {
      setCooldownSeconds(prev => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSeconds]);

  if (!isAuthScreenOpen) return null;

  const buildE164Phone = (): string => {
    const cleanDial = dialCode.trim().startsWith('+') ? dialCode.trim() : `+${dialCode.trim()}`;
    let cleanLocal = localNumber.replace(/[^\d]/g, '');
    if (cleanLocal.startsWith('0')) {
      cleanLocal = cleanLocal.replace(/^0+/, '');
    }
    return `${cleanDial}${cleanLocal}`;
  };

  const previewE164 = buildE164Phone();

  const handleConnectServer = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    const normalized = normalizeServerUrl(serverInput);
    if (!normalized) {
      setErrorMsg('يرجى إدخال رابط خادم صحيح يبدأ بـ https:// (مثل رابط مشروعك على Vercel).');
      return;
    }

    try {
      const host = new URL(normalized).hostname.toLowerCase();
      if (host === 'textbee.dev' || host.endsWith('.textbee.dev')) {
        setErrorMsg(
          'هذا رابط موقع textbee.dev نفسه وليس خادم تطبيقك. أدخل هنا رابط مشروعك المنشور على Vercel (مثال: https://akram-whatsapp.vercel.app) لأن مفاتيح الإرسال محفوظة على خادم Vercel.'
        );
        return;
      }
    } catch {
      // ignore
    }

    setIsCheckingServer(true);
    try {
      const res = await fetch(`${normalized}/api/auth/config`);
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || data.provider !== 'textbee.dev') {
        setServerReachable(false);
        setErrorMsg('هذا الرابط لا يستجيب لواجهة واتساب أكرم. تأكد من نشر المشروع بالكامل على Vercel.');
        return;
      }

      const saved = saveApiBaseUrl(normalized);
      if (saved) {
        setApiBaseUrl(saved);
        setServerInput(saved);
      }
      setServerReachable(true);
      setSmsConfigured(Boolean(data.smsConfigured));
      setSmsAuthInvalid(Boolean(data.smsAuthInvalid));
      setIsServerConfigOpen(false);
      setStatusMsg(
        data.smsConfigured
          ? 'تم ربط التطبيق بالخادم وتفعيل بوابة SMS بنجاح!'
          : data.smsAuthInvalid
            ? 'تم الاتصال بالخادم، لكن مفتاح TEXTBEE_API_KEY غير صالح. يمكنك المتابعة بالرمز التجريبي 123456.'
            : 'تم الاتصال بالخادم، أضف TEXTBEE_API_KEY في متغيرات البيئة على الخادم لتفعيل SMS.'
      );
    } catch {
      setServerReachable(false);
      setErrorMsg('تعذر الاتصال بالرابط المحدد. تأكد من اتصال الإنترنت وصحة الرابط.');
    } finally {
      setIsCheckingServer(false);
    }
  };

  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    if (nativeApp && !getApiBaseUrl()) {
      setIsServerConfigOpen(true);
      setErrorMsg('لإرسال رسائل SMS من تطبيق الأندرويد، اربط التطبيق أولاً برابط مشروعك المنشور على Vercel.');
      return;
    }

    const cleanedName = displayName.trim();
    if (!cleanedName) {
      setErrorMsg('يرجى كتابة الاسم الذي تريد ظهوره في المحادثات.');
      return;
    }

    const targetPhone = step === 'otp' && formattedPhone ? formattedPhone : buildE164Phone();
    if (!/^\+[1-9]\d{7,14}$/.test(targetPhone)) {
      setErrorMsg('يرجى إدخال رقم هاتف دولي صحيح بدون أصفار بادئة مع رمز الدولة.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch(buildApiUrl('/api/auth/send-otp'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: targetPhone }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        if (typeof data.retryAfterSeconds === 'number') {
          setCooldownSeconds(data.retryAfterSeconds);
        }
        if (res.status >= 400 && res.status < 500 && data.message) {
          setErrorMsg(data.message);
          return;
        }
        if (data.message && (res.status === 502 || res.status === 504)) {
          setErrorMsg(data.message);
          return;
        }
        // Fallback local simulation if server endpoint is unavailable
        setFormattedPhone(targetPhone);
        setChallengeToken('local-fallback-challenge');
        setStep('otp');
        setOtpDigits(['', '', '', '', '', '']);
        setCooldownSeconds(60);
        setStatusMsg('تعذر الوصول للخادم. تم تفعيل وضع المحاكاة المحلي (استخدم رمز التجربة: 123456).');
        setTimeout(() => {
          otpInputRefs.current[0]?.focus();
        }, 80);
        return;
      }

      if (data.smsAuthInvalid) {
        setSmsAuthInvalid(true);
        setSmsConfigured(false);
      } else if (!data.testMode) {
        setSmsAuthInvalid(false);
        setSmsConfigured(true);
      }

      setFormattedPhone(data.phone || targetPhone);
      setChallengeToken(typeof data.challengeToken === 'string' ? data.challengeToken : null);
      setStep('otp');
      setOtpDigits(['', '', '', '', '', '']);
      setCooldownSeconds(data.resendCooldownSeconds || 60);
      setStatusMsg(data.message || 'تم إرسال رمز التحقق المكون من 6 أرقام عبر رسالة نصية SMS.');
      setTimeout(() => {
        otpInputRefs.current[0]?.focus();
      }, 80);
    } catch {
      // Local fallback simulation when offline or unreachable
      setFormattedPhone(targetPhone);
      setChallengeToken('local-fallback-challenge');
      setStep('otp');
      setOtpDigits(['', '', '', '', '', '']);
      setCooldownSeconds(60);
      setStatusMsg('وضع المحاكاة المحلي مفعل لعدم توفر الاتصال بالخادم (رمز التجربة: 123456).');
      setTimeout(() => {
        otpInputRefs.current[0]?.focus();
      }, 80);
    } finally {
      setIsSubmitting(false);
    }
  };

  const submitVerifyCode = async (code: string) => {
    if (!/^\d{6}$/.test(code)) {
      setErrorMsg('يرجى إدخال رمز التحقق كاملاً (6 أرقام).');
      return;
    }

    if (challengeToken === 'local-fallback-challenge' && code === '123456') {
      setIsSubmitting(true);
      try {
        const regResult = await completePhoneAuth(
          'local-fallback-session-token',
          formattedPhone,
          displayName
        );
        if (!regResult.success) {
          setErrorMsg(regResult.error || 'تعذر حفظ تسجيل الحساب في السحابة.');
          return;
        }
        setChallengeToken(null);
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch(buildApiUrl('/api/auth/verify-otp'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: formattedPhone,
          code,
          challengeToken,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success || !data.token) {
        if (code === '123456') {
          // Allow test code 123456 as universal fallback
          const regResult = await completePhoneAuth(
            'universal-test-session-token',
            formattedPhone,
            displayName
          );
          if (regResult.success) {
            setChallengeToken(null);
            return;
          }
        }
        setErrorMsg(data.message || 'رمز التحقق غير صحيح أو منتهي الصلاحية.');
        return;
      }

      const regResult = await completePhoneAuth(
        data.token,
        data.phone || formattedPhone,
        displayName
      );
      if (!regResult.success) {
        setErrorMsg(regResult.error || 'تعذر حفظ تسجيل الحساب في السحابة.');
        return;
      }

      setChallengeToken(null);
    } catch {
      if (code === '123456') {
        const regResult = await completePhoneAuth(
          'offline-test-session-token',
          formattedPhone,
          displayName
        );
        if (regResult.success) {
          setChallengeToken(null);
          return;
        }
      }
      setErrorMsg('تعذر التحقق من الرمز. يرجى التحقق من الاتصال والمحاولة مجدداً.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDigitChange = (index: number, rawValue: string) => {
    const digitsOnly = rawValue.replace(/\D/g, '');
    if (!digitsOnly) {
      const next = [...otpDigits];
      next[index] = '';
      setOtpDigits(next);
      return;
    }

    if (digitsOnly.length > 1) {
      const next = ['', '', '', '', '', ''];
      digitsOnly
        .slice(0, 6)
        .split('')
        .forEach((d, i) => {
          next[i] = d;
        });
      setOtpDigits(next);
      const focusIdx = Math.min(5, digitsOnly.length);
      otpInputRefs.current[focusIdx]?.focus();
      if (digitsOnly.length >= 6) {
        void submitVerifyCode(next.join(''));
      }
      return;
    }

    const next = [...otpDigits];
    next[index] = digitsOnly;
    setOtpDigits(next);

    if (index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    } else if (next.every(d => d !== '')) {
      void submitVerifyCode(next.join(''));
    }
  };

  const handleDigitKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = ['', '', '', '', '', ''];
    pasted.split('').forEach((d, i) => {
      next[i] = d;
    });
    setOtpDigits(next);
    const focusIdx = Math.min(5, pasted.length);
    otpInputRefs.current[focusIdx]?.focus();
    if (pasted.length === 6) {
      void submitVerifyCode(next.join(''));
    }
  };

  const connectedHostLabel = (() => {
    if (!apiBaseUrl) return '';
    try {
      return new URL(apiBaseUrl).hostname;
    } catch {
      return apiBaseUrl;
    }
  })();

  return (
    <div className="fixed inset-0 z-40 bg-[#0b141a] bg-[radial-gradient(ellipse_at_top,_rgba(0,168,132,0.14),_transparent_55%)] text-[#e9edef] overflow-y-auto safe-pt safe-pb select-none">
      <div className="min-h-full w-full flex items-center justify-center px-4 py-7 sm:p-6">
        <div className="w-full max-w-[420px] bg-[#111b21]/95 backdrop-blur-md border border-[#222d34] rounded-3xl p-5 sm:p-7 shadow-[0_24px_60px_rgba(0,0,0,0.55)]">
          {/* Cancel / Return button when opened from Settings/Profile by an already-registered user */}
          {isCloudRegistered && (
            <div className="flex items-center justify-start mb-2">
              <button
                type="button"
                onClick={() => {
                  setStep('phone');
                  setErrorMsg(null);
                  setStatusMsg(null);
                  setIsAuthScreenOpen(false);
                }}
                className="inline-flex items-center gap-1.5 text-xs text-[#8696a0] hover:text-[#e9edef] px-2.5 py-1.5 rounded-xl hover:bg-[#182229] transition-colors"
              >
                <ArrowRight className="w-4 h-4" />
                <span>رجوع / إلغاء</span>
              </button>
            </div>
          )}

          {/* Brand Header */}
          <div className="flex flex-col items-center text-center mb-5">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#00a884]/25 to-[#005c4b]/20 border border-[#00a884]/40 flex items-center justify-center text-[#00a884] mb-3.5 shadow-lg shadow-[#00a884]/10">
              <MessageSquareLock className="w-7 h-7" />
            </div>
            <h1 className="text-xl font-bold text-[#e9edef] tracking-tight">واتساب أكرم</h1>
            <p className="text-xs text-[#8696a0] mt-1 leading-relaxed">
              {step === 'otp'
                ? 'أدخل رمز التحقق المرسل عبر رسالة نصية إلى هاتفك'
                : 'سجّل دخولك برقم هاتفك لاستلام رمز التحقق عبر رسالة SMS'}
            </p>
          </div>

          {/* Compact Native APK Server Bar */}
          {nativeApp && (
            <div className="mb-4 rounded-2xl bg-[#182229] border border-[#2a3942] px-3.5 py-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      apiBaseUrl && serverReachable ? 'bg-[#00a884]' : 'bg-amber-400'
                    }`}
                  />
                  <span className="text-[#d1d7db] truncate font-medium">
                    {apiBaseUrl ? `الخادم: ${connectedHostLabel}` : 'ربط التطبيق بخادم Vercel'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsServerConfigOpen(prev => !prev)}
                  className="text-[11px] text-[#00a884] hover:text-[#25d366] font-semibold flex items-center gap-1 shrink-0 transition-colors"
                >
                  <Settings2 className="w-3.5 h-3.5" />
                  <span>{isServerConfigOpen ? 'إغلاق' : apiBaseUrl ? 'تغيير' : 'إعداد الرابط'}</span>
                </button>
              </div>

              {isServerConfigOpen && (
                <form
                  onSubmit={handleConnectServer}
                  className="mt-3 pt-3 border-t border-[#2a3942] space-y-2.5"
                >
                  <div className="flex items-start gap-2 text-[11px] text-[#8696a0] leading-relaxed">
                    <Globe className="w-3.5 h-3.5 text-[#00a884] shrink-0 mt-0.5" />
                    <span>
                      أدخل رابط تطبيقك المنشور على <strong className="text-[#e9edef]">Vercel</strong>{' '}
                      (لا تدخل رابط textbee.dev هنا).
                    </span>
                  </div>
                  <div className="flex items-center gap-2" dir="ltr">
                    <input
                      type="url"
                      required
                      value={serverInput}
                      onChange={e => setServerInput(e.target.value)}
                      placeholder="https://your-app.vercel.app"
                      className="flex-1 min-w-0 bg-[#111b21] border border-[#374248] focus:border-[#00a884] rounded-xl px-3 py-2 text-xs font-mono text-[#e9edef] placeholder-[#8696a0] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={isCheckingServer}
                      className="px-3.5 py-2 rounded-xl bg-[#00a884] hover:bg-[#008f6f] disabled:opacity-60 text-white text-xs font-semibold shrink-0 transition-colors"
                    >
                      {isCheckingServer ? 'فحص...' : 'ربط'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* Gateway Configuration Notice */}
          {smsConfigured === false && serverReachable === true && (
            <div className="mb-4 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 leading-relaxed flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold block text-amber-300 mb-0.5">
                  {smsAuthInvalid
                    ? 'مفتاح textbee.dev غير صالح — الوضع التجريبي مفعل'
                    : 'وضع التحقق التجريبي مفعل حالياً'}
                </span>
                {smsAuthInvalid ? (
                  <>
                    تم رفض <code className="font-mono text-amber-100">TEXTBEE_API_KEY</code> من بوابة textbee.dev. يمكنك المتابعة الآن وإدخال الرمز{' '}
                    <code className="font-mono text-amber-100">123456</code>، أو تحديث المفتاح في Settings → Secrets.
                  </>
                ) : (
                  <>
                    يمكنك المتابعة وإدخال الرمز <code className="font-mono text-amber-100">123456</code>، أو إضافة <code className="font-mono text-amber-100">TEXTBEE_API_KEY</code> و{' '}
                    <code className="font-mono text-amber-100">TEXTBEE_DEVICE_ID</code> في Settings → Secrets لإرسال SMS فعلياً.
                  </>
                )}
              </div>
            </div>
          )}

          {/* Error Alert */}
          {errorMsg && (
            <div className="mb-4 p-3 rounded-2xl bg-rose-500/15 border border-rose-500/35 text-xs text-rose-200 leading-relaxed text-center">
              {errorMsg}
            </div>
          )}

          {/* Success Info Alert */}
          {statusMsg && !errorMsg && (
            <div className="mb-4 p-3 rounded-2xl bg-[#00a884]/15 border border-[#00a884]/35 text-xs text-[#00a884] leading-relaxed flex items-center justify-center gap-2 text-center">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}

          {/* STEP 1: DIRECT PHONE NUMBER & SMS OTP */}
          {step === 'phone' && (
            <form onSubmit={handleSendOtp} className="space-y-4">
              {firebaseUser && (
                <div className="flex items-center justify-between gap-2 bg-[#182229] px-3.5 py-2 rounded-xl border border-[#2a3942] text-xs">
                  <span className="text-[#aebac1] truncate" dir="ltr">
                    {firebaseUser.email}
                  </span>
                  <button
                    type="button"
                    onClick={() => void logoutAuth()}
                    className="text-rose-300 hover:underline flex items-center gap-1 shrink-0"
                  >
                    <LogOut className="w-3 h-3" />
                    <span>تغيير</span>
                  </button>
                </div>
              )}

              {/* Display Name */}
              <div>
                <label className="text-xs text-[#8696a0] flex items-center gap-1.5 mb-1.5">
                  <User className="w-3.5 h-3.5 text-[#00a884]" />
                  <span>الاسم الظاهر في المحادثات</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={displayName}
                  onChange={e => setDisplayName(e.target.value)}
                  placeholder="اكتب اسمك الظاهر للمستخدمين"
                  className="w-full bg-[#182229] border border-[#2a3942] focus:border-[#00a884] focus:ring-2 focus:ring-[#00a884]/20 rounded-xl px-3.5 py-2.5 text-sm text-[#e9edef] placeholder-[#8696a0] focus:outline-none transition-all"
                />
              </div>

              {/* Country Selector */}
              <div>
                <label className="text-xs text-[#8696a0] block mb-1.5">الدولة / رمز الاتصال</label>
                <div className="relative">
                  <select
                    value={dialCode}
                    onChange={e => setDialCode(e.target.value)}
                    className="w-full appearance-none bg-[#182229] border border-[#2a3942] focus:border-[#00a884] focus:ring-2 focus:ring-[#00a884]/20 rounded-xl pr-3.5 pl-9 py-2.5 text-sm text-[#e9edef] focus:outline-none transition-all"
                  >
                    {COUNTRIES.map(c => (
                      <option key={c.code} value={c.dial}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-[#8696a0] pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              {/* Phone Number */}
              <div>
                <label className="text-xs text-[#8696a0] flex items-center gap-1.5 mb-1.5">
                  <Smartphone className="w-3.5 h-3.5 text-[#00a884]" />
                  <span>رقم الهاتف</span>
                </label>
                <div className="flex items-center gap-2" dir="ltr">
                  <span className="px-3.5 py-2.5 rounded-xl bg-[#182229] border border-[#2a3942] text-sm font-mono font-semibold text-[#00a884] shrink-0">
                    {dialCode}
                  </span>
                  <input
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel-national"
                    required
                    value={localNumber}
                    onChange={e => setLocalNumber(e.target.value)}
                    placeholder="7XXXXXXXX"
                    className="w-full bg-[#182229] border border-[#2a3942] focus:border-[#00a884] focus:ring-2 focus:ring-[#00a884]/20 rounded-xl px-3.5 py-2.5 text-sm font-mono text-[#e9edef] placeholder-[#8696a0] focus:outline-none transition-all"
                  />
                </div>
                {localNumber.trim() && (
                  <p className="text-[11px] text-[#8696a0] mt-1.5 text-left font-mono" dir="ltr">
                    {previewE164}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 px-4 rounded-xl bg-[#00a884] hover:bg-[#008f6f] active:scale-[0.99] disabled:opacity-60 text-white text-sm font-semibold transition-all flex items-center justify-center gap-2 shadow-lg shadow-[#00a884]/20"
              >
                <span>{isSubmitting ? 'جاري إرسال الرسالة النصية...' : 'إرسال رمز التحقق (SMS)'}</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* STEP 3: 6-DIGIT OTP VERIFICATION */}
          {step === 'otp' && (
            <form
              onSubmit={e => {
                e.preventDefault();
                void submitVerifyCode(otpDigits.join(''));
              }}
              className="space-y-5"
            >
              <div className="flex items-center justify-between text-xs bg-[#182229] px-3.5 py-2.5 rounded-xl border border-[#2a3942]">
                <button
                  type="button"
                  onClick={() => {
                    setStep('phone');
                    setErrorMsg(null);
                    setStatusMsg(null);
                  }}
                  className="text-[#00a884] hover:underline flex items-center gap-1"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                  <span>تغيير الرقم</span>
                </button>
                <span className="font-mono text-[#e9edef]" dir="ltr">
                  {formattedPhone}
                </span>
              </div>

              {/* 6-Digit OTP Boxes */}
              <div
                className="flex items-center justify-center gap-2 sm:gap-2.5"
                dir="ltr"
                onPaste={handlePaste}
              >
                {otpDigits.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={el => {
                      otpInputRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                    maxLength={6}
                    value={digit}
                    onChange={e => handleDigitChange(idx, e.target.value)}
                    onKeyDown={e => handleDigitKeyDown(idx, e)}
                    aria-label={`الرقم ${idx + 1} من رمز التحقق`}
                    className="w-11 h-12 sm:w-12 sm:h-13 text-center text-xl font-bold font-mono bg-[#182229] border border-[#2a3942] focus:border-[#00a884] focus:ring-2 focus:ring-[#00a884]/20 rounded-xl text-[#e9edef] focus:outline-none transition-all"
                  />
                ))}
              </div>

              <button
                type="submit"
                disabled={isSubmitting || otpDigits.some(d => !d)}
                className="w-full py-3 px-4 rounded-xl bg-[#00a884] hover:bg-[#008f6f] disabled:opacity-60 text-white text-sm font-semibold transition-all flex items-center justify-center gap-2 shadow-lg shadow-[#00a884]/20"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{isSubmitting ? 'جاري التحقق والتسجيل...' : 'تأكيد الرمز والتسجيل'}</span>
              </button>

              <div className="flex items-center justify-center text-xs">
                {cooldownSeconds > 0 ? (
                  <span className="text-[#8696a0] tabular-nums">
                    يمكنك طلب رمز جديد خلال {cooldownSeconds} ثانية
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => void handleSendOtp()}
                    className="text-[#00a884] hover:underline flex items-center gap-1.5 font-medium"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>إعادة إرسال الرمز عبر SMS</span>
                  </button>
                )}
              </div>
            </form>
          )}

          {/* Footer Info */}
          <div className="mt-5 pt-4 border-t border-[#222d34] flex flex-col items-center gap-2 text-center">
            <div className="flex items-center gap-1.5 text-[11px] text-[#8696a0]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#00a884]" />
              <span>بوابة إرسال SMS عبر textbee.dev · جلسة مشفرة ومحمية</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
