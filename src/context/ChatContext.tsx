import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import {
  UserProfile,
  ChatMessage,
  ChatContact,
  CallRecord,
  StatusStory,
  CallSession,
  CallType,
  MessageType,
} from '../types/chat';
import { cryptoService } from '../services/cryptoService';
import { audioService } from '../services/audioService';

// Safe localStorage wrapper that never throws in sandboxed iframes or private browsing
const safeStorage = {
  getItem: (key: string): string | null => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(key);
      }
    } catch {
      // Storage access blocked
    }
    return null;
  },
  setItem: (key: string, value: string): void => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, value);
      }
    } catch {
      // Storage access blocked
    }
  },
};

// Resilient inline SVG avatars that never fail or require external network access
const createSvgAvatar = (initials: string, bg: string) => {
  return `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><rect width="100%" height="100%" rx="50" fill="${encodeURIComponent(
    bg
  )}"/><text x="50%" y="54%" font-family="system-ui, -apple-system, sans-serif" font-size="36" font-weight="bold" fill="white" text-anchor="middle" dominant-baseline="middle">${encodeURIComponent(
    initials
  )}</text></svg>`;
};

interface ChatContextType {
  userProfile: UserProfile;
  contacts: ChatContact[];
  activeContact: ChatContact | null;
  setActiveContact: (contact: ChatContact | null) => void;
  messages: Record<string, ChatMessage[]>;
  sendMessage: (
    content: string,
    type?: MessageType,
    mediaUrl?: string,
    audioDuration?: number
  ) => Promise<void>;
  callHistory: CallRecord[];
  activeTab: 'chats' | 'status' | 'calls' | 'settings';
  setActiveTab: (tab: 'chats' | 'status' | 'calls' | 'settings') => void;
  stories: StatusStory[];
  callSession: CallSession | null;
  startCall: (contact: ChatContact, type: CallType) => void;
  triggerIncomingCallDemo: (contact: ChatContact, type: CallType) => void;
  answerCall: () => void;
  endCall: () => void;
  toggleMute: () => void;
  toggleVideo: () => void;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  isSafetyModalOpen: boolean;
  setIsSafetyModalOpen: (open: boolean) => void;
  selectedContactForSafety: ChatContact | null;
  openSafetyModal: (contact?: ChatContact) => void;
  addContact: (name: string, phone: string, about?: string) => void;
  markStoryViewed: (storyId: string) => void;
  addStatusStory: (
    text: string,
    bgColor?: string,
    imgUrl?: string,
    videoUrl?: string,
    mediaType?: 'text' | 'image' | 'video',
    videoDuration?: number
  ) => void;
  activeStoryIndex: number | null;
  setActiveStoryIndex: (idx: number | null) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  replyToStory: (contactId: string, storyText: string, replyMessage: string) => Promise<void>;
  deleteStatusStory: (storyId: string) => void;
  isAddStatusModalOpen: boolean;
  setIsAddStatusModalOpen: (open: boolean) => void;
  deleteChat: (contactId: string) => void;
  deleteMessage: (contactId: string, messageId: string, mode?: 'me' | 'everyone') => void;
}

const ChatContext = createContext<ChatContextType | undefined>(undefined);

const initialUserProfile: UserProfile = {
  id: 'user_akram',
  name: 'أكرم حسن',
  phone: '+966 50 123 4567',
  avatar: createSvgAvatar('أكرم', '#00a884'),
  about: 'متوفر | مبرمج ومتحمس لتقنيات التشفير وحماية البيانات 🔒',
  status: 'online',
  safetyNumber: '39481 02938 48192 84920 18293 84729 45920 18239 88301 92845 10293 84719',
};

