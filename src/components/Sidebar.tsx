import React, { useState } from 'react';
import { useChat } from '../context/ChatContext';
import {
  MessageSquare,
  CircleDot,
  Phone,
  Settings,
  Search,
  Plus,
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
  Eye,
  LogIn,
  AlertTriangle,
  ChevronDown,
  UserCheck,
  ShieldAlert,
  MoreVertical,
} from 'lucide-react';
import { useFullscreen } from '../hooks/useFullscreen';
import { COUNTRIES } from './PhoneAuthScreen';
import { SettingsPanel } from './SettingsPanel';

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
    addContact,
    setActiveStoryIndex,
    searchQuery,
    setSearchQuery,
    setIsAddStatusModalOpen,
    clearAllAppData,
    setIsProfileModalOpen,
    isCloudRegistered,
    setIsAuthScreenOpen,
    setActiveFeatureSheet,
    markAllChatsRead,
    appPreferences,
    getContactUnreadCount,
    clearCallHistory,
  } = useChat();

  const [filterType, setFilterType] = useState<'all' | 'unread' | 'groups'>('all');
  const [isAddContactModalOpen, setIsAddContactModalOpen] = useState(false);
  const [isClearDataModalOpen, setIsClearDataModalOpen] = useState(false);
  const [newContactName, setNewContactName] = useState('');
  const [newContactDial, setNewContactDial] = useState('+967');
  const [newContactPhone, setNewContactPhone] = useState('');
  const [contactCheckError, setContactCheckError] = useState<string | null>(null);
  const [isCheckingContact, setIsCheckingContact] = useState(false);
  const [isOverflowMenuOpen, setIsOverflowMenuOpen] = useState(false);
  const [actionToast, setActionToast] = useState<string | null>(null);

  const { isFullscreen, toggleFullscreen } = useFullscreen();

  const isMySender = (senderId?: string | null): boolean =>
    Boolean(
      senderId &&
        (senderId === userProfile.id || (userProfile.uid && senderId === userProfile.uid))
    );

  // Filtered contacts
  const filteredContacts = contacts.filter(contact => {
    const matchesSearch =
      contact.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      contact.phone.includes(searchQuery) ||
      Boolean(contact.username?.toLowerCase().includes(searchQuery.toLowerCase()));

    if (!matchesSearch) return false;

    if (filterType === 'unread') {
      return getContactUnreadCount(contact.id, contact.unreadCount) > 0;
    }
    if (filterType === 'groups') return Boolean(contact.isGroup || contact.id.startsWith('group_'));
    return true;
  });

  const handleCreateContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactCheckError(null);
    if (!newContactPhone.trim()) {
      setContactCheckError('يرجى إدخال رقم الهاتف.');
      return;
    }

    setIsCheckingContact(true);
    try {
      const result = await addContact(newContactPhone.trim(), newContactName.trim(), newContactDial);
      if (!result.success) {
        setContactCheckError(result.error || 'لا يمكن بدء الدردشة مع مستخدم غير مسجل.');
        return;
      }
      setNewContactName('');
      setNewContactPhone('');
      setContactCheckError(null);
      setIsAddContactModalOpen(false);
    } finally {
      setIsCheckingContact(false);
    }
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
    <aside className="w-full md:w-[380px] lg:w-[420px] h-full flex flex-col bg-[#111b21] dark:bg-[#111b21] light:bg-white border-l border-[#222d34] light:border-slate-200 shrink-0 select-none">
      {/* Top Header & Tab Bar (hidden in dedicated Settings view to prevent duplicate headers/buttons) */}
      {activeTab !== 'settings' && (
        <>
          <header className="h-16 px-4 flex items-center justify-between bg-[#202c33] dark:bg-[#202c33] light:bg-[#f0f2f5] text-[#aebac1] light:text-slate-600 border-b border-[#222d34] light:border-slate-200 safe-pt">
        {/* User Brand & Identity */}
        <div className="flex items-center gap-3">
          <div
            className="relative cursor-pointer"
            onClick={() => setIsProfileModalOpen(true)}
            title="تعديل الملف الشخصي"
          >
            <img
              src={userProfile.avatar}
              alt={userProfile.name || 'صورة الحساب'}
              className="w-10 h-10 rounded-full object-cover ring-2 ring-[#00a884]/40"
            />
            <span
              className={`absolute bottom-0 left-0 w-2.5 h-2.5 rounded-full ring-2 ring-[#202c33] light:ring-[#f0f2f5] ${
                userProfile.status === 'online' ? 'bg-[#00a884]' : 'bg-[#8696a0]'
              }`}
            />
          </div>

          <div
            className="flex flex-col cursor-pointer"
            onClick={() => setActiveTab('settings')}
          >
            <span className="text-sm font-bold text-[#e9edef] light:text-slate-900 tracking-wide flex items-center gap-1.5">
              واتساب أكرم
              <span className="text-[10px] font-normal px-1.5 py-0.5 rounded bg-[#00a884]/20 text-[#00a884] border border-[#00a884]/30 flex items-center gap-1">
                <Lock className="w-2.5 h-2.5" />
                E2EE
              </span>
            </span>
            <span className="text-[11px] text-[#8696a0] truncate max-w-[140px]">
              {userProfile.name || 'حساب جديد'} · {userProfile.status === 'online' ? 'متصل' : 'مخفي'}
            </span>
          </div>
        </div>

        {/* Action Buttons: Story Rings, Fullscreen, Theme, New Chat, Overflow Menu */}
        <div className="flex items-center gap-0.5 text-[#aebac1] relative">
          {/* Quick Story Avatars matching header style */}
          {stories.length > 0 && (
            <div className="hidden xs:flex sm:flex items-center -space-x-2 space-x-reverse ml-1.5">
              {stories.slice(0, 3).map((story, idx) => (
                <button
                  key={story.id}
                  type="button"
                  onClick={() => setActiveStoryIndex(idx)}
                  title={story.contactName}
                  className="w-7 h-7 rounded-full ring-2 ring-[#00a884] overflow-hidden bg-[#111b21] hover:scale-105 transition-transform"
                >
                  <img
                    src={story.imageUrl || story.contactAvatar}
                    alt={story.contactName}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}

          {/* Fullscreen Button */}
          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? 'الخروج من ملء الشاشة' : 'تشغيل بملء الشاشة على الجوال'}
            className="p-2 hover:bg-[#374248] light:hover:bg-slate-200 rounded-full text-[#00a884] hover:text-white light:hover:text-[#008f6f] transition-colors"
          >
            {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
          </button>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'التحويل للوضع الفاتح' : 'التحويل للوضع الداكن'}
            aria-pressed={theme === 'light'}
            title={theme === 'dark' ? 'التحويل للوضع الفاتح' : 'التحويل للوضع الداكن'}
            className="p-2 hover:bg-[#374248] light:hover:bg-slate-200 rounded-full transition-all active:scale-95 text-[#aebac1] light:text-slate-700"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-slate-700" />
            )}
          </button>

          {/* New Chat Button */}
          <button
            type="button"
            onClick={() => {
              setContactCheckError(null);
              setIsAddContactModalOpen(true);
            }}
            title="محادثة جديدة"
            className="p-2 hover:bg-[#374248] light:hover:bg-slate-200 rounded-full transition-colors text-[#aebac1] light:text-slate-700"
          >
            <Plus className="w-5 h-5" />
          </button>

          {/* Three-dot Overflow Menu Button */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsOverflowMenuOpen(prev => !prev)}
              aria-label="المزيد من الخيارات"
              title="المزيد"
              className="min-h-[42px] min-w-[42px] flex items-center justify-center hover:bg-[#374248] light:hover:bg-slate-200 rounded-full transition-colors text-[#e9edef] light:text-slate-700"
            >
              <MoreVertical className="w-5 h-5" />
            </button>

            {isOverflowMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setIsOverflowMenuOpen(false)}
                />
                <div
                  role="menu"
                  className="absolute left-0 top-12 w-56 bg-[#161e24] light:bg-white rounded-2xl shadow-2xl border border-[#222d34] light:border-slate-200 py-2 z-50 text-right overflow-hidden"
                >
                  {[
                    {
                      label: 'مجموعة جديدة',
                      onClick: () => setActiveFeatureSheet('new-group'),
                    },
                    {
                      label: 'مجتمع جديد',
                      onClick: () => setActiveFeatureSheet('new-community'),
                    },
                    {
                      label: 'قوائم الرسائل الجماعية',
                      onClick: () => setActiveFeatureSheet('broadcast-lists'),
                    },
                    {
                      label: 'الأجهزة المرتبطة',
                      onClick: () => setActiveFeatureSheet('linked-devices'),
                    },
                    {
                      label: 'مميزة بنجمة',
                      onClick: () => setActiveFeatureSheet('starred-messages'),
                    },
                    {
                      label: 'قراءة الكل',
                      onClick: () => {
                        const marked = markAllChatsRead();
                        setActionToast(
                          marked > 0
                            ? 'تم تحديد جميع المحادثات كمقروءة'
                            : 'جميع المحادثات مقروءة بالفعل'
                        );
                        setTimeout(() => setActionToast(null), 3000);
                      },
                    },
                    {
                      label: 'خصوصية الحالة',
                      onClick: () => setActiveFeatureSheet('status-privacy'),
                    },
                    {
                      label: 'المناسبات',
                      onClick: () => setActiveFeatureSheet('events'),
                    },
                    {
                      label: 'الإعدادات',
                      isSettings: true,
                      onClick: () => setActiveTab('settings'),
                    },
                  ].map(item => (
                    <button
                      key={item.label}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsOverflowMenuOpen(false);
                        item.onClick();
                      }}
                      className={`w-full text-right px-5 py-3 min-h-[46px] text-[15px] font-medium text-[#e9edef] light:text-slate-800 hover:bg-[#202c33] light:hover:bg-slate-100 active:bg-[#2a3942] light:active:bg-slate-200 transition-colors flex items-center justify-between whitespace-nowrap ${
                        'isSettings' in item && item.isSettings
                          ? 'border-t border-[#222d34] light:border-slate-200 mt-1 pt-3'
                          : ''
                      }`}
                    >
                      <span>{item.label}</span>
                      {'isSettings' in item && item.isSettings && (
                        <Settings className="w-4 h-4 text-[#00a884] shrink-0" />
                      )}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {actionToast && (
        <div className="mx-3 mt-2 px-3 py-2 rounded-xl bg-[#00a884]/15 border border-[#00a884]/35 text-xs text-[#00a884] text-center font-medium">
          {actionToast}
        </div>
      )}

      {/* Tab Navigation Switcher (3 core tabs: Chats, Status, Calls) */}
      <nav className="grid grid-cols-3 bg-[#111b21] dark:bg-[#111b21] light:bg-white border-b border-[#222d34] light:border-slate-200 text-xs font-medium text-[#8696a0] light:text-slate-500">
        <button
          type="button"
          onClick={() => setActiveTab('chats')}
          className={`py-3 flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
            activeTab === 'chats'
              ? 'border-[#00a884] text-[#00a884]'
              : 'border-transparent hover:text-[#d1d7db] light:hover:text-slate-900'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>الدردشات</span>
          {contacts.some(c => getContactUnreadCount(c.id, c.unreadCount) > 0) && (
            <span className="w-2 h-2 rounded-full bg-[#00a884]" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('status')}
          className={`py-3 flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
            activeTab === 'status'
              ? 'border-[#00a884] text-[#00a884]'
              : 'border-transparent hover:text-[#d1d7db] light:hover:text-slate-900'
          }`}
        >
          <CircleDot className="w-4 h-4" />
          <span>الحالات</span>
          {stories.some(s => !s.viewed) && (
            <span className="w-2 h-2 rounded-full bg-[#00a884]" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('calls')}
          className={`py-3 flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
            activeTab === 'calls'
              ? 'border-[#00a884] text-[#00a884]'
              : 'border-transparent hover:text-[#d1d7db] light:hover:text-slate-900'
          }`}
        >
          <Phone className="w-4 h-4" />
          <span>المكالمات</span>
        </button>
      </nav>
        </>
      )}

      {/* Main Tab Content */}
      <div className="flex-1 overflow-y-auto">
        {/* CHATS TAB */}
        {activeTab === 'chats' && (
          <div className="flex flex-col h-full">
            {/* Search Box */}
            <div className="p-2 border-b border-[#222d34] light:border-slate-200">
              <div className="relative flex items-center bg-[#202c33] light:bg-slate-100 rounded-lg px-3 py-1.5">
                <Search className="w-4 h-4 text-[#8696a0] ml-2 shrink-0" />
                <input
                  type="text"
                  placeholder="بحث في المحادثات المشفرة..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="w-full bg-transparent text-sm text-[#d1d7db] light:text-slate-900 placeholder-[#8696a0] focus:outline-none"
                />
              </div>

              {/* Filter Tabs */}
              <div className="flex items-center gap-2 mt-2 px-1">
                <button
                  onClick={() => setFilterType('all')}
                  className={`text-xs px-3 py-1 rounded-full transition-colors ${
                    filterType === 'all'
                      ? 'bg-[#00a884]/20 text-[#00a884] font-medium'
                      : 'bg-[#202c33] light:bg-slate-100 text-[#8696a0] light:text-slate-600 hover:text-[#d1d7db]'
                  }`}
                >
                  الكل
                </button>
                <button
                  onClick={() => setFilterType('unread')}
                  className={`text-xs px-3 py-1 rounded-full transition-colors ${
                    filterType === 'unread'
                      ? 'bg-[#00a884]/20 text-[#00a884] font-medium'
                      : 'bg-[#202c33] light:bg-slate-100 text-[#8696a0] light:text-slate-600 hover:text-[#d1d7db]'
                  }`}
                >
                  غير مقروءة
                </button>
                <button
                  onClick={() => setFilterType('groups')}
                  className={`text-xs px-3 py-1 rounded-full transition-colors ${
                    filterType === 'groups'
                      ? 'bg-[#00a884]/20 text-[#00a884] font-medium'
                      : 'bg-[#202c33] light:bg-slate-100 text-[#8696a0] light:text-slate-600 hover:text-[#d1d7db]'
                  }`}
                >
                  المجموعات
                </button>
              </div>
            </div>

            {/* Contacts List */}
            <div className="divide-y divide-[#222d34] light:divide-slate-100">
              {filteredContacts.map(contact => {
                const contactMsgs = messages[contact.id] || [];
                const lastMsg = contactMsgs[contactMsgs.length - 1];
                const isActive = activeContact?.id === contact.id;
                const liveUnread = getContactUnreadCount(contact.id, contact.unreadCount);
                const isBlockedContact =
                  !contact.isGroup && appPreferences.blockedContactIds.includes(contact.id);

                return (
                  <div
                    key={contact.id}
                    onClick={() => setActiveContact(contact)}
                    className={`flex items-center gap-3 px-3 py-3 cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-[#2a3942] light:bg-emerald-50'
                        : 'hover:bg-[#202c33] light:hover:bg-slate-50'
                    }`}
                  >
                    {/* Avatar */}
                    <div className="relative shrink-0">
                      <img
                        src={contact.avatar}
                        alt={contact.name}
                        className="w-12 h-12 rounded-full object-cover"
                      />
                      {contact.isOnline && !isBlockedContact && (
                        <span className="absolute bottom-0 left-0 w-3 h-3 rounded-full bg-[#00a884] ring-2 ring-[#111b21] light:ring-white" />
                      )}
                    </div>

                    {/* Middle Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#e9edef] light:text-slate-900 truncate flex items-center gap-1.5">
                          <span className="truncate">{contact.name}</span>
                          {isBlockedContact && (
                            <span className="text-[10px] text-amber-400 bg-amber-500/15 px-1.5 py-0.5 rounded font-medium shrink-0">
                              محظور
                            </span>
                          )}
                        </span>
                        {lastMsg && (
                          <span className="text-[11px] text-[#8696a0] tabular-nums shrink-0">
                            {formatMessageTime(lastMsg.timestamp)}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between mt-1">
                        <div className="flex items-center gap-1 text-xs text-[#8696a0] truncate">
                          {lastMsg && isMySender(lastMsg.senderId) && (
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

                        {liveUnread > 0 && (
                          <span className="min-w-5 h-5 px-1.5 rounded-full bg-[#00a884] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                            {liveUnread}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {filteredContacts.length === 0 && (
                <div className="p-8 text-center text-[#8696a0] light:text-slate-500 text-sm space-y-3">
                  {!isCloudRegistered ? (
                    <>
                      <ShieldAlert className="w-10 h-10 mx-auto text-amber-400/80" />
                      <div>
                        <p className="text-[#e9edef] light:text-slate-900 font-semibold">سجّل دخولك لبدء المحادثات</p>
                        <p className="text-xs text-[#8696a0] light:text-slate-500 mt-1 leading-relaxed">
                          التواصل حصري بين المستخدمين المسجلين والموثقين في واتساب أكرم.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsAuthScreenOpen(true)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00a884] hover:bg-[#008f6f] text-white text-xs font-semibold transition-colors"
                      >
                        <LogIn className="w-4 h-4" />
                        <span>تسجيل الدخول وتوثيق الحساب</span>
                      </button>
                    </>
                  ) : contacts.length === 0 ? (
                    <>
                      <MessageSquare className="w-10 h-10 mx-auto text-[#00a884]/70" />
                      <div>
                        <p className="text-[#e9edef] light:text-slate-900 font-semibold">لا توجد محادثات بعد</p>
                        <p className="text-xs text-[#8696a0] light:text-slate-500 mt-1 leading-relaxed">
                          أدخل رقم شخص مسجل في واتساب أكرم لبدء محادثة مشفرة.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setContactCheckError(null);
                          setIsAddContactModalOpen(true);
                        }}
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
              const myStory = stories.find(s => isMySender(s.contactId));
              const viewersCount = myStory?.viewers?.length || 0;
              return (
                <div className="flex items-center justify-between p-2 rounded-xl hover:bg-[#202c33] light:hover:bg-slate-100 transition-colors">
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
                      <span className="text-sm font-semibold text-[#e9edef] light:text-slate-900 block">
                        حالتي
                      </span>
                      {myStory ? (
                        <div className="flex items-center gap-1.5 text-xs text-[#00a884]">
                          <Eye className="w-3.5 h-3.5" />
                          <span>{viewersCount > 0 ? `${viewersCount} مشاهدة` : 'لا توجد مشاهدات بعد'}</span>
                          <span className="text-[#8696a0] light:text-slate-500">· انقر للعرض</span>
                        </div>
                      ) : (
                        <span className="text-xs text-[#8696a0] light:text-slate-500">
                          انقر لإضافة حالة مشفرة
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() => setIsAddStatusModalOpen(true)}
                    className="p-2 hover:bg-[#374248] light:hover:bg-slate-200 rounded-full text-[#00a884] transition-colors"
                    title="نشر حالة جديدة"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
              );
            })()}

            <div className="border-t border-[#222d34] light:border-slate-200 pt-3">
              <div className="flex items-center justify-between mb-2 px-2">
                <span className="text-xs font-semibold text-[#00a884] uppercase tracking-wider">
                  تحديثات جهات الاتصال
                </span>
                <button
                  type="button"
                  onClick={() => setActiveFeatureSheet('status-privacy')}
                  className="text-[11px] text-[#00a884] hover:underline font-medium"
                >
                  خصوصية الحالة
                </button>
              </div>

              <div className="space-y-1">
                {(() => {
                  const contactStories = stories.filter(
                    s =>
                      !isMySender(s.contactId) &&
                      !appPreferences.blockedContactIds.includes(s.contactId)
                  );
                  if (contactStories.length === 0) {
                    return (
                      <p className="text-xs text-[#8696a0] light:text-slate-500 text-center py-6">
                        لا توجد تحديثات حالة من جهات الاتصال بعد
                      </p>
                    );
                  }
                  return contactStories.map(story => {
                    const storyIndex = stories.findIndex(s => s.id === story.id);
                    const liveContact = contacts.find(c => c.id === story.contactId);
                    const displayName = liveContact?.name || story.contactName;
                    const displayAvatar = liveContact?.avatar || story.contactAvatar;
                    return (
                      <div
                        key={story.id}
                        onClick={() => setActiveStoryIndex(storyIndex)}
                        className="flex items-center justify-between p-2 rounded-xl hover:bg-[#202c33] light:hover:bg-slate-100 cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="relative">
                            <img
                              src={displayAvatar}
                              alt={displayName}
                              className={`w-12 h-12 rounded-full object-cover ring-2 ${
                                story.viewed ? 'ring-[#8696a0]/40' : 'ring-[#00a884]'
                              }`}
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <span className="text-sm font-medium text-[#e9edef] light:text-slate-900 block truncate">
                              {displayName}
                            </span>
                            <span className="text-xs text-[#8696a0] light:text-slate-500 tabular-nums">
                              {formatCallTime(story.timestamp)}
                            </span>
                          </div>
                        </div>

                        <span className="text-[10px] text-[#00a884] bg-[#00a884]/15 px-2 py-0.5 rounded-full font-medium">
                          {story.viewed ? 'تمت المشاهدة' : 'جديدة'}
                        </span>
                      </div>
                    );
                  });
                })()}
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
              {callHistory.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    clearCallHistory();
                    setActionToast('تم مسح سجل المكالمات');
                    setTimeout(() => setActionToast(null), 2800);
                  }}
                  className="text-[11px] text-rose-400 hover:underline font-medium"
                >
                  مسح السجل
                </button>
              )}
            </div>

            <div className="divide-y divide-[#222d34] light:divide-slate-200">
              {callHistory.length === 0 ? (
                <div className="py-12 px-4 text-center text-[#8696a0] light:text-slate-500 space-y-2">
                  <Phone className="w-9 h-9 mx-auto text-[#00a884]/70" />
                  <p className="text-sm font-semibold text-[#e9edef] light:text-slate-900">سجل المكالمات فارغ</p>
                  <p className="text-xs text-[#8696a0] light:text-slate-500">
                    ستظهر مكالماتك الصوتية والمرئية المشفرة هنا.
                  </p>
                </div>
              ) : (
                callHistory.map(call => {
                  const liveContact = contacts.find(c => c.id === call.contactId);
                  const displayName = liveContact?.name || call.contactName;
                  const displayAvatar = liveContact?.avatar || call.contactAvatar;
                  const isBlocked = appPreferences.blockedContactIds.includes(call.contactId);
                  return (
                    <div
                      key={call.id}
                      className="flex items-center justify-between py-3 px-2 hover:bg-[#202c33] light:hover:bg-slate-100 rounded-lg transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={displayAvatar}
                          alt={displayName}
                          className="w-10 h-10 rounded-full object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <span className="text-sm font-medium text-[#e9edef] light:text-slate-900 block truncate">
                            {displayName}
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

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => {
                            if (isBlocked) {
                              setActionToast('جهة الاتصال محظورة — قم بإلغاء الحظر أولاً لإجراء المكالمة');
                              setTimeout(() => setActionToast(null), 3000);
                              return;
                            }
                            if (liveContact) {
                              startCall(liveContact, call.type);
                            } else {
                              setActionToast('جهة الاتصال غير موجودة في قائمتك الحالية');
                              setTimeout(() => setActionToast(null), 2800);
                            }
                          }}
                          className={`p-2 rounded-full transition-colors ${
                            isBlocked
                              ? 'text-[#8696a0] opacity-60 hover:bg-[#2a3942]'
                              : 'text-[#00a884] hover:bg-[#2a3942] light:hover:bg-slate-100'
                          }`}
                          title={
                            isBlocked
                              ? 'جهة الاتصال محظورة'
                              : call.type === 'video'
                              ? 'إجراء مكالمة فيديو'
                              : 'إجراء مكالمة صوتية'
                          }
                        >
                          {call.type === 'video' ? (
                            <Video className="w-4 h-4" />
                          ) : (
                            <Phone className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* SETTINGS TAB */}
        {activeTab === 'settings' && (
          <SettingsPanel onOpenClearData={() => setIsClearDataModalOpen(true)} />
        )}
      </div>

      {/* Clear All Data & Factory Reset Confirmation Modal */}
      {isClearDataModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#222e35] light:bg-white rounded-2xl p-5 border border-[#374248] light:border-slate-200 shadow-2xl text-slate-100 light:text-slate-900 space-y-4">
            <div className="flex items-center gap-2.5 text-rose-500">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h3 className="text-base font-bold text-[#e9edef] light:text-slate-900">
                تصفير البيانات وتجهيز النسخة الأصلية
              </h3>
            </div>
            <p className="text-xs text-[#8696a0] light:text-slate-600 leading-relaxed">
              اختر مستوى التصفير المطلوب لتنظيف جميع المحادثات والجهات والمكالمات والحالات والمخزن المؤقت ومفاتيح الجلسة بشكل كامل:
            </p>
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={async () => {
                  setIsClearDataModalOpen(false);
                  await clearAllAppData({ factoryReset: true });
                }}
                className="w-full px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl transition-colors text-center"
              >
                تصفير تام وتجهيز النسخة الأصلية (من الصفر)
              </button>
              <button
                type="button"
                onClick={async () => {
                  setIsClearDataModalOpen(false);
                  await clearAllAppData({ factoryReset: false });
                }}
                className="w-full px-4 py-2.5 bg-[#182229] light:bg-slate-100 hover:bg-[#2a3942] light:hover:bg-slate-200 border border-[#374248] light:border-slate-300 text-[#e9edef] light:text-slate-800 text-xs font-semibold rounded-xl transition-colors text-center"
              >
                تصفير المحادثات والبيانات فقط (إبقاء الحساب)
              </button>
              <button
                type="button"
                onClick={() => setIsClearDataModalOpen(false)}
                className="w-full px-4 py-2 text-xs text-[#8696a0] light:text-slate-600 hover:text-[#d1d7db] light:hover:text-slate-900 transition-colors text-center"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Verified Contact Modal */}
      {isAddContactModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#222e35] light:bg-white rounded-2xl p-5 border border-[#374248] light:border-slate-200 shadow-2xl text-slate-100 light:text-slate-900">
            <h3 className="text-base font-bold text-[#e9edef] light:text-slate-900 mb-2 flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#00a884]" />
              بدء محادثة مع مستخدم مسجل
            </h3>
            <p className="text-[11px] text-[#8696a0] light:text-slate-500 leading-relaxed mb-4">
              يتحقق التطبيق من أن الرقم مسجل وموثّق في واتساب أكرم قبل فتح أي دردشة.
            </p>

            {!isCloudRegistered ? (
              <div className="space-y-4">
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 light:text-amber-800 leading-relaxed flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  <span>
                    لا يمكنك بدء أي محادثة قبل تسجيل الدخول بحسابك وتوثيق رقم هاتفك في التطبيق.
                  </span>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsAddContactModalOpen(false)}
                    className="px-4 py-2 text-xs text-[#8696a0] light:text-slate-600 hover:text-[#d1d7db] light:hover:text-slate-900 transition-colors"
                  >
                    إلغاء
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddContactModalOpen(false);
                      setIsAuthScreenOpen(true);
                    }}
                    className="px-4 py-2 bg-[#00a884] hover:bg-[#008f6f] text-white text-xs font-semibold rounded-lg transition-colors"
                  >
                    تسجيل وتوثيق الحساب الآن
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleCreateContact} className="space-y-3.5">
                {contactCheckError && (
                  <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/35 text-xs text-rose-200 light:text-rose-700 leading-relaxed">
                    {contactCheckError}
                  </div>
                )}

                <div>
                  <label className="text-xs text-[#8696a0] light:text-slate-600 block mb-1">الدولة / رمز الاتصال</label>
                  <div className="relative">
                    <select
                      value={newContactDial}
                      onChange={e => setNewContactDial(e.target.value)}
                      className="w-full appearance-none bg-[#111b21] light:bg-slate-50 border border-[#374248] light:border-slate-300 rounded-lg pr-3 pl-8 py-2 text-xs text-[#d1d7db] light:text-slate-900 focus:outline-none focus:border-[#00a884]"
                    >
                      {COUNTRIES.map(c => (
                        <option key={c.code} value={c.dial}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-[#8696a0] pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                <div>
                  <label className="text-xs text-[#8696a0] light:text-slate-600 block mb-1">رقم الهاتف المسجل</label>
                  <div className="flex items-center gap-2" dir="ltr">
                    <span className="px-2.5 py-2 rounded-lg bg-[#111b21] light:bg-slate-100 border border-[#374248] light:border-slate-300 text-xs font-mono text-[#00a884] shrink-0">
                      {newContactDial}
                    </span>
                    <input
                      type="tel"
                      required
                      placeholder="7XXXXXXXX"
                      value={newContactPhone}
                      onChange={e => {
                        setNewContactPhone(e.target.value);
                        if (contactCheckError) setContactCheckError(null);
                      }}
                      className="w-full bg-[#111b21] light:bg-slate-50 border border-[#374248] light:border-slate-300 rounded-lg px-3 py-2 text-sm font-mono text-[#d1d7db] light:text-slate-900 focus:outline-none focus:border-[#00a884]"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs text-[#8696a0] light:text-slate-600 block mb-1">
                    اسم مخصص (اختياري)
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    placeholder="اتركه فارغاً لجلب اسم المستخدم المسجل تلقائياً"
                    value={newContactName}
                    onChange={e => setNewContactName(e.target.value)}
                    className="w-full bg-[#111b21] light:bg-slate-50 border border-[#374248] light:border-slate-300 rounded-lg px-3 py-2 text-xs text-[#d1d7db] light:text-slate-900 focus:outline-none focus:border-[#00a884]"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddContactModalOpen(false);
                      setContactCheckError(null);
                    }}
                    className="px-4 py-2 text-xs text-[#8696a0] light:text-slate-600 hover:text-[#d1d7db] light:hover:text-slate-900 transition-colors"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={isCheckingContact}
                    className="px-4 py-2 bg-[#00a884] hover:bg-[#008f6f] disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors"
                  >
                    {isCheckingContact ? 'جاري التحقق من التسجيل...' : 'تحقق وبدء المحادثة'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

    </aside>
  );
};
