export interface LocalStorageEntryStat {
  key: string;
  label: string;
  sizeBytes: number;
  isProtectedAuthKey: boolean;
}

export interface LocalStorageStats {
  totalBytes: number;
  quotaBytes: number;
  itemCount: number;
  entries: LocalStorageEntryStat[];
}

export type CachedResourceType = 'JS' | 'CSS' | 'HTML' | 'Image' | 'Font' | 'JSON' | 'Other';

export interface CachedResourceItem {
  url: string;
  displayPath: string;
  cacheName: string;
  resourceType: CachedResourceType;
  sizeBytes: number;
  sizeEstimated: boolean;
}

export interface CacheBucketSummary {
  name: string;
  entryCount: number;
  totalBytes: number;
}

export interface ServiceWorkerStats {
  supported: boolean;
  cacheApiSupported: boolean;
  registered: boolean;
  state: 'activated' | 'installing' | 'waiting' | 'unregistered' | 'unsupported';
  scriptUrl: string | null;
  scope: string | null;
  totalCachedBytes: number;
  totalCachedCount: number;
  buckets: CacheBucketSummary[];
  resources: CachedResourceItem[];
}

export interface OriginStorageEstimate {
  supported: boolean;
  usageBytes: number;
  quotaBytes: number;
  indexedDbBytes: number | null;
  cacheStorageBytes: number | null;
}

export interface AppStorageSnapshot {
  localStorageStats: LocalStorageStats;
  serviceWorkerStats: ServiceWorkerStats;
  originEstimate: OriginStorageEstimate;
  totalAppFootprintBytes: number;
  collectedAt: number;
}

const KNOWN_LOCAL_KEY_LABELS: Record<string, string> = {
  akram_whatsapp_profile_v2: 'الملف الشخصي وتفضيلات الحساب',
  akram_whatsapp_calls_v2: 'سجل المكالمات الصوتية والمرئية',
  akram_whatsapp_stories_v2: 'الحالات والقصص المحفوظة محلياً',
  akram_whatsapp_api_base_url: 'رابط الخادم (نسخة الأندرويد)',
};

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function getUtf8ByteLength(text: string): number {
  try {
    return new TextEncoder().encode(text).byteLength;
  } catch {
    return text.length * 2;
  }
}

function classifyLocalKey(key: string): { label: string; isProtectedAuthKey: boolean } {
  if (KNOWN_LOCAL_KEY_LABELS[key]) {
    return { label: KNOWN_LOCAL_KEY_LABELS[key], isProtectedAuthKey: false };
  }
  if (key.startsWith('firebase:')) {
    return { label: 'جلسة المصادقة السحابية (Firebase)', isProtectedAuthKey: true };
  }
  return { label: 'بيانات تخزين محلي إضافية', isProtectedAuthKey: false };
}

export function inspectLocalStorage(): LocalStorageStats {
  const quotaBytes = 5 * 1024 * 1024; // Standard 5 MB browser LocalStorage limit
  const entries: LocalStorageEntryStat[] = [];
  let totalBytes = 0;

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i);
        if (!key) continue;
        const val = window.localStorage.getItem(key) ?? '';
        const sizeBytes = getUtf8ByteLength(key) + getUtf8ByteLength(val);
        totalBytes += sizeBytes;
        const meta = classifyLocalKey(key);
        entries.push({
          key,
          label: meta.label,
          sizeBytes,
          isProtectedAuthKey: meta.isProtectedAuthKey,
        });
      }
    }
  } catch {
    // Storage access blocked
  }

  entries.sort((a, b) => b.sizeBytes - a.sizeBytes);

  return {
    totalBytes,
    quotaBytes,
    itemCount: entries.length,
    entries,
  };
}

function detectResourceType(urlStr: string, contentType: string | null): CachedResourceType {
  const lowerUrl = urlStr.toLowerCase().split('?')[0];
  const ct = (contentType || '').toLowerCase();

  if (ct.includes('javascript') || lowerUrl.endsWith('.js') || lowerUrl.endsWith('.mjs')) {
    return 'JS';
  }
  if (ct.includes('text/css') || lowerUrl.endsWith('.css')) {
    return 'CSS';
  }
  if (ct.includes('text/html') || lowerUrl === '/' || lowerUrl.endsWith('.html')) {
    return 'HTML';
  }
  if (
    ct.startsWith('image/') ||
    /\.(png|jpg|jpeg|webp|svg|ico|gif)$/.test(lowerUrl)
  ) {
    return 'Image';
  }
  if (ct.includes('font') || /\.(woff2?|ttf|otf|eot)$/.test(lowerUrl)) {
    return 'Font';
  }
  if (ct.includes('application/json') || lowerUrl.endsWith('.json')) {
    return 'JSON';
  }
  return 'Other';
}