const initialContacts: ChatContact[] = [
  {
    id: 'contact_sarah',
    name: 'د. سارة المحمدي',
    phone: '+966 55 987 6543',
    avatar: createSvgAvatar('سارة', '#0284c7'),
    about: 'باحثة في هندسة أمن المعلومات والتشفير الرياضي 🛡️',
    unreadCount: 2,
    isOnline: true,
    lastSeen: 'متصل الآن',
    safetyNumber: '48192 84920 18293 84729 45920 18239 88301 92845 10293 84719 39481 02938',
    publicKeyFingerprint: 'ecdsa-p256:sha256:7f4a9b2c8e1d3f0a',
  },
  {
    id: 'contact_tariq',
    name: 'طارق المنصوري',
    phone: '+966 54 222 3344',
    avatar: createSvgAvatar('طارق', '#6366f1'),
    about: 'مطور واجهات ومحب للبرمجيات مفتوحة المصدر ⚡',
    unreadCount: 0,
    isOnline: false,
    lastSeen: 'آخر ظهور اليوم 11:42 ص',
    safetyNumber: '19284 81923 72918 28401 93821 02938 49281 92837 48192 84920 18293 84729',
    publicKeyFingerprint: 'ecdsa-p256:sha256:3a1b8c9d0e2f4a6b',
  },
  {
    id: 'contact_security_group',
    name: 'فريق التشفير والأمن السيبراني 🔒',
    phone: 'مجموعة مشتركة (6 أعضاء)',
    avatar: createSvgAvatar('أمان', '#10b981'),
    about: 'نقاشات معايير الأمان والتشفير الطرفي في واتساب أكرم',
    unreadCount: 1,
    isOnline: true,
    lastSeen: 'سارة، طارق، عبد الله و3 آخرين',
    safetyNumber: '88301 92845 10293 84719 39481 02938 48192 84920 18293 84729 45920 18239',
    publicKeyFingerprint: 'ecdsa-p256:sha256:9c8b7a6d5e4f3a2b',
  },
  {
    id: 'contact_abdullah',
    name: 'م. عبد الله الشمري',
    phone: '+966 56 777 8899',
    avatar: createSvgAvatar('عبدالله', '#f59e0b'),
    about: 'مهندس اتصالات وبنية تحتية سحابية ☁️',
    unreadCount: 0,
    isOnline: false,
    lastSeen: 'آخر ظهور أمس في 10:15 م',
    safetyNumber: '72918 28401 93821 02938 49281 92837 19284 81923 48192 84920 18293 84729',
    publicKeyFingerprint: 'ecdsa-p256:sha256:5e6f7a8b9c0d1e2f',
  },
  {
    id: 'contact_nour',
    name: 'نور الزهراء',
    phone: '+966 53 111 2233',
    avatar: createSvgAvatar('نور', '#ec4899'),
    about: 'تصميم تجربة المستخدم والتفاعل الإنساني 🎨',
    unreadCount: 0,
    isOnline: true,
    lastSeen: 'متصل الآن',
    safetyNumber: '10293 84719 39481 02938 48192 84920 18293 84729 45920 18239 88301 92845',
    publicKeyFingerprint: 'ecdsa-p256:sha256:1a2b3c4d5e6f7a8b',
  },
];

