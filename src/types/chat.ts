export interface UserProfile {
  id: string;
  uid?: string;
  email?: string;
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
}

export interface ChatContact {
  id: string;
  registeredUid?: string;
  phoneHash?: string;
  chatId?: string;
  isRegistered?: boolean;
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