function formatDisplayPath(urlStr: string): string {
  try {
    const parsed = new URL(urlStr);
    if (typeof window !== 'undefined' && parsed.origin === window.location.origin) {
      return `${parsed.pathname}${parsed.search}` || '/';
    }
    return `${parsed.hostname}${parsed.pathname}`;
  } catch {
    return urlStr;
  }
}

export async function inspectServiceWorkerAndCaches(): Promise<ServiceWorkerStats> {
  const swSupported = typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
  const cacheApiSupported = typeof window !== 'undefined' && 'caches' in window;

  let registered = false;
  let state: ServiceWorkerStats['state'] = swSupported ? 'unregistered' : 'unsupported';
  let scriptUrl: string | null = null;
  let scope: string | null = null;

  if (swSupported) {
    try {
      const regs = await navigator.serviceWorker.getRegistrations();
      if (regs.length > 0) {
        const primary = regs[0];
        registered = true;
        scope = primary.scope || null;
        if (primary.active) {
          state = 'activated';
          scriptUrl = primary.active.scriptURL;
        } else if (primary.waiting) {
          state = 'waiting';
          scriptUrl = primary.waiting.scriptURL;
        } else if (primary.installing) {
          state = 'installing';
          scriptUrl = primary.installing.scriptURL;
        }
      }
    } catch {
      // Ignore SW inspection failure in restricted frames
    }
  }

  const buckets: CacheBucketSummary[] = [];
  const resources: CachedResourceItem[] = [];
  let totalCachedBytes = 0;

  if (cacheApiSupported) {
    try {
      const cacheNames = await window.caches.keys();
      for (const cacheName of cacheNames) {
        const cache = await window.caches.open(cacheName);
        const requests = await cache.keys();
        let bucketBytes = 0;

        for (const req of requests.slice(0, 300)) {
          let sizeBytes = 0;
          let sizeEstimated = false;
          let contentType: string | null = null;

          try {
            const res = await cache.match(req);
            if (res) {
              contentType = res.headers.get('content-type');
              const clHeader = res.headers.get('content-length');
              if (clHeader && /^\d+$/.test(clHeader)) {
                sizeBytes = Number(clHeader);
              } else if (res.type !== 'opaque') {
                const buf = await res.clone().arrayBuffer();
                sizeBytes = buf.byteLength;
              } else {
                // Opaque cross-origin responses cannot disclose exact byte length
                sizeBytes = 0;
                sizeEstimated = true;
              }
            }
          } catch {
            sizeEstimated = true;
          }

          bucketBytes += sizeBytes;
          resources.push({
            url: req.url,
            displayPath: formatDisplayPath(req.url),
            cacheName,
            resourceType: detectResourceType(req.url, contentType),
            sizeBytes,
            sizeEstimated,
          });
        }

        totalCachedBytes += bucketBytes;
        buckets.push({
          name: cacheName,
          entryCount: requests.length,
          totalBytes: bucketBytes,
        });
      }
    } catch {
      // Ignore CacheStorage access errors
    }
  }

  resources.sort((a, b) => b.sizeBytes - a.sizeBytes);

  return {
    supported: swSupported,
    cacheApiSupported,
    registered,
    state,
    scriptUrl,
    scope,
    totalCachedBytes,
    totalCachedCount: resources.length,
    buckets,
    resources,
  };
}

export async function inspectOriginStorageEstimate(): Promise<OriginStorageEstimate> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) {
    return {
      supported: false,
      usageBytes: 0,
      quotaBytes: 0,
      indexedDbBytes: null,
      cacheStorageBytes: null,
    };
  }

  try {
    const estimate = (await navigator.storage.estimate()) as StorageEstimate & {
      usageDetails?: Record<string, number>;
    };
    const usageBytes = typeof estimate.usage === 'number' ? estimate.usage : 0;
    const quotaBytes = typeof estimate.quota === 'number' ? estimate.quota : 0;
    const details = estimate.usageDetails;
    const indexedDbBytes =
      details && typeof details.indexedDB === 'number' ? details.indexedDB : null;
    const cacheStorageBytes =
      details && typeof details.caches === 'number' ? details.caches : null;

    return {
      supported: true,
      usageBytes,
      quotaBytes,
      indexedDbBytes,
      cacheStorageBytes,
    };
  } catch {
    return {
      supported: false,
      usageBytes: 0,
      quotaBytes: 0,
      indexedDbBytes: null,
      cacheStorageBytes: null,
    };
  }
}