const initialMessages: Record<string, ChatMessage[]> = {
  contact_sarah: [
    {
      id: 'm1',
      senderId: 'contact_sarah',
      receiverId: 'user_akram',
      content: 'أهلاً يا أكرم! راجعت كود التشفير E2EE والـ AES-GCM 256-bit، تطبيق ممتاز جداً!',
      timestamp: Date.now() - 3600000 * 2,
      status: 'read',
      type: 'text',
      isEncrypted: true,
      encryptedPayload: {
        ciphertext: 'e71b28d09fbc81293847e91823a01948==',
        iv: 'a9182f0c9182',
        algorithm: 'AES-GCM-256',
      },
    },
    {
      id: 'm2',
      senderId: 'user_akram',
      receiverId: 'contact_sarah',
      content: 'شكراً دكتورة سارة! حرصت على أن يتم توليد المفاتيح داخل المتصفح مباشرة عبر Web Crypto لضمان عدم وصول أي خادم للمحادثات.',
      timestamp: Date.now() - 3600000 * 1.8,
      status: 'read',
      type: 'text',
      isEncrypted: true,
    },
    {
      id: 'm3',
      senderId: 'contact_sarah',
      receiverId: 'user_akram',
      content: 'وهذا هو المعيار الصحيح تماماً. هل قمت بتجربة أرقام الأمان (Safety Numbers) ومطابقتها؟',
      timestamp: Date.now() - 3600000 * 1.5,
      status: 'read',
      type: 'text',
      isEncrypted: true,
    },
    {
      id: 'm4',
      senderId: 'user_akram',
      receiverId: 'contact_sarah',
      content: 'نعم، يمكن التحقق منها عبر رمز الـ QR أو مقارنة الأرقام الـ 60 المكونة للمفتاح الرقمي.',
      timestamp: Date.now() - 3600000 * 1.2,
      status: 'read',
      type: 'text',
      isEncrypted: true,
    },
    {
      id: 'm5',
      senderId: 'contact_sarah',
      receiverId: 'user_akram',
      content: 'رائع جداً! سأقوم بالاتصال بك لاحقاً عبر مكالمة فيديو لتجربة دقة الصوت وسلاسة البث.',
      timestamp: Date.now() - 1000 * 60 * 15,
      status: 'delivered',
      type: 'text',
      isEncrypted: true,
    },
  ],
  contact_tariq: [
    {
      id: 'm6',
      senderId: 'contact_tariq',
      receiverId: 'user_akram',
      content: 'السلام عليكم يا أكرم، واجهة «واتساب أكرم» بالوضع الداكن مريحة جداً ومتقنة!',
      timestamp: Date.now() - 3600000 * 5,
      status: 'read',
      type: 'text',
      isEncrypted: true,
    },
    {
      id: 'm7',
      senderId: 'user_akram',
      receiverId: 'contact_tariq',
      content: 'وعليكم السلام يا طارق! شكراً لك، تم أيضاً دعم تسجيل الرسائل الصوتية الحية وعرض الحالات اليومية.',
      timestamp: Date.now() - 3600000 * 4.5,
      status: 'read',
      type: 'text',
      isEncrypted: true,
    },
  ],
  contact_security_group: [
    {
      id: 'm8',
      senderId: 'contact_abdullah',
      receiverId: 'contact_security_group',
      content: 'تم تحديث خوادم الاتصال ودعم تقنيات WebRTC فائقة السرعة للمكالمات الصوتية والمرئية.',
      timestamp: Date.now() - 3600000 * 12,
      status: 'read',
      type: 'text',
      isEncrypted: true,
    },
    {
      id: 'm9',
      senderId: 'contact_sarah',
      receiverId: 'contact_security_group',
      content: 'ممتاز، البروتوكول جاهز للاستخدام الفعلي.',
      timestamp: Date.now() - 3600000 * 6,
      status: 'read',
      type: 'text',
      isEncrypted: true,
    },
  ],
  contact_abdullah: [
    {
      id: 'm10',
      senderId: 'user_akram',
      receiverId: 'contact_abdullah',
      content: 'مرحباً مهندس عبد الله، هل تم اختبار استقرار اتصال المكالمات؟',
      timestamp: Date.now() - 3600000 * 24,
      status: 'read',
      type: 'text',
      isEncrypted: true,
    },
    {
      id: 'm11',
      senderId: 'contact_abdullah',
      receiverId: 'user_akram',
      content: 'نعم يا أكرم، معدل التأخير (Latency) أقل من 30 ملي ثانية وجودة الصوت نقية جداً.',
      timestamp: Date.now() - 3600000 * 22,
      status: 'read',
      type: 'text',
      isEncrypted: true,
    },
  ],
  contact_nour: [
    {
      id: 'm12',
      senderId: 'contact_nour',
      receiverId: 'user_akram',
      content: 'تصميم التطبيق أنيق وسلس، وتدرجات اللون الزمردي لواتساب مع التبديل للوضع الفاتح مبهجة!',
      timestamp: Date.now() - 3600000 * 8,
      status: 'read',
      type: 'text',
      isEncrypted: true,
    },
  ],
};

