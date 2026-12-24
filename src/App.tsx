import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import rawCatalog from './data/bis_catalog.json';
import rawItemsDb from './data/items_db.json';
import {
  auth,
  db,
  friendlyFirestoreErrorMessage,
  logFirestoreError,
  normalizeLocalhostForAuth,
  OperationType,
  signInWithGooglePopup,
  signOutUser,
} from './firebase';
import {
  BisCatalog,
  Faction,
  ItemRecord,
  MarketKey,
  ModuleId,
  NewsPayload,
  P1RaidsSubTab,
  P1Tab,
  PreRaidTab,
  Ruleset,
  UserPriceReportDoc,
} from './types';
import { isEmbeddedIframe, obtainedKey } from './utils';
import {
  buildSearchParams,
  readRouteFromSearch,
} from './modules/registry';
import {
  getCachedP1Bundle,
  loadP1Bundle,
  P1LoadedBundle,
  prefetchP1Bundle,
} from './modules/p1Loader';
import { TopNavigator } from './components/TopNavigator';
import { PaperDollStrip } from './components/PaperDollStrip';
import { GearSection } from './components/GearSection';
import { StatAndCapSection } from './components/StatAndCapSection';
import { T05UpgradeSection } from './components/T05UpgradeSection';
import { PurchasePlannerSection } from './components/PurchasePlannerSection';
import { BoeMarketSection } from './components/BoeMarketSection';
import { Pre60RoutesSection } from './components/Pre60RoutesSection';
import { NewsSection } from './components/NewsSection';
import { SourcesFooterSection } from './components/SourcesFooterSection';

const LazyP1ModuleView = React.lazy(() => import('./components/p1/P1ModuleView'));

const catalog = rawCatalog as unknown as BisCatalog;
const baseItemsDb = rawItemsDb as unknown as Record<string, ItemRecord>;

interface ProgressMetaState {
  characterNote: string;
  secondarySpecId: string;
  exists: boolean;
}