export async function collectAppStorageSnapshot(): Promise<AppStorageSnapshot> {
  const localStorageStats = inspectLocalStorage();
  const [serviceWorkerStats, originEstimate] = await Promise.all([
    inspectServiceWorkerAndCaches(),
    inspectOriginStorageEstimate(),
  ]);

  const effectiveCacheBytes =
    serviceWorkerStats.totalCachedBytes > 0
      ? serviceWorkerStats.totalCachedBytes
      : originEstimate.cacheStorageBytes || 0;

  const totalAppFootprintBytes =
    localStorageStats.totalBytes +
    effectiveCacheBytes +
    (originEstimate.indexedDbBytes || 0);

  return {
    localStorageStats,
    serviceWorkerStats,
    originEstimate,
    totalAppFootprintBytes,
    collectedAt: Date.now(),
  };
}

export function removeLocalStorageKey(key: string): void {
  if (key.startsWith('firebase:')) return;
  try {
    window.localStorage?.removeItem(key);
  } catch {
    // ignore
  }
}

export async function clearServiceWorkerCaches(cacheName?: string): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  if (cacheName) {
    await window.caches.delete(cacheName);
    return;
  }
  const keys = await window.caches.keys();
  await Promise.all(keys.map(k => window.caches.delete(k)));
}

export interface ChatStorageBreakdownItem {
  chatId: string;
  contactName: string;
  messageCount: number;
  textBytes: number;
  mediaBytes: number;
  totalBytes: number;
  oldestMessageTimestamp: number;
  hasOldMedia: boolean;
}

export interface ChatStorageAnalysis {
  chats: ChatStorageBreakdownItem[];
  totalChatMessagesBytes: number;
  totalLocalMediaBytes: number;
}

export function analyzeChatStorageFootprint(
  messagesMap: Record<string, any[]>,
  contactsList: Array<{ id: string; name: string; chatId?: string }>
): ChatStorageAnalysis {
  const chats: ChatStorageBreakdownItem[] = [];
  let totalChatMessagesBytes = 0;
  let totalLocalMediaBytes = 0;
  const now = Date.now();
  const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;

  for (const [contactId, msgs] of Object.entries(messagesMap)) {
    if (!Array.isArray(msgs) || msgs.length === 0) continue;
    const contact = contactsList.find(c => c.id === contactId || c.chatId === contactId);
    const contactName = contact?.name || `محادثة (${contactId.slice(0, 8)})`;
    const chatId = contact?.chatId || contactId;

    let textBytes = 0;
    let mediaBytes = 0;
    let oldestTimestamp = now;
    let hasOldMedia = false;

    for (const msg of msgs) {
      const contentStr = typeof msg.content === 'string' ? msg.content : '';
      const tLen = contentStr.length * 2;
      textBytes += tLen;

      if (msg.mediaUrl && typeof msg.mediaUrl === 'string') {
        const mLen = msg.mediaUrl.length * 2;
        mediaBytes += mLen;
        if (typeof msg.timestamp === 'number' && now - msg.timestamp > ONE_WEEK_MS) {
          hasOldMedia = true;
        }
      }

      if (typeof msg.timestamp === 'number' && msg.timestamp < oldestTimestamp) {
        oldestTimestamp = msg.timestamp;
      }
    }

    const totalBytes = textBytes + mediaBytes;
    totalChatMessagesBytes += textBytes;
    totalLocalMediaBytes += mediaBytes;

    chats.push({
      chatId,
      contactName,
      messageCount: msgs.length,
      textBytes,
      mediaBytes,
      totalBytes,
      oldestMessageTimestamp: oldestTimestamp === now ? Date.now() : oldestTimestamp,
      hasOldMedia,
    });
  }

  chats.sort((a, b) => b.totalBytes - a.totalBytes);

  return {
    chats,
    totalChatMessagesBytes,
    totalLocalMediaBytes,
  };
}

export function cleanupOldMediaFromMessages(
  messagesMap: Record<string, any[]>,
  maxAgeDays: number = 7
): { updatedMessages: Record<string, any[]>; freedBytes: number } {
  const updated: Record<string, any[]> = {};
  let freedBytes = 0;
  const now = Date.now();
  const thresholdMs = maxAgeDays * 24 * 60 * 60 * 1000;

  for (const [contactId, msgs] of Object.entries(messagesMap)) {
    if (!Array.isArray(msgs)) {
      updated[contactId] = msgs;
      continue;
    }

    updated[contactId] = msgs.map(msg => {
      if (msg.mediaUrl && typeof msg.timestamp === 'number' && now - msg.timestamp > thresholdMs) {
        const approxSize = (msg.mediaUrl as string).length * 2;
        freedBytes += approxSize;
        return {
          ...msg,
          mediaUrl: undefined,
          content: `${msg.content || ''}\n[تم حذف الوسائط القديمة لتحرير المساحة]`,
        };
      }
      return msg;
    });
  }

  return { updatedMessages: updated, freedBytes };
}

