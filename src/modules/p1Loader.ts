import {
  ItemRecord,
  P1BisCatalog,
  P1ConsumablesFile,
  P1RaidsOverviewFile,
  P1T1SetsFile,
} from '../types';

export interface P1LoadedBundle {
  p1ItemsDb: Record<string, ItemRecord>;
  p1Catalog: P1BisCatalog;
  p1RaidsOverview: P1RaidsOverviewFile;
  p1T1Sets: P1T1SetsFile;
  p1Consumables: P1ConsumablesFile;
}

let cachedPromise: Promise<P1LoadedBundle> | null = null;
let cachedBundle: P1LoadedBundle | null = null;

export function getCachedP1Bundle(): P1LoadedBundle | null {
  return cachedBundle;
}

export function loadP1Bundle(): Promise<P1LoadedBundle> {
  if (cachedBundle) return Promise.resolve(cachedBundle);
  if (cachedPromise) return cachedPromise;

  cachedPromise = Promise.all([
    import('../data/p1_items_db.json'),
    import('../data/p1_bis_catalog.json'),
    import('../data/p1_raids_overview.json'),
    import('../data/p1_t1_sets.json'),
    import('../data/p1_consumables.json'),
  ])
    .then(([itemsMod, catMod, overviewMod, t1Mod, consMod]) => {
      const bundle: P1LoadedBundle = {
        p1ItemsDb: itemsMod.default as unknown as Record<string, ItemRecord>,
        p1Catalog: catMod.default as unknown as P1BisCatalog,
        p1RaidsOverview: overviewMod.default as unknown as P1RaidsOverviewFile,
        p1T1Sets: t1Mod.default as unknown as P1T1SetsFile,
        p1Consumables: consMod.default as unknown as P1ConsumablesFile,
      };
      cachedBundle = bundle;
      return bundle;
    })
    .catch((err) => {
      cachedPromise = null;
      throw err;
    });

  return cachedPromise;
}

export function prefetchP1Bundle(): void {
  if (!cachedBundle && !cachedPromise) {
    loadP1Bundle().catch(() => {
      // Silent prefetch error; real load handles UI error state
    });
  }
}
