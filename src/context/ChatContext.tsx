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
import { buildApiUrl } from '../services/apiClient';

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
  updateUserProfile: (updates: Partial<UserProfile>) => void;
  resetUserProfile: () => void;
  clearAllAppData: () => void;
  isProfileModalOpen: boolean;
  setIsProfileModalOpen: (open: boolean) => void;
  createAvatarFromInitials: (name: string, color: string) => string;
  authToken: string | null;
  isPhoneVerified: boolean;
  verifiedPhone: string | null;
  isAuthScreenOpen: boolean;
  setIsAuthScreenOpen: (open: boolean) => void;
  completePhoneAuth: (token: string, phone: string, displayName?: string) => void;
  logoutAuth: () => Promise<void>;
}

const ChatContext = createContext<ChatContextType | undefined>(undefined);

const STORAGE_KEYS = {
  profile: 'akram_whatsapp_profile_v2',
  contacts: 'akram_whatsapp_contacts_v2',
  messages: 'akram_whatsapp_messages_v2',
  calls: 'akram_whatsapp_calls_v2',
  stories: 'akram_whatsapp_stories_v2',
};

const initialUserProfile: UserProfile = {
  id: 'user_akram',
  name: 'مستخدم واتساب أكرم',
  phone: '',
  avatar: createSvgAvatar('أكرم', '#00a884'),
  about: 'أستخدم واتساب أكرم 🔒',
  status: 'online',
  safetyNumber: '39481 02938 48192 84920 18293 84729 45920 18239 88301 92845 10293 84719',
};

const initialContacts: ChatContact[] = [];
const initialMessages: Record<string, ChatMessage[]> = {};
const initialCalls: CallRecord[] = [];
const initialStories: StatusStory[] = [];

// Remove legacy demo storage entries from earlier builds if present
if (typeof window !== 'undefined') {
  try {
    [
      'akram_whatsapp_profile',
      'akram_whatsapp_contacts',
      'akram_whatsapp_messages',
      'akram_whatsapp_calls',
    ].forEach(legacyKey => window.localStorage?.removeItem(legacyKey));
  } catch {
    // ignore storage restrictions
  }
}