const initialCalls: CallRecord[] = [
  {
    id: 'c1',
    contactId: 'contact_sarah',
    contactName: 'د. سارة المحمدي',
    contactAvatar: createSvgAvatar('سارة', '#0284c7'),
    type: 'video',
    direction: 'incoming',
    timestamp: Date.now() - 3600000 * 3,
    duration: 345,
  },
  {
    id: 'c2',
    contactId: 'contact_tariq',
    contactName: 'طارق المنصوري',
    contactAvatar: createSvgAvatar('طارق', '#6366f1'),
    type: 'audio',
    direction: 'outgoing',
    timestamp: Date.now() - 3600000 * 7,
    duration: 182,
  },
  {
    id: 'c3',
    contactId: 'contact_abdullah',
    contactName: 'م. عبد الله الشمري',
    contactAvatar: createSvgAvatar('عبدالله', '#f59e0b'),
    type: 'audio',
    direction: 'missed',
    timestamp: Date.now() - 3600000 * 28,
  },
];

const initialStories: StatusStory[] = [
  {
    id: 's_user',
    contactId: 'user_akram',
    contactName: 'حالتي (أكرم حسن)',
    contactAvatar: createSvgAvatar('أكرم', '#00a884'),
    text: 'أهلاً بكم في تطبيق واتساب أكرم! خصوصية مشفرة وتواصل فوري حر 🔒✨',
    backgroundColor: 'from-emerald-700 to-teal-900',
    timestamp: Date.now() - 3600000 * 2,
    viewed: true,
    viewers: [
      {
        contactId: 'contact_sarah',
        contactName: 'د. سارة المحمدي',
        contactAvatar: createSvgAvatar('سارة', '#0284c7'),
        viewedAt: Date.now() - 1000 * 60 * 25,
      },
      {
        contactId: 'contact_tariq',
        contactName: 'طارق المنصوري',
        contactAvatar: createSvgAvatar('طارق', '#6366f1'),
        viewedAt: Date.now() - 1000 * 60 * 50,
      },
      {
        contactId: 'contact_nour',
        contactName: 'نور الزهراء',
        contactAvatar: createSvgAvatar('نور', '#ec4899'),
        viewedAt: Date.now() - 1000 * 60 * 95,
      },
      {
        contactId: 'contact_abdullah',
        contactName: 'م. عبد الله الشمري',
        contactAvatar: createSvgAvatar('عبدالله', '#f59e0b'),
        viewedAt: Date.now() - 1000 * 60 * 120,
      },
    ],
  },
  {
    id: 's1',
    contactId: 'contact_sarah',
    contactName: 'د. سارة المحمدي',
    contactAvatar: createSvgAvatar('سارة', '#0284c7'),
    text: 'أهمية التشفير التام بين الأطراف (E2EE) في حماية البيانات الحساسة.',
    backgroundColor: 'from-teal-800 to-slate-900',
    timestamp: Date.now() - 3600000 * 4,
    viewed: false,
  },
  {
    id: 's2',
    contactId: 'contact_tariq',
    contactName: 'طارق المنصوري',
    contactAvatar: createSvgAvatar('طارق', '#6366f1'),
    text: 'تطوير تقنيات الذكاء وتطبيقات الويب المستقلة في 2026 💻🚀',
    backgroundColor: 'from-blue-700 to-indigo-950',
    timestamp: Date.now() - 3600000 * 9,
    viewed: false,
  },
  {
    id: 's3',
    contactId: 'contact_nour',
    contactName: 'نور الزهراء',
    contactAvatar: createSvgAvatar('نور', '#ec4899'),
    text: 'تصميم تجربة مستخدم تركز على البساطة والوضوح والأمان.',
    backgroundColor: 'from-fuchsia-800 to-pink-950',
    timestamp: Date.now() - 3600000 * 14,
    viewed: false,
  },
];

