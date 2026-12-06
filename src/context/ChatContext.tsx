import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  GoogleAuthProvider,
} from 'firebase/auth';
import {
  collection,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
} from 'firebase/firestore';
import {
  UserProfile,
  ChatMessage,
  ChatContact,
  CallRecord,
  StatusStory,
  CallSession,
  CallType,
  MessageType,
  CommunityItem,
  BroadcastListItem,
  LinkedDeviceItem,
  StatusPrivacyConfig,
  AppEventItem,
  FeatureSheetType,
  AppPreferences,
} from '../types/chat';
import { cryptoService } from '../services/cryptoService';
import { audioService } from '../services/audioService';
import { buildApiUrl } from '../services/apiClient';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../services/firebase';
import {
  fetchMyUserProfile,
  registerVerifiedUserInFirestore,
  updateMyCloudProfile,
  lookupRegisteredUserByPhone,
  createVerifiedContactAndChat,
  deleteCloudContact,
  clearMyCloudContacts,
  deleteMyRegisteredPhone,
  sendCloudMessage,
  markCloudMessageDeleted,
  normalizePhoneToE164,
  getDeterministicChatId,
  timestampToMillis,
} from '../services/userRegistryService';
import { clearServiceWorkerCaches } from '../services/storageAnalyticsService';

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

// Identify offline/local fallback session tokens that should not trigger server 401 kickouts
const isLocalFallbackToken = (token?: string | null): boolean =>
  Boolean(token && (token.includes('fallback') || token.includes('offline') || token.includes('universal')));

// Disappearing message durations in milliseconds
const DISAPPEARING_MS: Record<AppPreferences['disappearingTimer'], number> = {
  off: 0,
  '24h': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
  '90d': 90 * 24 * 60 * 60 * 1000,
};

const isMessageExpired = (
  timestamp: number,
  timer: AppPreferences['disappearingTimer'],
  now: number = Date.now()
): boolean => {
  const ttl = DISAPPEARING_MS[timer] || 0;
  if (!ttl || !timestamp) return false;
  return now - timestamp > ttl;
};

const getCurrentDeviceItem = (): LinkedDeviceItem => {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const platformLabel = /Android/i.test(ua)
    ? 'Android Web'
    : /iPhone|iPad/i.test(ua)
    ? 'iOS Safari'
    : /Windows/i.test(ua)
    ? 'Windows Browser'
    : 'Web Session';
  return {
    id: 'device_current',
    name: 'هذا الجهاز (الجلسة الحالية)',
    platform: platformLabel,
    linkedAt: Date.now(),
    lastActiveAt: Date.now(),
    isCurrent: true,
  };
};

// Resilient inline SVG avatars that never fail or require external network access
const createSvgAvatar = (initials: string, bg: string) => {
  return `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><rect width="100%" height="100%" rx="50" fill="${encodeURIComponent(
    bg
  )}"/><text x="50%" y="54%" font-family="system-ui, -apple-system, sans-serif" font-size="36" font-weight="bold" fill="white" text-anchor="middle" dominant-baseline="middle">${encodeURIComponent(
    initials
  )}</text></svg>`;
};

interface CloudChatThreadItem {
  chatId: string;
  otherUid: string;
  otherName: string;
  lastMessageText: string;
  lastSenderUid: string;
  updatedAt: number;
}

export interface AddContactResult {
  success: boolean;
  error?: string;
}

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
  exitSettings: () => void;
  stories: StatusStory[];
  callSession: CallSession | null;
  startCall: (contact: ChatContact, type: CallType) => void;
  answerCall: () => void;
  endCall: () => void;
  toggleMute: () => void;
  toggleVideo: () => void;
  theme: 'dark' | 'light';
  themeMode: 'dark' | 'light' | 'system';
  setThemeMode: (mode: 'dark' | 'light' | 'system') => void;
  toggleTheme: () => void;
  isSafetyModalOpen: boolean;
  setIsSafetyModalOpen: (open: boolean) => void;
  selectedContactForSafety: ChatContact | null;
  openSafetyModal: (contact?: ChatContact) => void;
  addContact: (
    rawPhone: string,
    customAlias?: string,
    defaultDial?: string
  ) => Promise<AddContactResult>;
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
  deleteChat: (contactId: string) => Promise<void>;
  deleteMessage: (contactId: string, messageId: string, mode?: 'me' | 'everyone') => Promise<void>;
  updateUserProfile: (updates: Partial<UserProfile>) => void;
  resetUserProfile: () => void;
  clearAllAppData: (options?: { factoryReset?: boolean }) => Promise<void>;
  isProfileModalOpen: boolean;
  setIsProfileModalOpen: (open: boolean) => void;
  createAvatarFromInitials: (name: string, color: string) => string;
  authToken: string | null;
  firebaseUser: User | null;
  authReady: boolean;
  isCloudRegistered: boolean;
  isPhoneVerified: boolean;
  verifiedPhone: string | null;
  isAuthScreenOpen: boolean;
  setIsAuthScreenOpen: (open: boolean) => void;
  signInWithGoogle: () => Promise<{
    success: boolean;
    alreadyRegistered?: boolean;
    error?: string;
  }>;
  completePhoneAuth: (
    token: string,
    phone: string,
    displayName?: string
  ) => Promise<{ success: boolean; error?: string }>;
  logoutAuth: () => Promise<void>;
  // Integrated WhatsApp Overflow Features
  activeFeatureSheet: FeatureSheetType | null;
  setActiveFeatureSheet: (sheet: FeatureSheetType | null) => void;
  createGroup: (name: string, memberIds: string[], description?: string) => ChatContact;
  communities: CommunityItem[];
  createCommunity: (name: string, description: string, groupIds: string[]) => CommunityItem;
  sendCommunityAnnouncement: (communityId: string, text: string) => Promise<number>;
  broadcastLists: BroadcastListItem[];
  createBroadcastList: (name: string, recipientIds: string[]) => BroadcastListItem;
  sendBroadcastMessage: (listId: string, text: string) => Promise<number>;
  linkedDevices: LinkedDeviceItem[];
  linkNewDevice: (deviceName: string, platform?: string) => LinkedDeviceItem;
  unlinkDevice: (deviceId: string) => void;
  starredMessageIds: string[];
  toggleStarMessage: (messageId: string) => void;
  markAllChatsRead: () => number;
  statusPrivacy: StatusPrivacyConfig;
  updateStatusPrivacy: (config: StatusPrivacyConfig) => void;
  events: AppEventItem[];
  createEvent: (event: Omit<AppEventItem, 'id' | 'createdAt' | 'rsvp'>) => AppEventItem;
  updateEventRsvp: (eventId: string, rsvp: AppEventItem['rsvp']) => void;
  deleteEvent: (eventId: string) => void;
  sendMessageToContact: (
    contact: ChatContact,
    content: string,
    type?: MessageType,
    mediaUrl?: string,
    audioDuration?: number
  ) => Promise<boolean>;
  appPreferences: AppPreferences;
  updateAppPreferences: (updates: Partial<AppPreferences>) => void;
  toggleBlockContact: (contactId: string) => void;
  exportChatsBackup: () => void;
  importChatsBackup: (jsonData: string) => Promise<{ success: boolean; count: number; error?: string }>;
  clearChatMedia: (contactId: string) => number;
  resetNetworkStats: () => void;
  getContactUnreadCount: (contactId: string, baseUnread?: number) => number;
  clearCallHistory: () => void;
}

const ChatContext = createContext<ChatContextType | undefined>(undefined);

const STORAGE_KEYS = {
  profile: 'akram_whatsapp_profile_v2',
  calls: 'akram_whatsapp_calls_v2',
  stories: 'akram_whatsapp_stories_v2',
  auth: 'akram_whatsapp_auth_v2',
  groups: 'akram_whatsapp_groups_v2',
  groupMessages: 'akram_whatsapp_group_messages_v2',
  communities: 'akram_whatsapp_communities_v2',
  broadcasts: 'akram_whatsapp_broadcasts_v2',
  devices: 'akram_whatsapp_devices_v2',
  starred: 'akram_whatsapp_starred_v2',
  statusPrivacy: 'akram_whatsapp_status_privacy_v2',
  events: 'akram_whatsapp_events_v2',
  preferences: 'akram_whatsapp_prefs_v2',
  theme: 'akram_whatsapp_theme_v2',
  deletedForMe: 'akram_whatsapp_deleted_for_me_v2',
  localReadAt: 'akram_whatsapp_local_read_at_v2',
  securityLock: 'akram_whatsapp_security_lock_v2',
};

const defaultPreferences: AppPreferences = {
  securityNotifications: true,
  disappearingTimer: 'off',
  readReceipts: true,
  enterIsSend: true,
  messageSounds: true,
  groupSounds: true,
  callRingtone: true,
  autoDownloadWifi: true,
  autoDownloadMobile: false,
  familyRestrictUnknown: false,
  familySafeMedia: true,
  highContrast: false,
  reduceMotion: false,
  largeChatText: false,
  chatWallpaper: 'default',
  appLanguage: 'ar',
  blockedContactIds: [],
  recoveryEmail: '',
  lowDataForCalls: false,
  proxyEnabled: false,
  proxyHost: '',
  proxyPort: '',
  mediaUploadQuality: 'standard',
  autoDownloadQuality: 'auto',
  autoDownloadMobileTypes: [],
  autoDownloadWifiTypes: [],
  autoDownloadRoamingTypes: [],
  networkStatsResetDate: undefined,
  privacyLastSeen: 'nobody',
  privacyProfilePhoto: 'all',
  privacyAbout: 'all',
  privacyLinks: 'all',
  privacyGroups: 'contacts',
  privacyLiveLocation: false,
  privacySilenceUnknownCalls: true,
  privacyCameraEffects: false,
  privacyAdvancedIp: true,
  passkeyEnabled: false,
  username: '',
  usernameReachability: 'all',
};

const initialUserProfile: UserProfile = {
  id: 'user_akram',
  name: '',
  phone: '',
  avatar: createSvgAvatar('؟', '#00a884'),
  about: 'أستخدم واتساب أكرم 🔒',
  status: 'online',
  safetyNumber: '39481 02938 48192 84920 18293 84729 45920 18239 88301 92845 10293 84719',
  isCloudRegistered: false,
};

const initialCalls: CallRecord[] = [];
const initialStories: StatusStory[] = [];

// Remove legacy unverified/demo storage entries so only verified registered contacts are permitted
if (typeof window !== 'undefined') {
  try {
    [
      'akram_whatsapp_profile',
      'akram_whatsapp_contacts',
      'akram_whatsapp_contacts_v2',
      'akram_whatsapp_messages',
      'akram_whatsapp_messages_v2',
      'akram_whatsapp_calls',
    ].forEach(legacyKey => window.localStorage?.removeItem(legacyKey));
  } catch {
    // ignore storage restrictions
  }
}