export const App: React.FC = () => {
  const init = useMemo(() => readRouteFromSearch(window.location.search, catalog), []);
  const [classId, setClassId] = useState(init.classId);
  const [specId, setSpecId] = useState(init.specId);
  const [secondarySpecId, setSecondarySpecId] = useState(init.secondarySpecId);
  const [faction, setFaction] = useState<Faction>(init.faction);
  const [ruleset, setRuleset] = useState<Ruleset>(init.ruleset);
  const [activeModule, setActiveModule] = useState<ModuleId>(init.moduleId);
  const [tabByModule, setTabByModule] = useState<Record<ModuleId, string>>(init.tabByModule);
  const [isNewsView, setIsNewsView] = useState<boolean>(init.isNewsView);
  const [raidsSubTab, setRaidsSubTab] = useState<P1RaidsSubTab>(init.raidsSubTab);
  const [flashedSlot, setFlashedSlot] = useState<string | null>(null);

  // Lazy-loaded P1 Raids bundle (never downloaded on initial Pre-Raid paint)
  const [p1Bundle, setP1Bundle] = useState<P1LoadedBundle | null>(() => getCachedP1Bundle());
  const [p1Loading, setP1Loading] = useState(false);
  const [p1Error, setP1Error] = useState<string | null>(null);

  // Auth & Firestore sync state (zero unauthenticated reads)
  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authBanner, setAuthBanner] = useState<{
    message: string;
    needsExternalBrowser: boolean;
  } | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Dynamic news/hotfix feed state
  const [newsData, setNewsData] = useState<NewsPayload | null>(null);
  const [newsLoading, setNewsLoading] = useState(false);
  const [newsError, setNewsError] = useState<string | null>(null);
  const [tickerDismissed, setTickerDismissed] = useState(false);

  // Progress metadata keyed by `${classId}_${faction}`
  const [progressMap, setProgressMap] = useState<Record<string, ProgressMetaState>>({});
  // Active bucket obtained keys (from gear_progress/{uid}_{classId}_{faction}/obtained)
  const [obtainedItems, setObtainedItems] = useState<string[]>([]);
  const [publicReports, setPublicReports] = useState<UserPriceReportDoc[]>([]);
  const [ownReports, setOwnReports] = useState<UserPriceReportDoc[]>([]);
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [draftNote, setDraftNote] = useState('');
  const importRef = useRef<HTMLInputElement>(null);

  const standaloneUrl = useMemo(() => normalizeLocalhostForAuth(), []);

  const ensureP1Loaded = () => {
    if (p1Bundle || p1Loading) return;
    setP1Loading(true);
    setP1Error(null);
    loadP1Bundle()
      .then((bundle) => {
        setP1Bundle(bundle);
      })
      .catch((err) => {
        setP1Error(err instanceof Error ? err.message : '加载 P1 数据失败，请重试');
      })
      .finally(() => {
        setP1Loading(false);
      });
  };

  useEffect(() => {
    if (activeModule === 'p1' && !p1Bundle) {
      ensureP1Loaded();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeModule, p1Bundle]);

  const itemsDb = useMemo(
    () => (p1Bundle ? { ...baseItemsDb, ...p1Bundle.p1ItemsDb } : baseItemsDb),
    [p1Bundle]
  );

  const fetchNews = async () => {
    setNewsLoading(true);
    setNewsError(null);
    try {
      const res = await fetch('/api/content/news', {
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as NewsPayload;
      if (!Array.isArray(json.items)) throw new Error('资讯数据格式异常');
      setNewsData(json);
    } catch (err) {
      setNewsError(err instanceof Error ? err.message : '网络异常');
    } finally {
      setNewsLoading(false);
    }
  };

  useEffect(() => {
    fetchNews();
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 3200);
  };

  // Sync URL query params for sharing / bookmarking (backward-compatible)
  useEffect(() => {
    const params = buildSearchParams({
      classId,
      specId,
      secondarySpecId,
      faction,
      ruleset,
      moduleId: activeModule,
      isNewsView,
      tabByModule,
      raidsSubTab,
    });
    const nextUrl = `${window.location.pathname}?${params.toString()}`;
    window.history.replaceState(null, '', nextUrl);
  }, [classId, specId, secondarySpecId, faction, ruleset, activeModule, isNewsView, tabByModule, raidsSubTab]);

  // Auth listener + gated top-level Firestore listeners
  useEffect(() => {
    let unsubProgress: (() => void) | null = null;
    let unsubPublicReports: (() => void) | null = null;
    let unsubOwnReports: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      unsubProgress?.();
      unsubPublicReports?.();
      unsubOwnReports?.();
      unsubProgress = null;
      unsubPublicReports = null;
      unsubOwnReports = null;

      setUser(currentUser && !currentUser.isAnonymous ? currentUser : null);
      setSyncError(null);
      if (!currentUser || currentUser.isAnonymous) {
        setProgressMap({});
        setObtainedItems([]);
        setPublicReports([]);
        setOwnReports([]);
        return;
      }

      const qProg = query(
        collection(db, 'gear_progress'),
        where('ownerId', '==', currentUser.uid),
        limit(50)
      );
      unsubProgress = onSnapshot(
        qProg,
        (snap) => {
          const next: Record<string, ProgressMetaState> = {};
          snap.forEach((d) => {
            const data = d.data();
            const key = `${data.classId}_${data.faction}`;
            next[key] = {
              characterNote: typeof data.characterNote === 'string' ? data.characterNote : '',
              secondarySpecId:
                typeof data.secondarySpecId === 'string' ? data.secondarySpecId : '',
              exists: true,
            };
          });
          setProgressMap(next);
        },
        (err) => {
          logFirestoreError(err, OperationType.LIST, 'gear_progress');
          setSyncError(friendlyFirestoreErrorMessage(err));
        }
      );

      const qPublic = query(
        collection(db, 'boe_price_reports'),
        where('isPublic', '==', true),
        limit(120)
      );
      unsubPublicReports = onSnapshot(
        qPublic,
        (snap) => {
          const list: UserPriceReportDoc[] = [];
          snap.forEach((d) => {
            const data = d.data();
            const ts = data.updatedAt instanceof Timestamp ? data.updatedAt.toMillis() : 0;
            list.push({
              docId: d.id,
              ownerId: data.ownerId,
              itemId: data.itemId,
              itemNameCn: data.itemNameCn,
              market: data.market,
              minBuyoutCopper: data.minBuyoutCopper,
              medianCopper: data.medianCopper,
              units: data.units,
              scannedAtText: data.scannedAtText,
              isPublic: Boolean(data.isPublic),
              updatedAtMs: ts,
            });
          });
          setPublicReports(list);
        },
        (err) => {
          logFirestoreError(err, OperationType.LIST, 'boe_price_reports');
          setSyncError(friendlyFirestoreErrorMessage(err));
        }
      );

      const qOwn = query(
        collection(db, 'boe_price_reports'),
        where('ownerId', '==', currentUser.uid),
        limit(100)
      );
      unsubOwnReports = onSnapshot(
        qOwn,
        (snap) => {
          const list: UserPriceReportDoc[] = [];
          snap.forEach((d) => {
            const data = d.data();
            const ts = data.updatedAt instanceof Timestamp ? data.updatedAt.toMillis() : 0;
            list.push({
              docId: d.id,
              ownerId: data.ownerId,
              itemId: data.itemId,
              itemNameCn: data.itemNameCn,
              market: data.market,
              minBuyoutCopper: data.minBuyoutCopper,
              medianCopper: data.medianCopper,
              units: data.units,
              scannedAtText: data.scannedAtText,
              isPublic: Boolean(data.isPublic),
              updatedAtMs: ts,
            });
          });
          setOwnReports(list);
        },
        (err) => {
          logFirestoreError(err, OperationType.LIST, 'boe_price_reports');
          setSyncError(friendlyFirestoreErrorMessage(err));
        }
      );
    });

    return () => {
      unsubAuth();
      unsubProgress?.();
      unsubPublicReports?.();
      unsubOwnReports?.();
    };
  }, []);

  // Scoped obtained subcollection listener for active class+faction when signed in
  useEffect(() => {
    if (!user) {
      setObtainedItems([]);
      return;
    }
    const bucketId = `${user.uid}_${classId}_${faction}`;
    const qObtained = query(
      collection(db, 'gear_progress', bucketId, 'obtained'),
      where('ownerId', '==', user.uid),
      limit(300)
    );
    const unsub = onSnapshot(
      qObtained,
      (snap) => {
        const keys: string[] = [];
        snap.forEach((d) => {
          const data = d.data();
          if (typeof data.itemKey === 'string') keys.push(data.itemKey);
        });
        setObtainedItems(keys);
      },
      (err) => {
        logFirestoreError(err, OperationType.LIST, `gear_progress/${bucketId}/obtained`);
        setSyncError(friendlyFirestoreErrorMessage(err));
      }
    );
    return () => unsub();
  }, [user, classId, faction]);

  const allUserReports = useMemo(() => {
    const byId = new Map<string, UserPriceReportDoc>();
    for (const r of publicReports) byId.set(r.docId, r);
    for (const r of ownReports) byId.set(r.docId, r);
    return Array.from(byId.values());
  }, [publicReports, ownReports]);

  const activeClass = catalog.classes.find((c) => c.id === classId) || catalog.classes[0];
  const activeSpec = catalog.specs[specId] || catalog.specs[activeClass.spec_ids[0]];
  const facData = activeSpec.factions[faction];
  const dualSpec =
    secondarySpecId && secondarySpecId !== activeSpec.id
      ? catalog.specs[secondarySpecId]
      : undefined;

  const progressKey = `${activeClass.id}_${faction}`;
  const currentProgress = progressMap[progressKey] || {
    characterNote: '',
    secondarySpecId: '',
    exists: false,
  };
  const obtainedSet = useMemo(() => new Set(obtainedItems), [obtainedItems]);

  const sharedDualIds = useMemo(() => {
    const s = new Set<number>();
    if (!dualSpec) return s;
    const dualFac = dualSpec.factions[faction];
    const dualSet = new Set<number>();
    for (const sr of dualFac.slots) {
      for (const ch of sr.choices) dualSet.add(ch.item_id);
    }
    for (const sr of facData.slots) {
      for (const ch of sr.choices) {
        if (dualSet.has(ch.item_id)) s.add(ch.item_id);
      }
    }
    return s;
  }, [dualSpec, facData, faction]);

  const mainTotalCount = facData.slots.filter((s) => s.choices.length > 0).length;
  const mainDoneCount = facData.slots.filter(
    (s) => s.choices[0] && obtainedSet.has(obtainedKey(s.slot, s.choices[0].item_id))
  ).length;
  const mainPct = mainTotalCount > 0 ? Math.round((mainDoneCount / mainTotalCount) * 100) : 0;

  const ensureSignedIn = async (): Promise<User | null> => {
    if (auth.currentUser) return auth.currentUser;
    setAuthBusy(true);
    setAuthBanner(null);
    const res = await signInWithGooglePopup();
    setAuthBusy(false);
    if (res.user) {
      showToast('已登录，配装进度将自动云端同步');
      return res.user;
    }
    if (res.errorMessage) {
      setAuthBanner({
        message: res.errorMessage,
        needsExternalBrowser: res.needsExternalBrowser || isEmbeddedIframe(),
      });
    }
    return null;
  };

  const ITEM_KEY_RE =
    /^(t0_)?(head|neck|shoulder|back|chest|wrist|hands|waist|legs|feet|finger1|finger2|trinket1|trinket2|mainhand|offhand|ranged|relic)_[0-9]{1,7}$/;

  // Race-free authoritative getDoc check before setDoc vs updateDoc
  const upsertProgressMeta = async (
    targetUser: User,
    nextNote: string,
    nextDual: string
  ): Promise<boolean> => {
    const docId = `${targetUser.uid}_${activeClass.id}_${faction}`;
    const ref = doc(db, 'gear_progress', docId);
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          activeSpecId: activeSpec.id,
          secondarySpecId: nextDual,
          ruleset,
          region: 'cn',
          characterNote: nextNote.slice(0, 500),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          ownerId: targetUser.uid,
          classId: activeClass.id,
          activeSpecId: activeSpec.id,
          secondarySpecId: nextDual,
          faction,
          ruleset,
          region: 'cn',
          characterNote: nextNote.slice(0, 500),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setSyncError(null);
      return true;
    } catch (err) {
      logFirestoreError(err, OperationType.WRITE, `gear_progress/${docId}`);
      setSyncError(friendlyFirestoreErrorMessage(err));
      return false;
    }
  };

  const handleToggleObtained = async (slot: string, itemId: number) => {
    const u = await ensureSignedIn();
    if (!u) return;
    const rawKey = obtainedKey(slot, itemId);
    if (!ITEM_KEY_RE.test(rawKey)) return;
    const bucketId = `${u.uid}_${activeClass.id}_${faction}`;
    const itemRef = doc(db, 'gear_progress', bucketId, 'obtained', rawKey);

    try {
      const snap = await getDoc(itemRef);
      if (snap.exists()) {
        await deleteDoc(itemRef);
      } else {
        await setDoc(itemRef, {
          ownerId: u.uid,
          itemKey: rawKey,
          createdAt: serverTimestamp(),
        });
      }
      setSyncError(null);
    } catch (err) {
      logFirestoreError(err, OperationType.WRITE, `gear_progress/${bucketId}/obtained/${rawKey}`);
      setSyncError(friendlyFirestoreErrorMessage(err));
    }
  };

  const handleClearProgress = async () => {
    if (!obtainedItems.length) return;
    if (
      !window.confirm(
        `确定清除「${activeClass.name_cn} · ${faction === 'horde' ? '部落' : '联盟'}」的所有已拿到勾选记录？`
      )
    ) {
      return;
    }
    const u = await ensureSignedIn();
    if (!u) return;
    const bucketId = `${u.uid}_${activeClass.id}_${faction}`;
    try {
      while (true) {
        const snap = await getDocs(
          query(
            collection(db, 'gear_progress', bucketId, 'obtained'),
            where('ownerId', '==', u.uid),
            limit(300)
          )
        );
        if (snap.empty) break;
        const batch = writeBatch(db);
        snap.forEach((d) => batch.delete(d.ref));
        await batch.commit();
        if (snap.size < 300) break;
      }
      setSyncError(null);
      showToast('已清除当前职业的勾选进度');
    } catch (err) {
      logFirestoreError(err, OperationType.DELETE, `gear_progress/${bucketId}/obtained`);
      setSyncError(friendlyFirestoreErrorMessage(err));
    }
  };

  const handleExportJson = () => {
    const payload = {
      version: 2,
      classId: activeClass.id,
      specId: activeSpec.id,
      faction,
      obtainedItems,
      characterNote: currentProgress.characterNote,
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `wow-forever-bis-${activeClass.id}-${faction}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    let cleanKeys: string[] = [];
    let importedNote = '';
    try {
      const parsed = JSON.parse(await file.text());
      if (!Array.isArray(parsed.obtainedItems)) throw new Error('格式无效');
      cleanKeys = Array.from(
        new Set(
          parsed.obtainedItems
            .filter((x: unknown): x is string => typeof x === 'string')
            .map((x: string) => x.replace(':', '_').toLowerCase())
            .filter((x: string) => ITEM_KEY_RE.test(x))
        )
      ).slice(0, 150) as string[];
      if (typeof parsed.characterNote === 'string') {
        importedNote = parsed.characterNote.trim().slice(0, 500);
      }
    } catch {
      showToast('导入失败：请选择本工具导出的有效 JSON 文件');
      return;
    }

    const u = await ensureSignedIn();
    if (!u) return;
    const bucketId = `${u.uid}_${activeClass.id}_${faction}`;
    try {
      // Authoritatively check which obtained docs already exist so batch.set never hits update: false
      const checks = await Promise.all(
        cleanKeys.map(async (k) => {
          const ref = doc(db, 'gear_progress', bucketId, 'obtained', k);
          const snap = await getDoc(ref);
          return { key: k, ref, exists: snap.exists() };
        })
      );
      const missing = checks.filter((c) => !c.exists);
      if (missing.length > 0) {
        const batch = writeBatch(db);
        for (const c of missing) {
          batch.set(c.ref, {
            ownerId: u.uid,
            itemKey: c.key,
            createdAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }
      if (importedNote) {
        await upsertProgressMeta(u, importedNote, secondarySpecId);
      }
      setSyncError(null);
      showToast(`已导入 ${missing.length} 条新进度（跳过已存在 ${cleanKeys.length - missing.length} 条）`);
    } catch (err) {
      logFirestoreError(err, OperationType.WRITE, `gear_progress/${bucketId}/obtained`);
      setSyncError(friendlyFirestoreErrorMessage(err));
    }
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const u = await ensureSignedIn();
    if (!u) return;
    const ok = await upsertProgressMeta(u, draftNote, secondarySpecId);
    if (ok) {
      setNoteModalOpen(false);
      showToast('角色备注已保存至云端');
    }
  };

  const handleSubmitPriceReport = async (payload: {
    itemId: number;
    itemNameCn: string;
    market: MarketKey;
    minBuyoutCopper: number;
    medianCopper: number;
    units: number;
    scannedAtText: string;
    isPublic: boolean;
  }) => {
    const u = await ensureSignedIn();
    if (!u) throw new Error('需要登录后才能提交价格更新');
    const docId = `${u.uid}_${payload.market}_${payload.itemId}`;
    const ref = doc(db, 'boe_price_reports', docId);
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          itemNameCn: payload.itemNameCn.slice(0, 100),
          minBuyoutCopper: payload.minBuyoutCopper,
          medianCopper: payload.medianCopper,
          units: payload.units,
          scannedAtText: payload.scannedAtText.slice(0, 16),
          isPublic: payload.isPublic,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          ownerId: u.uid,
          itemId: payload.itemId,
          itemNameCn: payload.itemNameCn.slice(0, 100),
          market: payload.market,
          minBuyoutCopper: payload.minBuyoutCopper,
          medianCopper: payload.medianCopper,
          units: payload.units,
          scannedAtText: payload.scannedAtText.slice(0, 16),
          isPublic: payload.isPublic,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setSyncError(null);
      showToast(`已更新「${payload.itemNameCn}」拍卖价`);
    } catch (err) {
      logFirestoreError(err, OperationType.WRITE, `boe_price_reports/${docId}`);
      throw new Error(friendlyFirestoreErrorMessage(err));
    }
  };

  const handleSelectClass = (nextClassId: string) => {
    if (nextClassId === classId) return;
    const info = catalog.classes.find((c) => c.id === nextClassId);
    if (!info) return;
    setClassId(nextClassId);
    setSpecId(info.spec_ids[0]);
    setSecondarySpecId('');
  };

  const handleSelectSpec = (nextSpecId: string) => {
    setSpecId(nextSpecId);
    if (secondarySpecId === nextSpecId) setSecondarySpecId('');
  };

  const handleSelectModule = (nextModule: ModuleId) => {
    setIsNewsView(false);
    setActiveModule(nextModule);
    if (nextModule === 'p1' && !p1Bundle) {
      ensureP1Loaded();
    }
  };

  const handleSelectTab = (tabId: string) => {
    setIsNewsView(false);
    setTabByModule((prev) => ({ ...prev, [activeModule]: tabId }));
  };

  const handleJumpToSlot = (slotKey: string) => {
    setIsNewsView(false);
    setTabByModule((prev) => ({ ...prev, preraid: 'gear' }));
    setActiveModule('preraid');
    window.setTimeout(() => {
      const el = document.getElementById(`slot-${slotKey}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setFlashedSlot(slotKey);
        window.setTimeout(() => setFlashedSlot((c) => (c === slotKey ? null : c)), 1400);
      }
    }, 60);
  };

  const handleCopyShareUrl = () => {
    navigator.clipboard
      ?.writeText(window.location.href)
      .then(() => {
        showToast('已复制当前配装分享链接');
      })
      .catch(() => {
        showToast('可直接复制浏览器地址栏链接分享');
      });
  };

  const activeTab = tabByModule[activeModule] || (activeModule === 'p1' ? 'gear' : 'gear');

  const mainRealsNeeded = facData.real_priority
    .filter((r) => r.is_main)
    .reduce((sum, r) => sum + r.cost_reals, 0);

  // P1 Hero Summary metrics (when P1 bundle is loaded)
  const p1FacData = p1Bundle?.p1Catalog.specs[activeSpec.id]?.factions[faction];
  const p1MainTotal = p1FacData ? p1FacData.slots.filter((s) => s.choices.length > 0).length : 0;
  const p1MainDone = p1FacData
    ? p1FacData.slots.filter(
        (s) => s.choices[0] && obtainedSet.has(obtainedKey(s.slot, s.choices[0].item_id))
      ).length
    : 0;
  const p1MainPct = p1MainTotal > 0 ? Math.round((p1MainDone / p1MainTotal) * 100) : 0;
  const p1NeedChangeSlots = p1FacData
    ? p1FacData.slots.filter((s) => s.preraid_comparison !== 'keep')
    : [];
  const p1RemainNeedChange = p1NeedChangeSlots.filter(
    (s) => s.choices[0] && !obtainedSet.has(obtainedKey(s.slot, s.choices[0].item_id))
  ).length;
  const p1TokenGroup = p1Bundle?.p1T1Sets.token_groups.find((g) =>
    g.classes.includes(activeClass.id)
  );
  const p1RaidDropsCount = p1FacData?.preraid_diff_summary.raid_drops_count ?? 0;

  const hasPinnedHotfix = Boolean(
    newsData?.items.some((i) => i.pinned && i.category === 'hotfix')
  );

  const tabBadges: Record<string, string | number | undefined> = {
    'preraid:gear': `${mainDoneCount}/${mainTotalCount}`,
    'preraid:t05': 8,
    'p1:gear': p1FacData ? `${p1MainDone}/${p1MainTotal}` : undefined,
    'p1:diff': p1FacData ? `差${p1RemainNeedChange}` : undefined,
    'p1:t1': '18套',
  };

  return (
    <div className="app-shell">
      <TopNavigator
        catalog={catalog}
        activeClass={activeClass}
        activeSpec={activeSpec}
        secondarySpecId={secondarySpecId}
        faction={faction}
        ruleset={ruleset}
        activeModule={activeModule}
        activeTab={activeTab}
        isNewsView={isNewsView}
        hasPinnedHotfix={hasPinnedHotfix}
        user={user}
        authBusy={authBusy}
        tabBadges={tabBadges}
        onSelectClass={handleSelectClass}
        onSelectSpec={handleSelectSpec}
        onSelectDualSpec={setSecondarySpecId}
        onSelectFaction={setFaction}
        onSelectRuleset={setRuleset}
        onSelectModule={handleSelectModule}
        onSelectTab={handleSelectTab}
        onOpenNews={() => setIsNewsView(true)}
        onPrefetchModule={(mid) => {
          if (mid === 'p1') prefetchP1Bundle();
        }}
        onSignIn={async () => {
          await ensureSignedIn();
        }}
        onSignOut={async () => {
          await signOutUser();
          showToast('已退出登录');
        }}
      />

      <main className="main-content container">
        {/* Mobile prominent stage switcher bar (scrolls with content while sticky header keeps compact switch) */}
        <div className="mobile-stage-bar no-print" role="tablist" aria-label="移动端阶段切换">
          <button
            type="button"
            role="tab"
            aria-selected={!isNewsView && activeModule === 'preraid'}
            className={`mobile-stage-btn ${!isNewsView && activeModule === 'preraid' ? 'active' : ''}`}
            onClick={() => handleSelectModule('preraid')}
          >
            <span aria-hidden="true">🛡️</span>
            <span>团本前毕业</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={!isNewsView && activeModule === 'p1'}
            className={`mobile-stage-btn ${!isNewsView && activeModule === 'p1' ? 'active' : ''}`}
            onTouchStart={prefetchP1Bundle}
            onClick={() => handleSelectModule('p1')}
          >
            <span aria-hidden="true">🔥</span>
            <span>P1 团本</span>
            <span className="stage-new-badge">新</span>
          </button>
        </div>

        {authBanner && (
          <div className="banner banner-warn">
            <span>{authBanner.message}</span>
            <div style={{ display: 'flex', gap: 8 }}>
              {authBanner.needsExternalBrowser && (
                <a
                  href={standaloneUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-sm btn-primary"
                >
                  在浏览器新窗口打开并登录
                </a>
              )}
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setAuthBanner(null)}
              >
                关闭
              </button>
            </div>
          </div>
        )}

        {syncError && (
          <div className="banner banner-danger" role="alert">
            <span>{syncError}</span>
            <button type="button" className="btn btn-sm" onClick={() => setSyncError(null)}>
              关闭
            </button>
          </div>
        )}

        {toast && (
          <div className="banner banner-ok" role="status" aria-live="polite">
            <span>{toast}</span>
          </div>
        )}

        {!tickerDismissed &&
          !isNewsView &&
          newsData &&
          (() => {
            const topHotfix =
              newsData.items
                .filter(
                  (i) =>
                    i.pinned &&
                    i.category === 'hotfix' &&
                    (i.affected_classes.includes('all') ||
                      i.affected_classes.includes(activeClass.id))
                )
                .sort((a, b) => b.published_at_utc8.localeCompare(a.published_at_utc8))[0] ||
              newsData.items
                .filter((i) => i.pinned)
                .sort((a, b) => b.published_at_utc8.localeCompare(a.published_at_utc8))[0];
            if (!topHotfix) return null;
            return (
              <div className="news-ticker no-print" role="region" aria-label="置顶热修提示">
                <div className="news-ticker-main">
                  <span className="tag tag-pinned">置顶</span>
                  <span className={`tag tag-news-${topHotfix.category}`}>
                    {topHotfix.category === 'hotfix'
                      ? '热修'
                      : topHotfix.category === 'event'
                        ? '活动'
                        : '资讯'}
                  </span>
                  <span className="news-ticker-title">{topHotfix.title}</span>
                </div>
                <div className="news-ticker-actions">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setIsNewsView(true)}
                  >
                    查看热修详情 →
                  </button>
                  <button
                    type="button"
                    className="news-ticker-close"
                    aria-label="收起置顶提示"
                    onClick={() => setTickerDismissed(true)}
                  >
                    ×
                  </button>
                </div>
              </div>
            );
          })()}

        {/* Module-Aware Hero Summary Panel */}
        <section className="hero-summary">
          <div className="panel spec-hero-meta">
            <div className="spec-hero-heading">
              <h2 style={{ color: activeClass.color }}>{activeSpec.spec_cn}</h2>
              <span className={`tag ${faction === 'horde' ? 'tag-boe' : 'tag-pix'}`}>
                {faction === 'horde' ? '部落' : '联盟'}
              </span>
              <span className="tag tag-vendor">{ruleset.toUpperCase()}</span>
              {activeModule === 'p1' ? (
                <>
                  <span className="tag tag-raid">P1 团本</span>
                  {p1TokenGroup && (
                    <span className="tag tag-token-drop">T1 · {p1TokenGroup.name_cn}组</span>
                  )}
                </>
              ) : (
                <span className="tag tag-t05">T0.5 · {activeSpec.t05_spec_version_cn}版</span>
              )}
            </div>

            <div className="spec-priority-strip">
              <div>
                <b>核心属性优先级：</b>
                {activeSpec.stat_priority.priority_text || '见属性与命中核算页'}
              </div>
              {activeModule === 'p1' ? (
                <div style={{ marginTop: 4, fontSize: 11.5, color: 'var(--ink-secondary)' }}>
                  团本规则：深穴(10) / 海加尔峰(20) / 奥妮克希亚(40) · 每周四 07:00（UTC+8）重置 · 世界增益进团本自动移除
                </div>
              ) : (
                (() => {
                  if (facData.cap_audit.hit_kind !== 'spell_hit') return null;
                  const pen = activeSpec.stat_priority.weights.find(
                    (w) => w.stat_key === 'spell_penetration' || w.stat_cn === '法术穿透'
                  );
                  const hit = activeSpec.stat_priority.weights.find(
                    (w) => w.stat_key === 'hit' || w.stat_cn === '命中'
                  );
                  if (!pen || !hit || pen.value <= 0 || hit.value <= 0) return null;
                  const ratio = (hit.value / pen.value).toFixed(1);
                  return (
                    <div style={{ marginTop: 4, fontSize: 11.5, color: 'var(--ink-secondary)' }}>
                      口径说明：按同词条预算性价比排序；按单点换算，未满 17% 上限前 1% 命中（{hit.value} EP）≈ {ratio} 点法术穿透（{pen.value} EP/点）
                    </div>
                  );
                })()
              )}
            </div>

            {activeModule === 'p1' ? (
              <div className="hero-quick-stats">
                <button
                  type="button"
                  className="mini-stat-box"
                  style={{ textAlign: 'left', border: '1px solid var(--border-hairline)', cursor: 'pointer' }}
                  onClick={() => {
                    setIsNewsView(false);
                    setTabByModule((prev) => ({ ...prev, p1: 'diff' }));
                  }}
                >
                  <div className="mini-stat-label">较团本前需换装</div>
                  <div className="mini-stat-val gold">
                    {p1FacData ? `差 ${p1RemainNeedChange} / ${p1NeedChangeSlots.length}` : '加载中…'}
                  </div>
                </button>
                <button
                  type="button"
                  className="mini-stat-box"
                  style={{ textAlign: 'left', border: '1px solid var(--border-hairline)', cursor: 'pointer' }}
                  onClick={() => {
                    setIsNewsView(false);
                    setTabByModule((prev) => ({ ...prev, p1: 't1' }));
                  }}
                >
                  <div className="mini-stat-label">T1 代币分组</div>
                  <div className="mini-stat-val">
                    {p1TokenGroup ? `${p1TokenGroup.name_cn}组` : '加载中…'}
                  </div>
                </button>
                <button
                  type="button"
                  className="mini-stat-box"
                  style={{ textAlign: 'left', border: '1px solid var(--border-hairline)', cursor: 'pointer' }}
                  onClick={() => {
                    setIsNewsView(false);
                    setTabByModule((prev) => ({ ...prev, p1: 'loot' }));
                  }}
                >
                  <div className="mini-stat-label">主选团本掉落</div>
                  <div className="mini-stat-val ok">
                    {p1FacData ? `${p1RaidDropsCount} 件` : '加载中…'}
                  </div>
                </button>
              </div>
            ) : (
              <div className="hero-quick-stats">
                <div className="mini-stat-box">
                  <div className="mini-stat-label">装备面板{facData.cap_audit.hit_label}</div>
                  <div className="mini-stat-val gold">
                    {facData.cap_audit.total_gear_hit}%
                    {facData.cap_audit.cap_target > 0 ? ` / ${facData.cap_audit.cap_target}%` : ''}
                  </div>
                </div>
                <div className="mini-stat-box">
                  <div className="mini-stat-label">主选需牌子</div>
                  <div className="mini-stat-val">{mainRealsNeeded} 牌</div>
                </div>
                <div className="mini-stat-box">
                  <div className="mini-stat-label">可玩种族</div>
                  <div style={{ fontSize: 12, color: 'var(--ink-primary)', marginTop: 4, lineHeight: 1.3 }}>
                    {(faction === 'horde' ? activeClass.horde_races : activeClass.alliance_races).join('、')}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="panel progress-card">
            <div>
              {activeModule === 'p1' ? (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
                    <span style={{ fontWeight: 700, fontSize: 14 }}>P1 主选毕业进度</span>
                    <span
                      className="mono"
                      style={{
                        fontSize: 16,
                        fontWeight: 700,
                        color: p1MainTotal > 0 && p1MainDone === p1MainTotal ? 'var(--status-ok)' : 'var(--accent-brass-bright)',
                      }}
                    >
                      {p1FacData ? `${p1MainDone} / ${p1MainTotal} (${p1MainPct}%)` : '—'}
                    </span>
                  </div>
                  <div className="progress-bar-track">
                    <div
                      className={`progress-bar-fill ${p1MainTotal > 0 && p1MainDone === p1MainTotal ? 'is-ok' : ''}`}
                      style={{ width: `${p1MainPct}%` }}
                    />
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 7 }}>
                    与团本前共用已获取记录（共 {obtainedItems.length} 件）·{' '}
                    {p1FacData ? `较团本前还差 ${p1RemainNeedChange} 件需换` : '正在加载 P1 数据…'}
                  </div>
                </>
              ) : (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
                    <span style={{ fontWeight: 700, fontSize: 14 }}>毕业收集进度</span>
                    <span
                      className="mono"
                      style={{
                        fontSize: 16,
                        fontWeight: 700,
                        color: mainDoneCount === mainTotalCount ? 'var(--status-ok)' : 'var(--accent-brass-bright)',
                      }}
                    >
                      {mainDoneCount} / {mainTotalCount} ({mainPct}%)
                    </span>
                  </div>
                  <div className="progress-bar-track">
                    <div
                      className={`progress-bar-fill ${mainDoneCount === mainTotalCount ? 'is-ok' : ''}`}
                      style={{ width: `${mainPct}%` }}
                    />
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 7 }}>
                    共已勾选 {obtainedItems.length} 件（含备选与 T0）·{' '}
                    {user ? '已开启跨端自动同步' : '勾选时将弹出登录并自动同步到云端'}
                  </div>
                </>
              )}
              {currentProgress.characterNote && (
                <div style={{ fontSize: 12, color: 'var(--ink-secondary)', marginTop: 6, padding: '5px 8px', background: 'var(--bg-inset)', borderRadius: 6 }}>
                  备注：{currentProgress.characterNote}
                </div>
              )}
            </div>

            <div className="progress-actions no-print">
              <button type="button" className="btn btn-sm" onClick={handleCopyShareUrl}>
                分享链接
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setDraftNote(currentProgress.characterNote);
                  setNoteModalOpen(true);
                }}
              >
                配装备注
              </button>
              <button type="button" className="btn btn-sm" onClick={handleExportJson}>
                导出进度
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => importRef.current?.click()}
              >
                导入 JSON
              </button>
              <input
                ref={importRef}
                type="file"
                accept="application/json"
                className="sr-only"
                onChange={handleImportFile}
              />
              {obtainedItems.length > 0 && (
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  onClick={handleClearProgress}
                >
                  清除勾选
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Active View Content */}
        {isNewsView ? (
          <NewsSection
            newsData={newsData}
            loading={newsLoading}
            error={newsError}
            activeClass={activeClass}
            catalog={catalog}
            itemsDb={itemsDb}
            onRefresh={fetchNews}
            onSelectClass={handleSelectClass}
          />
        ) : activeModule === 'p1' ? (
          p1Error ? (
            <div className="panel" style={{ textAlign: 'center', padding: 36 }}>
              <div style={{ color: 'var(--status-danger)', marginBottom: 12 }}>
                P1 团本数据加载失败：{p1Error}
              </div>
              <button type="button" className="btn btn-primary" onClick={ensureP1Loaded}>
                重新加载
              </button>
            </div>
          ) : !p1Bundle ? (
            <div className="panel p1-loading-box">
              <div className="p1-loading-spinner" />
              <div>正在按需加载 P1 团本数据包（612 件新物品与 23 位首领掉落）…</div>
            </div>
          ) : (
            <Suspense
              fallback={
                <div className="panel p1-loading-box">
                  <div className="p1-loading-spinner" />
                  <div>正在渲染 P1 团本视图…</div>
                </div>
              }
            >
              <LazyP1ModuleView
                bundle={p1Bundle}
                catalog={catalog}
                activeClass={activeClass}
                activeSpec={activeSpec}
                dualSpec={dualSpec}
                preraidFacData={facData}
                faction={faction}
                ruleset={ruleset}
                activeTab={activeTab as P1Tab}
                raidsSubTab={raidsSubTab}
                itemsDb={itemsDb}
                baselinePrices={catalog.baseline_boe_prices}
                userReports={allUserReports}
                obtainedSet={obtainedSet}
                onSelectTab={(nextTab) =>
                  setTabByModule((prev) => ({ ...prev, p1: nextTab }))
                }
                onChangeRaidsSubTab={setRaidsSubTab}
                onToggleObtained={handleToggleObtained}
                onSubmitPriceReport={handleSubmitPriceReport}
              />
            </Suspense>
          )
        ) : (
          <>
            {(activeTab as PreRaidTab) === 'gear' && (
              <>
                <PaperDollStrip
                  slots={facData.slots}
                  itemsDb={itemsDb}
                  obtainedSet={obtainedSet}
                  sharedDualIds={sharedDualIds}
                  onJumpToSlot={handleJumpToSlot}
                />
                <GearSection
                  slots={facData.slots}
                  itemsDb={itemsDb}
                  faction={faction}
                  obtainedSet={obtainedSet}
                  sharedDualIds={sharedDualIds}
                  dualSpecLabel={dualSpec?.spec_cn || ''}
                  flashedSlot={flashedSlot}
                  onToggleObtained={handleToggleObtained}
                />
              </>
            )}

            {(activeTab as PreRaidTab) === 'routes' && (
              <Pre60RoutesSection
                activeClass={activeClass}
                activeSpec={activeSpec}
                dualSpec={dualSpec}
                faction={faction}
                ruleset={ruleset}
                itemsDb={itemsDb}
                baselinePrices={catalog.baseline_boe_prices}
                userReports={allUserReports}
                obtainedSet={obtainedSet}
                onToggleObtained={handleToggleObtained}
                onJumpToBoeTab={() =>
                  setTabByModule((prev) => ({ ...prev, preraid: 'boe' }))
                }
              />
            )}

            {(activeTab as PreRaidTab) === 'stats' && (
              <StatAndCapSection
                spec={activeSpec}
                facData={facData}
                itemsDb={itemsDb}
              />
            )}

            {(activeTab as PreRaidTab) === 't05' && (
              <T05UpgradeSection
                classInfo={activeClass}
                activeT05VersionEn={activeSpec.t05_spec_version}
                faction={faction}
                itemsDb={itemsDb}
                obtainedSet={obtainedSet}
                onToggleObtained={handleToggleObtained}
              />
            )}

            {(activeTab as PreRaidTab) === 'planner' && (
              <PurchasePlannerSection
                catalog={catalog}
                spec={activeSpec}
                facData={facData}
                secondarySpecId={secondarySpecId}
                faction={faction}
                itemsDb={itemsDb}
                obtainedSet={obtainedSet}
                onToggleObtained={handleToggleObtained}
              />
            )}

            {(activeTab as PreRaidTab) === 'boe' && (
              <BoeMarketSection
                boeList={facData.boe_list}
                itemsDb={itemsDb}
                baselinePrices={catalog.baseline_boe_prices}
                userReports={allUserReports}
                faction={faction}
                ruleset={ruleset}
                onSubmitPriceReport={handleSubmitPriceReport}
              />
            )}
          </>
        )}
      </main>

      <SourcesFooterSection
        spec={activeSpec}
        generatedAt={catalog.generated_at}
        activeModule={activeModule}
        p1GeneratedAt={p1Bundle?.p1Catalog.generated_at_utc8}
        p1Sources={p1Bundle?.p1Catalog.data_sources}
      />

      {noteModalOpen && (
        <div className="modal-backdrop" onClick={() => setNoteModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 8px', fontSize: 16 }}>
              编辑角色配装备注（{activeClass.name_cn} · {faction === 'horde' ? '部落' : '联盟'}）
            </h3>
            <form onSubmit={handleSaveNote}>
              <div className="form-field">
                <label>备忘录（例如目标搭配、缺哪件命中件、公会排期等，最多 500 字）</label>
                <textarea
                  rows={4}
                  maxLength={500}
                  value={draftNote}
                  onChange={(e) => setDraftNote(e.target.value)}
                  placeholder="例：先凑齐 4 件魂铸，奥山崇拜换胡里奥指环，周末和公会刷通灵学院头..."
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setNoteModalOpen(false)}>
                  取消
                </button>
                <button type="submit" className="btn btn-primary">
                  保存到云端
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default App;
