export interface IrCatalogEntry {
  brand: string;
  protocol: string;
  codes: string;
  source: string;
  modelName: string;
}

export const PRIORITY_BRANDS = ['TCL', 'LG', 'Samsung', 'Sony', 'Philips', 'Hisense'] as const;

export async function loadIrCatalog(): Promise<Map<string, IrCatalogEntry[]>> {
  const response = await fetch('/tvs.tsv');
  if (!response.ok) {
    throw new Error('Catálogo indisponível.');
  }
  const text = await response.text();
  const map = new Map<string, IrCatalogEntry[]>();

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const parts = rawLine.split('\t');
    if (parts.length < 4) continue;
    const [brand, protocol, codes, source] = parts;
    const fileName = source.substring(source.lastIndexOf('/') + 1).replace(/\.ir$/i, '');
    const entry: IrCatalogEntry = {
      brand,
      protocol,
      codes,
      source,
      modelName: fileName.replace(/_/g, ' '),
    };
    const existing = map.get(brand);
    if (existing) existing.push(entry);
    else map.set(brand, [entry]);
  }

  return map;
}

export function sortBrands(brands: Iterable<string>): string[] {
  const list = Array.from(brands);
  return list.sort((a, b) => {
    const ai = PRIORITY_BRANDS.indexOf(a as (typeof PRIORITY_BRANDS)[number]);
    const bi = PRIORITY_BRANDS.indexOf(b as (typeof PRIORITY_BRANDS)[number]);
    if (ai !== -1 && bi !== -1) return ai - bi;
    if (ai !== -1) return -1;
    if (bi !== -1) return 1;
    return a.localeCompare(b, 'pt-BR');
  });
}
