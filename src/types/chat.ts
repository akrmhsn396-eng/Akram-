export interface UserProfile {
  id: string;
  uid?: string;
  email?: string;
  username?: string;
  name: string;
  phone: string;
  phoneHash?: string;
  avatar: string;
  about: string;
  status: 'online' | 'offline';
  safetyNumber: string;
  isCloudRegistered?: boolean;
}

export type MessageType = 'text' | 'image' | 'audio' | 'system';
export type MessageStatus = 'sent' | 'delivered' | 'read';

export interface ChatMessage {
  id: string;
  senderId: string;
  receiverId: string;
  content: string; // Plaintext content shown in UI
  encryptedPayload?: {
    ciphertext: string; // Base64
    iv: string; // Base64
    algorithm: string;
  };
  timestamp: number;
  status: MessageStatus;
  type: MessageType;
  mediaUrl?: string;
  audioDuration?: number;
  isEncrypted: boolean;
  isDeleted?: boolean;
  isStarred?: boolean;
}

export interface ChatContact {
  id: string;
  registeredUid?: string;
  phoneHash?: string;
  chatId?: string;
  isRegistered?: boolean;
  isGroup?: boolean;
  memberIds?: string[];
  username?: string;
  name: string;
  phone: string;
  avatar: string;
  about: string;
  unreadCount: number;
  isOnline: boolean;
  lastSeen: string;
  safetyNumber: string; // 60-digit fingerprint formatted in 12 blocks of 5 digits
  publicKeyFingerprint: string;
}

export type CallType = 'audio' | 'video';
export type CallDirection = 'incoming' | 'outgoing' | 'missed';

export interface CallRecord {
  id: string;
  contactId: string;
  contactName: string;
  contactAvatar: string;
  type: CallType;
  direction: CallDirection;
  timestamp: number;
  duration?: number; // In seconds
}

export interface StoryViewer {
  contactId: string;
  contactName: string;
  contactAvatar: string;
  viewedAt: number;
}

export interface StatusStory {
  id: string;
  contactId: string;
  contactName: string;
  contactAvatar: string;
  imageUrl?: string;
  videoUrl?: string;
  mediaType?: 'text' | 'image' | 'video';
  videoDuration?: number; // In seconds (up to 180s = 3 mins)
  text?: string;
  backgroundColor?: string;
  timestamp: number;
  viewed: boolean;
  viewers?: StoryViewer[];
}

export interface CallSession {
  isActive: boolean;
  type: CallType;
  contact: ChatContact;
  isIncoming: boolean;
  isConnecting: boolean;
  connectedAt?: number;
  isMuted: boolean;
  isVideoOff: boolean;
  isSpeakerOn: boolean;
}

export interface CommunityItem {
  id: string;
  name: string;
  description: string;
  groupIds: string[];
  createdAt: number;
}

export interface BroadcastListItem {
  id: string;
  name: string;
  recipientIds: string[];
  createdAt: number;
  lastSentAt?: number;
}

export interface LinkedDeviceItem {
  id: string;
  name: string;
  platform: string;
  linkedAt: number;
  lastActiveAt: number;
  isCurrent?: boolean;
}

export interface StatusPrivacyConfig {
  mode: 'contacts' | 'except' | 'only';
  excludedIds: string[];
  includedIds: string[];
}

export interface AppEventItem {
  id: string;
  title: string;
  dateTime: string;
  location: string;
  description: string;
  chatId?: string;
  rsvp: 'going' | 'maybe' | 'declined';
  createdAt: number;
}

export type FeatureSheetType =
  | 'new-group'
  | 'new-community'
  | 'broadcast-lists'
  | 'linked-devices'
  | 'starred-messages'
  | 'status-privacy'
  | 'events';

export interface AppPreferences {
  securityNotifications: boolean;
  disappearingTimer: 'off' | '24h' | '7d' | '90d';
  readReceipts: boolean;
  enterIsSend: boolean;
  messageSounds: boolean;
  groupSounds: boolean;
  callRingtone: boolean;
  autoDownloadWifi: boolean;
  autoDownloadMobile: boolean;
  familyRestrictUnknown: boolean;
  familySafeMedia: boolean;
  highContrast: boolean;
  reduceMotion: boolean;
  largeChatText: boolean;
  chatWallpaper: 'default' | 'emerald' | 'midnight' | 'obsidian';
  appLanguage: 'ar' | 'en';
  blockedContactIds: string[];
  recoveryEmail?: string;
  // Storage & Network preferences matching WhatsApp screens
  lowDataForCalls: boolean;
  proxyEnabled: boolean;
  proxyHost?: string;
  proxyPort?: string;
  mediaUploadQuality: 'standard' | 'hd';
  autoDownloadQuality: 'auto' | 'standard' | 'hd';
  autoDownloadMobileTypes: ('photos' | 'audio' | 'videos' | 'docs')[];
  autoDownloadWifiTypes: ('photos' | 'audio' | 'videos' | 'docs')[];
  autoDownloadRoamingTypes: ('photos' | 'audio' | 'videos' | 'docs')[];
  networkStatsResetDate?: number;
  privacyLastSeen: 'all' | 'contacts' | 'nobody';
  privacyProfilePhoto: 'all' | 'contacts' | 'nobody';
  privacyAbout: 'all' | 'contacts' | 'nobody';
  privacyLinks: 'all' | 'contacts' | 'nobody';
  privacyGroups: 'all' | 'contacts';
  privacyLiveLocation: boolean;
  privacySilenceUnknownCalls: boolean;
  privacyCameraEffects: boolean;
  privacyAdvancedIp: boolean;
  passkeyEnabled: boolean;
  username?: string;
  usernameReachability: 'all' | 'contacts' | 'nobody';
}