export const ChatProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [userProfile, setUserProfile] = useState<UserProfile>(() => {
    const saved = safeStorage.getItem('akram_whatsapp_profile');
    try {
      return saved ? JSON.parse(saved) : initialUserProfile;
    } catch {
      return initialUserProfile;
    }
  });

  const [contacts, setContacts] = useState<ChatContact[]>(() => {
    const saved = safeStorage.getItem('akram_whatsapp_contacts');
    try {
      return saved ? JSON.parse(saved) : initialContacts;
    } catch {
      return initialContacts;
    }
  });

  // On mobile screens, start at the chats list (null); on desktop, show first chat
  const [activeContact, setActiveContact] = useState<ChatContact | null>(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      return null;
    }
    return initialContacts[0];
  });

  const [messages, setMessages] = useState<Record<string, ChatMessage[]>>(() => {
    const saved = safeStorage.getItem('akram_whatsapp_messages');
    try {
      return saved ? JSON.parse(saved) : initialMessages;
    } catch {
      return initialMessages;
    }
  });

  const [callHistory, setCallHistory] = useState<CallRecord[]>(() => {
    const saved = safeStorage.getItem('akram_whatsapp_calls');
    try {
      return saved ? JSON.parse(saved) : initialCalls;
    } catch {
      return initialCalls;
    }
  });

  const [stories, setStories] = useState<StatusStory[]>(initialStories);
  const [activeTab, setActiveTab] = useState<'chats' | 'status' | 'calls' | 'settings'>('chats');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [callSession, setCallSession] = useState<CallSession | null>(null);
  const [isSafetyModalOpen, setIsSafetyModalOpen] = useState(false);
  const [selectedContactForSafety, setSelectedContactForSafety] = useState<ChatContact | null>(null);
  const [activeStoryIndex, setActiveStoryIndex] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Persist messages & contacts safely
  useEffect(() => {
    try {
      safeStorage.setItem('akram_whatsapp_messages', JSON.stringify(messages));
    } catch {
      // ignore
    }
  }, [messages]);

  useEffect(() => {
    try {
      safeStorage.setItem('akram_whatsapp_contacts', JSON.stringify(contacts));
    } catch {
      // ignore
    }
  }, [contacts]);

  // Synchronize HTML dark class for theme
  useEffect(() => {
    try {
      if (theme === 'dark') {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    } catch {
      // ignore
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme(prev => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const openSafetyModal = useCallback(
    (contact?: ChatContact) => {
      setSelectedContactForSafety(contact || activeContact || contacts[0]);
      setIsSafetyModalOpen(true);
    },
    [activeContact, contacts]
  );

  const markStoryViewed = useCallback((storyId: string) => {
    setStories(prev => {
      const target = prev.find(s => s.id === storyId);
      if (!target || target.viewed) {
        return prev; // Return unchanged reference to prevent re-render loop
      }
      return prev.map(s => (s.id === storyId ? { ...s, viewed: true } : s));
    });
  }, []);

  const [isAddStatusModalOpen, setIsAddStatusModalOpen] = useState(false);

  const replyToStory = useCallback(
    async (contactId: string, storyText: string, replyMessage: string) => {
      const contact = contacts.find(c => c.id === contactId);
      if (contact) {
        setActiveContact(contact);
      }

      const snippet = storyText.length > 40 ? storyText.substring(0, 40) + '...' : storyText;
      const formattedContent = `[رد على الحالة: "${snippet}"]\n${replyMessage}`;

      let encryptedPayload: { ciphertext: string; iv: string; algorithm: string } | undefined;
      try {
        encryptedPayload = await cryptoService.encrypt(formattedContent, contactId);
      } catch {
        // fallback
      }

      const newMsg: ChatMessage = {
        id: `reply_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        senderId: userProfile.id,
        receiverId: contactId,
        content: formattedContent,
        encryptedPayload,
        timestamp: Date.now(),
        status: 'sent',
        type: 'text',
        isEncrypted: true,
      };

      setMessages(prev => ({
        ...prev,
        [contactId]: [...(prev[contactId] || []), newMsg],
      }));

      try {
        audioService.playSentSound();
      } catch {
        // fallback
      }

      setTimeout(() => {
        setMessages(prev => {
          const list = prev[contactId] || [];
          return {
            ...prev,
            [contactId]: list.map(m => (m.id === newMsg.id ? { ...m, status: 'delivered' } : m)),
          };
        });
      }, 700);

      setTimeout(() => {
        setMessages(prev => {
          const list = prev[contactId] || [];
          return {
            ...prev,
            [contactId]: list.map(m => (m.id === newMsg.id ? { ...m, status: 'read' } : m)),
          };
        });
      }, 1500);
    },
    [contacts, setActiveContact, userProfile.id]
  );

  const deleteChat = useCallback((contactId: string) => {
    setMessages(prev => {
      const copy = { ...prev };
      delete copy[contactId];
      return copy;
    });
    setContacts(prev => prev.filter(c => c.id !== contactId));
    setActiveContact(null);
  }, []);

  const deleteMessage = useCallback(
    (contactId: string, messageId: string, mode: 'me' | 'everyone' = 'me') => {
      setMessages(prev => {
        const list = prev[contactId] || [];
        if (mode === 'everyone') {
          return {
            ...prev,
            [contactId]: list.map(m =>
              m.id === messageId
                ? {
                    ...m,
                    content: 'تم حذف هذه الرسالة',
                    type: 'text',
                    mediaUrl: undefined,
                    audioDuration: undefined,
                    isDeleted: true,
                  }
                : m
            ),
          };
        }
        return {
          ...prev,
          [contactId]: list.filter(m => m.id !== messageId),
        };
      });
    },
    []
  );

  const deleteStatusStory = useCallback((storyId: string) => {
    setStories(prev => prev.filter(s => s.id !== storyId));
    setActiveStoryIndex(null);
  }, []);

  const addStatusStory = useCallback(
    (
      text: string,
      bgColor?: string,
      imgUrl?: string,
      videoUrl?: string,
      mediaType?: 'text' | 'image' | 'video',
      videoDuration?: number
    ) => {
      const resolvedType = mediaType || (videoUrl ? 'video' : imgUrl ? 'image' : 'text');
      const newStory: StatusStory = {
        id: `story_${Date.now()}`,
        contactId: userProfile.id,
        contactName: `حالتي (${userProfile.name})`,
        contactAvatar: userProfile.avatar,
        text,
        backgroundColor: bgColor || 'from-emerald-700 to-teal-900',
        imageUrl: imgUrl,
        videoUrl,
        mediaType: resolvedType,
        videoDuration: videoDuration || (resolvedType === 'video' ? 15 : undefined),
        timestamp: Date.now(),
        viewed: true,
        viewers: [],
      };
      setStories(prev => [newStory, ...prev]);
    },
    [userProfile]
  );

  const addContact = useCallback(
    async (name: string, phone: string, about: string = 'أستخدم واتساب أكرم 🔒') => {
      const newId = `contact_${Date.now()}`;
      let safetyNumber = '39481 02938 48192 84920 18293 84729 45920 18239 88301 92845 10293 84719';
      try {
        safetyNumber = await cryptoService.generateSafetyNumber(userProfile.id, newId);
      } catch {
        // fallback
      }

      const newContact: ChatContact = {
        id: newId,
        name,
        phone,
        avatar: createSvgAvatar(name.substring(0, 2), '#00a884'),
        about,
        unreadCount: 0,
        isOnline: true,
        lastSeen: 'متصل الآن',
        safetyNumber,
        publicKeyFingerprint: `ecdsa-p256:sha256:${Math.random().toString(16).substring(2, 18)}`,
      };

      setContacts(prev => [newContact, ...prev]);
      setActiveContact(newContact);
      setMessages(prev => ({
        ...prev,
        [newId]: [
          {
            id: `sys_${Date.now()}`,
            senderId: 'system',
            receiverId: newId,
            content: 'الرسائل والمكالمات في هذه المحادثة مشفرة تماماً بين الطرفين (End-to-End). لا يمكن لأي طرف قراءتها أو الاستماع إليها.',
            timestamp: Date.now(),
            status: 'read',
            type: 'system',
            isEncrypted: true,
          },
        ],
      }));
    },
    [userProfile.id]
  );

  /**
   * Send encrypted message
   */
  const sendMessage = useCallback(
    async (
      content: string,
      type: MessageType = 'text',
      mediaUrl?: string,
      audioDuration?: number
    ) => {
      if (!activeContact) return;

      const contactId = activeContact.id;
      let encryptedPayload: { ciphertext: string; iv: string; algorithm: string } | undefined;

      try {
        encryptedPayload = await cryptoService.encrypt(content, contactId);
      } catch {
        // fallback
      }

      const newMsg: ChatMessage = {
        id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        senderId: userProfile.id,
        receiverId: contactId,
        content,
        encryptedPayload,
        timestamp: Date.now(),
        status: 'sent',
        type,
        mediaUrl,
        audioDuration,
        isEncrypted: true,
      };

      setMessages(prev => ({
        ...prev,
        [contactId]: [...(prev[contactId] || []), newMsg],
      }));

      try {
        audioService.playSentSound();
      } catch {
        // audio fallback
      }

      setTimeout(() => {
        setMessages(prev => {
          const list = prev[contactId] || [];
          return {
            ...prev,
            [contactId]: list.map(m => (m.id === newMsg.id ? { ...m, status: 'delivered' } : m)),
          };
        });
      }, 700);

      setTimeout(() => {
        setMessages(prev => {
          const list = prev[contactId] || [];
          return {
            ...prev,
            [contactId]: list.map(m => (m.id === newMsg.id ? { ...m, status: 'read' } : m)),
          };
        });
      }, 1500);

      // Automated simulated response for interactive testing
      if (activeContact.id !== 'contact_security_group') {
        setTimeout(async () => {
          const responses = [
            'تم استلام رسالتك المشفرة وفك شفرتها بنجاح 🔒✅',
            'أؤكد لك أن التشفير يعمل بأعلى دقة ومطابق لبروتوكول الأمان.',
            'ممتاز! يمكننا أيضاً إجراء مكالمة سريعة إذا كنت متاحاً.',
            'تمام، شكراً لمشاركتك التفاصيل.',
            'الرسالة واضحة تماماً، كل شيء يعمل بسلاسة!',
          ];
          const replyText = responses[Math.floor(Math.random() * responses.length)];
          let replyEncrypted: { ciphertext: string; iv: string; algorithm: string } | undefined;
          try {
            replyEncrypted = await cryptoService.encrypt(replyText, contactId);
          } catch {
            // fallback
          }

          const replyMsg: ChatMessage = {
            id: `reply_${Date.now()}`,
            senderId: contactId,
            receiverId: userProfile.id,
            content: replyText,
            encryptedPayload: replyEncrypted,
            timestamp: Date.now(),
            status: 'read',
            type: 'text',
            isEncrypted: true,
          };

          setMessages(prev => ({
            ...prev,
            [contactId]: [...(prev[contactId] || []), replyMsg],
          }));

          try {
            audioService.playReceivedSound();
          } catch {
            // fallback
          }
        }, 2800);
      }
    },
    [activeContact, userProfile.id]
  );

  /**
   * Start Outgoing Audio or Video Call
   */
  const startCall = useCallback((contact: ChatContact, type: CallType) => {
    try {
      audioService.startOutgoingRingtone();
    } catch {
      // fallback
    }
    setCallSession({
      isActive: true,
      type,
      contact,
      isIncoming: false,
      isConnecting: true,
      isMuted: false,
      isVideoOff: false,
      isSpeakerOn: true,
    });

    setTimeout(() => {
      setCallSession(prev => {
        if (!prev || !prev.isActive || prev.isIncoming) return prev;
        try {
          audioService.playCallConnected();
        } catch {
          // fallback
        }
        return {
          ...prev,
          isConnecting: false,
          connectedAt: Date.now(),
        };
      });
    }, 3500);
  }, []);

  /**
   * Demo Incoming Call trigger
   */
  const triggerIncomingCallDemo = useCallback((contact: ChatContact, type: CallType) => {
    try {
      audioService.startIncomingRingtone();
    } catch {
      // fallback
    }
    setCallSession({
      isActive: true,
      type,
      contact,
      isIncoming: true,
      isConnecting: false,
      isMuted: false,
      isVideoOff: false,
      isSpeakerOn: true,
    });
  }, []);

  const answerCall = useCallback(() => {
    try {
      audioService.playCallConnected();
    } catch {
      // fallback
    }
    setCallSession(prev => {
      if (!prev) return null;
      return {
        ...prev,
        isIncoming: false,
        isConnecting: false,
        connectedAt: Date.now(),
      };
    });
  }, []);

  const endCall = useCallback(() => {
    if (!callSession) return;
    try {
      audioService.playCallDisconnected();
    } catch {
      // fallback
    }

    const duration = callSession.connectedAt
      ? Math.max(1, Math.round((Date.now() - callSession.connectedAt) / 1000))
      : undefined;

    const record: CallRecord = {
      id: `call_${Date.now()}`,
      contactId: callSession.contact.id,
      contactName: callSession.contact.name,
      contactAvatar: callSession.contact.avatar,
      type: callSession.type,
      direction:
        callSession.isIncoming && !callSession.connectedAt
          ? 'missed'
          : callSession.isIncoming
          ? 'incoming'
          : 'outgoing',
      timestamp: Date.now(),
      duration,
    };

    setCallHistory(prev => [record, ...prev]);
    setCallSession(null);
  }, [callSession]);

  const toggleMute = useCallback(() => {
    setCallSession(prev => (prev ? { ...prev, isMuted: !prev.isMuted } : null));
  }, []);

  const toggleVideo = useCallback(() => {
    setCallSession(prev => (prev ? { ...prev, isVideoOff: !prev.isVideoOff } : null));
  }, []);

  const contextValue = useMemo(
    () => ({
      userProfile,
      contacts,
      activeContact,
      setActiveContact,
      messages,
      sendMessage,
      callHistory,
      activeTab,
      setActiveTab,
      stories,
      callSession,
      startCall,
      triggerIncomingCallDemo,
      answerCall,
      endCall,
      toggleMute,
      toggleVideo,
      theme,
      toggleTheme,
      isSafetyModalOpen,
      setIsSafetyModalOpen,
      selectedContactForSafety,
      openSafetyModal,
      addContact,
      markStoryViewed,
      addStatusStory,
      activeStoryIndex,
      setActiveStoryIndex,
      searchQuery,
      setSearchQuery,
      replyToStory,
      deleteStatusStory,
      isAddStatusModalOpen,
      setIsAddStatusModalOpen,
      deleteChat,
      deleteMessage,
    }),
    [
      userProfile,
      contacts,
      activeContact,
      messages,
      sendMessage,
      callHistory,
      activeTab,
      stories,
      callSession,
      startCall,
      triggerIncomingCallDemo,
      answerCall,
      endCall,
      toggleMute,
      toggleVideo,
      theme,
      toggleTheme,
      isSafetyModalOpen,
      selectedContactForSafety,
      openSafetyModal,
      addContact,
      markStoryViewed,
      addStatusStory,
      activeStoryIndex,
      searchQuery,
      replyToStory,
      deleteStatusStory,
      isAddStatusModalOpen,
      deleteChat,
      deleteMessage,
    ]
  );

  return <ChatContext.Provider value={contextValue}>{children}</ChatContext.Provider>;
};

export const useChat = () => {
  const ctx = useContext(ChatContext);
  if (!ctx) {
    throw new Error('useChat must be used within a ChatProvider');
  }
  return ctx;
};
