import React, { useEffect, useMemo, useState } from 'react';
import { useChat } from '../context/ChatContext';
import {
  X,
  Users,
  Megaphone,
  Radio,
  Laptop,
  Star,
  Eye,
  Calendar,
  Check,
  Send,
  Plus,
  Trash2,
  Smartphone,
  Shield,
  Clock,
  MapPin,
} from 'lucide-react';
import { AppEventItem, StatusPrivacyConfig } from '../types/chat';

export const OverflowMenuModals: React.FC = () => {
  const {
    activeFeatureSheet,
    setActiveFeatureSheet,
    contacts,
    messages,
    userProfile,
    setActiveContact,
    setActiveTab,
    createGroup,
    communities,
    createCommunity,
    sendCommunityAnnouncement,
    broadcastLists,
    createBroadcastList,
    sendBroadcastMessage,
    linkedDevices,
    linkNewDevice,
    unlinkDevice,
    starredMessageIds,
    toggleStarMessage,
    statusPrivacy,
    updateStatusPrivacy,
    events,
    createEvent,
    updateEventRsvp,
    deleteEvent,
    sendMessageToContact,
    appPreferences,
  } = useChat();

  // New Group state
  const [groupName, setGroupName] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [selectedGroupMembers, setSelectedGroupMembers] = useState<string[]>([]);

  // New Community state
  const [communityName, setCommunityName] = useState('');
  const [communityDesc, setCommunityDesc] = useState('');
  const [selectedCommGroups, setSelectedCommGroups] = useState<string[]>([]);
  const [announcementTargetId, setAnnouncementTargetId] = useState<string | null>(null);
  const [announcementText, setAnnouncementText] = useState('');
  const [communityNotice, setCommunityNotice] = useState<string | null>(null);

  // Broadcast List state
  const [broadcastName, setBroadcastName] = useState('');
  const [selectedRecipients, setSelectedRecipients] = useState<string[]>([]);
  const [activeBroadcastId, setActiveBroadcastId] = useState<string | null>(null);
  const [broadcastText, setBroadcastText] = useState('');
  const [broadcastNotice, setBroadcastNotice] = useState<string | null>(null);

  // Linked Devices state
  const [linkCode, setLinkCode] = useState<string | null>(null);
  const [newDeviceName, setNewDeviceName] = useState('');

  // Status Privacy state
  const [draftPrivacy, setDraftPrivacy] = useState<StatusPrivacyConfig>(statusPrivacy);
  const [privacySavedNotice, setPrivacySavedNotice] = useState(false);

  useEffect(() => {
    if (activeFeatureSheet === 'status-privacy') {
      setDraftPrivacy(statusPrivacy);
      setPrivacySavedNotice(false);
    }
  }, [activeFeatureSheet, statusPrivacy]);

  // Events state
  const [eventTitle, setEventTitle] = useState('');
  const [eventDateTime, setEventDateTime] = useState('');
  const [eventLocation, setEventLocation] = useState('');
  const [eventDesc, setEventDesc] = useState('');
  const [eventChatId, setEventChatId] = useState('');
  const [eventNotice, setEventNotice] = useState<string | null>(null);

  const directContacts = useMemo(
    () =>
      contacts.filter(
        c =>
          !c.isGroup &&
          !c.id.startsWith('group_') &&
          !appPreferences.blockedContactIds.includes(c.id)
      ),
    [contacts, appPreferences.blockedContactIds]
  );

  const groupContacts = useMemo(
    () => contacts.filter(c => c.isGroup || c.id.startsWith('group_')),
    [contacts]
  );

  const starredEntries = useMemo(() => {
    const entries: Array<{
      contactId: string;
      contactName: string;
      contactAvatar: string;
      msgId: string;
      senderName: string;
      content: string;
      timestamp: number;
    }> = [];

    for (const [cid, list] of Object.entries(messages)) {
      const contact = contacts.find(c => c.id === cid);
      if (!contact) continue;
      for (const m of list) {
        if (!m.isDeleted && starredMessageIds.includes(m.id)) {
          const isMine =
            m.senderId === userProfile.id ||
            Boolean(userProfile.uid && m.senderId === userProfile.uid);
          entries.push({
            contactId: cid,
            contactName: contact.name,
            contactAvatar: contact.avatar,
            msgId: m.id,
            senderName: isMine ? 'أنت' : contact.name,
            content: m.content,
            timestamp: m.timestamp,
          });
        }
      }
    }
    return entries.sort((a, b) => b.timestamp - a.timestamp);
  }, [messages, contacts, starredMessageIds, userProfile.id, userProfile.uid]);

  if (!activeFeatureSheet) return null;

  const closeModal = () => {
    setActiveFeatureSheet(null);
    setCommunityNotice(null);
    setBroadcastNotice(null);
    setPrivacySavedNotice(false);
    setEventNotice(null);
  };

  const toggleId = (list: string[], id: string, setter: (next: string[]) => void) => {
    setter(list.includes(id) ? list.filter(item => item !== id) : [...list, id]);
  };

  const formatTime = (ts: number) => {
    try {
      return new Date(ts).toLocaleString('ar-EG', {
        month: 'numeric',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 select-none"
      onClick={closeModal}
    >
      <div
        onClick={e => e.stopPropagation()}
        className="settings-theme-scope w-full max-w-md bg-[#202c33] rounded-2xl border border-[#313d45] shadow-2xl text-[#e9edef] max-h-[88dvh] flex flex-col overflow-hidden"
      >
        {/* Modal Header */}
        <div className="px-5 py-4 flex items-center justify-between border-b border-[#2a3942] bg-[#182229]">
          <div className="flex items-center gap-2.5">
            {activeFeatureSheet === 'new-group' && <Users className="w-5 h-5 text-[#00a884]" />}
            {activeFeatureSheet === 'new-community' && <Megaphone className="w-5 h-5 text-[#00a884]" />}
            {activeFeatureSheet === 'broadcast-lists' && <Radio className="w-5 h-5 text-[#00a884]" />}
            {activeFeatureSheet === 'linked-devices' && <Laptop className="w-5 h-5 text-[#00a884]" />}
            {activeFeatureSheet === 'starred-messages' && <Star className="w-5 h-5 text-amber-400" />}
            {activeFeatureSheet === 'status-privacy' && <Eye className="w-5 h-5 text-[#00a884]" />}
            {activeFeatureSheet === 'events' && <Calendar className="w-5 h-5 text-[#00a884]" />}
            <h2 className="text-base font-bold text-[#e9edef]">
              {activeFeatureSheet === 'new-group' && 'مجموعة جديدة'}
              {activeFeatureSheet === 'new-community' && 'مجتمع جديد'}
              {activeFeatureSheet === 'broadcast-lists' && 'قوائم الرسائل الجماعية'}
              {activeFeatureSheet === 'linked-devices' && 'الأجهزة المرتبطة'}
              {activeFeatureSheet === 'starred-messages' && 'الرسائل المميزة بنجمة'}
              {activeFeatureSheet === 'status-privacy' && 'خصوصية الحالة'}
              {activeFeatureSheet === 'events' && 'المناسبات'}
            </h2>
          </div>

          <button
            type="button"
            onClick={closeModal}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full text-[#8696a0] hover:text-[#e9edef] hover:bg-[#2a3942] transition-colors"
            title="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {/* 1. NEW GROUP */}
          {activeFeatureSheet === 'new-group' && (
            <form
              onSubmit={e => {
                e.preventDefault();
                if (!groupName.trim()) return;
                createGroup(groupName, selectedGroupMembers, groupDesc);
                setGroupName('');
                setGroupDesc('');
                setSelectedGroupMembers([]);
                setActiveTab('chats');
                closeModal();
              }}
              className="space-y-4"
            >
              <div>
                <label className="text-xs text-[#8696a0] block mb-1.5">اسم المجموعة</label>
                <input
                  type="text"
                  required
                  maxLength={50}
                  value={groupName}
                  onChange={e => setGroupName(e.target.value)}
                  placeholder="مثال: فريق العمل أو العائلة"
                  className="w-full bg-[#111b21] border border-[#2a3942] rounded-xl px-3.5 py-2.5 text-sm text-[#e9edef] focus:outline-none focus:border-[#00a884]"
                />
              </div>

              <div>
                <label className="text-xs text-[#8696a0] block mb-1.5">وصف المجموعة (اختياري)</label>
                <input
                  type="text"
                  maxLength={100}
                  value={groupDesc}
                  onChange={e => setGroupDesc(e.target.value)}
                  placeholder="موضوع المجموعة وقوانينها"
                  className="w-full bg-[#111b21] border border-[#2a3942] rounded-xl px-3.5 py-2.5 text-xs text-[#e9edef] focus:outline-none focus:border-[#00a884]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-[#8696a0]">إضافة مشاركين ({selectedGroupMembers.length})</span>
                </div>
                {directContacts.length === 0 ? (
                  <p className="text-xs text-[#8696a0] p-3 rounded-xl bg-[#111b21] border border-[#2a3942]">
                    لا توجد جهات اتصال مضافة حالياً. يمكنك إنشاء المجموعة الآن وإرسال الرسائل المشفرة داخلها.
                  </p>
                ) : (
                  <div className="max-h-44 overflow-y-auto divide-y divide-[#2a3942] rounded-xl border border-[#2a3942] bg-[#111b21]">
                    {directContacts.map(c => {
                      const checked = selectedGroupMembers.includes(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => toggleId(selectedGroupMembers, c.id, setSelectedGroupMembers)}
                          className="w-full flex items-center justify-between px-3 py-2.5 hover:bg-[#182229] transition-colors text-right min-h-[44px]"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <img src={c.avatar} alt={c.name} className="w-8 h-8 rounded-full object-cover" />
                            <div className="min-w-0">
                              <span className="text-xs font-medium text-[#e9edef] block truncate">{c.name}</span>
                              <span className="text-[11px] text-[#8696a0] font-mono" dir="ltr">
                                {c.phone}
                              </span>
                            </div>
                          </div>
                          <span
                            className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                              checked
                                ? 'bg-[#00a884] border-[#00a884] text-white'
                                : 'border-[#374248]'
                            }`}
                          >
                            {checked && <Check className="w-3.5 h-3.5" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <button
                type="submit"
                className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#00a884] hover:bg-[#008f6f] text-white text-sm font-semibold transition-colors"
              >
                إنشاء المجموعة وفتح المحادثة
              </button>
            </form>
          )}

          {/* 2. NEW COMMUNITY */}
          {activeFeatureSheet === 'new-community' && (
            <div className="space-y-4">
              {communityNotice && (
                <div className="p-2.5 rounded-xl bg-[#00a884]/15 border border-[#00a884]/35 text-xs text-[#00a884] text-center">
                  {communityNotice}
                </div>
              )}

              <form
                onSubmit={e => {
                  e.preventDefault();
                  if (!communityName.trim()) return;
                  createCommunity(communityName, communityDesc, selectedCommGroups);
                  setCommunityName('');
                  setCommunityDesc('');
                  setSelectedCommGroups([]);
                  setCommunityNotice('تم إنشاء المجتمع وربط المجموعات بنجاح.');
                }}
                className="space-y-3"
              >
                <div>
                  <label className="text-xs text-[#8696a0] block mb-1.5">اسم المجتمع</label>
                  <input
                    type="text"
                    required
                    value={communityName}
                    onChange={e => setCommunityName(e.target.value)}
                    placeholder="مثال: مجتمع المطورين أو الحي"
                    className="w-full bg-[#111b21] border border-[#2a3942] rounded-xl px-3.5 py-2.5 text-sm text-[#e9edef] focus:outline-none focus:border-[#00a884]"
                  />
                </div>
                <div>
                  <label className="text-xs text-[#8696a0] block mb-1.5">وصف المجتمع</label>
                  <textarea
                    rows={2}
                    value={communityDesc}
                    onChange={e => setCommunityDesc(e.target.value)}
                    placeholder="أضف وصفاً يساعد الأعضاء على معرفة هدف المجتمع"
                    className="w-full bg-[#111b21] border border-[#2a3942] rounded-xl px-3.5 py-2 text-xs text-[#e9edef] focus:outline-none focus:border-[#00a884] resize-none"
                  />
                </div>

                {groupContacts.length > 0 && (
                  <div>
                    <span className="text-xs text-[#8696a0] block mb-1.5">
                      ربط مجموعات حالية ({selectedCommGroups.length})
                    </span>
                    <div className="max-h-32 overflow-y-auto divide-y divide-[#2a3942] rounded-xl border border-[#2a3942] bg-[#111b21]">
                      {groupContacts.map(g => {
                        const checked = selectedCommGroups.includes(g.id);
                        return (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => toggleId(selectedCommGroups, g.id, setSelectedCommGroups)}
                            className="w-full flex items-center justify-between px-3 py-2 text-right hover:bg-[#182229] min-h-[42px]"
                          >
                            <span className="text-xs text-[#e9edef] truncate">{g.name}</span>
                            <span
                              className={`w-5 h-5 rounded-md border flex items-center justify-center ${
                                checked ? 'bg-[#00a884] border-[#00a884] text-white' : 'border-[#374248]'
                              }`}
                            >
                              {checked && <Check className="w-3.5 h-3.5" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#00a884] hover:bg-[#008f6f] text-white text-sm font-semibold transition-colors"
                >
                  إنشاء المجتمع
                </button>
              </form>

              {communities.length > 0 && (
                <div className="pt-3 border-t border-[#2a3942] space-y-2.5">
                  <span className="text-xs font-semibold text-[#00a884] block">المجتمعات الحالية</span>
                  {communities.map(comm => (
                    <div key={comm.id} className="p-3 rounded-xl bg-[#111b21] border border-[#2a3942] space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-[#e9edef]">{comm.name}</span>
                        <span className="text-[11px] text-[#8696a0] tabular-nums">
                          {comm.groupIds.length} مجموعات
                        </span>
                      </div>
                      <p className="text-xs text-[#8696a0]">{comm.description}</p>
                      {comm.groupIds.length > 0 && (
                        <>
                          {announcementTargetId === comm.id ? (
                            <div className="flex items-center gap-2 pt-1">
                              <input
                                type="text"
                                value={announcementText}
                                onChange={e => setAnnouncementText(e.target.value)}
                                placeholder="اكتب إعلاناً لجميع مجموعات المجتمع..."
                                className="flex-1 bg-[#182229] border border-[#2a3942] rounded-lg px-2.5 py-1.5 text-xs text-[#e9edef] focus:outline-none focus:border-[#00a884]"
                              />
                              <button
                                type="button"
                                onClick={async () => {
                                  const count = await sendCommunityAnnouncement(comm.id, announcementText);
                                  setAnnouncementText('');
                                  setAnnouncementTargetId(null);
                                  setCommunityNotice(`تم إرسال الإعلان إلى ${count} مجموعة.`);
                                }}
                                className="px-3 py-1.5 rounded-lg bg-[#00a884] text-white text-xs font-semibold"
                              >
                                إرسال
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setAnnouncementTargetId(comm.id)}
                              className="text-xs text-[#00a884] hover:underline flex items-center gap-1"
                            >
                              <Megaphone className="w-3.5 h-3.5" />
                              إرسال إعلان للمجتمع
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 3. BROADCAST LISTS */}
          {activeFeatureSheet === 'broadcast-lists' && (
            <div className="space-y-4">
              {broadcastNotice && (
                <div className="p-2.5 rounded-xl bg-[#00a884]/15 border border-[#00a884]/35 text-xs text-[#00a884] text-center">
                  {broadcastNotice}
                </div>
              )}

              <form
                onSubmit={e => {
                  e.preventDefault();
                  if (selectedRecipients.length === 0) {
                    setBroadcastNotice('اختر جهة اتصال واحدة على الأقل لإنشاء القائمة.');
                    return;
                  }
                  const created = createBroadcastList(broadcastName, selectedRecipients);
                  setBroadcastName('');
                  setSelectedRecipients([]);
                  setActiveBroadcastId(created.id);
                  setBroadcastNotice('تم إنشاء قائمة الرسائل الجماعية بنجاح.');
                }}
                className="space-y-3"
              >
                <div>
                  <label className="text-xs text-[#8696a0] block mb-1.5">اسم القائمة الجماعية</label>
                  <input
                    type="text"
                    value={broadcastName}
                    onChange={e => setBroadcastName(e.target.value)}
                    placeholder="مثال: العملاء أو الأصدقاء"
                    className="w-full bg-[#111b21] border border-[#2a3942] rounded-xl px-3.5 py-2.5 text-sm text-[#e9edef] focus:outline-none focus:border-[#00a884]"
                  />
                </div>

                <div>
                  <span className="text-xs text-[#8696a0] block mb-1.5">
                    اختيار المستلمين ({selectedRecipients.length})
                  </span>
                  {directContacts.length === 0 ? (
                    <p className="text-xs text-[#8696a0] p-3 rounded-xl bg-[#111b21] border border-[#2a3942]">
                      أضف جهات اتصال مسجلة أولاً لإرسال رسائل جماعية لهم.
                    </p>
                  ) : (
                    <div className="max-h-36 overflow-y-auto divide-y divide-[#2a3942] rounded-xl border border-[#2a3942] bg-[#111b21]">
                      {directContacts.map(c => {
                        const checked = selectedRecipients.includes(c.id);
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => toggleId(selectedRecipients, c.id, setSelectedRecipients)}
                            className="w-full flex items-center justify-between px-3 py-2 text-right hover:bg-[#182229] min-h-[42px]"
                          >
                            <span className="text-xs text-[#e9edef] truncate">{c.name}</span>
                            <span
                              className={`w-5 h-5 rounded-md border flex items-center justify-center ${
                                checked ? 'bg-[#00a884] border-[#00a884] text-white' : 'border-[#374248]'
                              }`}
                            >
                              {checked && <Check className="w-3.5 h-3.5" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#00a884] hover:bg-[#008f6f] text-white text-sm font-semibold transition-colors"
                >
                  حفظ قائمة الرسائل الجماعية
                </button>
              </form>

              {broadcastLists.length > 0 && (
                <div className="pt-3 border-t border-[#2a3942] space-y-2.5">
                  <span className="text-xs font-semibold text-[#00a884] block">القوائم المحفوظة</span>
                  {broadcastLists.map(list => (
                    <div key={list.id} className="p-3 rounded-xl bg-[#111b21] border border-[#2a3942] space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-[#e9edef]">{list.name}</span>
                        <span className="text-[11px] text-[#8696a0] tabular-nums">
                          {list.recipientIds.length} مستلم
                        </span>
                      </div>
                      {activeBroadcastId === list.id ? (
                        <div className="flex items-center gap-2 pt-1">
                          <input
                            type="text"
                            value={broadcastText}
                            onChange={e => setBroadcastText(e.target.value)}
                            placeholder="اكتب الرسالة الجماعية..."
                            className="flex-1 bg-[#182229] border border-[#2a3942] rounded-lg px-2.5 py-2 text-xs text-[#e9edef] focus:outline-none focus:border-[#00a884]"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              const count = await sendBroadcastMessage(list.id, broadcastText);
                              setBroadcastText('');
                              setBroadcastNotice(`تم إرسال الرسالة المشفرة إلى ${count} مستلم.`);
                            }}
                            className="p-2 rounded-lg bg-[#00a884] text-white"
                            title="إرسال الآن"
                          >
                            <Send className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setActiveBroadcastId(list.id)}
                          className="text-xs text-[#00a884] hover:underline flex items-center gap-1"
                        >
                          <Send className="w-3.5 h-3.5" />
                          إرسال رسالة لهذه القائمة
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 4. LINKED DEVICES */}
          {activeFeatureSheet === 'linked-devices' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#111b21] border border-[#2a3942] text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-[#00a884]/15 text-[#00a884] flex items-center justify-center mx-auto">
                  <Laptop className="w-6 h-6" />
                </div>
                <p className="text-xs text-[#aebac1] leading-relaxed">
                  استخدم واتساب أكرم على المتصفح أو الأجهزة الإضافية مع مزامنة التشفير التام بين الطرفين.
                </p>

                {linkCode ? (
                  <div className="p-3 rounded-xl bg-[#182229] border border-[#00a884]/40 space-y-2">
                    <span className="text-[11px] text-[#8696a0] block">رمز ربط الجهاز المؤقت:</span>
                    <div className="text-xl font-mono font-bold tracking-[0.25em] text-[#00a884] tabular-nums" dir="ltr">
                      {linkCode}
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={newDeviceName}
                        onChange={e => setNewDeviceName(e.target.value)}
                        placeholder="اسم الجهاز (مثال: Chrome Desktop)"
                        className="flex-1 bg-[#111b21] border border-[#2a3942] rounded-lg px-2.5 py-1.5 text-xs text-[#e9edef] focus:outline-none focus:border-[#00a884]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          linkNewDevice(newDeviceName || 'متصفح مرتبط', 'Web Companion');
                          setNewDeviceName('');
                          setLinkCode(null);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#00a884] text-white text-xs font-semibold"
                      >
                        تأكيد
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      const code = Math.floor(10000000 + Math.random() * 90000000)
                        .toString()
                        .replace(/(\d{4})(\d{4})/, '$1-$2');
                      setLinkCode(code);
                    }}
                    className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#00a884] hover:bg-[#008f6f] text-white text-sm font-semibold transition-colors"
                  >
                    ربط جهاز جديد
                  </button>
                )}
              </div>

              <div className="space-y-2">
                <span className="text-xs font-semibold text-[#8696a0] block">
                  الأجهزة النشطة ({linkedDevices.length})
                </span>
                <div className="divide-y divide-[#2a3942] rounded-xl border border-[#2a3942] bg-[#111b21]">
                  {linkedDevices.map(dev => (
                    <div key={dev.id} className="flex items-center justify-between px-3.5 py-3 gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <Smartphone className="w-5 h-5 text-[#00a884] shrink-0" />
                        <div className="min-w-0">
                          <span className="text-xs font-semibold text-[#e9edef] block truncate">
                            {dev.name}
                          </span>
                          <span className="text-[11px] text-[#8696a0] block">
                            {dev.platform} · {formatTime(dev.lastActiveAt)}
                          </span>
                        </div>
                      </div>
                      {!dev.isCurrent && (
                        <button
                          type="button"
                          onClick={() => unlinkDevice(dev.id)}
                          className="text-xs text-rose-400 hover:text-rose-300 px-2.5 py-1.5 rounded-lg hover:bg-rose-500/10"
                        >
                          تسجيل خروج
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 5. STARRED MESSAGES */}
          {activeFeatureSheet === 'starred-messages' && (
            <div className="space-y-3">
              {starredEntries.length === 0 ? (
                <div className="py-10 text-center space-y-2.5 text-[#8696a0]">
                  <Star className="w-10 h-10 mx-auto text-amber-400/60" />
                  <p className="text-sm font-semibold text-[#e9edef]">لا توجد رسائل مميزة بنجمة</p>
                  <p className="text-xs leading-relaxed">
                    اضغط على أيقونة النجمة بجانب أي رسالة داخل المحادثات لحفظها والوصول إليها سريعاً من هنا.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {starredEntries.map(item => (
                    <div
                      key={item.msgId}
                      className="p-3 rounded-xl bg-[#111b21] border border-[#2a3942] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <img
                            src={item.contactAvatar}
                            alt={item.contactName}
                            className="w-7 h-7 rounded-full object-cover"
                          />
                          <div className="min-w-0">
                            <span className="text-xs font-semibold text-[#e9edef] truncate block">
                              {item.senderName} ← {item.contactName}
                            </span>
                            <span className="text-[10px] text-[#8696a0] tabular-nums">
                              {formatTime(item.timestamp)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              const target = contacts.find(c => c.id === item.contactId);
                              if (target) {
                                setActiveContact(target);
                                setActiveTab('chats');
                                closeModal();
                              }
                            }}
                            className="text-[11px] text-[#00a884] hover:underline px-2 py-1"
                          >
                            فتح
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleStarMessage(item.msgId)}
                            className="p-1.5 text-amber-400 hover:bg-[#182229] rounded-lg"
                            title="إزالة النجمة"
                          >
                            <Star className="w-3.5 h-3.5 fill-amber-400" />
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-[#d1d7db] leading-relaxed break-words">
                        {item.content}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 6. STATUS PRIVACY */}
          {activeFeatureSheet === 'status-privacy' && (
            <div className="space-y-4">
              {privacySavedNotice && (
                <div className="p-2.5 rounded-xl bg-[#00a884]/15 border border-[#00a884]/35 text-xs text-[#00a884] text-center">
                  تم حفظ إعدادات خصوصية الحالة.
                </div>
              )}

              <p className="text-xs text-[#8696a0] leading-relaxed">
                من يمكنه رؤية تحديثات حالتي الجديدة؟
              </p>

              <div className="space-y-2">
                {[
                  { id: 'contacts', label: 'جهات اتصالي', sub: 'المشاركة مع جميع جهات الاتصال المسجلة' },
                  { id: 'except', label: 'جهات اتصالي باستثناء...', sub: 'إخفاء الحالة عن أشخاص محددين' },
                  { id: 'only', label: 'المشاركة فقط مع...', sub: 'إظهار الحالة لأشخاص مختارين فقط' },
                ].map(option => {
                  const selected = draftPrivacy.mode === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() =>
                        setDraftPrivacy(prev => ({
                          ...prev,
                          mode: option.id as StatusPrivacyConfig['mode'],
                        }))
                      }
                      className={`w-full flex items-center justify-between p-3 rounded-xl border text-right transition-colors ${
                        selected
                          ? 'bg-[#00a884]/10 border-[#00a884] text-[#e9edef]'
                          : 'bg-[#111b21] border-[#2a3942] text-[#d1d7db]'
                      }`}
                    >
                      <div>
                        <span className="text-xs font-semibold block">{option.label}</span>
                        <span className="text-[11px] text-[#8696a0]">{option.sub}</span>
                      </div>
                      <span
                        className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                          selected ? 'border-[#00a884]' : 'border-[#8696a0]'
                        }`}
                      >
                        {selected && <span className="w-2 h-2 rounded-full bg-[#00a884]" />}
                      </span>
                    </button>
                  );
                })}
              </div>

              {(draftPrivacy.mode === 'except' || draftPrivacy.mode === 'only') &&
                directContacts.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-xs text-[#8696a0] block">
                      {draftPrivacy.mode === 'except'
                        ? 'اختر المستبعدين من مشاهدة الحالة:'
                        : 'اختر المسموح لهم بمشاهدة الحالة:'}
                    </span>
                    <div className="max-h-36 overflow-y-auto divide-y divide-[#2a3942] rounded-xl border border-[#2a3942] bg-[#111b21]">
                      {directContacts.map(c => {
                        const targetList =
                          draftPrivacy.mode === 'except'
                            ? draftPrivacy.excludedIds
                            : draftPrivacy.includedIds;
                        const checked = targetList.includes(c.id);
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              setDraftPrivacy(prev => {
                                const key = prev.mode === 'except' ? 'excludedIds' : 'includedIds';
                                const curr = prev[key];
                                const next = curr.includes(c.id)
                                  ? curr.filter(id => id !== c.id)
                                  : [...curr, c.id];
                                return { ...prev, [key]: next };
                              });
                            }}
                            className="w-full flex items-center justify-between px-3 py-2 text-right hover:bg-[#182229] min-h-[42px]"
                          >
                            <span className="text-xs text-[#e9edef]">{c.name}</span>
                            <span
                              className={`w-5 h-5 rounded-md border flex items-center justify-center ${
                                checked ? 'bg-[#00a884] border-[#00a884] text-white' : 'border-[#374248]'
                              }`}
                            >
                              {checked && <Check className="w-3.5 h-3.5" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

              <div className="flex items-center gap-2 text-[11px] text-[#8696a0]">
                <Shield className="w-3.5 h-3.5 text-[#00a884] shrink-0" />
                <span>تُطبق تغييرات الخصوصية على حالاتك القادمة.</span>
              </div>

              <button
                type="button"
                onClick={() => {
                  updateStatusPrivacy(draftPrivacy);
                  setPrivacySavedNotice(true);
                }}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#00a884] hover:bg-[#008f6f] text-white text-sm font-semibold transition-colors"
              >
                حفظ إعدادات الخصوصية
              </button>
            </div>
          )}

          {/* 7. EVENTS */}
          {activeFeatureSheet === 'events' && (
            <div className="space-y-4">
              {eventNotice && (
                <div className="p-2.5 rounded-xl bg-[#00a884]/15 border border-[#00a884]/35 text-xs text-[#00a884] text-center">
                  {eventNotice}
                </div>
              )}

              <form
                onSubmit={async e => {
                  e.preventDefault();
                  if (!eventTitle.trim()) return;
                  const created = createEvent({
                    title: eventTitle.trim(),
                    dateTime: eventDateTime.trim() || 'اليوم · 8:00 م',
                    location: eventLocation.trim() || 'عبر واتساب أكرم',
                    description: eventDesc.trim(),
                    chatId: eventChatId || undefined,
                  });
                  if (eventChatId) {
                    const target = contacts.find(c => c.id === eventChatId);
                    if (target) {
                      await sendMessageToContact(
                        target,
                        `📅 دعوة مناسبة: ${created.title}\n🕒 الموعد: ${created.dateTime}\n📍 المكان: ${created.location}`
                      );
                    }
                  }
                  setEventTitle('');
                  setEventDateTime('');
                  setEventLocation('');
                  setEventDesc('');
                  setEventChatId('');
                  setEventNotice('تمت إضافة المناسبة بنجاح.');
                }}
                className="space-y-3"
              >
                <div>
                  <label className="text-xs text-[#8696a0] block mb-1">اسم المناسبة</label>
                  <input
                    type="text"
                    required
                    value={eventTitle}
                    onChange={e => setEventTitle(e.target.value)}
                    placeholder="مثال: اجتماع الفريق أو دعوة عائلية"
                    className="w-full bg-[#111b21] border border-[#2a3942] rounded-xl px-3.5 py-2.5 text-sm text-[#e9edef] focus:outline-none focus:border-[#00a884]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-xs text-[#8696a0] block mb-1">التاريخ والوقت</label>
                    <input
                      type="text"
                      value={eventDateTime}
                      onChange={e => setEventDateTime(e.target.value)}
                      placeholder="الجمعة · 8:00 م"
                      className="w-full bg-[#111b21] border border-[#2a3942] rounded-xl px-3 py-2 text-xs text-[#e9edef] focus:outline-none focus:border-[#00a884]"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-[#8696a0] block mb-1">المكان أو الرابط</label>
                    <input
                      type="text"
                      value={eventLocation}
                      onChange={e => setEventLocation(e.target.value)}
                      placeholder="مكالمة فيديو / العنوان"
                      className="w-full bg-[#111b21] border border-[#2a3942] rounded-xl px-3 py-2 text-xs text-[#e9edef] focus:outline-none focus:border-[#00a884]"
                    />
                  </div>
                </div>
                {contacts.length > 0 && (
                  <div>
                    <label className="text-xs text-[#8696a0] block mb-1">
                      مشاركة الدعوة في محادثة (اختياري)
                    </label>
                    <select
                      value={eventChatId}
                      onChange={e => setEventChatId(e.target.value)}
                      className="w-full bg-[#111b21] border border-[#2a3942] rounded-xl px-3 py-2 text-xs text-[#e9edef] focus:outline-none focus:border-[#00a884]"
                    >
                      <option value="">حفظ في قائمة المناسبات فقط</option>
                      {contacts
                        .filter(c => !appPreferences.blockedContactIds.includes(c.id))
                        .map(c => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#00a884] hover:bg-[#008f6f] text-white text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>إنشاء المناسبة</span>
                </button>
              </form>

              {events.length > 0 && (
                <div className="pt-3 border-t border-[#2a3942] space-y-2.5">
                  <span className="text-xs font-semibold text-[#00a884] block">المناسبات القادمة</span>
                  {events.map(ev => (
                    <div key={ev.id} className="p-3 rounded-xl bg-[#111b21] border border-[#2a3942] space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-bold text-[#e9edef]">{ev.title}</span>
                        <button
                          type="button"
                          onClick={() => deleteEvent(ev.id)}
                          className="text-[#8696a0] hover:text-rose-400 p-1"
                          title="حذف المناسبة"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#8696a0]">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3 text-[#00a884]" />
                          {ev.dateTime}
                        </span>
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-[#00a884]" />
                          {ev.location}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 pt-1">
                        {(
                          [
                            { id: 'going', label: 'سأحضر' },
                            { id: 'maybe', label: 'ربما' },
                            { id: 'declined', label: 'اعتذار' },
                          ] as Array<{ id: AppEventItem['rsvp']; label: string }>
                        ).map(opt => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateEventRsvp(ev.id, opt.id)}
                            className={`flex-1 py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
                              ev.rsvp === opt.id
                                ? 'bg-[#00a884] text-white'
                                : 'bg-[#182229] text-[#8696a0] hover:text-[#e9edef]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
