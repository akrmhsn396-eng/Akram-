import React, { useMemo, useState } from 'react';
import { useChat } from '../context/ChatContext';
import {
  ArrowRight,
  Search,
  QrCode,
  Pencil,
  Gem,
  Laptop,
  KeyRound,
  Lock,
  BookUser,
  MessageSquareText,
  Palette,
  Radio,
  Calendar,
  Bell,
  CircleDot,
  ShieldCheck,
  PersonStanding,
  Globe,
  HelpCircle,
  UsersRound,
  Smartphone,
  ChevronDown,
  X,
  Check,
  Shield,
  LogOut,
  LogIn,
  Download,
  Trash2,
  Maximize,
  Minimize,
  Moon,
  Sun,
  Star,
  Users,
  Megaphone,
  Eye,
  Share2,
} from 'lucide-react';
import { useFullscreen } from '../hooks/useFullscreen';
import { StorageUsageStats } from './StorageUsageStats';
import { AppPreferences } from '../types/chat';

type SettingsSubPage =
  | null
  | 'subscriptions'
  | 'account'
  | 'privacy'
  | 'lists'
  | 'chats'
  | 'appearance'
  | 'notifications'
  | 'storage'
  | 'family'
  | 'accessibility'
  | 'language'
  | 'help'
  | 'updates';

interface SettingsPanelProps {
  onOpenClearData: () => void;
}

interface ToggleRowProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