export const ChatProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [appPreferences, setAppPreferences] = useState<AppPreferences>(() => {
    const saved = safeStorage.getItem(STORAGE_KEYS.preferences);
    try {
      return saved
        ? { ...defaultPreferences, ...(JSON.parse(saved) as Partial<AppPreferences>) }
        : defaultPreferences;
    } catch {
      return defaultPreferences;
    }
  });
  const appPreferencesRef = useRef<AppPreferences>(appPreferences);

  const [userProfile, setUserProfile] = useState<UserProfile>(() => {
    const saved = safeStorage.getItem(STORAGE_KEYS.profile);
    const savedPrefsRaw = safeStorage.getItem(STORAGE_KEYS.preferences);
    let savedPrefs: Partial<AppPreferences> = {};
    try {
      savedPrefs = savedPrefsRaw ? (JSON.parse(savedPrefsRaw) as Partial<AppPreferences>) : {};
    } catch {
      savedPrefs = {};
    }
    try {
      const parsed = saved ? (JSON.parse(saved) as Partial<UserProfile>) : {};
      return {
        ...initialUserProfile,
        ...parsed,
        username: parsed.username || savedPrefs.username || undefined,
        email: parsed.email || savedPrefs.recoveryEmail || undefined,
        isCloudRegistered: false,
      };
    } catch {
      return initialUserProfile;
    }
  });

  const userProfileRef = useRef<UserProfile>(userProfile);
  useEffect(() => {
    userProfileRef.current = userProfile;
  }, [userProfile]);

  const [savedCloudContacts, setSavedCloudContacts] = useState<ChatContact[]>([]);
  const [chatThreadsA, setChatThreadsA] = useState<CloudChatThreadItem[]>([]);
  const [chatThreadsB, setChatThreadsB] = useState<CloudChatThreadItem[]>([]);
  const [activeContact, setActiveContactState] = useState<ChatContact | null>(null);
  const activeContactIdRef = useRef<string | null>(null);
  useEffect(() => {
    activeContactIdRef.current = activeContact?.id || null;
  }, [activeContact]);

  const [deletedForMeIds, setDeletedForMeIds] = useState<string[]>(() => {
    const saved = safeStorage.getItem(STORAGE_KEYS.deletedForMe);
    try {
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });
  const deletedForMeRef = useRef<Set<string>>(new Set(deletedForMeIds));
  useEffect(() => {
    deletedForMeRef.current = new Set(deletedForMeIds);
    safeStorage.setItem(STORAGE_KEYS.deletedForMe, JSON.stringify(deletedForMeIds.slice(-1000)));
  }, [deletedForMeIds]);

  const [localReadAt, setLocalReadAt] = useState<Record<string, number>>(() => {
    const saved = safeStorage.getItem(STORAGE_KEYS.localReadAt);
    try {
      return saved ? (JSON.parse(saved) as Record<string, number>) : {};
    } catch {
      return {};
    }
  });
  const localReadAtRef = useRef<Record<string, number>>(localReadAt);
  useEffect(() => {
    localReadAtRef.current = localReadAt;
    safeStorage.setItem(STORAGE_KEYS.localReadAt, JSON.stringify(localReadAt));
  }, [localReadAt]);

  const [messages, setMessages] = useState<Record<string, ChatMessage[]>>(() => {
    const savedGroups = safeStorage.getItem(STORAGE_KEYS.groupMessages);
    try {
      return savedGroups ? (JSON.parse(savedGroups) as Record<string, ChatMessage[]>) : {};
    } catch {
      return {};
    }
  });
  const localMediaCacheRef = useRef<Record<string, string>>({});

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

  const [activeTab, setActiveTabState] = useState<'chats' | 'status' | 'calls' | 'settings'>('chats');
  const lastMainTabRef = useRef<'chats' | 'status' | 'calls'>('chats');
  const setActiveTab = useCallback((tab: 'chats' | 'status' | 'calls' | 'settings') => {
    if (tab !== 'settings') {
      lastMainTabRef.current = tab;
    }
    setActiveTabState(tab);
  }, []);
  const exitSettings = useCallback(() => {
    setActiveTabState(lastMainTabRef.current || 'chats');
  }, []);
  const [themeMode, setThemeModeState] = useState<'dark' | 'light' | 'system'>(() => {
    const saved = safeStorage.getItem(STORAGE_KEYS.theme);
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
    return 'dark';
  });
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return true;
  });
  const theme: 'dark' | 'light' =
    themeMode === 'system' ? (systemPrefersDark ? 'dark' : 'light') : themeMode;
  const [callSession, setCallSession] = useState<CallSession | null>(null);
  const [isSafetyModalOpen, setIsSafetyModalOpen] = useState(false);
  const [selectedContactForSafety, setSelectedContactForSafety] = useState<ChatContact | null>(null);
  const [activeStoryIndex, setActiveStoryIndex] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [isAddStatusModalOpen, setIsAddStatusModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [activeFeatureSheet, setActiveFeatureSheet] = useState<FeatureSheetType | null>(null);

  // Integrated features persistent state
  const [localGroups, setLocalGroups] = useState<ChatContact[]>(() => {
    const saved = safeStorage.getItem(STORAGE_KEYS.groups);
    try {
      return saved ? (JSON.parse(saved) as ChatContact[]) : [];
    } catch {
      return [];
    }
  });

  const [communities, setCommunities] = useState<CommunityItem[]>(() => {
    const saved = safeStorage.getItem(STORAGE_KEYS.communities);
    try {
      return saved ? (JSON.parse(saved) as CommunityItem[]) : [];
    } catch {
      return [];
    }
  });

  const [broadcastLists, setBroadcastLists] = useState<BroadcastListItem[]>(() => {
    const saved = safeStorage.getItem(STORAGE_KEYS.broadcasts);
    try {
      return saved ? (JSON.parse(saved) as BroadcastListItem[]) : [];
    } catch {
      return [];
    }
  });

  const [linkedDevices, setLinkedDevices] = useState<LinkedDeviceItem[]>(() => {
    const saved = safeStorage.getItem(STORAGE_KEYS.devices);
    try {
      const parsed = saved ? (JSON.parse(saved) as LinkedDeviceItem[]) : [];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch {
      // ignore
    }
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const platformLabel = /Android/i.test(ua)
      ? 'Android Web'
      : /iPhone|iPad/i.test(ua)
      ? 'iOS Safari'
      : /Windows/i.test(ua)
      ? 'Windows Browser'
      : 'Web Session';
    return [getCurrentDeviceItem()];
  });

  const [starredMessageIds, setStarredMessageIds] = useState<string[]>(() => {
    const saved = safeStorage.getItem(STORAGE_KEYS.starred);
    try {
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [statusPrivacy, setStatusPrivacy] = useState<StatusPrivacyConfig>(() => {
    const saved = safeStorage.getItem(STORAGE_KEYS.statusPrivacy);
    try {
      return saved
        ? (JSON.parse(saved) as StatusPrivacyConfig)
        : { mode: 'contacts', excludedIds: [], includedIds: [] };
    } catch {
      return { mode: 'contacts', excludedIds: [], includedIds: [] };
    }
  });

  const [events, setEvents] = useState<AppEventItem[]>(() => {
    const saved = safeStorage.getItem(STORAGE_KEYS.events);
    try {
      return saved ? (JSON.parse(saved) as AppEventItem[]) : [];
    } catch {
      return [];
    }
  });

  // Firebase Auth + Verified Phone Registration state
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authToken, setAuthToken] = useState<string | null>(() => {
    const raw = safeStorage.getItem(STORAGE_KEYS.auth);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as { token?: string };
      return typeof parsed.token === 'string' ? parsed.token : null;
    } catch {
      return null;
    }
  });
  const [verifiedPhone, setVerifiedPhone] = useState<string | null>(() => {
    const raw = safeStorage.getItem(STORAGE_KEYS.auth);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as { phone?: string };
      return typeof parsed.phone === 'string' ? parsed.phone : null;
    } catch {
      return null;
    }
  });
  const [isAuthScreenOpen, setIsAuthScreenOpen] = useState<boolean>(() => {
    const raw = safeStorage.getItem(STORAGE_KEYS.auth);
    if (!raw) return true;
    try {
      const parsed = JSON.parse(raw) as { token?: string; phone?: string };
      return !(parsed.token && parsed.phone);
    } catch {
      return true;
    }
  });
  const [serverContacts, setServerContacts] = useState<ChatContact[]>([]);
  const authTokenRef = useRef<string | null>(authToken);
  useEffect(() => {
    authTokenRef.current = authToken;
  }, [authToken]);

  const isCloudRegistered = Boolean(
    (userProfile.isCloudRegistered || authToken) && (verifiedPhone || userProfile.phone)
  );

  // Sync contacts and messages from backend directory for phone-authenticated users
  const syncServerChats = useCallback(
    async (tokenOverride?: string): Promise<'ok' | 'unauthorized' | 'network_error'> => {
      const activeToken = tokenOverride || authTokenRef.current;
      if (!activeToken) return 'unauthorized';
      if (isLocalFallbackToken(activeToken)) return 'ok';

      try {
        const res = await fetch(buildApiUrl('/api/chats/sync'), {
          headers: { Authorization: `Bearer ${activeToken}` },
        });
        if (res.status === 401) {
          return 'unauthorized';
        }
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.success || !data.user) {
          return 'network_error';
        }

        const srvUser = data.user as {
          uid: string;
          phone: string;
          displayName: string;
          about: string;
          safetyNumber: string;
          username?: string;
          email?: string;
          avatar?: string;
          status: 'online' | 'offline';
        };

        setVerifiedPhone(srvUser.phone);
        const srvUsername = srvUser.username?.trim() ? srvUser.username.trim() : undefined;
        const srvEmail = srvUser.email?.trim() ? srvUser.email.trim() : undefined;
        setUserProfile(prev => {
          const rawSrvName = (srvUser.displayName || '').trim();
          const nextName = rawSrvName === 'مستخدم واتساب أكرم' ? '' : rawSrvName;
          const nextAvatar =
            srvUser.avatar || createSvgAvatar(nextName.slice(0, 2) || '؟', '#00a884');

          setStories(currStories => {
            let changed = false;
            const migrated = currStories.map(story => {
              if (
                story.contactId === 'user_akram' ||
                story.contactId === prev.id ||
                (prev.uid && story.contactId === prev.uid) ||
                story.contactId === srvUser.uid
              ) {
                const targetName = `حالتي (${nextName})`;
                if (
                  story.contactId !== srvUser.uid ||
                  story.contactName !== targetName ||
                  story.contactAvatar !== nextAvatar
                ) {
                  changed = true;
                  return {
                    ...story,
                    contactId: srvUser.uid,
                    contactName: targetName,
                    contactAvatar: nextAvatar,
                  };
                }
              }
              return story;
            });
            return changed ? migrated : currStories;
          });

          return {
            ...prev,
            id: srvUser.uid,
            uid: srvUser.uid,
            name: nextName,
            phone: srvUser.phone,
            about: srvUser.about !== undefined ? srvUser.about : 'أستخدم واتساب أكرم 🔒',
            safetyNumber: srvUser.safetyNumber || initialUserProfile.safetyNumber,
            status: srvUser.status || 'online',
            username: srvUsername,
            email: srvEmail,
            avatar: nextAvatar,
            isCloudRegistered: true,
          };
        });

        setAppPreferences(prevPrefs => {
          const targetUsername = srvUsername || '';
          const targetEmail = srvEmail || '';
          if (
            prevPrefs.username === targetUsername &&
            prevPrefs.recoveryEmail === targetEmail
          ) {
            return prevPrefs;
          }
          return {
            ...prevPrefs,
            username: targetUsername,
            recoveryEmail: targetEmail,
          };
        });

        setIsAuthScreenOpen(false);

        const rawMessagesByContact =
          data.messagesByContact && typeof data.messagesByContact === 'object'
            ? (data.messagesByContact as Record<string, ChatMessage[]>)
            : {};

        const openContactId = activeContactIdRef.current;
        const timerMode = appPreferencesRef.current.disappearingTimer;
        const now = Date.now();
        const filteredMessagesByContact: Record<string, ChatMessage[]> = {};
        for (const [cid, srvList] of Object.entries(rawMessagesByContact)) {
          filteredMessagesByContact[cid] = srvList
            .filter(
              m =>
                !deletedForMeRef.current.has(m.id) &&
                !isMessageExpired(m.timestamp, timerMode, now)
            )
            .map(m => ({
              ...m,
              mediaUrl: m.mediaUrl || localMediaCacheRef.current[m.id],
              status:
                openContactId === cid && m.senderId !== srvUser.uid && appPreferencesRef.current.readReceipts
                  ? 'read'
                  : m.status,
            }));
        }

        const mappedContacts: ChatContact[] = Array.isArray(data.contacts)
          ? data.contacts.map(
              (c: {
                uid: string;
                chatId: string;
                displayName: string;
                phone: string;
                about: string;
                avatar?: string;
                username?: string;
                safetyNumber: string;
                isOnline: boolean;
              }) => {
                const contactMsgs = filteredMessagesByContact[c.uid] || [];
                const readCutoff = localReadAtRef.current[c.uid] || 0;
                const unreadCount =
                  openContactId === c.uid
                    ? 0
                    : contactMsgs.filter(
                        m =>
                          m.senderId !== srvUser.uid &&
                          !m.isDeleted &&
                          m.status !== 'read' &&
                          m.timestamp > readCutoff
                      ).length;

                if (openContactId === c.uid) {
                  localReadAtRef.current = { ...localReadAtRef.current, [c.uid]: now };
                }

                if (
                  openContactId === c.uid &&
                  c.chatId &&
                  appPreferencesRef.current.readReceipts &&
                  contactMsgs.some(m => m.senderId !== srvUser.uid && !m.isDeleted && m.status !== 'read')
                ) {
                  void fetch(buildApiUrl(`/api/chats/${encodeURIComponent(c.chatId)}/read`), {
                    method: 'POST',
                    headers: { Authorization: `Bearer ${activeToken}` },
                  }).catch(() => undefined);
                }

                return {
                  id: c.uid,
                  registeredUid: c.uid,
                  chatId: c.chatId,
                  isRegistered: true,
                  username: c.username,
                  name: c.displayName,
                  phone: c.phone,
                  avatar: c.avatar || createSvgAvatar(c.displayName.slice(0, 2) || 'أ', '#00a884'),
                  about: c.about || 'أستخدم واتساب أكرم 🔒',
                  unreadCount,
                  isOnline: Boolean(c.isOnline),
                  lastSeen: c.isOnline ? 'متصل الآن' : 'مسجل وموثّق',
                  safetyNumber:
                    c.safetyNumber ||
                    '39481 02938 48192 84920 18293 84729 45920 18239 88301 92845 10293 84719',
                  publicKeyFingerprint: `ecdsa-p256:sha256:${c.uid.slice(0, 12)}`,
                };
              }
            )
          : [];
        setServerContacts(mappedContacts);

        if (openContactId) {
          const updatedOpen = mappedContacts.find(c => c.id === openContactId);
          if (updatedOpen) {
            setActiveContactState(prevActive => {
              if (!prevActive || prevActive.id !== updatedOpen.id) return prevActive;
              if (
                prevActive.name === updatedOpen.name &&
                prevActive.about === updatedOpen.about &&
                prevActive.avatar === updatedOpen.avatar &&
                prevActive.isOnline === updatedOpen.isOnline &&
                prevActive.safetyNumber === updatedOpen.safetyNumber &&
                prevActive.username === updatedOpen.username
              ) {
                return prevActive;
              }
              return { ...prevActive, ...updatedOpen, unreadCount: 0 };
            });
          }
        }

        if (Object.keys(filteredMessagesByContact).length > 0) {
          setMessages(prev => {
            const next: Record<string, ChatMessage[]> = { ...prev };
            for (const [cid, srvList] of Object.entries(filteredMessagesByContact)) {
              next[cid] = srvList;
            }
            return next;
          });
        }
        return 'ok';
      } catch {
        return 'network_error';
      }
    },
    []
  );

  // One-time startup purge of pre-production Firebase Auth IndexedDB & Service Worker caches
  useEffect(() => {
    let needsReset = false;
    try {
      needsReset = window.localStorage?.getItem('akram_whatsapp_needs_firebase_reset') === '1';
      if (needsReset) {
        window.localStorage?.removeItem('akram_whatsapp_needs_firebase_reset');
      }
    } catch {
      needsReset = false;
    }
    if (!needsReset) return;

    void cryptoService.clearSessionKeys().catch(() => undefined);
    void clearServiceWorkerCaches().catch(() => undefined);
    void signOut(auth).catch(() => undefined);
    setAuthToken(null);
    setVerifiedPhone(null);
    setServerContacts([]);
    setSavedCloudContacts([]);
    setChatThreadsA([]);
    setChatThreadsB([]);
    setMessages({});
    setActiveContactState(null);
    setUserProfile(initialUserProfile);
    setAppPreferences({ ...defaultPreferences });
    setIsAuthScreenOpen(true);
    window.dispatchEvent(new CustomEvent('akram:app-reset', { detail: { factoryReset: true } }));
  }, []);

  // Hydrate persisted phone-OTP session on startup and poll for live messages
  useEffect(() => {
    if (!authToken) return;
    if (isLocalFallbackToken(authToken)) {
      setIsAuthScreenOpen(false);
      setAuthReady(true);
      return;
    }

    let active = true;
    const clearExpiredSession = () => {
      try {
        window.localStorage?.removeItem(STORAGE_KEYS.auth);
        window.localStorage?.removeItem(STORAGE_KEYS.profile);
      } catch {
        // ignore
      }
      setAuthToken(null);
      setVerifiedPhone(null);
      setServerContacts([]);
      setMessages({});
      setActiveContactState(null);
      setUserProfile(initialUserProfile);
      setAppPreferences(prev =>
        prev.username || prev.recoveryEmail
          ? { ...prev, username: '', recoveryEmail: '' }
          : prev
      );
      setIsAuthScreenOpen(true);
    };

    void syncServerChats(authToken).then(status => {
      if (!active) return;
      if (status === 'unauthorized') {
        clearExpiredSession();
      }
      setAuthReady(true);
    });

    const interval = window.setInterval(() => {
      void syncServerChats(authToken).then(status => {
        if (active && status === 'unauthorized') {
          clearExpiredSession();
        }
      });
    }, 3000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [authToken, syncServerChats]);

  // Listen to Firebase Auth state changes and hydrate registered user profile when signed in with Google
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async user => {
      setFirebaseUser(user);
      if (!user) {
        setAuthReady(true);
        // Do NOT clear an active phone-verified Bearer session
        if (authTokenRef.current) {
          return;
        }
        setSavedCloudContacts([]);
        setChatThreadsA([]);
        setChatThreadsB([]);
        setMessages({});
        setActiveContactState(null);
        setVerifiedPhone(null);
        setUserProfile(initialUserProfile);
        setAppPreferences(prev =>
          prev.username || prev.recoveryEmail
            ? { ...prev, username: '', recoveryEmail: '' }
            : prev
        );
        setIsAuthScreenOpen(true);
        return;
      }

      try {
        const cloudProfile = await fetchMyUserProfile(user.uid);
        if (cloudProfile && cloudProfile.phoneVerified) {
          setVerifiedPhone(cloudProfile.phone);
          setUserProfile(prev => {
            const nextAvatar =
              prev.avatar || createSvgAvatar(cloudProfile.displayName.slice(0, 2) || 'أكرم', '#00a884');
            setStories(currStories =>
              currStories.map(s =>
                s.contactId === 'user_akram' || s.contactId === prev.id || s.contactId === user.uid
                  ? {
                      ...s,
                      contactId: user.uid,
                      contactName: `حالتي (${cloudProfile.displayName})`,
                      contactAvatar: nextAvatar,
                    }
                  : s
              )
            );
            return {
              ...prev,
              id: user.uid,
              uid: user.uid,
              email: cloudProfile.email || prev.email,
              name: cloudProfile.displayName,
              phone: cloudProfile.phone,
              phoneHash: cloudProfile.phoneHash,
              about: cloudProfile.about || prev.about,
              safetyNumber: cloudProfile.safetyNumber || prev.safetyNumber,
              avatar: nextAvatar,
              isCloudRegistered: true,
            };
          });
          if (cloudProfile.email) {
            setAppPreferences(prevPrefs =>
              prevPrefs.recoveryEmail ? prevPrefs : { ...prevPrefs, recoveryEmail: cloudProfile.email }
            );
          }
          setIsAuthScreenOpen(false);
        } else if (!authTokenRef.current) {
          setVerifiedPhone(null);
          setUserProfile(prev => ({
            ...prev,
            id: user.uid,
            uid: user.uid,
            email: user.email || '',
            name: user.displayName?.trim() || prev.name,
            phone: '',
            phoneHash: undefined,
            isCloudRegistered: false,
          }));
          setIsAuthScreenOpen(true);
        }
      } catch (err) {
        console.error('Failed loading user profile from Firestore:', err);
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, []);

  // Live Firestore sync for verified contacts and direct chat threads (strictly gated on registration)
  const registeredUid = firebaseUser?.uid || null;
  useEffect(() => {
    if (!authReady || !registeredUid || !isCloudRegistered) {
      return;
    }

    const contactsPath = `users/${registeredUid}/contacts`;
    const contactsQuery = query(collection(db, 'users', registeredUid, 'contacts'), limit(100));
    const unsubContacts = onSnapshot(
      contactsQuery,
      snapshot => {
        const list: ChatContact[] = snapshot.docs.map(docSnap => {
          const data = docSnap.data();
          const contactUid = String(data.contactUid || docSnap.id);
          const name = String(data.displayName || 'مستخدم مسجل');
          return {
            id: contactUid,
            registeredUid: contactUid,
            phoneHash: String(data.phoneHash || ''),
            chatId: getDeterministicChatId(registeredUid, contactUid),
            isRegistered: true,
            name,
            phone: String(data.phone || ''),
            avatar: createSvgAvatar(name.slice(0, 2) || 'أ', '#00a884'),
            about: String(data.about || 'أستخدم واتساب أكرم 🔒'),
            unreadCount: 0,
            isOnline: true,
            lastSeen: 'مسجل وموثّق',
            safetyNumber: String(
              data.safetyNumber ||
                '39481 02938 48192 84920 18293 84729 45920 18239 88301 92845 10293 84719'
            ),
            publicKeyFingerprint: `ecdsa-p256:sha256:${contactUid.slice(0, 12)}`,
          };
        });
        setSavedCloudContacts(list);
      },
      error => {
        handleFirestoreError(error, OperationType.LIST, contactsPath);
      }
    );

    const chatsPath = 'chats';
    const qA = query(collection(db, 'chats'), where('participantA', '==', registeredUid), limit(50));
    const unsubChatsA = onSnapshot(
      qA,
      snapshot => {
        const threads: CloudChatThreadItem[] = snapshot.docs.map(docSnap => {
          const data = docSnap.data();
          const otherUid = String(data.participantB || '');
          return {
            chatId: docSnap.id,
            otherUid,
            otherName: String(data.participantBName || 'مستخدم مسجل'),
            lastMessageText: String(data.lastMessageText || ''),
            lastSenderUid: String(data.lastSenderUid || ''),
            updatedAt: timestampToMillis(data.updatedAt),
          };
        });
        setChatThreadsA(threads);
      },
      error => {
        handleFirestoreError(error, OperationType.LIST, chatsPath);
      }
    );

    const qB = query(collection(db, 'chats'), where('participantB', '==', registeredUid), limit(50));
    const unsubChatsB = onSnapshot(
      qB,
      snapshot => {
        const threads: CloudChatThreadItem[] = snapshot.docs.map(docSnap => {
          const data = docSnap.data();
          const otherUid = String(data.participantA || '');
          return {
            chatId: docSnap.id,
            otherUid,
            otherName: String(data.participantAName || 'مستخدم مسجل'),
            lastMessageText: String(data.lastMessageText || ''),
            lastSenderUid: String(data.lastSenderUid || ''),
            updatedAt: timestampToMillis(data.updatedAt),
          };
        });
        setChatThreadsB(threads);
      },
      error => {
        handleFirestoreError(error, OperationType.LIST, chatsPath);
      }
    );

    return () => {
      unsubContacts();
      unsubChatsA();
      unsubChatsB();
    };
  }, [authReady, registeredUid, isCloudRegistered]);

  // Combine saved verified contacts with active verified chat threads & server directory contacts
  const contacts = useMemo<ChatContact[]>(() => {
    if (!isCloudRegistered) {
      return [];
    }

    const byUid = new Map<string, ChatContact>();
    for (const c of serverContacts) {
      byUid.set(c.id, c);
    }
    for (const c of savedCloudContacts) {
      byUid.set(c.id, c);
    }

    const allThreads = [...chatThreadsA, ...chatThreadsB];
    for (const thread of allThreads) {
      if (!thread.otherUid || thread.otherUid === registeredUid) continue;
      if (!byUid.has(thread.otherUid)) {
        const displayName = thread.otherName || 'مستخدم مسجل';
        byUid.set(thread.otherUid, {
          id: thread.otherUid,
          registeredUid: thread.otherUid,
          chatId: thread.chatId,
          isRegistered: true,
          name: displayName,
          phone: '',
          avatar: createSvgAvatar(displayName.slice(0, 2) || 'أ', '#00a884'),
          about: thread.lastMessageText || 'مستخدم مسجل في واتساب أكرم 🔒',
          unreadCount: 0,
          isOnline: true,
          lastSeen: 'مسجل وموثّق',
          safetyNumber: '39481 02938 48192 84920 18293 84729 45920 18239 88301 92845 10293 84719',
          publicKeyFingerprint: `ecdsa-p256:sha256:${thread.otherUid.slice(0, 12)}`,
        });
      }
    }

    for (const g of localGroups) {
      byUid.set(g.id, g);
    }

    return Array.from(byUid.values());
  }, [isCloudRegistered, registeredUid, serverContacts, savedCloudContacts, chatThreadsA, chatThreadsB, localGroups]);

  // Listen to messages of the currently open verified chat
  const activeChatId = activeContact?.chatId || null;
  const activeContactId = activeContact?.id || null;
  useEffect(() => {
    if (!authReady || !registeredUid || !isCloudRegistered || !activeChatId || !activeContactId) {
      return;
    }

    const messagesPath = `chats/${activeChatId}/messages`;
    const msgQuery = query(
      collection(db, 'chats', activeChatId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(100)
    );

    const unsubscribe = onSnapshot(
      msgQuery,
      snapshot => {
        const timerMode = appPreferencesRef.current.disappearingTimer;
        const now = Date.now();
        const cloudMessages: ChatMessage[] = snapshot.docs
          .map(docSnap => {
            const data = docSnap.data();
            const msgId = docSnap.id;
            return {
              id: msgId,
              senderId: String(data.senderUid || ''),
              receiverId: String(data.receiverUid || ''),
              content: String(data.content || ''),
              encryptedPayload:
                typeof data.ciphertext === 'string' && typeof data.iv === 'string'
                  ? {
                      ciphertext: data.ciphertext,
                      iv: data.iv,
                      algorithm: String(data.algorithm || 'AES-GCM-256'),
                    }
                  : undefined,
              timestamp: timestampToMillis(data.createdAt),
              status: 'delivered' as const,
              type: (data.type as MessageType) || 'text',
              mediaUrl: localMediaCacheRef.current[msgId],
              audioDuration: typeof data.audioDuration === 'number' ? data.audioDuration : undefined,
              isEncrypted: Boolean(data.isEncrypted ?? true),
              isDeleted: Boolean(data.isDeleted),
            };
          })
          .filter(
            m =>
              !deletedForMeRef.current.has(m.id) &&
              !isMessageExpired(m.timestamp, timerMode, now)
          );

        setMessages(prev => ({
          ...prev,
          [activeContactId]: cloudMessages,
        }));
      },
      error => {
        handleFirestoreError(error, OperationType.LIST, messagesPath);
      }
    );

    return () => unsubscribe();
  }, [authReady, registeredUid, isCloudRegistered, activeChatId, activeContactId]);

  // Enforce disappearing message timer across local & group chats when enabled
  useEffect(() => {
    const timerMode = appPreferences.disappearingTimer;
    if (timerMode === 'off') return;
    const pruneExpired = () => {
      const now = Date.now();
      setMessages(prev => {
        let changed = false;
        const next: Record<string, ChatMessage[]> = {};
        for (const [cid, list] of Object.entries(prev)) {
          const kept = list.filter(
            m => m.type === 'system' || !isMessageExpired(m.timestamp, timerMode, now)
          );
          if (kept.length !== list.length) {
            changed = true;
          }
          next[cid] = kept;
        }
        return changed ? next : prev;
      });
    };
    pruneExpired();
    const interval = window.setInterval(pruneExpired, 60_000);
    return () => clearInterval(interval);
  }, [appPreferences.disappearingTimer]);

  // Persist user non-sensitive preferences safely
  useEffect(() => {
    try {
      safeStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(userProfile));
    } catch {
      // ignore
    }
  }, [userProfile]);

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

  useEffect(() => {
    try {
      safeStorage.setItem(STORAGE_KEYS.groups, JSON.stringify(localGroups));
    } catch {
      // ignore
    }
  }, [localGroups]);

  useEffect(() => {
    try {
      const groupOnly: Record<string, ChatMessage[]> = {};
      for (const [k, v] of Object.entries(messages)) {
        if (k.startsWith('group_')) {
          groupOnly[k] = v;
        }
      }
      safeStorage.setItem(STORAGE_KEYS.groupMessages, JSON.stringify(groupOnly));
    } catch {
      // ignore
    }
  }, [messages]);

  useEffect(() => {
    try {
      safeStorage.setItem(STORAGE_KEYS.communities, JSON.stringify(communities));
    } catch {
      // ignore
    }
  }, [communities]);

  useEffect(() => {
    try {
      safeStorage.setItem(STORAGE_KEYS.broadcasts, JSON.stringify(broadcastLists));
    } catch {
      // ignore
    }
  }, [broadcastLists]);

  useEffect(() => {
    try {
      safeStorage.setItem(STORAGE_KEYS.devices, JSON.stringify(linkedDevices));
    } catch {
      // ignore
    }
  }, [linkedDevices]);

  useEffect(() => {
    try {
      safeStorage.setItem(STORAGE_KEYS.starred, JSON.stringify(starredMessageIds));
    } catch {
      // ignore
    }
  }, [starredMessageIds]);

  useEffect(() => {
    try {
      safeStorage.setItem(STORAGE_KEYS.statusPrivacy, JSON.stringify(statusPrivacy));
    } catch {
      // ignore
    }
  }, [statusPrivacy]);

  useEffect(() => {
    try {
      safeStorage.setItem(STORAGE_KEYS.events, JSON.stringify(events));
    } catch {
      // ignore
    }
  }, [events]);

  useEffect(() => {
    appPreferencesRef.current = appPreferences;
    try {
      safeStorage.setItem(STORAGE_KEYS.preferences, JSON.stringify(appPreferences));
    } catch {
      // ignore
    }
  }, [appPreferences]);

  // Track OS/browser color scheme changes when themeMode is 'system' and cross-tab theme updates
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    const handleMediaChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEYS.theme && (e.newValue === 'dark' || e.newValue === 'light' || e.newValue === 'system')) {
        setThemeModeState(e.newValue);
      }
    };
    if (mq) {
      setSystemPrefersDark(mq.matches);
      mq.addEventListener?.('change', handleMediaChange);
    }
    window.addEventListener('storage', handleStorage);
    return () => {
      mq?.removeEventListener?.('change', handleMediaChange);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  // Persist theme mode & synchronize HTML classes, colorScheme, meta theme-color, and language attribute
  useEffect(() => {
    try {
      safeStorage.setItem(STORAGE_KEYS.theme, themeMode);
      const root = document.documentElement;
      root.classList.remove('dark', 'light');
      root.classList.add(theme);
      root.style.colorScheme = theme;
      root.lang = appPreferences.appLanguage || 'ar';
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) {
        metaTheme.setAttribute('content', theme === 'dark' ? '#111b21' : '#f0f2f5');
      }
    } catch {
      // ignore
    }
  }, [theme, themeMode, appPreferences.appLanguage]);

  const setActiveContact = useCallback(
    (contact: ChatContact | null) => {
      setActiveContactState(contact);
      if (!contact) return;

      const now = Date.now();
      setLocalReadAt(prev => ({ ...prev, [contact.id]: now }));

      if (appPreferencesRef.current.readReceipts) {
        setMessages(prev => {
          const list = prev[contact.id];
          if (!Array.isArray(list)) return prev;
          let changed = false;
          const updated = list.map(m => {
            if (m.senderId !== userProfile.id && m.senderId !== userProfile.uid && !m.isDeleted && m.status !== 'read') {
              changed = true;
              return { ...m, status: 'read' as const };
            }
            return m;
          });
          return changed ? { ...prev, [contact.id]: updated } : prev;
        });

        const activeToken = authTokenRef.current;
        if (activeToken && !isLocalFallbackToken(activeToken) && contact.chatId) {
          void fetch(buildApiUrl(`/api/chats/${encodeURIComponent(contact.chatId)}/read`), {
            method: 'POST',
            headers: { Authorization: `Bearer ${activeToken}` },
          }).catch(() => undefined);
        }
      }

      setServerContacts(prev =>
        prev.map(c => (c.id === contact.id && c.unreadCount > 0 ? { ...c, unreadCount: 0 } : c))
      );
      setLocalGroups(prev =>
        prev.map(g => (g.id === contact.id && g.unreadCount > 0 ? { ...g, unreadCount: 0 } : g))
      );
    },
    [userProfile.id, userProfile.uid]
  );

  const setThemeMode = useCallback((mode: 'dark' | 'light' | 'system') => {
    setThemeModeState(mode);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeModeState(prev => {
      const currentResolved =
        prev === 'system'
          ? typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches
            ? 'dark'
            : 'light'
          : prev;
      return currentResolved === 'dark' ? 'light' : 'dark';
    });
  }, []);

  const createAvatarFromInitials = useCallback((name: string, color: string) => {
    const cleaned = name.trim();
    const label = cleaned ? cleaned.slice(0, 4) : 'أكرم';
    return createSvgAvatar(label, color);
  }, []);

  const updateUserProfile = useCallback(
    (updates: Partial<UserProfile>) => {
      setUserProfile(prev => {
        const cleanedEmail =
          updates.email !== undefined ? updates.email.trim() || undefined : prev.email;
        const cleanedUsername =
          updates.username !== undefined
            ? updates.username.trim().toLowerCase() || undefined
            : prev.username;

        const next: UserProfile = {
          ...prev,
          ...updates,
          name: updates.name !== undefined ? updates.name.trim() || prev.name : prev.name,
          phone: updates.phone !== undefined ? updates.phone.trim() || prev.phone : prev.phone,
          about: updates.about !== undefined ? updates.about.trim() : prev.about,
          email: cleanedEmail,
          username: cleanedUsername,
        };

        if (updates.email !== undefined || updates.username !== undefined) {
          setAppPreferences(currPrefs => ({
            ...currPrefs,
            ...(updates.email !== undefined ? { recoveryEmail: cleanedEmail || '' } : {}),
            ...(updates.username !== undefined ? { username: cleanedUsername || '' } : {}),
          }));
        }

        if (
          auth.currentUser &&
          prev.isCloudRegistered &&
          prev.uid &&
          prev.phoneHash &&
          (updates.name !== undefined ||
            updates.about !== undefined ||
            updates.safetyNumber !== undefined)
        ) {
          void updateMyCloudProfile({
            uid: prev.uid,
            phoneHash: prev.phoneHash,
            displayName: next.name,
            about: next.about,
            safetyNumber: next.safetyNumber,
          }).catch(err => console.error('Cloud profile update failed:', err));
        }

        if (authTokenRef.current && !isLocalFallbackToken(authTokenRef.current)) {
          void fetch(buildApiUrl('/api/users/me'), {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authTokenRef.current}`,
            },
            body: JSON.stringify({
              displayName: next.name,
              about: next.about,
              status: next.status,
              safetyNumber: next.safetyNumber,
              ...(updates.avatar !== undefined ? { avatar: next.avatar } : {}),
              ...(updates.email !== undefined ? { email: cleanedEmail || '' } : {}),
              ...(updates.username !== undefined ? { username: cleanedUsername || '' } : {}),
            }),
          }).catch(() => undefined);
        }

        setStories(currStories =>
          currStories.map(story =>
            story.contactId === prev.id ||
            (prev.uid && story.contactId === prev.uid) ||
            story.contactId === 'user_akram'
              ? {
                  ...story,
                  contactId: next.id,
                  contactName: `حالتي (${next.name})`,
                  contactAvatar: next.avatar,
                }
              : story
          )
        );

        setSelectedContactForSafety(currSafety => {
          if (!currSafety) return currSafety;
          if (currSafety.id === prev.id || (prev.uid && currSafety.id === prev.uid)) {
            return {
              ...currSafety,
              name: next.name,
              phone: next.phone,
              avatar: next.avatar,
              about: next.about,
              isOnline: next.status === 'online',
              lastSeen: next.status === 'online' ? 'متصل الآن' : 'غير متصل',
              safetyNumber: next.safetyNumber,
            };
          }
          return currSafety;
        });

        return next;
      });
    },
    []
  );

  const resetUserProfile = useCallback(() => {
    setUserProfile(prev => {
      const preservedName = prev.isCloudRegistered && prev.name && prev.name !== 'مستخدم واتساب أكرم'
        ? prev.name
        : '';
      const next: UserProfile = {
        ...initialUserProfile,
        id: prev.uid || initialUserProfile.id,
        uid: prev.uid,
        name: preservedName,
        avatar: createSvgAvatar(preservedName.slice(0, 2) || '؟', '#00a884'),
        email: prev.email,
        phone: prev.phone,
        phoneHash: prev.phoneHash,
        safetyNumber: prev.safetyNumber || initialUserProfile.safetyNumber,
        isCloudRegistered: prev.isCloudRegistered,
        username: undefined,
      };

      setAppPreferences(currPrefs => ({
        ...currPrefs,
        username: '',
      }));

      setStories(currStories =>
        currStories.map(story =>
          story.contactId === prev.id ||
          (prev.uid && story.contactId === prev.uid) ||
          story.contactId === 'user_akram'
            ? {
                ...story,
                contactId: next.id,
                contactName: `حالتي (${next.name || 'أنا'})`,
                contactAvatar: next.avatar,
              }
            : story
        )
      );

      if (auth.currentUser && prev.isCloudRegistered && prev.uid && prev.phoneHash) {
        void updateMyCloudProfile({
          uid: prev.uid,
          phoneHash: prev.phoneHash,
          displayName: next.name || 'مستخدم جديد',
          about: next.about,
          safetyNumber: next.safetyNumber,
        }).catch(err => console.error('Cloud profile reset sync failed:', err));
      }

      if (authTokenRef.current && !isLocalFallbackToken(authTokenRef.current)) {
        void fetch(buildApiUrl('/api/users/me'), {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authTokenRef.current}`,
          },
          body: JSON.stringify({
            displayName: next.name,
            about: next.about,
            status: next.status,
            avatar: next.avatar,
            username: '',
          }),
        }).catch(() => undefined);
      }

      return next;
    });
  }, []);

  const clearAllAppData = useCallback(
    async (options?: { factoryReset?: boolean }): Promise<void> => {
      const factoryReset = Boolean(options?.factoryReset);
      const activeToken = authTokenRef.current;
      const currentUser = auth.currentUser;

      // 1. Clear server-side contacts, chats, and optionally deregister account
      if (activeToken && !isLocalFallbackToken(activeToken)) {
        await fetch(buildApiUrl('/api/users/me/reset'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${activeToken}`,
          },
          body: JSON.stringify({ deleteAccount: factoryReset }),
        }).catch(() => undefined);
      }

      // 2. Clear Firestore contacts and registered phone lookup when signed in with Firebase Auth
      if (currentUser) {
        await clearMyCloudContacts(currentUser.uid).catch(() => undefined);
        if (factoryReset && userProfileRef.current.phoneHash) {
          await deleteMyRegisteredPhone(
            currentUser.uid,
            userProfileRef.current.phoneHash
          ).catch(() => undefined);
        }
      }

      // 3. Clear in-memory encryption session keys and Service Worker caches
      await cryptoService.clearSessionKeys().catch(() => undefined);
      await clearServiceWorkerCaches().catch(() => undefined);

      // 4. Reset all in-memory UI and data state
      setCallHistory([]);
      setStories([]);
      setActiveContactState(null);
      setActiveStoryIndex(null);
      setSearchQuery('');
      setMessages({});
      setLocalGroups([]);
      setCommunities([]);
      setBroadcastLists([]);
      setStarredMessageIds([]);
      setEvents([]);
      setLinkedDevices([getCurrentDeviceItem()]);
      setDeletedForMeIds([]);
      setLocalReadAt({});
      setStatusPrivacy({ mode: 'contacts', excludedIds: [], includedIds: [] });
      setSavedCloudContacts([]);
      setChatThreadsA([]);
      setChatThreadsB([]);
      setServerContacts([]);
      setActiveFeatureSheet(null);
      setIsProfileModalOpen(false);
      setIsSafetyModalOpen(false);
      setSelectedContactForSafety(null);
      setIsAddStatusModalOpen(false);
      localMediaCacheRef.current = {};
      setActiveTab('chats');
      setAppPreferences({ ...defaultPreferences });

      if (factoryReset) {
        setThemeModeState('dark');
        setAuthToken(null);
        setVerifiedPhone(null);
        setUserProfile(initialUserProfile);
        try {
          await signOut(auth);
        } catch {
          // ignore
        }
        setIsAuthScreenOpen(true);
      } else {
        setUserProfile(prev =>
          prev.isCloudRegistered
            ? {
                ...initialUserProfile,
                id: prev.uid || initialUserProfile.id,
                uid: prev.uid,
                phone: prev.phone,
                phoneHash: prev.phoneHash,
                safetyNumber: prev.safetyNumber || initialUserProfile.safetyNumber,
                isCloudRegistered: prev.isCloudRegistered,
              }
            : initialUserProfile
        );
      }

      // 5. Remove all local storage and session storage entries
      try {
        [
          STORAGE_KEYS.calls,
          STORAGE_KEYS.stories,
          STORAGE_KEYS.groups,
          STORAGE_KEYS.groupMessages,
          STORAGE_KEYS.communities,
          STORAGE_KEYS.broadcasts,
          STORAGE_KEYS.devices,
          STORAGE_KEYS.starred,
          STORAGE_KEYS.statusPrivacy,
          STORAGE_KEYS.events,
          STORAGE_KEYS.preferences,
          STORAGE_KEYS.deletedForMe,
          STORAGE_KEYS.localReadAt,
          STORAGE_KEYS.securityLock,
          ...(factoryReset ? [STORAGE_KEYS.auth, STORAGE_KEYS.profile, STORAGE_KEYS.theme] : []),
          'akram_whatsapp_profile',
          'akram_whatsapp_contacts',
          'akram_whatsapp_contacts_v2',
          'akram_whatsapp_messages',
          'akram_whatsapp_messages_v2',
          'akram_whatsapp_calls',
        ].forEach(k => window.localStorage?.removeItem(k));
        window.sessionStorage?.removeItem('google_contacts_access_token');
        window.dispatchEvent(
          new CustomEvent('akram:app-reset', { detail: { factoryReset } })
        );
      } catch {
        // ignore
      }
    },
    [setActiveTab]
  );

  const signInWithGoogle = useCallback(async (): Promise<{
    success: boolean;
    alreadyRegistered?: boolean;
    error?: string;
  }> => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const user = cred.user;
      setFirebaseUser(user);

      const credential = GoogleAuthProvider.credentialFromResult(cred);
      if (credential?.accessToken) {
        try {
          window.sessionStorage.setItem('google_contacts_access_token', credential.accessToken);
        } catch {
          // ignore
        }
      }

      const existing = await fetchMyUserProfile(user.uid);
      if (existing && existing.phoneVerified) {
        setVerifiedPhone(existing.phone);
        setUserProfile(prev => {
          const isCustomPhoto = Boolean(
            prev.avatar && !prev.avatar.startsWith('data:image/svg+xml')
          );
          return {
            ...prev,
            id: user.uid,
            uid: user.uid,
            email: existing.email,
            name: existing.displayName,
            phone: existing.phone,
            phoneHash: existing.phoneHash,
            about: existing.about || prev.about,
            safetyNumber: existing.safetyNumber || prev.safetyNumber,
            avatar: isCustomPhoto
              ? prev.avatar
              : createSvgAvatar(existing.displayName.slice(0, 2) || '؟', '#00a884'),
            isCloudRegistered: true,
          };
        });
        setIsAuthScreenOpen(false);
        return { success: true, alreadyRegistered: true };
      }

      setUserProfile(prev => ({
        ...prev,
        id: user.uid,
        uid: user.uid,
        email: user.email || '',
        name: user.displayName?.trim() || prev.name,
        isCloudRegistered: false,
      }));
      return { success: true, alreadyRegistered: false };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('popup-closed-by-user') || msg.includes('cancelled-popup-request')) {
        return { success: false, error: 'تم إغلاق نافذة تسجيل الدخول قبل إتمام العملية.' };
      }
      if (msg.includes('popup-blocked')) {
        return {
          success: false,
          error: 'المتصفح منع النافذة المنبثقة. يرجى السماح بالنوافذ المنبثقة ثم المحاولة مرة أخرى.',
        };
      }
      return {
        success: false,
        error: 'تعذر تسجيل الدخول عبر Google. يرجى المحاولة مرة أخرى.',
      };
    }
  }, []);

  const completePhoneAuth = useCallback(
    async (
      token: string,
      phone: string,
      displayName?: string
    ): Promise<{ success: boolean; error?: string }> => {
      const currentUser = auth.currentUser;
      const cleanedPhone = normalizePhoneToE164(phone, '+967') || phone.trim();
      const nameToUse = (displayName || userProfile.name || '').trim() || 'مستخدم جديد';
      const emailToUse = userProfile.email || appPreferencesRef.current.recoveryEmail || '';
      const usernameToUse = userProfile.username || appPreferencesRef.current.username || '';
      const hasCustomPhoto = Boolean(
        userProfile.avatar && !userProfile.avatar.startsWith('data:image/svg+xml')
      );
      const avatarToUse = hasCustomPhoto
        ? userProfile.avatar
        : createSvgAvatar(nameToUse.slice(0, 2) || '؟', '#00a884');
      let resolvedUid = userProfile.uid || `u_${cleanedPhone.replace(/\D/g, '') || Date.now()}`;

      // 1. Register user in backend directory if using a server-signed session token
      if (!isLocalFallbackToken(token)) {
        try {
          const regRes = await fetch(buildApiUrl('/api/users/register'), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              displayName: nameToUse,
              about: userProfile.about,
              safetyNumber: userProfile.safetyNumber,
              status: userProfile.status,
              username: usernameToUse,
              email: emailToUse,
              avatar: avatarToUse,
            }),
          });
          const regData = await regRes.json().catch(() => null);
          if (regRes.ok && regData?.user?.uid) {
            resolvedUid = String(regData.user.uid);
          }
        } catch {
          // Continue cleanly
        }
      }

      // If switching to a different phone/account, clear old account's contact/chat cache
      if (verifiedPhone && verifiedPhone !== cleanedPhone) {
        setServerContacts([]);
        setActiveContactState(null);
        setMessages(prev => {
          const next: Record<string, ChatMessage[]> = {};
          for (const [k, v] of Object.entries(prev)) {
            if (k.startsWith('group_')) next[k] = v;
          }
          return next;
        });
      }

      // 2. Also persist in Firestore when signed in via Firebase Google Auth
      if (currentUser) {
        try {
          const registered = await registerVerifiedUserInFirestore({
            user: currentUser,
            phone: cleanedPhone,
            displayName: nameToUse,
            about: userProfile.about,
            safetyNumber: userProfile.safetyNumber,
          });

          safeStorage.setItem(
            STORAGE_KEYS.auth,
            JSON.stringify({ token, phone: registered.phone, uid: currentUser.uid })
          );
          setAuthToken(token);
          setVerifiedPhone(registered.phone);
          setUserProfile(prev => {
            const nextAvatar = hasCustomPhoto
              ? prev.avatar
              : createSvgAvatar(registered.displayName.slice(0, 2) || '؟', '#00a884');
            setStories(currStories =>
              currStories.map(s =>
                s.contactId === 'user_akram' || s.contactId === prev.id || s.contactId === currentUser.uid
                  ? {
                      ...s,
                      contactId: currentUser.uid,
                      contactName: `حالتي (${registered.displayName})`,
                      contactAvatar: nextAvatar,
                    }
                  : s
              )
            );
            return {
              ...prev,
              id: currentUser.uid,
              uid: currentUser.uid,
              email: registered.email || prev.email,
              name: registered.displayName,
              phone: registered.phone,
              phoneHash: registered.phoneHash,
              about: registered.about,
              safetyNumber: registered.safetyNumber,
              avatar: nextAvatar,
              isCloudRegistered: true,
            };
          });
          setIsAuthScreenOpen(false);
          if (!isLocalFallbackToken(token)) {
            void syncServerChats(token);
          }
          return { success: true };
        } catch (cloudErr) {
          console.warn('Firestore cloud registration notice:', cloudErr);
        }
      }

      // 3. Direct phone-verified session persistence
      safeStorage.setItem(
        STORAGE_KEYS.auth,
        JSON.stringify({ token, phone: cleanedPhone, uid: resolvedUid })
      );
      setAuthToken(token);
      setVerifiedPhone(cleanedPhone);
      setUserProfile(prev => {
        const nextAvatar = avatarToUse;
        setStories(currStories =>
          currStories.map(s =>
            s.contactId === 'user_akram' || s.contactId === prev.id || s.contactId === resolvedUid
              ? {
                  ...s,
                  contactId: resolvedUid,
                  contactName: `حالتي (${nameToUse})`,
                  contactAvatar: nextAvatar,
                }
              : s
          )
        );
        return {
          ...prev,
          id: resolvedUid,
          uid: resolvedUid,
          name: nameToUse,
          phone: cleanedPhone,
          phoneHash: `ph_${cleanedPhone.replace(/\D/g, '')}`,
          avatar: nextAvatar,
          isCloudRegistered: true,
        };
      });
      setIsAuthScreenOpen(false);
      if (!isLocalFallbackToken(token)) {
        void syncServerChats(token);
      }
      return { success: true };
    },
    [
      userProfile.name,
      userProfile.about,
      userProfile.safetyNumber,
      userProfile.uid,
      userProfile.status,
      userProfile.email,
      userProfile.username,
      userProfile.avatar,
      verifiedPhone,
      syncServerChats,
    ]
  );

  const logoutAuth = useCallback(async () => {
    const activeToken = authTokenRef.current || authToken;
    if (activeToken && !isLocalFallbackToken(activeToken)) {
      try {
        await fetch(buildApiUrl('/api/auth/logout'), {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${activeToken}`,
          },
        });
      } catch {
        // Ignore network errors during logout cleanup
      }
    }
    try {
      window.localStorage?.removeItem(STORAGE_KEYS.auth);
      window.localStorage?.removeItem(STORAGE_KEYS.profile);
    } catch {
      // ignore
    }
    try {
      await signOut(auth);
    } catch {
      // ignore signOut fallback
    }
    setAuthToken(null);
    setVerifiedPhone(null);
    setServerContacts([]);
    setSavedCloudContacts([]);
    setChatThreadsA([]);
    setChatThreadsB([]);
    setMessages({});
    setActiveContactState(null);
    setUserProfile(initialUserProfile);
    setAppPreferences(prev =>
      prev.username || prev.recoveryEmail
        ? { ...prev, username: '', recoveryEmail: '' }
        : prev
    );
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
        return prev;
      }
      return prev.map(s => (s.id === storyId ? { ...s, viewed: true } : s));
    });
  }, []);

  /**
   * Strictly verifies target phone number against verified directory before allowing chat creation.
   */
  const addContact = useCallback(
    async (
      rawPhone: string,
      customAlias?: string,
      defaultDial: string = '+967'
    ): Promise<AddContactResult> => {
      const currentUser = auth.currentUser;
      const activeToken = authTokenRef.current;
      if ((!currentUser && !activeToken) || !isCloudRegistered) {
        return {
          success: false,
          error: 'يجب تسجيل الدخول وتوثيق رقم هاتفك بالتطبيق أولاً قبل بدء أي محادثة.',
        };
      }

      const normalizedPhone = normalizePhoneToE164(rawPhone, defaultDial);
      if (!normalizedPhone) {
        return {
          success: false,
          error: 'يرجى إدخال رقم هاتف دولي صحيح بدون أصفار بادئة مع رمز الدولة.',
        };
      }

      if (verifiedPhone && normalizedPhone === verifiedPhone) {
        return {
          success: false,
          error: 'لا يمكنك بدء محادثة مع رقم هاتفك الشخصي.',
        };
      }

      // 1. Verify against backend phone directory when signed in via phone OTP
      if (activeToken) {
        try {
          const res = await fetch(buildApiUrl('/api/contacts/add'), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${activeToken}`,
            },
            body: JSON.stringify({
              phone: normalizedPhone,
              alias: customAlias?.trim() || undefined,
            }),
          });
          const data = await res.json().catch(() => ({}));
          if (res.ok && data?.success && data.contact) {
            const c = data.contact as {
              uid: string;
              phone: string;
              displayName: string;
              about: string;
              avatar?: string;
              username?: string;
              safetyNumber: string;
              isOnline: boolean;
            };
            const verifiedContact: ChatContact = {
              id: c.uid,
              registeredUid: c.uid,
              chatId: String(data.chatId || ''),
              isRegistered: true,
              username: c.username,
              name: c.displayName,
              phone: c.phone,
              avatar: c.avatar || createSvgAvatar(c.displayName.slice(0, 2) || 'أ', '#00a884'),
              about: c.about || 'أستخدم واتساب أكرم 🔒',
              unreadCount: 0,
              isOnline: Boolean(c.isOnline),
              lastSeen: c.isOnline ? 'متصل الآن' : 'مسجل وموثّق',
              safetyNumber:
                c.safetyNumber ||
                '39481 02938 48192 84920 18293 84729 45920 18239 88301 92845 10293 84719',
              publicKeyFingerprint: `ecdsa-p256:sha256:${c.uid.slice(0, 12)}`,
            };
            setServerContacts(prev => {
              const filtered = prev.filter(item => item.id !== verifiedContact.id);
              return [verifiedContact, ...filtered];
            });
            setActiveContact(verifiedContact);
            void syncServerChats(activeToken);
            return { success: true };
          }

          if (!currentUser) {
            return {
              success: false,
              error:
                data?.message ||
                `لا يمكن بدء الدردشة: الرقم ${normalizedPhone} غير مسجل في واتساب أكرم. يجب على الشخص التسجيل وتوثيق رقمه في التطبيق أولاً.`,
            };
          }
        } catch {
          if (!currentUser) {
            return {
              success: false,
              error: 'تعذر التحقق من تسجيل المستخدم في الخادم. يرجى المحاولة مرة أخرى.',
            };
          }
        }
      }

      // 2. Firestore verification when Firebase Google auth is active
      if (!currentUser) {
        return {
          success: false,
          error: 'تعذر التحقق من تسجيل المستخدم.',
        };
      }

      try {
        const registeredTarget = await lookupRegisteredUserByPhone(normalizedPhone);
        if (!registeredTarget) {
          return {
            success: false,
            error: `لا يمكن بدء الدردشة: الرقم ${normalizedPhone} غير مسجل في واتساب أكرم. يجب على الشخص التسجيل وتوثيق رقمه في التطبيق أولاً.`,
          };
        }

        if (registeredTarget.ownerUid === currentUser.uid) {
          return {
            success: false,
            error: 'لا يمكنك بدء محادثة مع حسابك الشخصي.',
          };
        }

        const { chatId } = await createVerifiedContactAndChat({
          currentUid: currentUser.uid,
          currentDisplayName: userProfile.name,
          target: registeredTarget,
          customAlias,
        });

        const contactDisplayName =
          customAlias && customAlias.trim()
            ? customAlias.trim()
            : registeredTarget.displayName;

        const verifiedContact: ChatContact = {
          id: registeredTarget.ownerUid,
          registeredUid: registeredTarget.ownerUid,
          phoneHash: registeredTarget.phoneHash,
          chatId,
          isRegistered: true,
          name: contactDisplayName,
          phone: registeredTarget.phone,
          avatar: createSvgAvatar(contactDisplayName.slice(0, 2) || 'أ', '#00a884'),
          about: registeredTarget.about || 'أستخدم واتساب أكرم 🔒',
          unreadCount: 0,
          isOnline: true,
          lastSeen: 'مسجل وموثّق',
          safetyNumber: registeredTarget.safetyNumber,
          publicKeyFingerprint: `ecdsa-p256:sha256:${registeredTarget.ownerUid.slice(0, 12)}`,
        };

        setActiveContact(verifiedContact);
        return { success: true };
      } catch (err) {
        console.error('Failed verifying contact registration:', err);
        return {
          success: false,
          error: 'تعذر التحقق من تسجيل المستخدم في قاعدة البيانات. يرجى المحاولة مرة أخرى.',
        };
      }
    },
    [isCloudRegistered, verifiedPhone, userProfile.name, syncServerChats]
  );

  const sendMessageToContact = useCallback(
    async (
      target: ChatContact,
      content: string,
      type: MessageType = 'text',
      mediaUrl?: string,
      audioDuration?: number
    ): Promise<boolean> => {
      const currentUser = auth.currentUser;
      const activeToken = authTokenRef.current;
      const isLocalGroup = Boolean(target.isGroup || target.id.startsWith('group_'));

      if (!isCloudRegistered && !isLocalGroup) {
        return false;
      }
      if (!isLocalGroup && appPreferencesRef.current.blockedContactIds.includes(target.id)) {
        return false;
      }
      if (!isLocalGroup && (!target.isRegistered || !target.registeredUid || !target.chatId || (!currentUser && !activeToken))) {
        return false;
      }

      const contactId = target.id;
      const senderUid = currentUser?.uid || userProfile.id;
      const receiverUid = target.registeredUid || contactId;
      const msgId = `msg_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
      const displayContent = type === 'image' ? `📷 صورة: ${content}` : content;

      let encryptedPayload: { ciphertext: string; iv: string; algorithm: string } | undefined;
      try {
        encryptedPayload = await cryptoService.encrypt(content, contactId);
      } catch {
        // fallback
      }

      if (mediaUrl) {
        localMediaCacheRef.current[msgId] = mediaUrl;
      }

      const optimisticMsg: ChatMessage = {
        id: msgId,
        senderId: senderUid,
        receiverId: receiverUid,
        content: displayContent,
        encryptedPayload,
        timestamp: Date.now(),
        status: isLocalGroup ? 'delivered' : 'sent',
        type,
        mediaUrl,
        audioDuration,
        isEncrypted: true,
        isDeleted: false,
      };

      setMessages(prev => ({
        ...prev,
        [contactId]: [...(prev[contactId] || []), optimisticMsg],
      }));

      if (isLocalGroup) {
        if (appPreferencesRef.current.messageSounds && appPreferencesRef.current.groupSounds) {
          try {
            audioService.playSentSound();
          } catch {
            // audio fallback
          }
        }
        return true;
      }

      try {
        if (activeToken && target.chatId) {
          const res = await fetch(buildApiUrl(`/api/chats/${encodeURIComponent(target.chatId)}/messages`), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${activeToken}`,
            },
            body: JSON.stringify({
              id: msgId,
              content: displayContent,
              type,
              mediaUrl,
              encryptedPayload,
              audioDuration,
            }),
          });
          if (res.ok) {
            void syncServerChats(activeToken);
          }
        }

        if (currentUser && target.chatId && target.registeredUid) {
          await sendCloudMessage({
            chatId: target.chatId,
            messageId: msgId,
            senderUid: currentUser.uid,
            receiverUid: target.registeredUid,
            content: displayContent,
            type,
            encryptedPayload,
            audioDuration,
          });
        }

        if (appPreferencesRef.current.messageSounds) {
          try {
            audioService.playSentSound();
          } catch {
            // audio fallback
          }
        }
        return true;
      } catch (err) {
        console.error('Failed sending message to registered contact:', err);
        return false;
      }
    },
    [isCloudRegistered, userProfile.id, syncServerChats]
  );

  /**
   * Send encrypted message strictly to a verified registered user chat or local group
   */
  const sendMessage = useCallback(
    async (
      content: string,
      type: MessageType = 'text',
      mediaUrl?: string,
      audioDuration?: number
    ) => {
      if (!activeContact) return;
      await sendMessageToContact(activeContact, content, type, mediaUrl, audioDuration);
    },
    [activeContact, sendMessageToContact]
  );

  const replyToStory = useCallback(
    async (contactId: string, storyText: string, replyMessage: string) => {
      if (appPreferencesRef.current.blockedContactIds.includes(contactId)) {
        return;
      }
      const currentUser = auth.currentUser;
      const activeToken = authTokenRef.current;
      const contact = contacts.find(c => c.id === contactId);
      if (
        !contact ||
        !contact.isRegistered ||
        !contact.registeredUid ||
        !contact.chatId ||
        (!currentUser && !activeToken) ||
        !isCloudRegistered
      ) {
        return;
      }

      setActiveContact(contact);
      const snippet = storyText.length > 40 ? storyText.substring(0, 40) + '...' : storyText;
      const formattedContent = `[رد على الحالة: "${snippet}"]\n${replyMessage}`;
      const msgId = `reply_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

      let encryptedPayload: { ciphertext: string; iv: string; algorithm: string } | undefined;
      try {
        encryptedPayload = await cryptoService.encrypt(formattedContent, contactId);
      } catch {
        // fallback
      }

      if (activeToken) {
        await fetch(buildApiUrl(`/api/chats/${encodeURIComponent(contact.chatId)}/messages`), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${activeToken}`,
          },
          body: JSON.stringify({
            id: msgId,
            content: formattedContent,
            type: 'text',
            encryptedPayload,
          }),
        }).catch(() => undefined);
        void syncServerChats(activeToken);
      }

      if (currentUser) {
        await sendCloudMessage({
          chatId: contact.chatId,
          messageId: msgId,
          senderUid: currentUser.uid,
          receiverUid: contact.registeredUid,
          content: formattedContent,
          type: 'text',
          encryptedPayload,
        });
      }

      try {
        audioService.playSentSound();
      } catch {
        // fallback
      }
    },
    [contacts, isCloudRegistered, syncServerChats, setActiveContact]
  );

  const deleteChat = useCallback(
    async (contactId: string) => {
      // Remove starred IDs belonging to messages in this chat
      setMessages(prev => {
        const deletedMsgs = prev[contactId] || [];
        if (deletedMsgs.length > 0) {
          const msgIdSet = new Set(deletedMsgs.map(m => m.id));
          setStarredMessageIds(curr => curr.filter(id => !msgIdSet.has(id)));
        }
        const copy = { ...prev };
        delete copy[contactId];
        return copy;
      });

      // Clean up linked references across Communities, Broadcasts, and Events
      if (contactId.startsWith('group_')) {
        setLocalGroups(prev => prev.filter(g => g.id !== contactId));
        setCommunities(prev =>
          prev.map(comm => ({
            ...comm,
            groupIds: comm.groupIds.filter(gid => gid !== contactId),
          }))
        );
      } else {
        const currentUser = auth.currentUser;
        const activeToken = authTokenRef.current;
        if (activeToken && isCloudRegistered) {
          await fetch(buildApiUrl(`/api/contacts/${encodeURIComponent(contactId)}`), {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${activeToken}` },
          }).catch(() => undefined);
          setServerContacts(prev => prev.filter(c => c.id !== contactId));
        }
        if (currentUser && isCloudRegistered) {
          await deleteCloudContact(currentUser.uid, contactId).catch(err =>
            console.error('Failed deleting contact:', err)
          );
        }
        setBroadcastLists(prev =>
          prev.map(list => ({
            ...list,
            recipientIds: list.recipientIds.filter(rid => rid !== contactId),
          }))
        );
      }

      setEvents(prev =>
        prev.map(ev => (ev.chatId === contactId ? { ...ev, chatId: undefined } : ev))
      );
      setActiveContactState(prevActive => (prevActive?.id === contactId ? null : prevActive));
    },
    [isCloudRegistered]
  );

  const deleteMessage = useCallback(
    async (contactId: string, messageId: string, mode: 'me' | 'everyone' = 'me') => {
      setStarredMessageIds(prev => prev.filter(id => id !== messageId));
      const targetContact = contacts.find(c => c.id === contactId) || activeContact;
      const activeToken = authTokenRef.current;
      if (mode === 'everyone' && targetContact?.chatId && isCloudRegistered) {
        if (activeToken) {
          await fetch(
            buildApiUrl(
              `/api/chats/${encodeURIComponent(targetContact.chatId)}/messages/${encodeURIComponent(
                messageId
              )}/delete`
            ),
            {
              method: 'PATCH',
              headers: { Authorization: `Bearer ${activeToken}` },
            }
          ).catch(() => undefined);
          void syncServerChats(activeToken);
        }
        if (auth.currentUser) {
          await markCloudMessageDeleted(targetContact.chatId, messageId).catch(err =>
            console.error('Failed marking message deleted:', err)
          );
        }
        return;
      }

      setDeletedForMeIds(prev => (prev.includes(messageId) ? prev : [...prev, messageId]));
      setMessages(prev => {
        const list = prev[contactId] || [];
        return {
          ...prev,
          [contactId]: list.filter(m => m.id !== messageId),
        };
      });
    },
    [contacts, activeContact, isCloudRegistered, syncServerChats]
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

  /**
   * Start Outgoing Audio or Video Call strictly with registered contact
   */
  const startCall = useCallback(
    (contact: ChatContact, type: CallType) => {
      if (!contact.isRegistered || !isCloudRegistered) return;
      if (appPreferencesRef.current.blockedContactIds.includes(contact.id)) return;
      if (appPreferencesRef.current.callRingtone) {
        try {
          audioService.startOutgoingRingtone();
        } catch {
          // fallback
        }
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
    },
    [isCloudRegistered]
  );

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

  // Integrated WhatsApp Overflow Menu Features
  const createGroup = useCallback(
    (name: string, memberIds: string[], description?: string): ChatContact => {
      const cleanedName = name.trim() || 'مجموعة جديدة';
      const groupId = `group_${Date.now()}`;
      const newGroup: ChatContact = {
        id: groupId,
        isRegistered: true,
        isGroup: true,
        memberIds,
        name: cleanedName,
        phone: `${memberIds.length + 1} أعضاء`,
        avatar: createSvgAvatar(cleanedName.slice(0, 2) || 'مج', '#0d9488'),
        about: description?.trim() || `مجموعة مشفرة (${memberIds.length + 1} مشاركين)`,
        unreadCount: 0,
        isOnline: true,
        lastSeen: 'مجموعة نشطة',
        safetyNumber: userProfile.safetyNumber,
        publicKeyFingerprint: `group:aes256:${groupId.slice(-8)}`,
      };
      setLocalGroups(prev => [newGroup, ...prev]);
      const sysMsg: ChatMessage = {
        id: `sys_${Date.now()}`,
        senderId: 'system',
        receiverId: groupId,
        content: `تم إنشاء المجموعة "${cleanedName}" وتأمينها بتشفير طرف إلى طرف`,
        timestamp: Date.now(),
        status: 'read',
        type: 'system',
        isEncrypted: true,
      };
      setMessages(prev => ({ ...prev, [groupId]: [sysMsg] }));
      setActiveContact(newGroup);
      return newGroup;
    },
    [userProfile.safetyNumber]
  );

  const createCommunity = useCallback(
    (name: string, description: string, groupIds: string[]): CommunityItem => {
      const item: CommunityItem = {
        id: `comm_${Date.now()}`,
        name: name.trim() || 'مجتمع جديد',
        description: description.trim() || 'مجتمع يجمع المجموعات ذات الصلة',
        groupIds,
        createdAt: Date.now(),
      };
      setCommunities(prev => [item, ...prev]);
      return item;
    },
    []
  );

  const sendCommunityAnnouncement = useCallback(
    async (communityId: string, text: string): Promise<number> => {
      const comm = communities.find(c => c.id === communityId);
      if (!comm || !text.trim()) return 0;
      let sent = 0;
      for (const gid of comm.groupIds) {
        const target = contacts.find(c => c.id === gid);
        if (target) {
          const ok = await sendMessageToContact(target, `[إعلان من مجتمع ${comm.name}]\n${text.trim()}`);
          if (ok) sent += 1;
        }
      }
      return sent;
    },
    [communities, contacts, sendMessageToContact]
  );

  const createBroadcastList = useCallback(
    (name: string, recipientIds: string[]): BroadcastListItem => {
      const item: BroadcastListItem = {
        id: `bcast_${Date.now()}`,
        name: name.trim() || `قائمة رسائل جماعية (${recipientIds.length})`,
        recipientIds,
        createdAt: Date.now(),
      };
      setBroadcastLists(prev => [item, ...prev]);
      return item;
    },
    []
  );

  const sendBroadcastMessage = useCallback(
    async (listId: string, text: string): Promise<number> => {
      const list = broadcastLists.find(b => b.id === listId);
      if (!list || !text.trim()) return 0;
      let sent = 0;
      for (const rid of list.recipientIds) {
        const target = contacts.find(c => c.id === rid);
        if (target) {
          const ok = await sendMessageToContact(target, text.trim());
          if (ok) sent += 1;
        }
      }
      setBroadcastLists(prev =>
        prev.map(b => (b.id === listId ? { ...b, lastSentAt: Date.now() } : b))
      );
      return sent;
    },
    [broadcastLists, contacts, sendMessageToContact]
  );

  const linkNewDevice = useCallback(
    (deviceName: string, platform: string = 'Companion Device'): LinkedDeviceItem => {
      const device: LinkedDeviceItem = {
        id: `dev_${Date.now()}`,
        name: deviceName.trim() || 'جهاز مرتبط جديد',
        platform,
        linkedAt: Date.now(),
        lastActiveAt: Date.now(),
        isCurrent: false,
      };
      setLinkedDevices(prev => [device, ...prev]);
      return device;
    },
    []
  );

  const unlinkDevice = useCallback((deviceId: string) => {
    setLinkedDevices(prev => prev.filter(d => d.id !== deviceId || d.isCurrent));
  }, []);

  const toggleStarMessage = useCallback((messageId: string) => {
    setStarredMessageIds(prev =>
      prev.includes(messageId) ? prev.filter(id => id !== messageId) : [messageId, ...prev]
    );
  }, []);

  const getContactUnreadCount = useCallback(
    (contactId: string, baseUnread: number = 0): number => {
      if (activeContactIdRef.current === contactId) return 0;
      const readCutoff = localReadAt[contactId] || 0;
      const contactMsgs = messages[contactId] || [];
      const unreadMsgs = contactMsgs.filter(
        m =>
          m.senderId !== userProfile.id &&
          m.senderId !== userProfile.uid &&
          !m.isDeleted &&
          m.status !== 'read' &&
          m.timestamp > readCutoff
      ).length;
      if (readCutoff > 0 && contactMsgs.length > 0) {
        return unreadMsgs;
      }
      return Math.max(baseUnread, unreadMsgs);
    },
    [localReadAt, messages, userProfile.id, userProfile.uid]
  );

  const markAllChatsRead = useCallback((): number => {
    const now = Date.now();
    let updatedCount = 0;
    const readPatch: Record<string, number> = {};
    for (const c of contacts) {
      readPatch[c.id] = now;
    }
    setLocalReadAt(prev => ({ ...prev, ...readPatch }));

    setMessages(prev => {
      const next: Record<string, ChatMessage[]> = {};
      for (const [cid, list] of Object.entries(prev)) {
        readPatch[cid] = now;
        next[cid] = list.map(m => {
          if (m.senderId !== userProfile.id && m.senderId !== userProfile.uid && m.status !== 'read') {
            updatedCount += 1;
            return { ...m, status: 'read' };
          }
          return m;
        });
      }
      return next;
    });
    const activeToken = authTokenRef.current;
    setServerContacts(prev =>
      prev.map(c => {
        if (c.unreadCount > 0) updatedCount += c.unreadCount;
        if (
          activeToken &&
          !isLocalFallbackToken(activeToken) &&
          c.chatId &&
          appPreferencesRef.current.readReceipts
        ) {
          void fetch(buildApiUrl(`/api/chats/${encodeURIComponent(c.chatId)}/read`), {
            method: 'POST',
            headers: { Authorization: `Bearer ${activeToken}` },
          }).catch(() => undefined);
        }
        return { ...c, unreadCount: 0 };
      })
    );
    setLocalGroups(prev =>
      prev.map(g => {
        if (g.unreadCount > 0) updatedCount += g.unreadCount;
        return { ...g, unreadCount: 0 };
      })
    );
    return updatedCount;
  }, [contacts, userProfile.id, userProfile.uid]);

  const clearCallHistory = useCallback(() => {
    setCallHistory([]);
  }, []);

  const updateStatusPrivacy = useCallback((config: StatusPrivacyConfig) => {
    setStatusPrivacy(config);
  }, []);

  const createEvent = useCallback(
    (event: Omit<AppEventItem, 'id' | 'createdAt' | 'rsvp'>): AppEventItem => {
      const item: AppEventItem = {
        ...event,
        id: `evt_${Date.now()}`,
        rsvp: 'going',
        createdAt: Date.now(),
      };
      setEvents(prev => [item, ...prev]);
      return item;
    },
    []
  );

  const updateEventRsvp = useCallback((eventId: string, rsvp: AppEventItem['rsvp']) => {
    setEvents(prev => prev.map(ev => (ev.id === eventId ? { ...ev, rsvp } : ev)));
  }, []);

  const deleteEvent = useCallback((eventId: string) => {
    setEvents(prev => prev.filter(ev => ev.id !== eventId));
  }, []);

  const updateAppPreferences = useCallback((updates: Partial<AppPreferences>) => {
    setAppPreferences(prev => ({ ...prev, ...updates }));
    if (updates.username !== undefined || updates.recoveryEmail !== undefined) {
      setUserProfile(prevProfile => ({
        ...prevProfile,
        ...(updates.username !== undefined
          ? { username: updates.username.trim().toLowerCase() || undefined }
          : {}),
        ...(updates.recoveryEmail !== undefined
          ? { email: updates.recoveryEmail.trim() || undefined }
          : {}),
      }));
    }
    if (
      (updates.username !== undefined || updates.recoveryEmail !== undefined) &&
      authTokenRef.current &&
      !isLocalFallbackToken(authTokenRef.current)
    ) {
      void fetch(buildApiUrl('/api/users/me'), {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authTokenRef.current}`,
        },
        body: JSON.stringify({
          ...(updates.username !== undefined ? { username: updates.username } : {}),
          ...(updates.recoveryEmail !== undefined ? { email: updates.recoveryEmail } : {}),
        }),
      }).catch(() => undefined);
    }
  }, []);

  const toggleBlockContact = useCallback((contactId: string) => {
    setAppPreferences(prev => {
      const exists = prev.blockedContactIds.includes(contactId);
      return {
        ...prev,
        blockedContactIds: exists
          ? prev.blockedContactIds.filter(id => id !== contactId)
          : [...prev.blockedContactIds, contactId],
      };
    });
  }, []);

  const exportChatsBackup = useCallback(() => {
    try {
      const payload = {
        app: 'akram-whatsapp',
        version: '1.2.0',
        exportedAt: new Date().toISOString(),
        user: {
          name: userProfile.name,
          phone: userProfile.phone,
        },
        contactsCount: contacts.length,
        groups: localGroups,
        messages,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `akram-whatsapp-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      // ignore download errors
    }
  }, [userProfile.name, userProfile.phone, contacts.length, localGroups, messages]);

  const clearChatMedia = useCallback((contactId: string): number => {
    let clearedCount = 0;
    setMessages(prev => {
      const msgs = prev[contactId];
      if (!Array.isArray(msgs)) return prev;
      const updated = msgs.map(m => {
        if (m.mediaUrl) {
          clearedCount += 1;
          delete localMediaCacheRef.current[m.id];
          return { ...m, mediaUrl: undefined };
        }
        return m;
      });
      return { ...prev, [contactId]: updated };
    });
    return clearedCount;
  }, []);

  const importChatsBackup = useCallback(
    async (jsonData: string): Promise<{ success: boolean; count: number; error?: string }> => {
      try {
        const parsed = JSON.parse(jsonData);
        if (!parsed || typeof parsed !== 'object') {
          return { success: false, count: 0, error: 'ملف النسخة الاحتياطية غير صالح.' };
        }
        const incomingMessages = parsed.messages;
        if (!incomingMessages || typeof incomingMessages !== 'object') {
          return { success: false, count: 0, error: 'لا يحتوي الملف على سجل رسائل صالح.' };
        }

        let messageCount = 0;
        setMessages(prev => {
          const merged: Record<string, ChatMessage[]> = { ...prev };
          for (const [contactId, msgs] of Object.entries(incomingMessages)) {
            if (Array.isArray(msgs)) {
              merged[contactId] = msgs;
              messageCount += msgs.length;
            }
          }
          safeStorage.setItem(STORAGE_KEYS.groupMessages, JSON.stringify(merged));
          return merged;
        });

        if (Array.isArray(parsed.groups) && parsed.groups.length > 0) {
          setLocalGroups(prev => {
            const existingIds = new Set(prev.map(g => g.id));
            const newGroups = (parsed.groups as ChatContact[]).filter(g => !existingIds.has(g.id));
            const mergedGroups = [...prev, ...newGroups];
            safeStorage.setItem(STORAGE_KEYS.groups, JSON.stringify(mergedGroups));
            return mergedGroups;
          });
        }

        return { success: true, count: messageCount };
      } catch (err) {
        return {
          success: false,
          count: 0,
          error: err instanceof Error ? err.message : 'فشل قراءة ملف النسخة الاحتياطية.',
        };
      }
    },
    []
  );

  const resetNetworkStats = useCallback(() => {
    setAppPreferences(prev => ({
      ...prev,
      networkStatsResetDate: Date.now(),
    }));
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
      exitSettings,
      stories,
      callSession,
      startCall,
      answerCall,
      endCall,
      toggleMute,
      toggleVideo,
      theme,
      themeMode,
      setThemeMode,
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
      firebaseUser,
      authReady,
      isCloudRegistered,
      isPhoneVerified: Boolean(isCloudRegistered && verifiedPhone),
      verifiedPhone,
      isAuthScreenOpen,
      setIsAuthScreenOpen,
      signInWithGoogle,
      completePhoneAuth,
      logoutAuth,
      activeFeatureSheet,
      setActiveFeatureSheet,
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
      markAllChatsRead,
      statusPrivacy,
      updateStatusPrivacy,
      events,
      createEvent,
      updateEventRsvp,
      deleteEvent,
      sendMessageToContact,
      appPreferences,
      updateAppPreferences,
      toggleBlockContact,
      exportChatsBackup,
      importChatsBackup,
      clearChatMedia,
      resetNetworkStats,
      getContactUnreadCount,
      clearCallHistory,
    }),
    [
      userProfile,
      contacts,
      activeContact,
      setActiveContact,
      messages,
      sendMessage,
      callHistory,
      activeTab,
      setActiveTab,
      exitSettings,
      stories,
      callSession,
      startCall,
      answerCall,
      endCall,
      toggleMute,
      toggleVideo,
      theme,
      themeMode,
      setThemeMode,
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
      firebaseUser,
      authReady,
      isCloudRegistered,
      verifiedPhone,
      isAuthScreenOpen,
      signInWithGoogle,
      completePhoneAuth,
      logoutAuth,
      activeFeatureSheet,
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
      markAllChatsRead,
      statusPrivacy,
      updateStatusPrivacy,
      events,
      createEvent,
      updateEventRsvp,
      deleteEvent,
      sendMessageToContact,
      appPreferences,
      updateAppPreferences,
      toggleBlockContact,
      exportChatsBackup,
      importChatsBackup,
      clearChatMedia,
      resetNetworkStats,
      getContactUnreadCount,
      clearCallHistory,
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
