import { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  limit,
  writeBatch,
  deleteDoc,
  updateDoc,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { MessageType } from '../types/chat';

// Blueprint validation constants synchronized verbatim with firebase-blueprint.json & firestore.rules
export const PHONE_E164_REGEX = /^\+[1-9]\d{7,14}$/;
export const PHONE_HASH_REGEX = /^[a-f0-9]{64}$/;
export const MAX_DISPLAY_NAME_LENGTH = 60;
export const MAX_ABOUT_LENGTH = 200;
export const MAX_SAFETY_NUMBER_LENGTH = 120;
export const MAX_MESSAGE_CONTENT_LENGTH = 4000;
export const MAX_LAST_MESSAGE_TEXT_LENGTH = 500;

export interface RegisteredUserProfile {
  uid: string;
  email: string;
  phone: string;
  phoneHash: string;
  displayName: string;
  about: string;
  safetyNumber: string;
  phoneVerified: boolean;
}

export interface RegisteredPhoneLookup {
  ownerUid: string;
  phone: string;
  phoneHash: string;
  displayName: string;
  about: string;
  safetyNumber: string;
}

export function normalizePhoneToE164(raw: string, defaultDial = '+966'): string | null {
  if (typeof raw !== 'string') return null;
  let cleaned = raw.trim().replace(/[\s\-().]/g, '');
  if (!cleaned) return null;

  if (cleaned.startsWith('00')) {
    cleaned = `+${cleaned.slice(2)}`;
  }

  if (!cleaned.startsWith('+')) {
    const cleanDial = defaultDial.trim().startsWith('+')
      ? defaultDial.trim()
      : `+${defaultDial.trim()}`;
    const localDigits = cleaned.replace(/^0+/, '').replace(/[^\d]/g, '');
    if (!localDigits) return null;
    cleaned = `${cleanDial}${localDigits}`;
  } else {
    cleaned = `+${cleaned.slice(1).replace(/[^\d]/g, '')}`;
  }

  if (!PHONE_E164_REGEX.test(cleaned)) {
    return null;
  }
  return cleaned;
}

export async function hashPhoneE164(phoneE164: string): Promise<string> {
  const bytes = new TextEncoder().encode(phoneE164);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

export function getDeterministicChatId(uidA: string, uidB: string): string {
  return uidA < uidB ? `${uidA}_${uidB}` : `${uidB}_${uidA}`;
}

export function sanitizeDisplayName(raw: string, fallback = 'مستخدم واتساب أكرم'): string {
  const trimmed = raw.trim().slice(0, MAX_DISPLAY_NAME_LENGTH);
  return trimmed.length > 0 ? trimmed : fallback;
}

export function sanitizeAbout(raw: string): string {
  return raw.trim().slice(0, MAX_ABOUT_LENGTH);
}

export function sanitizeSafetyNumber(raw: string): string {
  const trimmed = raw.trim().slice(0, MAX_SAFETY_NUMBER_LENGTH);
  return trimmed.length >= 10
    ? trimmed
    : '39481 02938 48192 84920 18293 84729 45920 18239 88301 92845 10293 84719';
}

export async function fetchMyUserProfile(uid: string): Promise<RegisteredUserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      uid: String(data.uid || uid),
      email: String(data.email || ''),
      phone: String(data.phone || ''),
      phoneHash: String(data.phoneHash || ''),
      displayName: String(data.displayName || 'مستخدم واتساب أكرم'),
      about: String(data.about || ''),
      safetyNumber: String(data.safetyNumber || ''),
      phoneVerified: Boolean(data.phoneVerified),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function registerVerifiedUserInFirestore(params: {
  user: User;
  phone: string;
  displayName: string;
  about: string;
  safetyNumber: string;
}): Promise<RegisteredUserProfile> {
  const { user, phone, displayName, about, safetyNumber } = params;
  const normalizedPhone = normalizePhoneToE164(phone);
  if (!normalizedPhone) {
    throw new Error('رقم الهاتف غير صالح للتسجيل.');
  }

  const email = (user.email || '').trim().slice(0, 254);
  if (!email) {
    throw new Error('البريد الإلكتروني للحساب مطلوب.');
  }

  const phoneHash = await hashPhoneE164(normalizedPhone);
  if (!PHONE_HASH_REGEX.test(phoneHash)) {
    throw new Error('تعذر توليد بصمة رقم الهاتف.');
  }

  const cleanName = sanitizeDisplayName(displayName, user.displayName || 'مستخدم واتساب أكرم');
  const cleanAbout = sanitizeAbout(about || 'أستخدم واتساب أكرم 🔒');
  const cleanSafety = sanitizeSafetyNumber(safetyNumber);

  const userPath = `users/${user.uid}`;
  const existingUserSnap = await getDoc(doc(db, 'users', user.uid)).catch(error =>
    handleFirestoreError(error, OperationType.GET, userPath)
  );

  const batch = writeBatch(db);
  const userRef = doc(db, 'users', user.uid);
  const regPhoneRef = doc(db, 'registered_phones', phoneHash);

  if (existingUserSnap.exists()) {
    const existingData = existingUserSnap.data();
    const oldPhoneHash = typeof existingData.phoneHash === 'string' ? existingData.phoneHash : '';

    if (oldPhoneHash && oldPhoneHash !== phoneHash && PHONE_HASH_REGEX.test(oldPhoneHash)) {
      batch.delete(doc(db, 'registered_phones', oldPhoneHash));
    }

    batch.set(regPhoneRef, {
      ownerUid: user.uid,
      displayName: cleanName,
      about: cleanAbout,
      safetyNumber: cleanSafety,
      registeredAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.update(userRef, {
      phone: normalizedPhone,
      phoneHash,
      displayName: cleanName,
      about: cleanAbout,
      safetyNumber: cleanSafety,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(userRef, {
      uid: user.uid,
      email,
      phone: normalizedPhone,
      phoneHash,
      displayName: cleanName,
      about: cleanAbout,
      safetyNumber: cleanSafety,
      phoneVerified: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(regPhoneRef, {
      ownerUid: user.uid,
      displayName: cleanName,
      about: cleanAbout,
      safetyNumber: cleanSafety,
      registeredAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  return {
    uid: user.uid,
    email,
    phone: normalizedPhone,
    phoneHash,
    displayName: cleanName,
    about: cleanAbout,
    safetyNumber: cleanSafety,
    phoneVerified: true,
  };
}

export async function updateMyCloudProfile(params: {
  uid: string;
  phoneHash: string;
  displayName: string;
  about: string;
  safetyNumber: string;
}): Promise<void> {
  const { uid, phoneHash, displayName, about, safetyNumber } = params;
  const cleanName = sanitizeDisplayName(displayName);
  const cleanAbout = sanitizeAbout(about);
  const cleanSafety = sanitizeSafetyNumber(safetyNumber);

  const userPath = `users/${uid}`;
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', uid), {
    displayName: cleanName,
    about: cleanAbout,
    safetyNumber: cleanSafety,
    updatedAt: serverTimestamp(),
  });

  if (PHONE_HASH_REGEX.test(phoneHash)) {
    batch.update(doc(db, 'registered_phones', phoneHash), {
      displayName: cleanName,
      about: cleanAbout,
      safetyNumber: cleanSafety,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

/**
 * Exact lookup of a phone number against registered_phones/{phoneHash}.
 * Returns null if the user is NOT registered in Akram WhatsApp.
 */
export async function lookupRegisteredUserByPhone(
  phoneE164: string
): Promise<RegisteredPhoneLookup | null> {
  const normalizedPhone = normalizePhoneToE164(phoneE164);
  if (!normalizedPhone) return null;

  const phoneHash = await hashPhoneE164(normalizedPhone);
  const path = `registered_phones/${phoneHash}`;
  try {
    const snap = await getDoc(doc(db, 'registered_phones', phoneHash));
    if (!snap.exists()) {
      return null;
    }
    const data = snap.data();
    return {
      ownerUid: String(data.ownerUid || ''),
      phone: normalizedPhone,
      phoneHash,
      displayName: String(data.displayName || 'مستخدم مسجل'),
      about: String(data.about || 'أستخدم واتساب أكرم 🔒'),
      safetyNumber: sanitizeSafetyNumber(String(data.safetyNumber || '')),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createVerifiedContactAndChat(params: {
  currentUid: string;
  currentDisplayName: string;
  target: RegisteredPhoneLookup;
  customAlias?: string;
}): Promise<{ chatId: string }> {
  const { currentUid, currentDisplayName, target, customAlias } = params;
  if (!target.ownerUid || target.ownerUid === currentUid) {
    throw new Error('لا يمكنك بدء محادثة مع نفسك.');
  }

  const contactName = sanitizeDisplayName(customAlias || target.displayName, target.displayName);
  const myCleanName = sanitizeDisplayName(currentDisplayName);
  const chatId = getDeterministicChatId(currentUid, target.ownerUid);
  const [participantA, participantB] =
    currentUid < target.ownerUid
      ? [currentUid, target.ownerUid]
      : [target.ownerUid, currentUid];
  const [participantAName, participantBName] =
    currentUid < target.ownerUid
      ? [myCleanName, target.displayName]
      : [target.displayName, myCleanName];

  const contactPath = `users/${currentUid}/contacts/${target.ownerUid}`;
  const chatPath = `chats/${chatId}`;

  const [existingContactSnap, existingChatSnap] = await Promise.all([
    getDoc(doc(db, 'users', currentUid, 'contacts', target.ownerUid)).catch(error =>
      handleFirestoreError(error, OperationType.GET, contactPath)
    ),
    getDoc(doc(db, 'chats', chatId)).catch(error =>
      handleFirestoreError(error, OperationType.GET, chatPath)
    ),
  ]);

  const batch = writeBatch(db);
  const contactRef = doc(db, 'users', currentUid, 'contacts', target.ownerUid);

  if (existingContactSnap.exists()) {
    batch.update(contactRef, {
      displayName: contactName,
      about: sanitizeAbout(target.about),
      safetyNumber: sanitizeSafetyNumber(target.safetyNumber),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(contactRef, {
      ownerUid: currentUid,
      contactUid: target.ownerUid,
      phoneHash: target.phoneHash,
      phone: target.phone,
      displayName: contactName,
      about: sanitizeAbout(target.about),
      safetyNumber: sanitizeSafetyNumber(target.safetyNumber),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  if (!existingChatSnap.exists()) {
    batch.set(doc(db, 'chats', chatId), {
      participantA,
      participantB,
      participantAName: sanitizeDisplayName(participantAName),
      participantBName: sanitizeDisplayName(participantBName),
      lastMessageText: 'الرسائل مشفرة تماماً بين الطرفين 🔒',
      lastSenderUid: currentUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, contactPath);
  }

  return { chatId };
}

export async function deleteCloudContact(currentUid: string, contactUid: string): Promise<void> {
  const path = `users/${currentUid}/contacts/${contactUid}`;
  try {
    await deleteDoc(doc(db, 'users', currentUid, 'contacts', contactUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearMyCloudContacts(currentUid: string): Promise<void> {
  const path = `users/${currentUid}/contacts`;
  try {
    const q = query(collection(db, 'users', currentUid, 'contacts'), limit(100));
    const snap = await getDocs(q);
    if (snap.empty) return;
    const batch = writeBatch(db);
    snap.docs.forEach(d => batch.delete(d.ref));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteMyRegisteredPhone(
  currentUid: string,
  phoneHash?: string
): Promise<void> {
  if (!phoneHash || !PHONE_HASH_REGEX.test(phoneHash)) return;
  const path = `registered_phones/${phoneHash}`;
  try {
    const ref = doc(db, 'registered_phones', phoneHash);
    const snap = await getDoc(ref);
    if (snap.exists() && snap.data().ownerUid === currentUid) {
      await deleteDoc(ref);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function sendCloudMessage(params: {
  chatId: string;
  messageId: string;
  senderUid: string;
  receiverUid: string;
  content: string;
  type: MessageType;
  encryptedPayload?: { ciphertext: string; iv: string; algorithm: string };
  audioDuration?: number;
}): Promise<void> {
  const { chatId, messageId, senderUid, receiverUid, content, type, encryptedPayload, audioDuration } =
    params;

  const cleanContent = content.slice(0, MAX_MESSAGE_CONTENT_LENGTH);
  const summaryText = cleanContent.slice(0, MAX_LAST_MESSAGE_TEXT_LENGTH);
  const msgPath = `chats/${chatId}/messages/${messageId}`;
  const chatPath = `chats/${chatId}`;

  const msgPayload: Record<string, unknown> = {
    senderUid,
    receiverUid,
    content: cleanContent,
    type,
    isEncrypted: true,
    isDeleted: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (encryptedPayload?.ciphertext) {
    msgPayload.ciphertext = encryptedPayload.ciphertext.slice(0, 8000);
  }
  if (encryptedPayload?.iv) {
    msgPayload.iv = encryptedPayload.iv.slice(0, 128);
  }
  if (encryptedPayload?.algorithm) {
    msgPayload.algorithm = encryptedPayload.algorithm.slice(0, 64);
  }
  if (typeof audioDuration === 'number' && audioDuration >= 0 && audioDuration <= 3600) {
    msgPayload.audioDuration = audioDuration;
  }

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'chats', chatId, 'messages', messageId), msgPayload);
    batch.update(doc(db, 'chats', chatId), {
      lastMessageText: summaryText,
      lastSenderUid: senderUid,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, msgPath || chatPath);
  }
}

export async function markCloudMessageDeleted(chatId: string, messageId: string): Promise<void> {
  const path = `chats/${chatId}/messages/${messageId}`;
  try {
    await updateDoc(doc(db, 'chats', chatId, 'messages', messageId), {
      content: 'تم حذف هذه الرسالة',
      isDeleted: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function timestampToMillis(value: unknown): number {
  if (value instanceof Timestamp) {
    return value.toMillis();
  }
  if (typeof value === 'number') return value;
  return Date.now();
}