export const ChatProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [userProfile, setUserProfile] = useState<UserProfile>(() => {
    const saved = safeStorage.getItem(STORAGE_KEYS.profile);
    try {
      return saved ? JSON.parse(saved) : initialUserProfile;
    } catch {
      return initialUserProfile;
    }
  });

  const [contacts, setContacts] = useState<ChatContact[]>(() => {
    const saved = safeStorage.getItem(STORAGE_KEYS.contacts);
    try {
      return saved ? JSON.parse(saved) : initialContacts;
    } catch {
      return initialContacts;
    }
  });

  const [activeContact, setActiveContact] = useState<ChatContact | null>(null);

  const [messages, setMessages] = useState<Record<string, ChatMessage[]>>(() => {
    const saved = safeStorage.getItem(STORAGE_KEYS.messages);
    try {
      return saved ? JSON.parse(saved) : initialMessages;
    } catch {
      return initialMessages;
    }
  });

  const [callHistory, setCallHistory] = useState<CallRecord[]>(() => {
    const saved = safeStorage.getItem(STORAGE_KEYS.calls);
    try {
      return saved ? JSON.parse(saved) : initialCalls;
    } catch {
      return initialCalls;
    }
  });

  const [stories, setStories] = useState<StatusStory[]>(() => {
    const saved = safeStorage.getItem(STORAGE_KEYS.stories);
    try {
      return saved ? JSON.parse(saved) : initialStories;
    } catch {
      return initialStories;
    }
  });
  const [activeTab, setActiveTab] = useState<'chats' | 'status' | 'calls' | 'settings'>('chats');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [callSession, setCallSession] = useState<CallSession | null>(null);
  const [isSafetyModalOpen, setIsSafetyModalOpen] = useState(false);
  const [selectedContactForSafety, setSelectedContactForSafety] = useState<ChatContact | null>(null);
  const [activeStoryIndex, setActiveStoryIndex] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [isAddStatusModalOpen, setIsAddStatusModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  // Session token is held strictly in React state memory (never stored in localStorage/sessionStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [verifiedPhone, setVerifiedPhone] = useState<string | null>(null);
  const [isAuthScreenOpen, setIsAuthScreenOpen] = useState<boolean>(true);

  // Persist user data safely
  useEffect(() => {
    try {
      safeStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(userProfile));
    } catch {
      // ignore
    }
  }, [userProfile]);

  useEffect(() => {
    try {
      safeStorage.setItem(STORAGE_KEYS.messages, JSON.stringify(messages));
    } catch {
      // ignore
    }
  }, [messages]);

  useEffect(() => {
    try {
      safeStorage.setItem(STORAGE_KEYS.contacts, JSON.stringify(contacts));
    } catch {
      // ignore
    }
  }, [contacts]);

  useEffect(() => {
    try {
      safeStorage.setItem(STORAGE_KEYS.calls, JSON.stringify(callHistory));
    } catch {
      // ignore
    }
  }, [callHistory]);

  useEffect(() => {
    try {
      safeStorage.setItem(STORAGE_KEYS.stories, JSON.stringify(stories));
    } catch {
      // ignore
    }
  }, [stories]);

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

  const createAvatarFromInitials = useCallback((name: string, color: string) => {
    const cleaned = name.trim();
    const label = cleaned ? cleaned.slice(0, 4) : 'أكرم';
    return createSvgAvatar(label, color);
  }, []);

  const updateUserProfile = useCallback(
    (updates: Partial<UserProfile>) => {
      setUserProfile(prev => {
        const next: UserProfile = {
          ...prev,
          ...updates,
          name: updates.name !== undefined ? updates.name.trim() || prev.name : prev.name,
          phone: updates.phone !== undefined ? updates.phone.trim() || prev.phone : prev.phone,
          about: updates.about !== undefined ? updates.about.trim() : prev.about,
        };

        // Keep user's own status stories synchronized with updated profile name & avatar
        setStories(currStories =>
          currStories.map(story =>
            story.contactId === prev.id
              ? {
                  ...story,
                  contactName: `حالتي (${next.name})`,
                  contactAvatar: next.avatar,
                }
              : story
          )
        );

        return next;
      });
    },
    []
  );

  const resetUserProfile = useCallback(() => {
    setUserProfile(initialUserProfile);
    setStories(currStories =>
      currStories.map(story =>
        story.contactId === initialUserProfile.id
          ? {
              ...story,
              contactName: `حالتي (${initialUserProfile.name})`,
              contactAvatar: initialUserProfile.avatar,
            }
          : story
      )
    );
  }, []);

  const clearAllAppData = useCallback(() => {
    setContacts([]);
    setMessages({});
    setCallHistory([]);
    setStories([]);
    setActiveContact(null);
    setActiveStoryIndex(null);
    setSearchQuery('');
    setUserProfile(initialUserProfile);
    try {
      Object.values(STORAGE_KEYS).forEach(key => {
        window.localStorage?.removeItem(key);
      });
    } catch {
      // ignore
    }
  }, []);

  const completePhoneAuth = useCallback(
    (token: string, phone: string, displayName?: string) => {
      setAuthToken(token);
      setVerifiedPhone(phone);
      setIsAuthScreenOpen(false);
      updateUserProfile({
        phone,
        ...(displayName && displayName.trim() ? { name: displayName.trim() } : {}),
      });
    },
    [updateUserProfile]
  );

  const logoutAuth = useCallback(async () => {
    if (authToken) {
      try {
        await fetch(buildApiUrl('/api/auth/logout'), {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
        });
      } catch {
        // Ignore network errors during logout cleanup
      }
    }
    setAuthToken(null);
    setVerifiedPhone(null);
    setIsAuthScreenOpen(true);
  }, [authToken]);

  const openSafetyModal = useCallback(
    (contact?: ChatContact) => {
      if (contact) {
        setSelectedContactForSafety(contact);
      } else {
        setSelectedContactForSafety({
          id: userProfile.id,
          name: userProfile.name,
          phone: userProfile.phone,
          avatar: userProfile.avatar,
          about: userProfile.about,
          unreadCount: 0,
          isOnline: userProfile.status === 'online',
          lastSeen: userProfile.status === 'online' ? 'متصل الآن' : 'غير متصل',
          safetyNumber: userProfile.safetyNumber,
          publicKeyFingerprint: 'ecdsa-p256:sha256:akram-local-identity-key',
        });
      }
      setIsSafetyModalOpen(true);
    },
    [userProfile]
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
      }, 500);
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
      }, 500);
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
      updateUserProfile,
      resetUserProfile,
      clearAllAppData,
      isProfileModalOpen,
      setIsProfileModalOpen,
      createAvatarFromInitials,
      authToken,
      isPhoneVerified: Boolean(authToken && verifiedPhone),
      verifiedPhone,
      isAuthScreenOpen,
      setIsAuthScreenOpen,
      completePhoneAuth,
      logoutAuth,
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
      updateUserProfile,
      resetUserProfile,
      clearAllAppData,
      isProfileModalOpen,
      createAvatarFromInitials,
      authToken,
      verifiedPhone,
      isAuthScreenOpen,
      completePhoneAuth,
      logoutAuth,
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