const ToggleRow: React.FC<ToggleRowProps> = ({ label, description, checked, onChange }) => (
  <button
    type="button"
    onClick={() => onChange(!checked)}
    className="w-full flex items-center justify-between gap-3 py-3 px-4 hover:bg-[#182229] transition-colors text-right min-h-[52px]"
  >
    <div className="min-w-0">
      <span className="text-sm font-medium text-[#e9edef] block">{label}</span>
      {description && <span className="text-xs text-[#8696a0] block mt-0.5">{description}</span>}
    </div>
    <span
      className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
        checked ? 'bg-[#00a884] justify-start' : 'bg-[#374248] justify-end'
      }`}
    >
      <span className="w-5 h-5 rounded-full bg-white shadow-sm block" />
    </span>
  </button>
);

export const SettingsPanel: React.FC<SettingsPanelProps> = ({ onOpenClearData }) => {
  const {
    userProfile,
    contacts,
    theme,
    toggleTheme,
    setActiveTab,
    openSafetyModal,
    setIsProfileModalOpen,
    isCloudRegistered,
    isPhoneVerified,
    verifiedPhone,
    setIsAuthScreenOpen,
    logoutAuth,
    updateUserProfile,
    setActiveFeatureSheet,
    markAllChatsRead,
    appPreferences,
    updateAppPreferences,
    toggleBlockContact,
    exportChatsBackup,
    statusPrivacy,
  } = useChat();

  const { isFullscreen, toggleFullscreen } = useFullscreen();

  const [subPage, setSubPage] = useState<SettingsSubPage>(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [settingsSearch, setSettingsSearch] = useState('');
  const [showEmailBanner, setShowEmailBanner] = useState(true);
  const [isEditingEmail, setIsEditingEmail] = useState(false);
  const [emailInput, setEmailInput] = useState(appPreferences.recoveryEmail || userProfile.email || '');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const settingsItems = useMemo(
    () => [
      {
        id: 'subscriptions',
        title: 'الاشتراكات',
        subtitle: 'استكشاف مزايا مميزة',
        icon: Gem,
        onClick: () => setSubPage('subscriptions'),
      },
      {
        id: 'linked-devices',
        title: 'الأجهزة المرتبطة',
        subtitle: 'استخدام واتساب على أجهزة أخرى',
        icon: Laptop,
        onClick: () => setActiveFeatureSheet('linked-devices'),
      },
      {
        id: 'account',
        title: 'الحساب',
        subtitle: 'إشعارات الأمان، تغيير الرقم',
        icon: KeyRound,
        onClick: () => setSubPage('account'),
      },
      {
        id: 'privacy',
        title: 'الخصوصية',
        subtitle: 'الحسابات المحظورة، الرسائل ذاتية الاختفاء',
        icon: Lock,
        onClick: () => setSubPage('privacy'),
      },
      {
        id: 'lists',
        title: 'القوائم',
        subtitle: 'إدارة الأشخاص والمجموعات',
        icon: BookUser,
        onClick: () => setSubPage('lists'),
      },
      {
        id: 'chats',
        title: 'الدردشات',
        subtitle: 'سجل الدردشة، نسخة احتياطية',
        icon: MessageSquareText,
        onClick: () => setSubPage('chats'),
      },
      {
        id: 'appearance',
        title: 'الشكل',
        subtitle: 'سمة الدردشة، أيقونة التطبيق، سمة التطبيق',
        icon: Palette,
        onClick: () => setSubPage('appearance'),
      },
      {
        id: 'broadcast',
        title: 'رسائل جماعية',
        subtitle: 'إدارة القوائم وإرسال الرسائل الجماعية',
        icon: Radio,
        onClick: () => setActiveFeatureSheet('broadcast-lists'),
      },
      {
        id: 'events',
        title: 'المناسبات',
        subtitle: 'عرض المناسبات وإدارتها',
        icon: Calendar,
        onClick: () => setActiveFeatureSheet('events'),
      },
      {
        id: 'notifications',
        title: 'الإشعارات',
        subtitle: 'نغمات الرسالة والمجموعة والمكالمة',
        icon: Bell,
        onClick: () => setSubPage('notifications'),
      },
      {
        id: 'storage',
        title: 'التخزين والبيانات',
        subtitle: 'استعمال الشبكة، التنزيل التلقائي',
        icon: CircleDot,
        onClick: () => setSubPage('storage'),
      },
      {
        id: 'family',
        title: 'عناصر تحكم وليّ الأمر',
        subtitle: 'إعدادات لعائلتك',
        icon: ShieldCheck,
        onClick: () => setSubPage('family'),
      },
      {
        id: 'accessibility',
        title: 'الوصول',
        subtitle: 'زيادة التباين، الرسوم المتحركة',
        icon: PersonStanding,
        onClick: () => setSubPage('accessibility'),
      },
      {
        id: 'language',
        title: 'لغة التطبيق',
        subtitle:
          appPreferences.appLanguage === 'en' ? 'English' : 'العربية (لغة الجهاز)',
        icon: Globe,
        onClick: () => setSubPage('language'),
      },
      {
        id: 'help',
        title: 'المساعدة والملاحظات',
        subtitle: 'مركز المساعدة، اتصل بنا، سياسة الخصوصية',
        icon: HelpCircle,
        onClick: () => setSubPage('help'),
      },
      {
        id: 'invite',
        title: 'دعوة صديق',
        subtitle: 'مشاركة رابط واتساب أكرم مع أصدقائك',
        icon: UsersRound,
        onClick: async () => {
          const shareUrl = typeof window !== 'undefined' ? window.location.origin : '';
          const text = `انضم إليّ في واتساب أكرم للمحادثات المشفرة: ${shareUrl}`;
          try {
            if (navigator.share) {
              await navigator.share({ title: 'واتساب أكرم', text, url: shareUrl });
              showToast('تمت مشاركة رابط الدعوة.');
              return;
            }
          } catch {
            // fallback to clipboard
          }
          try {
            await navigator.clipboard?.writeText(text);
            showToast('تم نسخ رابط الدعوة للحافظة.');
          } catch {
            showToast('شارك رابط التطبيق مباشرة مع جهات اتصالك.');
          }
        },
      },
      {
        id: 'updates',
        title: 'تحديثات التطبيق',
        subtitle: 'الإصدار الحالي v1.1.0 · محدّث',
        icon: Smartphone,
        onClick: () => setSubPage('updates'),
      },
    ],
    [appPreferences.appLanguage, setActiveFeatureSheet]
  );

  const filteredItems = useMemo(() => {
    const q = settingsSearch.trim().toLowerCase();
    if (!q) return settingsItems;
    return settingsItems.filter(
      item => item.title.toLowerCase().includes(q) || item.subtitle.toLowerCase().includes(q)
    );
  }, [settingsItems, settingsSearch]);

  const subPageTitles: Record<Exclude<SettingsSubPage, null>, string> = {
    subscriptions: 'الاشتراكات',
    account: 'الحساب',
    privacy: 'الخصوصية',
    lists: 'القوائم',
    chats: 'الدردشات',
    appearance: 'الشكل',
    notifications: 'الإشعارات',
    storage: 'التخزين والبيانات',
    family: 'عناصر تحكم وليّ الأمر',
    accessibility: 'الوصول',
    language: 'لغة التطبيق',
    help: 'المساعدة والملاحظات',
    updates: 'تحديثات التطبيق',
  };

  return (
    <div className="flex flex-col bg-[#0b141a] min-h-full text-[#e9edef] select-none">
      {/* Top Settings Bar matching screenshot */}
      <div className="sticky top-0 z-20 px-3 py-2.5 safe-pt flex items-center justify-between bg-[#0b141a]/95 backdrop-blur-md border-b border-[#1c272e]">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              if (subPage) {
                setSubPage(null);
              } else {
                setActiveTab('chats');
              }
            }}
            className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-full text-[#e9edef] hover:bg-[#202c33] transition-colors"
            title={subPage ? 'رجوع للإعدادات' : 'رجوع للدردشات'}
          >
            <ArrowRight className="w-5 h-5" />
          </button>
          <span className="text-lg font-bold text-[#e9edef] truncate">
            {subPage ? subPageTitles[subPage] : userProfile.name || 'الإعدادات'}
          </span>
        </div>

        {!subPage && (
          <div className="flex items-center gap-0.5 text-[#e9edef] shrink-0">
            <button
              type="button"
              onClick={() => {
                setIsSearchOpen(prev => !prev);
                setSettingsSearch('');
              }}
              className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-full hover:bg-[#202c33] transition-colors"
              title="بحث في الإعدادات"
            >
              <Search className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => openSafetyModal()}
              className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-full hover:bg-[#202c33] transition-colors"
              title="رمز الأمان والـ QR"
            >
              <QrCode className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setIsProfileModalOpen(true)}
              className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-full hover:bg-[#202c33] transition-colors"
              title="تعديل الملف الشخصي"
            >
              <Pencil className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>

      {toastMsg && (
        <div className="mx-4 mt-3 px-3 py-2 rounded-xl bg-[#00a884]/15 border border-[#00a884]/35 text-xs text-[#00a884] text-center font-medium">
          {toastMsg}
        </div>
      )}

      {/* Search Bar when active */}
      {!subPage && isSearchOpen && (
        <div className="px-4 pt-3">
          <div className="flex items-center bg-[#182229] border border-[#2a3942] rounded-xl px-3 py-2">
            <Search className="w-4 h-4 text-[#8696a0] ml-2 shrink-0" />
            <input
              type="text"
              autoFocus
              value={settingsSearch}
              onChange={e => setSettingsSearch(e.target.value)}
              placeholder="ابحث في الإعدادات..."
              className="w-full bg-transparent text-sm text-[#e9edef] placeholder-[#8696a0] focus:outline-none"
            />
            {settingsSearch && (
              <button
                type="button"
                onClick={() => setSettingsSearch('')}
                className="text-[#8696a0] hover:text-[#e9edef]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* MAIN SETTINGS LIST VIEW */}
      {!subPage && (
        <div className="pb-6">
          {/* Hero Profile Card matching Screenshot 2 */}
          {!settingsSearch && (
            <div className="relative pt-4 pb-5 px-4 flex flex-col items-center text-center border-b border-[#1c272e] overflow-hidden">
              <div
                className="absolute inset-0 opacity-20 pointer-events-none"
                style={{
                  backgroundImage:
                    'radial-gradient(circle at 20% 25%, rgba(0,168,132,0.22) 0%, transparent 45%), radial-gradient(circle at 80% 30%, rgba(0,168,132,0.14) 0%, transparent 45%)',
                }}
              />

              <button
                type="button"
                onClick={() => setIsProfileModalOpen(true)}
                className="relative z-10 mb-2 px-3 py-1 rounded-full bg-[#182229] border border-[#2a3942] text-xs text-[#aebac1] hover:text-[#e9edef] transition-colors max-w-[240px] truncate"
                title="تحديث الحالة النصية"
              >
                {userProfile.about || 'ماذا يحدث؟'}
              </button>

              <button
                type="button"
                onClick={() => setIsProfileModalOpen(true)}
                className="relative z-10 group mb-2.5"
                title="تغيير الصورة الشخصية"
              >
                <img
                  src={userProfile.avatar}
                  alt={userProfile.name}
                  className="w-20 h-20 rounded-full object-cover ring-2 ring-[#00a884]/70 shadow-lg"
                />
              </button>

              <button
                type="button"
                onClick={() => setIsProfileModalOpen(true)}
                className="relative z-10 flex items-center gap-1.5 text-lg font-bold text-[#e9edef]"
              >
                <ChevronDown className="w-4 h-4 text-[#8696a0]" />
                <span>{userProfile.name}</span>
              </button>

              <span className="relative z-10 text-xs text-[#8696a0] font-mono mt-0.5" dir="ltr">
                {verifiedPhone || userProfile.phone || '@akram'}
              </span>

              {/* Email Recovery Banner matching Screenshot 2 */}
              {showEmailBanner && !appPreferences.recoveryEmail && !userProfile.email && (
                <div className="relative z-10 w-full mt-4 p-3.5 rounded-2xl bg-[#102b24] border border-[#00a884]/30 text-right">
                  <div className="flex items-start gap-3">
                    <ShieldCheck className="w-5 h-5 text-[#00a884] shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-[#e9edef]">
                        إكمال إعداد البريد الإلكتروني
                      </p>
                      <p className="text-[11px] text-[#aebac1] leading-relaxed mt-0.5">
                        استخدم البريد الإلكتروني لاستعادة حسابك عند الحاجة.
                      </p>
                      {isEditingEmail ? (
                        <form
                          onSubmit={e => {
                            e.preventDefault();
                            const trimmed = emailInput.trim();
                            if (!trimmed.includes('@')) return;
                            updateAppPreferences({ recoveryEmail: trimmed });
                            setIsEditingEmail(false);
                            showToast('تم حفظ بريد استعادة الحساب.');
                          }}
                          className="flex items-center gap-2 mt-2"
                        >
                          <input
                            type="email"
                            required
                            dir="ltr"
                            value={emailInput}
                            onChange={e => setEmailInput(e.target.value)}
                            placeholder="name@example.com"
                            className="flex-1 bg-[#0b141a] border border-[#2a3942] rounded-lg px-2.5 py-1.5 text-xs text-[#e9edef] focus:outline-none focus:border-[#00a884]"
                          />
                          <button
                            type="submit"
                            className="px-3 py-1.5 rounded-lg bg-[#00a884] text-white text-xs font-semibold"
                          >
                            حفظ
                          </button>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setIsEditingEmail(true)}
                          className="text-xs font-semibold text-[#00a884] hover:underline mt-1"
                        >
                          تأكيد البريد الإلكتروني
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowEmailBanner(false)}
                      className="text-[#8696a0] hover:text-[#e9edef] p-1"
                      title="إخفاء"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Settings Menu Rows matching Screenshots 1, 2, 3 */}
          <div className="py-2">
            {filteredItems.map(item => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void item.onClick()}
                  className="w-full flex items-center gap-4 px-5 py-3.5 hover:bg-[#182229] active:bg-[#202c33] transition-colors text-right min-h-[58px]"
                >
                  <Icon className="w-5 h-5 text-[#8696a0] shrink-0" />
                  <div className="flex-1 min-w-0">
                    <span className="text-[15px] font-medium text-[#e9edef] block truncate">
                      {item.title}
                    </span>
                    <span className="text-xs text-[#8696a0] block truncate mt-0.5">
                      {item.subtitle}
                    </span>
                  </div>
                </button>
              );
            })}

            {filteredItems.length === 0 && (
              <p className="text-xs text-[#8696a0] text-center py-8">
                لا توجد إعدادات مطابقة لبحثك.
              </p>
            )}
          </div>
        </div>
      )}

      {/* SUB-PAGES */}
      {subPage === 'subscriptions' && (
        <div className="p-4 space-y-4">
          <div className="p-4 rounded-2xl bg-[#182229] border border-[#00a884]/35 space-y-2.5">
            <div className="flex items-center gap-2 text-[#00a884]">
              <Gem className="w-5 h-5" />
              <h3 className="text-sm font-bold">مزايا واتساب أكرم المفعّلة</h3>
            </div>
            <p className="text-xs text-[#aebac1] leading-relaxed">
              جميع الميزات المتقدمة متاحة ومفعلة لحسابك الموثّق مجاناً:
            </p>
            <ul className="space-y-2 text-xs text-[#e9edef] pt-1">
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-[#00a884]" />
                تشفير تام AES-256-GCM ورموز أمان QR
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-[#00a884]" />
                مكالمات صوتية ومرئية مباشرة عبر WebRTC
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-[#00a884]" />
                قوائم الرسائل الجماعية والمجموعات والمناسبات
              </li>
            </ul>
          </div>
        </div>
      )}

      {subPage === 'account' && (
        <div className="divide-y divide-[#1c272e]">
          <div className="p-4 space-y-2 bg-[#111b21]">
            <span className="text-xs text-[#8696a0] block">حالة الحساب المسجل</span>
            <div className="flex items-center justify-between gap-2">
              <span
                className={`text-sm font-semibold ${
                  isCloudRegistered && isPhoneVerified ? 'text-[#00a884]' : 'text-amber-400'
                }`}
                dir="ltr"
              >
                {isCloudRegistered && isPhoneVerified
                  ? verifiedPhone
                  : 'غير موثّق بعد'}
              </span>
              {isCloudRegistered && isPhoneVerified ? (
                <button
                  type="button"
                  onClick={() => void logoutAuth()}
                  className="px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs font-semibold flex items-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>تسجيل الخروج</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsAuthScreenOpen(true)}
                  className="px-3 py-2 rounded-xl bg-[#00a884] text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>تسجيل وتوثيق</span>
                </button>
              )}
            </div>
          </div>

          <ToggleRow
            label="إشعارات الأمان"
            description="تنبيهك عند تغير رمز الأمان لأي محادثة مشفرة"
            checked={appPreferences.securityNotifications}
            onChange={v => updateAppPreferences({ securityNotifications: v })}
          />

          <button
            type="button"
            onClick={() => openSafetyModal()}
            className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-[#182229] text-right min-h-[52px]"
          >
            <span className="text-sm font-medium text-[#e9edef]">عرض رمز الأمان والـ QR الخاص بي</span>
            <QrCode className="w-4 h-4 text-[#00a884]" />
          </button>

          <div className="p-4 space-y-2">
            <label className="text-xs text-[#8696a0] block">البريد الإلكتروني للاستعادة</label>
            <div className="flex items-center gap-2">
              <input
                type="email"
                dir="ltr"
                value={emailInput}
                onChange={e => setEmailInput(e.target.value)}
                placeholder="name@example.com"
                className="flex-1 bg-[#182229] border border-[#2a3942] rounded-xl px-3 py-2 text-xs text-[#e9edef] focus:outline-none focus:border-[#00a884]"
              />
              <button
                type="button"
                onClick={() => {
                  updateAppPreferences({ recoveryEmail: emailInput.trim() });
                  showToast('تم حفظ البريد الإلكتروني.');
                }}
                className="px-3.5 py-2 rounded-xl bg-[#00a884] text-white text-xs font-semibold"
              >
                حفظ
              </button>
            </div>
          </div>
        </div>
      )}

      {subPage === 'privacy' && (
        <div className="divide-y divide-[#1c272e]">
          <ToggleRow
            label="ظهور حالة «متصل الآن»"
            description={
              userProfile.status === 'online'
                ? 'مرئي لجهات اتصالك المسجلة'
                : 'مخفي عن الآخرين'
            }
            checked={userProfile.status === 'online'}
            onChange={online => updateUserProfile({ status: online ? 'online' : 'offline' })}
          />

          <ToggleRow
            label="مؤشرات قراءة الرسائل"
            description="إظهار علامتي الصح الزرقاء عند قراءة الرسائل"
            checked={appPreferences.readReceipts}
            onChange={v => updateAppPreferences({ readReceipts: v })}
          />

          <button
            type="button"
            onClick={() => setActiveFeatureSheet('status-privacy')}
            className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-[#182229] text-right min-h-[54px]"
          >
            <div>
              <span className="text-sm font-medium text-[#e9edef] block">خصوصية الحالة</span>
              <span className="text-xs text-[#8696a0]">
                {statusPrivacy.mode === 'contacts'
                  ? 'جهات اتصالي'
                  : statusPrivacy.mode === 'except'
                  ? `جهات اتصالي باستثناء ${statusPrivacy.excludedIds.length}`
                  : `فقط ${statusPrivacy.includedIds.length} جهات اتصال`}
              </span>
            </div>
            <Eye className="w-4 h-4 text-[#00a884]" />
          </button>

          <div className="p-4 space-y-2">
            <span className="text-sm font-medium text-[#e9edef] block">
              الرسائل ذاتية الاختفاء (المؤقت الافتراضي)
            </span>
            <div className="grid grid-cols-4 gap-2 pt-1">
              {(
                [
                  { id: 'off', label: 'إيقاف' },
                  { id: '24h', label: '24 ساعة' },
                  { id: '7d', label: '7 أيام' },
                  { id: '90d', label: '90 يوماً' },
                ] as Array<{ id: AppPreferences['disappearingTimer']; label: string }>
              ).map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateAppPreferences({ disappearingTimer: opt.id })}
                  className={`py-2 rounded-xl text-xs font-medium transition-colors ${
                    appPreferences.disappearingTimer === opt.id
                      ? 'bg-[#00a884] text-white'
                      : 'bg-[#182229] text-[#aebac1]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 space-y-2.5">
            <span className="text-sm font-medium text-[#e9edef] block">
              الحسابات المحظورة ({appPreferences.blockedContactIds.length})
            </span>
            {contacts.length === 0 ? (
              <p className="text-xs text-[#8696a0]">لا توجد جهات اتصال لإدارتها حالياً.</p>
            ) : (
              <div className="divide-y divide-[#222d34] rounded-xl border border-[#222d34] bg-[#111b21]">
                {contacts
                  .filter(c => !c.isGroup)
                  .map(c => {
                    const isBlocked = appPreferences.blockedContactIds.includes(c.id);
                    return (
                      <div key={c.id} className="flex items-center justify-between px-3 py-2.5">
                        <span className="text-xs text-[#e9edef]">{c.name}</span>
                        <button
                          type="button"
                          onClick={() => toggleBlockContact(c.id)}
                          className={`text-xs px-2.5 py-1 rounded-lg font-medium ${
                            isBlocked
                              ? 'bg-rose-500/20 text-rose-300'
                              : 'bg-[#202c33] text-[#aebac1]'
                          }`}
                        >
                          {isBlocked ? 'إلغاء الحظر' : 'حظر'}
                        </button>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        </div>
      )}

      {subPage === 'lists' && (
        <div className="p-4 space-y-2.5">
          <button
            type="button"
            onClick={() => setActiveFeatureSheet('starred-messages')}
            className="w-full flex items-center justify-between p-3.5 rounded-xl bg-[#182229] hover:bg-[#202c33] text-right"
          >
            <div className="flex items-center gap-3">
              <Star className="w-5 h-5 text-amber-400" />
              <div>
                <span className="text-sm font-medium block">الرسائل المميزة بنجمة</span>
                <span className="text-xs text-[#8696a0]">استعراض الرسائل المحفوظة</span>
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveFeatureSheet('new-group')}
            className="w-full flex items-center justify-between p-3.5 rounded-xl bg-[#182229] hover:bg-[#202c33] text-right"
          >
            <div className="flex items-center gap-3">
              <Users className="w-5 h-5 text-[#00a884]" />
              <div>
                <span className="text-sm font-medium block">إنشاء مجموعة جديدة</span>
                <span className="text-xs text-[#8696a0]">تجميع جهات الاتصال في محادثة مشفرة</span>
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveFeatureSheet('new-community')}
            className="w-full flex items-center justify-between p-3.5 rounded-xl bg-[#182229] hover:bg-[#202c33] text-right"
          >
            <div className="flex items-center gap-3">
              <Megaphone className="w-5 h-5 text-[#00a884]" />
              <div>
                <span className="text-sm font-medium block">المجتمعات</span>
                <span className="text-xs text-[#8696a0]">إدارة المجموعات وإرسال الإعلانات</span>
              </div>
            </div>
          </button>
        </div>
      )}

      {subPage === 'chats' && (
        <div className="divide-y divide-[#1c272e]">
          <ToggleRow
            label="مفتاح Enter للإرسال"
            description="إرسال الرسالة مباشرة عند الضغط على Enter"
            checked={appPreferences.enterIsSend}
            onChange={v => updateAppPreferences({ enterIsSend: v })}
          />

          <button
            type="button"
            onClick={() => {
              const count = markAllChatsRead();
              showToast(count > 0 ? 'تم تحديد جميع المحادثات كمقروءة.' : 'لا توجد رسائل غير مقروءة.');
            }}
            className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-[#182229] text-right min-h-[52px]"
          >
            <span className="text-sm font-medium text-[#e9edef]">تحديد كل الدردشات كمقروءة</span>
            <Check className="w-4 h-4 text-[#00a884]" />
          </button>

          <button
            type="button"
            onClick={() => {
              exportChatsBackup();
              showToast('تم تصدير نسخة احتياطية مشفرة بصيغة JSON.');
            }}
            className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-[#182229] text-right min-h-[52px]"
          >
            <div>
              <span className="text-sm font-medium text-[#e9edef] block">نسخة احتياطية للدردشات</span>
              <span className="text-xs text-[#8696a0]">تصدير السجل المحلي إلى جهازك</span>
            </div>
            <Download className="w-4 h-4 text-[#00a884]" />
          </button>

          <button
            type="button"
            onClick={onOpenClearData}
            className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-[#182229] text-right min-h-[52px] text-rose-400"
          >
            <span className="text-sm font-medium">مسح كافة البيانات المحلية</span>
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )}

      {subPage === 'appearance' && (
        <div className="divide-y divide-[#1c272e]">
          <button
            type="button"
            onClick={toggleTheme}
            className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-[#182229] text-right min-h-[54px]"
          >
            <div>
              <span className="text-sm font-medium text-[#e9edef] block">سمة التطبيق</span>
              <span className="text-xs text-[#8696a0]">
                {theme === 'dark' ? 'الوضع الداكن' : 'الوضع الفاتح'}
              </span>
            </div>
            {theme === 'dark' ? (
              <Sun className="w-5 h-5 text-amber-400" />
            ) : (
              <Moon className="w-5 h-5 text-[#00a884]" />
            )}
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-[#182229] text-right min-h-[54px]"
          >
            <div>
              <span className="text-sm font-medium text-[#e9edef] block">وضع ملء الشاشة</span>
              <span className="text-xs text-[#8696a0]">
                {isFullscreen ? 'مفعّل' : 'قياسي'}
              </span>
            </div>
            {isFullscreen ? (
              <Minimize className="w-5 h-5 text-[#00a884]" />
            ) : (
              <Maximize className="w-5 h-5 text-[#00a884]" />
            )}
          </button>

          <div className="p-4 space-y-2.5">
            <span className="text-sm font-medium text-[#e9edef] block">خلفية المحادثات</span>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'default', label: 'الافتراضي الداكن', color: '#0b141a' },
                  { id: 'emerald', label: 'ليلي زمردي', color: '#071b18' },
                  { id: 'midnight', label: 'أزرق ليلي', color: '#0b1322' },
                  { id: 'obsidian', label: 'رمادي عميق', color: '#14171c' },
                ] as Array<{ id: AppPreferences['chatWallpaper']; label: string; color: string }>
              ).map(wp => (
                <button
                  key={wp.id}
                  type="button"
                  onClick={() => updateAppPreferences({ chatWallpaper: wp.id })}
                  className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs font-medium ${
                    appPreferences.chatWallpaper === wp.id
                      ? 'border-[#00a884] bg-[#00a884]/15 text-[#e9edef]'
                      : 'border-[#222d34] bg-[#182229] text-[#aebac1]'
                  }`}
                >
                  <span
                    className="w-5 h-5 rounded-full border border-white/20 shrink-0"
                    style={{ backgroundColor: wp.color }}
                  />
                  <span className="truncate">{wp.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {subPage === 'notifications' && (
        <div className="divide-y divide-[#1c272e]">
          <ToggleRow
            label="نغمات الرسائل"
            description="تشغيل صوت تنبيه عند إرسال أو استقبال الرسائل"
            checked={appPreferences.messageSounds}
            onChange={v => updateAppPreferences({ messageSounds: v })}
          />
          <ToggleRow
            label="نغمات المجموعات"
            description="تنبيهات صوتية للرسائل داخل المجموعات"
            checked={appPreferences.groupSounds}
            onChange={v => updateAppPreferences({ groupSounds: v })}
          />
          <ToggleRow
            label="نغمة المكالمات"
            description="تشغيل نغمة الرنين للمكالمات الصوتية والمرئية"
            checked={appPreferences.callRingtone}
            onChange={v => updateAppPreferences({ callRingtone: v })}
          />
        </div>
      )}

      {subPage === 'storage' && (
        <div className="p-4 space-y-4">
          <div className="p-4 rounded-2xl bg-[#182229] border border-[#222d34]">
            <StorageUsageStats />
          </div>
          <div className="rounded-2xl bg-[#182229] border border-[#222d34] divide-y divide-[#222d34] overflow-hidden">
            <ToggleRow
              label="التنزيل التلقائي عبر Wi-Fi"
              description="تنزيل الصور والمقاطع الصوتية تلقائياً"
              checked={appPreferences.autoDownloadWifi}
              onChange={v => updateAppPreferences({ autoDownloadWifi: v })}
            />
            <ToggleRow
              label="التنزيل التلقائي عبر بيانات الهاتف"
              description="توفير استهلاك البيانات عند التوقف"
              checked={appPreferences.autoDownloadMobile}
              onChange={v => updateAppPreferences({ autoDownloadMobile: v })}
            />
          </div>
        </div>
      )}

      {subPage === 'family' && (
        <div className="divide-y divide-[#1c272e]">
          <ToggleRow
            label="تقييد الرسائل من غير جهات الاتصال"
            description="حماية إضافية للعائلة بمنع التواصل غير الموثّق"
            checked={appPreferences.familyRestrictUnknown}
            onChange={v => updateAppPreferences({ familyRestrictUnknown: v })}
          />
          <ToggleRow
            label="تصفية الوسائط الآمنة"
            description="طلب تأكيد قبل عرض المرفقات الإعلامية الجديدة"
            checked={appPreferences.familySafeMedia}
            onChange={v => updateAppPreferences({ familySafeMedia: v })}
          />
        </div>
      )}

      {subPage === 'accessibility' && (
        <div className="divide-y divide-[#1c272e]">
          <ToggleRow
            label="زيادة التباين"
            description="تحسين وضوح النصوص وحدود الفقاعات"
            checked={appPreferences.highContrast}
            onChange={v => updateAppPreferences({ highContrast: v })}
          />
          <ToggleRow
            label="تقليل الحركة"
            description="تقليل الانتقالات والحركات داخل الواجهة"
            checked={appPreferences.reduceMotion}
            onChange={v => updateAppPreferences({ reduceMotion: v })}
          />
          <ToggleRow
            label="تكبير خط الرسائل"
            description="عرض نصوص الدردشة بحجم أكبر وأوضح للقراءة"
            checked={appPreferences.largeChatText}
            onChange={v => updateAppPreferences({ largeChatText: v })}
          />
        </div>
      )}

      {subPage === 'language' && (
        <div className="p-4 space-y-2">
          {[
            { id: 'ar' as const, label: 'العربية', sub: 'لغة الجهاز الافتراضية (RTL)' },
            { id: 'en' as const, label: 'English', sub: 'واجهة إنجليزية مساعدة' },
          ].map(lang => (
            <button
              key={lang.id}
              type="button"
              onClick={() => {
                updateAppPreferences({ appLanguage: lang.id });
                showToast(`تم اختيار اللغة: ${lang.label}`);
              }}
              className={`w-full flex items-center justify-between p-3.5 rounded-xl border text-right ${
                appPreferences.appLanguage === lang.id
                  ? 'border-[#00a884] bg-[#00a884]/10'
                  : 'border-[#222d34] bg-[#182229]'
              }`}
            >
              <div>
                <span className="text-sm font-semibold block">{lang.label}</span>
                <span className="text-xs text-[#8696a0]">{lang.sub}</span>
              </div>
              {appPreferences.appLanguage === lang.id && (
                <Check className="w-5 h-5 text-[#00a884]" />
              )}
            </button>
          ))}
        </div>
      )}

      {subPage === 'help' && (
        <div className="p-4 space-y-3">
          <div className="p-4 rounded-2xl bg-[#182229] border border-[#222d34] space-y-2">
            <div className="flex items-center gap-2 text-[#00a884]">
              <Shield className="w-5 h-5" />
              <span className="text-sm font-bold">مركز المساعدة والخصوصية</span>
            </div>
            <p className="text-xs text-[#aebac1] leading-relaxed">
              تتم حماية محادثاتك بتشفير طرف إلى طرف (AES-GCM 256-bit) عبر Web Crypto API ولا يتم مشاركة بياناتك مع أي جهات خارجية.
            </p>
            <div className="pt-2 border-t border-[#222d34] text-xs text-[#8696a0] flex justify-between">
              <span>بريد الدعم:</span>
              <span className="text-[#e9edef] font-mono" dir="ltr">
                akrmhsn396@gmail.com
              </span>
            </div>
          </div>
        </div>
      )}

      {subPage === 'updates' && (
        <div className="p-4 space-y-3">
          <div className="p-4 rounded-2xl bg-[#182229] border border-[#00a884]/35 space-y-2.5 text-center">
            <Smartphone className="w-10 h-10 text-[#00a884] mx-auto" />
            <h3 className="text-sm font-bold text-[#e9edef]">واتساب أكرم</h3>
            <p className="text-xs text-[#00a884] font-mono">v1.1.0</p>
            <p className="text-xs text-[#8696a0]">
              تطبيقك محدّث إلى أحدث إصدار مستقر.
            </p>
            <button
              type="button"
              onClick={() => showToast('لا توجد تحديثات إضافية، أنت تستخدم أحدث إصدار v1.1.0.')}
              className="w-full py-2.5 px-4 rounded-xl bg-[#00a884] hover:bg-[#008f6f] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>التحقق من التحديثات</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
