import React, { useCallback, useEffect, useState } from 'react';
import {
  HardDrive,
  Database,
  Layers,
  RefreshCw,
  Trash2,
  X,
  CheckCircle2,
  AlertCircle,
  FileCode2,
  Image as ImageIcon,
  FileText,
  Type,
  Sparkles,
} from 'lucide-react';
import {
  AppStorageSnapshot,
  CachedResourceType,
  clearServiceWorkerCaches,
  collectAppStorageSnapshot,
  formatBytes,
  removeLocalStorageKey,
} from '../services/storageAnalyticsService';

interface StorageStatsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type ActiveSubTab = 'local' | 'sw' | 'quota';

export const StorageStatsModal: React.FC<StorageStatsModalProps> = ({ isOpen, onClose }) => {
  const [snapshot, setSnapshot] = useState<AppStorageSnapshot | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveSubTab>('local');
  const [resourceFilter, setResourceFilter] = useState<'ALL' | CachedResourceType>('ALL');
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const loadStats = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await collectAppStorageSnapshot();
      setSnapshot(data);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setActionMsg(null);
    void loadStats();
  }, [isOpen, loadStats]);

  if (!isOpen) return null;

  const localStats = snapshot?.localStorageStats;
  const swStats = snapshot?.serviceWorkerStats;
  const originEst = snapshot?.originEstimate;

  const localPercentOfQuota = localStats
    ? Math.min(100, (localStats.totalBytes / localStats.quotaBytes) * 100)
    : 0;

  const swBytes = swStats?.totalCachedBytes || 0;
  const localBytes = localStats?.totalBytes || 0;
  const idbBytes = originEst?.indexedDbBytes || 0;
  const breakdownSum = Math.max(1, swBytes + localBytes + idbBytes);

  const filteredResources = (swStats?.resources || []).filter(item =>
    resourceFilter === 'ALL' ? true : item.resourceType === resourceFilter
  );

  const handleDeleteLocalEntry = (key: string, label: string) => {
    removeLocalStorageKey(key);
    setActionMsg(`تم حذف "${label}" من التخزين المحلي.`);
    void loadStats();
  };

  const handleClearSwCaches = async (cacheName?: string) => {
    await clearServiceWorkerCaches(cacheName);
    setActionMsg(
      cacheName
        ? `تم تفريغ حزمة المخبأ (${cacheName}) بنجاح.`
        : 'تم تفريغ جميع الموارد المخبأة في Service Worker.'
    );
    await loadStats();
  };

  const getSwStateLabel = (state?: string) => {
    switch (state) {
      case 'activated':
        return { text: 'نشط ويعمل', tone: 'text-[#00a884] bg-[#00a884]/15 border-[#00a884]/30' };
      case 'installing':
      case 'waiting':
        return { text: 'قيد التفعيل', tone: 'text-amber-300 bg-amber-500/15 border-amber-500/30' };
      case 'unsupported':
        return { text: 'غير مدعوم', tone: 'text-[#8696a0] bg-[#2a3942] border-[#374248]' };
      default:
        return { text: 'غير مسجل بعد', tone: 'text-amber-300 bg-amber-500/15 border-amber-500/30' };
    }
  };

  const swBadge = getSwStateLabel(swStats?.state);

  const renderResourceIcon = (type: CachedResourceType) => {
    switch (type) {
      case 'JS':
      case 'CSS':
      case 'JSON':
        return <FileCode2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />;
      case 'Image':
        return <ImageIcon className="w-3.5 h-3.5 text-[#00a884] shrink-0" />;
      case 'Font':
        return <Type className="w-3.5 h-3.5 text-amber-400 shrink-0" />;
      default:
        return <FileText className="w-3.5 h-3.5 text-[#aebac1] shrink-0" />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 select-none"
      onClick={onClose}
    >
      <div
        onClick={e => e.stopPropagation()}
        className="w-full max-w-xl max-h-[90dvh] bg-[#111b21] border border-[#2a3942] rounded-3xl shadow-2xl text-[#e9edef] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 bg-[#202c33] border-b border-[#2a3942] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#00a884]/20 border border-[#00a884]/35 text-[#00a884] flex items-center justify-center">
              <HardDrive className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-[#e9edef]">
                إحصائيات التخزين والموارد المخبأة
              </h2>
              <p className="text-[11px] text-[#8696a0]">
                متابعة الحجم الفعلي للتطبيق وبيانات المتصفح على جهازك
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void loadStats()}
              disabled={isLoading}
              title="تحديث الإحصائيات"
              className="p-2 rounded-xl hover:bg-[#2a3942] text-[#00a884] transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              title="إغلاق"
              className="p-2 rounded-xl hover:bg-[#2a3942] text-[#8696a0] hover:text-[#e9edef] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Action Feedback */}
          {actionMsg && (
            <div className="p-3 rounded-xl bg-[#00a884]/15 border border-[#00a884]/35 text-xs text-[#00a884] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{actionMsg}</span>
            </div>
          )}

          {/* Top KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="p-3.5 rounded-2xl bg-[#202c33] border border-[#2a3942] space-y-1">
              <span className="text-[11px] text-[#8696a0] block">الحجم الفعلي للتطبيق</span>
              <span className="text-lg font-bold text-[#e9edef] font-mono block" dir="ltr">
                {snapshot ? formatBytes(snapshot.totalAppFootprintBytes) : '...'}
              </span>
              <span className="text-[10px] text-[#00a884] block">
                إجمالي التخزين والمخبأ
              </span>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#202c33] border border-[#2a3942] space-y-1">
              <span className="text-[11px] text-[#8696a0] flex items-center justify-between">
                <span>التخزين المحلي</span>
                <Database className="w-3.5 h-3.5 text-sky-400" />
              </span>
              <span className="text-lg font-bold text-sky-300 font-mono block" dir="ltr">
                {localStats ? formatBytes(localStats.totalBytes) : '...'}
              </span>
              <span className="text-[10px] text-[#8696a0] block">
                {localStats ? `${localStats.itemCount} عناصر من أصل 5 MB` : ''}
              </span>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#202c33] border border-[#2a3942] space-y-1">
              <span className="text-[11px] text-[#8696a0] flex items-center justify-between">
                <span>ذاكرة Service Worker</span>
                <Layers className="w-3.5 h-3.5 text-[#00a884]" />
              </span>
              <span className="text-lg font-bold text-[#00a884] font-mono block" dir="ltr">
                {swStats ? formatBytes(swStats.totalCachedBytes) : '...'}
              </span>
              <span className="text-[10px] text-[#8696a0] block">
                {swStats ? `${swStats.totalCachedCount} مورد مخبأ` : ''}
              </span>
            </div>
          </div>

          {/* Segmented Footprint Breakdown Bar */}
          <div className="p-3.5 rounded-2xl bg-[#182229] border border-[#2a3942] space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#e9edef]">توزيع المساحة المستخدمة</span>
              <span className={`text-[10px] px-2 py-0.5 rounded-md border ${swBadge.tone}`}>
                SW: {swBadge.text}
              </span>
            </div>

            <div className="w-full h-2.5 rounded-full bg-[#111b21] overflow-hidden flex">
              <div
                style={{ width: `${(swBytes / breakdownSum) * 100}%` }}
                className="bg-[#00a884] h-full transition-all"
                title="موارد Service Worker المخبأة"
              />
              <div
                style={{ width: `${(localBytes / breakdownSum) * 100}%` }}
                className="bg-sky-400 h-full transition-all"
                title="التخزين المحلي LocalStorage"
              />
              {idbBytes > 0 && (
                <div
                  style={{ width: `${(idbBytes / breakdownSum) * 100}%` }}
                  className="bg-amber-400 h-full transition-all"
                  title="قواعد المتصفح IndexedDB"
                />
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#8696a0]">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#00a884]" />
                <span>Cache SW ({formatBytes(swBytes)})</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-sky-400" />
                <span>LocalStorage ({formatBytes(localBytes)})</span>
              </span>
              {idbBytes > 0 && (
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-400" />
                  <span>IndexedDB ({formatBytes(idbBytes)})</span>
                </span>
              )}
            </div>
          </div>

          {/* Sub-Navigation Tabs */}
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#182229] rounded-xl border border-[#2a3942] text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveTab('local')}
              className={`py-2 px-2 rounded-lg transition-colors ${
                activeTab === 'local'
                  ? 'bg-[#00a884] text-white'
                  : 'text-[#8696a0] hover:text-[#e9edef]'
              }`}
            >
              LocalStorage ({localStats?.itemCount ?? 0})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('sw')}
              className={`py-2 px-2 rounded-lg transition-colors ${
                activeTab === 'sw'
                  ? 'bg-[#00a884] text-white'
                  : 'text-[#8696a0] hover:text-[#e9edef]'
              }`}
            >
              مخبأ SW ({swStats?.totalCachedCount ?? 0})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('quota')}
              className={`py-2 px-2 rounded-lg transition-colors ${
                activeTab === 'quota'
                  ? 'bg-[#00a884] text-white'
                  : 'text-[#8696a0] hover:text-[#e9edef]'
              }`}
            >
              حصة الجهاز
            </button>
          </div>

          {/* TAB 1: LOCALSTORAGE DETAILS */}
          {activeTab === 'local' && localStats && (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-[#202c33] border border-[#2a3942] space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#aebac1]">الاستهلاك من سعة LocalStorage (5 MB)</span>
                  <span className="font-mono text-sky-300" dir="ltr">
                    {localPercentOfQuota.toFixed(2)}%
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[#111b21] overflow-hidden">
                  <div
                    style={{ width: `${Math.max(localStats.totalBytes > 0 ? 2 : 0, localPercentOfQuota)}%` }}
                    className="h-full bg-sky-400 transition-all"
                  />
                </div>
              </div>

              {localStats.entries.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#8696a0] bg-[#182229] rounded-2xl border border-[#2a3942]">
                  لا توجد مفاتيح محفوظة في LocalStorage حالياً.
                </div>
              ) : (
                <div className="space-y-2">
                  {localStats.entries.map(entry => {
                    const sharePct =
                      localStats.totalBytes > 0
                        ? Math.round((entry.sizeBytes / localStats.totalBytes) * 100)
                        : 0;
                    return (
                      <div
                        key={entry.key}
                        className="p-3 rounded-xl bg-[#202c33] border border-[#2a3942] flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[#e9edef] truncate">
                              {entry.label}
                            </span>
                            <span className="text-xs font-mono text-sky-300 shrink-0" dir="ltr">
                              {formatBytes(entry.sizeBytes)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[10px] text-[#8696a0]">
                            <span className="font-mono truncate" dir="ltr">
                              {entry.key}
                            </span>
                            <span className="shrink-0">{sharePct}%</span>
                          </div>
                        </div>

                        {!entry.isProtectedAuthKey && (
                          <button
                            type="button"
                            onClick={() => handleDeleteLocalEntry(entry.key, entry.label)}
                            title="حذف هذا العنصر"
                            className="p-1.5 rounded-lg text-[#8696a0] hover:text-rose-400 hover:bg-rose-500/10 transition-colors shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: SERVICE WORKER CACHED RESOURCES */}
          {activeTab === 'sw' && swStats && (
            <div className="space-y-3">
              {/* SW Registration Status Card */}
              <div className="p-3.5 rounded-xl bg-[#202c33] border border-[#2a3942] space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#8696a0]">حالة Service Worker:</span>
                  <span className={`text-[11px] px-2 py-0.5 rounded-md border ${swBadge.tone}`}>
                    {swBadge.text}
                  </span>
                </div>
                {swStats.scope && (
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-[#8696a0] shrink-0">النطاق (Scope):</span>
                    <span className="text-[#d1d7db] font-mono truncate" dir="ltr">
                      {swStats.scope}
                    </span>
                  </div>
                )}
              </div>

              {/* Cache Buckets Summary */}
              {swStats.buckets.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#aebac1]">
                      حاويات التخزين المؤقت ({swStats.buckets.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleClearSwCaches()}
                      className="text-[11px] text-rose-300 hover:text-rose-200 flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 transition-colors"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>مسح الكل</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {swStats.buckets.map(bucket => (
                      <div
                        key={bucket.name}
                        className="p-2.5 rounded-xl bg-[#182229] border border-[#2a3942] flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-mono text-[11px] text-[#e9edef] block truncate" dir="ltr">
                            {bucket.name}
                          </span>
                          <span className="text-[10px] text-[#8696a0]">
                            {bucket.entryCount} ملفات · {formatBytes(bucket.totalBytes)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleClearSwCaches(bucket.name)}
                          title="تفريغ هذه الحاوية"
                          className="p-1.5 rounded-lg text-[#8696a0] hover:text-rose-400 hover:bg-rose-500/10 transition-colors shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Resource Type Filter */}
              {swStats.resources.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['ALL', 'JS', 'CSS', 'HTML', 'Image', 'Font', 'JSON'] as const).map(type => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setResourceFilter(type)}
                      className={`text-[11px] px-2.5 py-1 rounded-lg transition-colors ${
                        resourceFilter === type
                          ? 'bg-[#00a884]/20 text-[#00a884] border border-[#00a884]/40 font-semibold'
                          : 'bg-[#202c33] text-[#8696a0] hover:text-[#e9edef]'
                      }`}
                    >
                      {type === 'ALL' ? 'الكل' : type}
                    </button>
                  ))}
                </div>
              )}

              {/* Cached Resources List */}
              {filteredResources.length === 0 ? (
                <div className="p-5 text-center text-xs text-[#8696a0] bg-[#182229] rounded-2xl border border-[#2a3942] space-y-1.5">
                  <AlertCircle className="w-6 h-6 mx-auto text-amber-400/80" />
                  <p>
                    {swStats.resources.length === 0
                      ? 'لا توجد موارد مخبأة في ذاكرة Service Worker بعد. أعد تحميل الصفحة أو تصفح التطبيق لتخزين الأصول.'
                      : 'لا توجد موارد مخبأة مطابقة لهذا النوع.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5 max-h-60 overflow-y-auto pr-0.5">
                  {filteredResources.map((item, idx) => (
                    <div
                      key={`${item.cacheName}-${item.url}-${idx}`}
                      className="p-2.5 rounded-xl bg-[#202c33] border border-[#2a3942] flex items-center justify-between gap-2.5"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {renderResourceIcon(item.resourceType)}
                        <div className="min-w-0">
                          <span
                            className="text-[11px] text-[#e9edef] font-mono block truncate"
                            dir="ltr"
                          >
                            {item.displayPath}
                          </span>
                          <span className="text-[10px] text-[#8696a0] block truncate">
                            {item.resourceType} · {item.cacheName}
                          </span>
                        </div>
                      </div>
                      <span
                        className="text-[11px] font-mono text-[#00a884] shrink-0"
                        dir="ltr"
                      >
                        {item.sizeEstimated && item.sizeBytes === 0
                          ? 'خارجي'
                          : formatBytes(item.sizeBytes)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: DEVICE QUOTA & ORIGIN ESTIMATE */}
          {activeTab === 'quota' && originEst && (
            <div className="space-y-3">
              {!originEst.supported ? (
                <div className="p-5 text-center text-xs text-[#8696a0] bg-[#182229] rounded-2xl border border-[#2a3942]">
                  متصفحك الحالي لا يدعم واجهة تقدير مساحة التخزين الكلية (StorageManager API).
                </div>
              ) : (
                <>
                  <div className="p-4 rounded-2xl bg-[#202c33] border border-[#2a3942] space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#aebac1] font-semibold">
                        إجمالي حصة النطاق على جهازك
                      </span>
                      <span className="font-mono text-[#00a884]" dir="ltr">
                        {formatBytes(originEst.usageBytes)} / {formatBytes(originEst.quotaBytes)}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[#111b21] overflow-hidden">
                      <div
                        style={{
                          width: `${
                            originEst.quotaBytes > 0
                              ? Math.min(
                                  100,
                                  Math.max(
                                    originEst.usageBytes > 0 ? 1 : 0,
                                    (originEst.usageBytes / originEst.quotaBytes) * 100
                                  )
                                )
                              : 0
                          }%`,
                        }}
                        className="h-full bg-[#00a884] transition-all"
                      />
                    </div>
                    <p className="text-[11px] text-[#8696a0] leading-relaxed">
                      يوضح هذا المؤشر الحصة الممنوحة من المتصفح لتطبيق واتساب أكرم شاملةً قاعدة
                      بيانات المصادقة والمزامنة المحلية وذاكرة Service Worker.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-[#182229] border border-[#2a3942] space-y-2 text-xs">
                    <div className="flex justify-between text-[#aebac1]">
                      <span>LocalStorage (التفضيلات والسجلات):</span>
                      <span className="font-mono text-sky-300" dir="ltr">
                        {formatBytes(localBytes)}
                      </span>
                    </div>
                    <div className="flex justify-between text-[#aebac1]">
                      <span>Cache Storage (Service Worker):</span>
                      <span className="font-mono text-[#00a884]" dir="ltr">
                        {formatBytes(originEst.cacheStorageBytes ?? swBytes)}
                      </span>
                    </div>
                    <div className="flex justify-between text-[#aebac1]">
                      <span>IndexedDB (جلسة Firebase السحابية):</span>
                      <span className="font-mono text-amber-300" dir="ltr">
                        {originEst.indexedDbBytes !== null
                          ? formatBytes(originEst.indexedDbBytes)
                          : 'غير محدد'}
                      </span>
                    </div>
                  </div>
                </>
              )}

              <div className="p-3 rounded-xl bg-[#00a884]/10 border border-[#00a884]/25 text-[11px] text-[#aebac1] flex items-start gap-2 leading-relaxed">
                <Sparkles className="w-4 h-4 text-[#00a884] shrink-0 mt-0.5" />
                <span>
                  يتم تخزين المحادثات وجهات الاتصال المسجلة بشكل آمن في قاعدة بيانات السحابة لتبقى
                  بصمة التطبيق على جهازك خفيفة وسريعة.
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
