import React, { useEffect, useState } from 'react';
import { useChat } from '../context/ChatContext';
import {
  MessageSquare,
  CircleDot,
  Phone,
  Settings,
  Search,
  Plus,
  ShieldCheck,
  Moon,
  Sun,
  Video,
  Check,
  CheckCheck,
  PhoneIncoming,
  PhoneOutgoing,
  PhoneMissed,
  Lock,
  Maximize,
  Minimize,
  Download,
  Smartphone,
  Eye,
  Pencil,
  Camera,
  LogIn,
  LogOut,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import { ChatContact, CallRecord } from '../types/chat';
import { useFullscreen } from '../hooks/useFullscreen';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { buildApiUrl } from '../services/apiClient';

interface ApkInfo {
  available: boolean;
  downloadUrl: string;
  fileName: string;
  sizeMB: string;
  packageId?: string;
  versionName?: string;
  sha256?: string;
  signed?: boolean;
}

export const Sidebar: React.FC = () => {
  const {
    userProfile,
    contacts,
    activeContact,
    setActiveContact,
    messages,
    callHistory,
    activeTab,
    setActiveTab,
    stories,
    theme,
    toggleTheme,
    startCall,
    openSafetyModal,
    addContact,
    setActiveStoryIndex,
    searchQuery,
    setSearchQuery,
    setIsAddStatusModalOpen,
    updateUserProfile,
    clearAllAppData,
    setIsProfileModalOpen,
    isPhoneVerified,
    verifiedPhone,
    setIsAuthScreenOpen,
    logoutAuth,
  } = useChat();

  const [filterType, setFilterType] = useState<'all' | 'unread' | 'groups'>('all');
  const [isAddContactModalOpen, setIsAddContactModalOpen] = useState(false);
  const [isClearDataModalOpen, setIsClearDataModalOpen] = useState(false);
  const [newContactName, setNewContactName] = useState('');
  const [newContactPhone, setNewContactPhone] = useState('');
  const [showIOSModal, setShowIOSModal] = useState(false);
  const [apkInfo, setApkInfo] = useState<ApkInfo | null>(null);

  const { isFullscreen, toggleFullscreen } = useFullscreen();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  useEffect(() => {
    let active = true;
    fetch(buildApiUrl('/api/apk/info'))
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (active && data && data.available) {
          setApkInfo(data);
        }
      })
      .catch(() => {
        // Ignore when running standalone without remote server configured
      });
    return () => {
      active = false;
    };
  }, []);

  // Filtered contacts
  const filteredContacts = contacts.filter(contact => {
    const matchesSearch =
      contact.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      contact.phone.includes(searchQuery);

    if (!matchesSearch) return false;

    if (filterType === 'unread') return contact.unreadCount > 0;
    if (filterType === 'groups') return contact.id.includes('group');
    return true;
  });

  const handleCreateContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContactName.trim() || !newContactPhone.trim()) return;
    addContact(newContactName.trim(), newContactPhone.trim());
    setNewContactName('');
    setNewContactPhone('');
    setIsAddContactModalOpen(false);
  };

  const formatCallTime = (timestamp: number) => {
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

  const formatMessageTime = (timestamp: number) => {
    try {
      const date = new Date(timestamp);
      if (isNaN(date.getTime())) return '';
      const now = new Date();
      const isToday = date.toDateString() === now.toDateString();
      if (isToday) {
        const hours = date.getHours();
        const minutes = date.getMinutes().toString().padStart(2, '0');
        const ampm = hours >= 12 ? 'م' : 'ص';
        const displayHours = hours % 12 || 12;
        return `${displayHours}:${minutes} ${ampm}`;
      }
      return date.toLocaleDateString('ar-EG', { month: 'numeric', day: 'numeric' });
    } catch {
      return '';
    }
  };

  return (
    <aside className="w-full md:w-[380px] lg:w-[420px] h-full flex flex-col bg-[#111b21] dark:bg-[#111b21] light:bg-white border-l border-[#222d34] dark:border-[#222d34] shrink-0 select-none">
      {/* Top Header Bar with Safe Area padding */}
      <header className="h-16 px-4 flex items-center justify-between bg-[#202c33] dark:bg-[#202c33] text-[#aebac1] border-b border-[#222d34] dark:border-[#222d34] safe-pt">
        {/* User Brand & Identity */}
        <div className="flex items-center gap-3">
          <div
            className="relative cursor-pointer"
            onClick={() => setIsProfileModalOpen(true)}
            title="تعديل الملف الشخصي"
          >
            <img
              src={userProfile.avatar}
              alt={userProfile.name}
              className="w-10 h-10 rounded-full object-cover ring-2 ring-[#00a884]/40"
            />
            <span
              className={`absolute bottom-0 left-0 w-2.5 h-2.5 rounded-full ring-2 ring-[#202c33] ${
                userProfile.status === 'online' ? 'bg-[#00a884]' : 'bg-[#8696a0]'
              }`}
            />
          </div>

          <div
            className="flex flex-col cursor-pointer"
            onClick={() => setActiveTab('settings')}
          >
            <span className="text-sm font-bold text-[#e9edef] tracking-wide flex items-center gap-1.5">
              واتساب أكرم
              <span className="text-[10px] font-normal px-1.5 py-0.5 rounded bg-[#00a884]/20 text-[#00a884] border border-[#00a884]/30 flex items-center gap-1">
                <Lock className="w-2.5 h-2.5" />
                E2EE
              </span>
            </span>
            <span className="text-[11px] text-[#8696a0] truncate max-w-[140px]">
              {userProfile.name} · {userProfile.status === 'online' ? 'متصل' : 'مخفي'}
            </span>
          </div>
        </div>

        {/* Action Buttons: Fullscreen, Theme, New Chat */}
        <div className="flex items-center gap-1 text-[#aebac1]">
          {/* Fullscreen Button */}
          <button
            onClick={toggleFullscreen}
            title={isFullscreen ? 'الخروج من ملء الشاشة' : 'تشغيل بملء الشاشة على الجوال'}
            className="p-2 hover:bg-[#374248] rounded-full text-[#00a884] hover:text-white transition-colors"
          >
            {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
          </button>

          {/* Install Button (PWA) if eligible */}
          {isInstallable && (
            <button
              onClick={install}
              title="تثبيت التطبيق على الجوال"
              className="p-2 hover:bg-[#374248] rounded-full text-[#00a884] transition-colors"
            >
              <Download className="w-4 h-4" />
            </button>
          )}

          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            title={theme === 'dark' ? 'التحويل للوضع الفاتح' : 'التحويل للوضع الداكن'}
            className="p-2 hover:bg-[#374248] rounded-full transition-colors text-[#aebac1]"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* New Chat Button */}
          <button
            onClick={() => setIsAddContactModalOpen(true)}
            title="محادثة جديدة"
            className="p-2 hover:bg-[#374248] rounded-full transition-colors text-[#aebac1]"
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Tab Navigation Switcher */}
      <nav className="flex items-center justify-around bg-[#111b21] dark:bg-[#111b21] border-b border-[#222d34] text-xs font-medium text-[#8696a0]">
        <button
          onClick={() => setActiveTab('chats')}
          className={`flex-1 py-3 flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
            activeTab === 'chats'
              ? 'border-[#00a884] text-[#00a884]'
              : 'border-transparent hover:text-[#d1d7db]'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>الدردشات</span>
          {contacts.some(c => c.unreadCount > 0) && (
            <span className="w-2 h-2 rounded-full bg-[#00a884]" />
          )}
        </button>

        <button
          onClick={() => setActiveTab('status')}
          className={`flex-1 py-3 flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
            activeTab === 'status'
              ? 'border-[#00a884] text-[#00a884]'
              : 'border-transparent hover:text-[#d1d7db]'
          }`}
        >
          <CircleDot className="w-4 h-4" />
          <span>الحالات</span>
          {stories.some(s => !s.viewed) && (
            <span className="w-2 h-2 rounded-full bg-[#00a884]" />
          )}
        </button>

        <button
          onClick={() => setActiveTab('calls')}
          className={`flex-1 py-3 flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
            activeTab === 'calls'
              ? 'border-[#00a884] text-[#00a884]'
              : 'border-transparent hover:text-[#d1d7db]'
          }`}
        >
          <Phone className="w-4 h-4" />
          <span>المكالمات</span>
        </button>

        <button
          onClick={() => setActiveTab('settings')}
          className={`flex-1 py-3 flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
            activeTab === 'settings'
              ? 'border-[#00a884] text-[#00a884]'
              : 'border-transparent hover:text-[#d1d7db]'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>الأمان</span>
        </button>
      </nav>

      {/* Main Tab Content */}
      <div className="flex-1 overflow-y-auto">
        {/* CHATS TAB */}
        {activeTab === 'chats' && (
          <div className="flex flex-col h-full">
            {/* Search Box */}
            <div className="p-2 border-b border-[#222d34]">
              <div className="relative flex items-center bg-[#202c33] rounded-lg px-3 py-1.5">
                <Search className="w-4 h-4 text-[#8696a0] ml-2 shrink-0" />
                <input
                  type="text"
                  placeholder="بحث في المحادثات المشفرة..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="w-full bg-transparent text-sm text-[#d1d7db] placeholder-[#8696a0] focus:outline-none"
                />
              </div>

              {/* Filter Tabs */}
              <div className="flex items-center gap-2 mt-2 px-1">
                <button
                  onClick={() => setFilterType('all')}
                  className={`text-xs px-3 py-1 rounded-full transition-colors ${
                    filterType === 'all'
                      ? 'bg-[#00a884]/20 text-[#00a884] font-medium'
                      : 'bg-[#202c33] text-[#8696a0] hover:text-[#d1d7db]'
                  }`}
                >
                  الكل
                </button>
                <button
                  onClick={() => setFilterType('unread')}
                  className={`text-xs px-3 py-1 rounded-full transition-colors ${
                    filterType === 'unread'
                      ? 'bg-[#00a884]/20 text-[#00a884] font-medium'
                      : 'bg-[#202c33] text-[#8696a0] hover:text-[#d1d7db]'
                  }`}
                >
                  غير مقروءة
                </button>
                <button
                  onClick={() => setFilterType('groups')}
                  className={`text-xs px-3 py-1 rounded-full transition-colors ${
                    filterType === 'groups'
                      ? 'bg-[#00a884]/20 text-[#00a884] font-medium'
                      : 'bg-[#202c33] text-[#8696a0] hover:text-[#d1d7db]'
                  }`}
                >
                  المجموعات
                </button>
              </div>
            </div>

            {/* Contacts List */}
            <div className="divide-y divide-[#222d34]">
              {filteredContacts.map(contact => {
                const contactMsgs = messages[contact.id] || [];
                const lastMsg = contactMsgs[contactMsgs.length - 1];
                const isActive = activeContact?.id === contact.id;

                return (
                  <div
                    key={contact.id}
                    onClick={() => setActiveContact(contact)}
                    className={`flex items-center gap-3 px-3 py-3 cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-[#2a3942]'
                        : 'hover:bg-[#202c33]'
                    }`}
                  >
                    {/* Avatar */}
                    <div className="relative shrink-0">
                      <img
                        src={contact.avatar}
                        alt={contact.name}
                        className="w-12 h-12 rounded-full object-cover"
                      />
                      {contact.isOnline && (
                        <span className="absolute bottom-0 left-0 w-3 h-3 rounded-full bg-[#00a884] ring-2 ring-[#111b21]" />
                      )}
                    </div>

                    {/* Middle Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-[#e9edef] truncate">
                          {contact.name}
                        </span>
                        {lastMsg && (
                          <span className="text-[11px] text-[#8696a0] tabular-nums">
                            {formatMessageTime(lastMsg.timestamp)}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between mt-1">
                        <div className="flex items-center gap-1 text-xs text-[#8696a0] truncate">
                          {lastMsg && lastMsg.senderId === userProfile.id && (
                            <span className="shrink-0 inline-flex items-center">
                              {lastMsg.status === 'read' ? (
                                <CheckCheck className="w-4 h-4 text-[#53bdeb] drop-shadow-[0_0_2px_rgba(83,189,235,0.6)]" />
                              ) : lastMsg.status === 'delivered' ? (
                                <CheckCheck className="w-3.5 h-3.5 text-[#8696a0]" />
                              ) : (
                                <Check className="w-3.5 h-3.5 text-[#8696a0]" />
                              )}
                            </span>
                          )}
                          <span className="truncate">
                            {lastMsg ? lastMsg.content : contact.about}
                          </span>
                        </div>

                        {contact.unreadCount > 0 && (
                          <span className="w-5 h-5 rounded-full bg-[#00a884] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                            {contact.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {filteredContacts.length === 0 && (
                <div className="p-8 text-center text-[#8696a0] text-sm space-y-3">
                  {contacts.length === 0 ? (
                    <>
                      <MessageSquare className="w-10 h-10 mx-auto text-[#00a884]/70" />
                      <div>
                        <p className="text-[#e9edef] font-semibold">لا توجد محادثات بعد</p>
                        <p className="text-xs text-[#8696a0] mt-1">
                          أضف جهة اتصال جديدة لبدء محادثة مشفرة.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsAddContactModalOpen(true)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00a884] hover:bg-[#008f6f] text-white text-xs font-semibold transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                        <span>بدء محادثة جديدة</span>
                      </button>
                    </>
                  ) : (
                    <span>لا توجد محادثات تطابق بحثك.</span>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* STATUS TAB */}
        {activeTab === 'status' && (
          <div className="p-4 space-y-4">
            {/* My Status */}
            {(() => {
              const myStory = stories.find(s => s.contactId === userProfile.id);
              const viewersCount = myStory?.viewers?.length || 0;
              return (
                <div className="flex items-center justify-between p-2 rounded-xl hover:bg-[#202c33] transition-colors">
                  <div
                    onClick={() => {
                      if (myStory) {
                        const idx = stories.findIndex(s => s.id === myStory.id);
                        setActiveStoryIndex(idx >= 0 ? idx : 0);
                      } else {
                        setIsAddStatusModalOpen(true);
                      }
                    }}
                    className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer"
                  >
                    <div className="relative">
                      <img
                        src={userProfile.avatar}
                        alt={userProfile.name}
                        className={`w-12 h-12 rounded-full object-cover ring-2 ${
                          myStory ? 'ring-[#00a884]' : 'ring-[#8696a0]'
                        }`}
                      />
                      <button
                        onClick={e => {
                          e.stopPropagation();
                          setIsAddStatusModalOpen(true);
                        }}
                        className="absolute bottom-0 right-0 w-4 h-4 rounded-full bg-[#00a884] text-white flex items-center justify-center text-xs hover:scale-110 transition-transform shadow-md"
                        title="إضافة حالة جديدة"
                      >
                        +
                      </button>
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="text-sm font-semibold text-[#e9edef] block">
                        حالتي
                      </span>
                      {myStory ? (
                        <div className="flex items-center gap-1.5 text-xs text-[#00a884]">
                          <Eye className="w-3.5 h-3.5" />
                          <span>{viewersCount > 0 ? `${viewersCount} مشاهدة` : 'لا توجد مشاهدات بعد'}</span>
                          <span className="text-[#8696a0]">· انقر للعرض</span>
                        </div>
                      ) : (
                        <span className="text-xs text-[#8696a0]">
                          انقر لإضافة حالة مشفرة
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() => setIsAddStatusModalOpen(true)}
                    className="p-2 hover:bg-[#374248] rounded-full text-[#00a884] transition-colors"
                    title="نشر حالة جديدة"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
              );
            })()}

            <div className="border-t border-[#222d34] pt-3">
              <span className="text-xs font-semibold text-[#00a884] uppercase tracking-wider block mb-2 px-2">
                تحديثات جهات الاتصال
              </span>

              <div className="space-y-1">
                {stories.filter(s => s.contactId !== userProfile.id).length === 0 ? (
                  <p className="text-xs text-[#8696a0] text-center py-6">
                    لا توجد تحديثات حالة من جهات الاتصال بعد
                  </p>
                ) : (
                  stories
                    .filter(s => s.contactId !== userProfile.id)
                    .map(story => {
                      const storyIndex = stories.findIndex(s => s.id === story.id);
                      return (
                        <div
                          key={story.id}
                          onClick={() => setActiveStoryIndex(storyIndex)}
                          className="flex items-center justify-between p-2 rounded-xl hover:bg-[#202c33] cursor-pointer transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="relative">
                              <img
                                src={story.contactAvatar}
                                alt={story.contactName}
                                className={`w-12 h-12 rounded-full object-cover ring-2 ${
                                  story.viewed ? 'ring-[#8696a0]/40' : 'ring-[#00a884]'
                                }`}
                              />
                            </div>
                            <div className="flex-1 min-w-0">
                              <span className="text-sm font-medium text-[#e9edef] block truncate">
                                {story.contactName}
                              </span>
                              <span className="text-xs text-[#8696a0] tabular-nums">
                                {formatCallTime(story.timestamp)}
                              </span>
                            </div>
                          </div>

                          <span className="text-[10px] text-[#00a884] bg-[#00a884]/15 px-2 py-0.5 rounded-full font-medium">
                            {story.viewed ? 'تمت المشاهدة' : 'جديدة'}
                          </span>
                        </div>
                      );
                    })
                )}
              </div>
            </div>
          </div>
        )}

        {/* CALLS TAB */}
        {activeTab === 'calls' && (
          <div className="p-3">
            <div className="flex items-center justify-between mb-3 px-1">
              <span className="text-xs font-semibold text-[#00a884] uppercase tracking-wider">
                سجل المكالمات المشفرة
              </span>
            </div>

            <div className="divide-y divide-[#222d34]">
              {callHistory.length === 0 ? (
                <div className="py-12 px-4 text-center text-[#8696a0] space-y-2">
                  <Phone className="w-9 h-9 mx-auto text-[#00a884]/70" />
                  <p className="text-sm font-semibold text-[#e9edef]">سجل المكالمات فارغ</p>
                  <p className="text-xs text-[#8696a0]">
                    ستظهر مكالماتك الصوتية والمرئية المشفرة هنا.
                  </p>
                </div>
              ) : (
                callHistory.map(call => (
                  <div
                    key={call.id}
                    className="flex items-center justify-between py-3 px-2 hover:bg-[#202c33] rounded-lg transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={call.contactAvatar}
                        alt={call.contactName}
                        className="w-10 h-10 rounded-full object-cover"
                      />
                      <div>
                        <span className="text-sm font-medium text-[#e9edef] block">
                          {call.contactName}
                        </span>
                        <div className="flex items-center gap-1.5 text-xs text-[#8696a0] tabular-nums mt-0.5">
                          {call.direction === 'incoming' && (
                            <PhoneIncoming className="w-3.5 h-3.5 text-[#00a884]" />
                          )}
                          {call.direction === 'outgoing' && (
                            <PhoneOutgoing className="w-3.5 h-3.5 text-[#53bdeb]" />
                          )}
                          {call.direction === 'missed' && (
                            <PhoneMissed className="w-3.5 h-3.5 text-rose-500" />
                          )}
                          <span>{formatCallTime(call.timestamp)}</span>
                          {call.duration && (
                            <span className="text-[11px] text-[#8696a0]">
                              · {Math.floor(call.duration / 60)}:{(call.duration % 60).toString().padStart(2, '0')}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          const target = contacts.find(c => c.id === call.contactId) || contacts[0];
                          if (target) startCall(target, call.type);
                        }}
                        className="p-2 text-[#00a884] hover:bg-[#2a3942] rounded-full transition-colors"
                        title={call.type === 'video' ? 'إجراء مكالمة فيديو' : 'إجراء مكالمة صوتية'}
                      >
                        {call.type === 'video' ? (
                          <Video className="w-4 h-4" />
                        ) : (
                          <Phone className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* SETTINGS / SECURITY TAB */}
        {activeTab === 'settings' && (
          <div className="p-4 space-y-5">
            {/* Akram's Interactive Profile Card */}
            <div className="p-4 rounded-xl bg-[#202c33] border border-[#222d34] space-y-3">
              <div className="flex items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => setIsProfileModalOpen(true)}
                  className="relative group shrink-0"
                  title="تغيير الصورة أو تعديل الملف الشخصي"
                >
                  <img
                    src={userProfile.avatar}
                    alt={userProfile.name}
                    className="w-16 h-16 rounded-full object-cover ring-2 ring-[#00a884]"
                  />
                  <span className="absolute bottom-0 left-0 w-6 h-6 rounded-full bg-[#00a884] text-white flex items-center justify-center shadow-md group-hover:scale-110 transition-transform">
                    <Camera className="w-3.5 h-3.5" />
                  </span>
                </button>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-[#e9edef] truncate">
                      {userProfile.name}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setIsProfileModalOpen(true)}
                      className="px-2.5 py-1 rounded-lg bg-[#00a884]/15 hover:bg-[#00a884]/25 text-[#00a884] text-[11px] font-semibold flex items-center gap-1 shrink-0 transition-colors"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>تعديل</span>
                    </button>
                  </div>
                  <span className="text-xs text-[#00a884] block font-mono mt-0.5" dir="ltr">
                    {userProfile.phone}
                  </span>
                  <p className="text-xs text-[#8696a0] mt-1 line-clamp-2">
                    {userProfile.about}
                  </p>
                </div>
              </div>

              {/* Quick Online Visibility Toggle */}
              <div className="pt-2.5 border-t border-[#2a3942] flex items-center justify-between text-xs">
                <span className="text-[#8696a0]">حالة الظهور الحالية:</span>
                <button
                  type="button"
                  onClick={() =>
                    updateUserProfile({
                      status: userProfile.status === 'online' ? 'offline' : 'online',
                    })
                  }
                  className={`px-2.5 py-1 rounded-lg font-medium flex items-center gap-1.5 transition-colors ${
                    userProfile.status === 'online'
                      ? 'bg-[#00a884]/20 text-[#00a884]'
                      : 'bg-[#2a3942] text-[#aebac1]'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      userProfile.status === 'online' ? 'bg-[#00a884]' : 'bg-[#8696a0]'
                    }`}
                  />
                  <span>{userProfile.status === 'online' ? 'متصل الآن' : 'مخفي (غير متصل)'}</span>
                </button>
              </div>

              {/* SMS Verification & Session Row */}
              <div className="pt-2.5 border-t border-[#2a3942] flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <span className="text-[#8696a0] block">توثيق الهاتف (textbee.dev):</span>
                  <span className={`font-medium truncate block ${isPhoneVerified ? 'text-[#00a884]' : 'text-amber-400'}`}>
                    {isPhoneVerified ? `موثّق · ${verifiedPhone}` : 'غير موثّق بعد (وضع المعاينة)'}
                  </span>
                </div>

                {isPhoneVerified ? (
                  <button
                    type="button"
                    onClick={() => void logoutAuth()}
                    className="px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 font-semibold flex items-center gap-1.5 shrink-0 transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>خروج</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsAuthScreenOpen(true)}
                    className="px-3 py-1.5 rounded-lg bg-[#00a884] hover:bg-[#008f6f] text-white font-semibold flex items-center gap-1.5 shrink-0 transition-colors"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>توثيق SMS</span>
                  </button>
                )}
              </div>
            </div>

            {/* E2EE Security Shield Card */}
            <div className="p-4 rounded-xl bg-gradient-to-br from-[#005c4b]/30 to-[#0b141a] border border-[#00a884]/40">
              <div className="flex items-center gap-2 text-[#00a884] mb-2">
                <ShieldCheck className="w-5 h-5 shrink-0" />
                <span className="text-sm font-bold">تشفير تام بين الطرفين (E2EE)</span>
              </div>
              <p className="text-xs text-[#d1d7db] leading-relaxed">
                رسائلك، مكالماتك، وملاحظاتك الصوتية مشفرة محلياً بواسطة معيار AES-GCM 256-bit عبر Web Crypto API. لا يمكن لأي وسيط خارجي فك تشفيرها.
              </p>
              <button
                onClick={() => openSafetyModal()}
                className="mt-3 w-full py-2 px-3 bg-[#00a884] hover:bg-[#008f6f] text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5"
              >
                <Lock className="w-3.5 h-3.5" />
                عرض رمز الأمان والـ QR الخاص بي
              </button>
            </div>

            {/* Mobile Fullscreen & Display Options */}
            <div className="p-4 rounded-xl bg-[#202c33] border border-[#222d34] space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-[#e9edef]">
                  <Smartphone className="w-4 h-4 text-[#00a884]" />
                  <span className="text-xs font-semibold">شاشة الجوال والعرض</span>
                </div>
                <span className="text-[10px] text-[#00a884] bg-[#00a884]/20 px-2 py-0.5 rounded-full">
                  {isFullscreen ? 'ملء الشاشة مفعّل' : 'عرض قياسي'}
                </span>
              </div>

              {/* Fullscreen Button */}
              <button
                onClick={toggleFullscreen}
                className="w-full py-2.5 px-3 bg-[#2a3942] hover:bg-[#32444f] text-[#e9edef] text-xs font-medium rounded-lg transition-colors flex items-center justify-between"
              >
                <div className="flex items-center gap-2">
                  {isFullscreen ? (
                    <Minimize className="w-4 h-4 text-[#00a884]" />
                  ) : (
                    <Maximize className="w-4 h-4 text-[#00a884]" />
                  )}
                  <span>{isFullscreen ? 'الخروج من وضع ملء الشاشة' : 'تشغيل التطبيق بملء الشاشة بالكامل'}</span>
                </div>
                <span className="text-[11px] text-[#8696a0]">
                  {isFullscreen ? 'تصغير' : 'تكبير'}
                </span>
              </button>

              {/* PWA Install Button */}
              {isInstallable && (
                <button
                  onClick={install}
                  className="w-full py-2.5 px-3 bg-[#00a884] hover:bg-[#008f6f] text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 shadow-md active:scale-[0.98]"
                >
                  <Download className="w-4 h-4" />
                  <span>تثبيت التطبيق على شاشة هاتفك الرئيسية</span>
                </button>
              )}

              {isIOS && (
                <button
                  onClick={() => setShowIOSModal(true)}
                  className="w-full py-2.5 px-3 bg-[#2a3942] hover:bg-[#32444f] text-[#e9edef] text-xs font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4 text-[#00a884]" />
                  <span>كيفية تثبيت التطبيق بملء الشاشة على آيفون (iOS)</span>
                </button>
              )}

              {isInstalled && (
                <div className="flex items-center gap-2 text-xs text-[#00a884] p-2 bg-[#00a884]/10 rounded-lg">
                  <Check className="w-4 h-4" />
                  <span>التطبيق مثبت ويعمل كبرنامج مستقل بملء الشاشة.</span>
                </div>
              )}
            </div>

            {/* Android APK Package Download Card */}
            <div className="p-4 rounded-xl bg-[#202c33] border border-[#00a884]/35 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-[#e9edef]">
                  <Download className="w-4 h-4 text-[#00a884]" />
                  <span className="text-xs font-bold">حزمة تثبيت أندرويد (APK)</span>
                </div>
                <span className="text-[10px] text-[#00a884] bg-[#00a884]/15 px-2 py-0.5 rounded-full font-mono">
                  {apkInfo ? `${apkInfo.sizeMB} MB` : 'v1.0.0'}
                </span>
              </div>

              <p className="text-[11px] text-[#8696a0] leading-relaxed">
                حمّل ملف التثبيت الرسمي الموقّع لتشغيل واتساب أكرم كتطبيق أندرويد مستقل مع صلاحيات الكاميرا والميكروفون.
              </p>

              {apkInfo && (
                <div className="p-2.5 rounded-lg bg-[#111b21] border border-[#222d34] text-[11px] space-y-1">
                  <div className="flex justify-between text-[#8696a0]">
                    <span>معرّف الحزمة:</span>
                    <span className="text-[#e9edef] font-mono">{apkInfo.packageId || 'com.akram.whatsapp'}</span>
                  </div>
                  {apkInfo.sha256 && (
                    <div className="flex justify-between text-[#8696a0]">
                      <span>التحقق SHA-256:</span>
                      <span className="text-[#00a884] font-mono">{apkInfo.sha256.slice(0, 14)}...</span>
                    </div>
                  )}
                </div>
              )}

              <a
                href={buildApiUrl(apkInfo?.downloadUrl || '/api/download/apk')}
                download={apkInfo?.fileName || 'akram-whatsapp.apk'}
                className="w-full py-2.5 px-3 bg-[#00a884] hover:bg-[#008f6f] text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 shadow-md active:scale-[0.98]"
              >
                <Download className="w-4 h-4" />
                <span>تنزيل ملف التثبيت APK {apkInfo ? `(${apkInfo.sizeMB} MB)` : ''}</span>
              </a>

              <p className="text-[10px] text-[#8696a0] leading-relaxed">
                ملاحظة: بعد اكتمال التنزيل على هاتفك، افتح الملف واسمح بالتثبيت من هذا المصدر عند ظهور الطلب.
              </p>
            </div>

            {/* Application Info */}
            <div className="p-3 rounded-xl bg-[#202c33] border border-[#222d34] text-xs text-[#8696a0] space-y-2">
              <div className="flex justify-between">
                <span>اسم التطبيق:</span>
                <span className="text-[#e9edef] font-medium">واتساب أكرم</span>
              </div>
              <div className="flex justify-between">
                <span>وضع العرض:</span>
                <span className="text-[#00a884] font-medium">
                  {isFullscreen ? 'ملء الشاشة (Fullscreen)' : 'متجاوب (Responsive 100dvh)'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>بروتوكول التشفير:</span>
                <span className="text-[#00a884] font-mono">WebCrypto AES-256-GCM</span>
              </div>
              <div className="flex justify-between">
                <span>المكالمات:</span>
                <span className="text-[#e9edef]">WebRTC Peer Media Stream</span>
              </div>
            </div>

            {/* Reset Local Data Card */}
            <div className="p-4 rounded-xl bg-[#202c33] border border-rose-500/30 space-y-2.5">
              <div className="flex items-center gap-2 text-rose-400">
                <Trash2 className="w-4 h-4 shrink-0" />
                <span className="text-xs font-bold">إدارة البيانات المحلية</span>
              </div>
              <p className="text-[11px] text-[#8696a0] leading-relaxed">
                مسح جميع المحادثات وجهات الاتصال وسجل المكالمات والحالات المحفوظة محلياً على هذا الجهاز.
              </p>
              <button
                type="button"
                onClick={() => setIsClearDataModalOpen(true)}
                className="w-full py-2.5 px-3 bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>مسح كافة البيانات المحلية</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Clear All Local Data Confirmation Modal */}
      {isClearDataModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#222e35] rounded-2xl p-5 border border-[#374248] shadow-2xl text-slate-100 space-y-4">
            <div className="flex items-center gap-2.5 text-rose-400">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h3 className="text-base font-bold text-[#e9edef]">مسح كافة البيانات المحلية؟</h3>
            </div>
            <p className="text-xs text-[#8696a0] leading-relaxed">
              سيتم حذف جميع المحادثات، جهات الاتصال، سجل المكالمات، والحالات من هذا الجهاز نهائياً وإعادة تهيئة الملف الشخصي.
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsClearDataModalOpen(false)}
                className="px-4 py-2 text-xs text-[#8696a0] hover:text-[#d1d7db] transition-colors"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  clearAllAppData();
                  setIsClearDataModalOpen(false);
                }}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg transition-colors"
              >
                تأكيد المسح النهائي
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Contact Modal */}
      {isAddContactModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#222e35] rounded-2xl p-5 border border-[#374248] shadow-2xl text-slate-100">
            <h3 className="text-base font-bold text-[#e9edef] mb-4 flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#00a884]" />
              إضافة جهة اتصال مشفرة جديدة
            </h3>
            <form onSubmit={handleCreateContact} className="space-y-4">
              <div>
                <label className="text-xs text-[#8696a0] block mb-1">الاسم الكامل</label>
                <input
                  type="text"
                  required
                  placeholder="أدخل اسم جهة الاتصال"
                  value={newContactName}
                  onChange={e => setNewContactName(e.target.value)}
                  className="w-full bg-[#111b21] border border-[#374248] rounded-lg px-3 py-2 text-sm text-[#d1d7db] focus:outline-none focus:border-[#00a884]"
                />
              </div>

              <div>
                <label className="text-xs text-[#8696a0] block mb-1">رقم الهاتف</label>
                <input
                  type="tel"
                  required
                  placeholder="+966 50 000 0000"
                  value={newContactPhone}
                  onChange={e => setNewContactPhone(e.target.value)}
                  className="w-full bg-[#111b21] border border-[#374248] rounded-lg px-3 py-2 text-sm text-[#d1d7db] focus:outline-none focus:border-[#00a884]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddContactModalOpen(false)}
                  className="px-4 py-2 text-xs text-[#8696a0] hover:text-[#d1d7db] transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#00a884] hover:bg-[#008f6f] text-white text-xs font-semibold rounded-lg transition-colors"
                >
                  إضافة وبدء المحادثة
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* iOS Safari Installation Guide Modal */}
      {showIOSModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#222e35] rounded-2xl p-6 border border-[#374248] shadow-2xl text-slate-100 text-center">
            <div className="w-12 h-12 rounded-full bg-[#00a884]/20 text-[#00a884] flex items-center justify-center mx-auto mb-3">
              <Download className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-[#e9edef] mb-2">
              تثبيت واتساب أكرم على آيفون / آيباد
            </h3>
            <p className="text-xs text-[#8696a0] leading-relaxed mb-4">
              لفتح التطبيق بملء الشاشة تماماً وإخفاء شريط المتصفح:
              <br />
              1. اضغط على زر <strong>المشاركة (Share)</strong> في أسفل متصفح Safari.
              <br />
              2. مرر للأسفل واضغط على <strong>«إضافة إلى الصفحة الرئيسية» (Add to Home Screen)</strong>.
              <br />
              3. افتح التطبيق من أيقونة الشاشة الرئيسية وسيعمل فوراً بملء الشاشة!
            </p>
            <button
              onClick={() => setShowIOSModal(false)}
              className="w-full py-2.5 bg-[#00a884] hover:bg-[#008f6f] text-white text-xs font-semibold rounded-xl transition-colors"
            >
              حسناً، فهمت
            </button>
          </div>
        </div>
      )}
    </aside>
  );
};
