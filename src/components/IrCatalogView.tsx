import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Radio, Search } from 'lucide-react';
import { loadIrCatalog, PRIORITY_BRANDS, sortBrands, type IrCatalogEntry } from '../lib/catalog';
import { getIrCodeAt, irFrequency, KEY_NAMES, type DeviceCategory } from '../lib/wire';
import { IrPulseChart } from './IrPulseChart';

export function IrCatalogView({
  category,
  onSaveProfile,
  onOpenManual,
  onOpenWizard,
  onBack,
}: {
  category: DeviceCategory;
  onSaveProfile: (entry: { name: string; protocol: string; codes: string; source: string }) => void;
  onOpenManual: () => void;
  onOpenWizard: () => void;
  onBack: () => void;
}) {
  const [catalog, setCatalog] = useState<Map<string, IrCatalogEntry[]> | null>(null);
  const [loadError, setLoadError] = useState('');
  const [query, setQuery] = useState('');
  const [selectedBrand, setSelectedBrand] = useState<string | null>(null);
  const [entryIndex, setEntryIndex] = useState(0);
  const [testedKey, setTestedKey] = useState<{ index: number; hex: string } | null>(null);
  const [profileName, setProfileName] = useState('');
  const [nameError, setNameError] = useState('');

  useEffect(() => {
    let active = true;
    loadIrCatalog()
      .then((map) => {
        if (active) setCatalog(map);
      })
      .catch(() => {
        if (active) setLoadError('Catálogo infravermelho indisponível.');
      });
    return () => {
      active = false;
    };
  }, []);

  const totalEntries = useMemo(() => {
    if (!catalog) return 0;
    let sum = 0;
    for (const items of catalog.values()) sum += items.length;
    return sum;
  }, [catalog]);

  const filteredBrands = useMemo(() => {
    if (!catalog) return [];
    const q = query.trim().toLowerCase();
    const brands = sortBrands(catalog.keys());
    if (!q) return brands;
    return brands.filter((brand) => {
      if (brand.toLowerCase().includes(q)) return true;
      return (catalog.get(brand) ?? []).some(
        (item) =>
          item.modelName.toLowerCase().includes(q) ||
          item.protocol.toLowerCase().includes(q),
      );
    });
  }, [catalog, query]);

  const activeEntries = selectedBrand && catalog ? catalog.get(selectedBrand) ?? [] : [];
  const activeEntry = activeEntries[entryIndex];

  const openBrand = (brand: string) => {
    setSelectedBrand(brand);
    setEntryIndex(0);
    setTestedKey(null);
    setProfileName(`${brand} 1`);
    setNameError('');
  };

  const stepEntry = (delta: number) => {
    if (activeEntries.length === 0 || !selectedBrand) return;
    const next = (entryIndex + delta + activeEntries.length) % activeEntries.length;
    setEntryIndex(next);
    setTestedKey(null);
    setProfileName(`${selectedBrand} ${next + 1}`);
    setNameError('');
  };

  if (selectedBrand && activeEntry) {
    const freqKHz = irFrequency(activeEntry.protocol) / 1000;
    const availableCount = activeEntry.codes.split(/ +/).filter((c) => c !== '-').length;

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setSelectedBrand(null);
              setTestedKey(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#74e0c6]/25 bg-[#0b232b] px-3.5 py-2 text-[13px] font-medium text-[#d8efeb] hover:border-[#65f2c6]/60 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            Trocar marca
          </button>
          <span className="rounded-full border border-[#74e0c6]/25 bg-[#082028] px-3 py-1 text-[12px] font-medium text-[#65f2c6]">
            {entryIndex + 1} de {activeEntries.length}
          </span>
        </div>

        <div className="rounded-3xl border border-[#74e0c6]/25 bg-[#092028]/90 p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="text-[24px] font-bold text-[#f3fbf9] tracking-tight">
                {selectedBrand} · {activeEntry.modelName}
              </h1>
              <p className="text-[13px] text-[#9eb9b5] mt-1">
                {activeEntry.protocol} · {freqKHz} kHz · {availableCount} teclas disponíveis
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#65f2c6]/15 text-[#65f2c6]">
              <Radio className="w-5 h-5" />
            </div>
          </div>

          <p className="mt-3 text-[13px] leading-relaxed text-[#9eb9b5]">
            Teste uma tecla para inspecionar o sinal infravermelho real. Navegadores não possuem emissor IR físico; o perfil salvo fica pronto para referência ou simulação.
          </p>

          <div className="mt-4 grid grid-cols-3 gap-2">
            {KEY_NAMES.map((keyName, idx) => {
              const hex = getIrCodeAt(activeEntry.codes, idx);
              const isSelected = testedKey?.index === idx;
              return (
                <button
                  key={keyName}
                  type="button"
                  disabled={!hex}
                  onClick={() => hex && setTestedKey({ index: idx, hex })}
                  className={`rounded-2xl border px-3 py-2.5 text-center transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                    isSelected
                      ? 'border-[#65f2c6] bg-[#143d45] text-[#65f2c6]'
                      : 'border-[#74e0c6]/20 bg-[#0d2831] text-[#e7f7f4] hover:border-[#65f2c6]/50'
                  }`}
                >
                  <div className="text-[14px] font-semibold">{keyName}</div>
                  <div className="text-[11px] font-mono text-[#8eb2ac] mt-0.5">
                    {hex ?? '—'}
                  </div>
                </button>
              );
            })}
          </div>

          {testedKey && (
            <div className="mt-4">
              <IrPulseChart
                protocol={activeEntry.protocol}
                hexCode={testedKey.hex}
                label={KEY_NAMES[testedKey.index]}
              />
            </div>
          )}

          {activeEntries.length > 1 && (
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => stepEntry(-1)}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-[#74e0c6]/20 bg-[#0d2831] px-3 py-2.5 text-[14px] font-medium text-[#d8efeb] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                Anterior
              </button>
              <button
                type="button"
                onClick={() => stepEntry(1)}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-[#74e0c6]/20 bg-[#0d2831] px-3 py-2.5 text-[14px] font-medium text-[#d8efeb] cursor-pointer"
              >
                Próximo código
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="mt-5 pt-4 border-t border-[#74e0c6]/15 space-y-3">
            <div>
              <label className="block text-[12px] font-medium text-[#9eb9b5] mb-1.5">
                Nome do perfil
              </label>
              <input
                type="text"
                value={profileName}
                onChange={(e) => {
                  setProfileName(e.target.value);
                  setNameError('');
                }}
                placeholder={category === 'PROJECTOR' ? 'Ex: Projetor da sala' : 'Ex: TV da sala'}
                className="w-full rounded-xl border border-[#74e0c6]/25 bg-[#04141a] px-3.5 py-2.5 text-[15px] text-[#f3fbf9] focus:border-[#65f2c6] focus:outline-none"
              />
              {nameError && <p className="mt-1 text-[12px] text-[#ff9398]">{nameError}</p>}
            </div>
            <button
              type="button"
              disabled={!testedKey}
              onClick={() => {
                const clean = profileName.trim();
                if (!clean) {
                  setNameError('Dê um nome ao aparelho.');
                  return;
                }
                onSaveProfile({
                  name: clean,
                  protocol: activeEntry.protocol,
                  codes: activeEntry.codes,
                  source: activeEntry.source,
                });
              }}
              className="w-full rounded-2xl bg-[#65f2c6] px-4 py-3 text-[15px] font-bold text-[#042126] transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              {testedKey ? 'Funcionou · salvar' : 'Teste uma tecla para salvar'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[28px] font-bold tracking-tight text-[#f3fbf9]">
          Infravermelho
        </h1>
        <p className="text-[14px] text-[#9eb9b5] mt-1">
          Catálogo offline com {totalEntries || 116} perfis de TVs ({catalog?.size ?? 0} marcas).
        </p>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-[#7fa19c] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar marca, modelo ou protocolo…"
          className="w-full rounded-2xl border border-[#74e0c6]/25 bg-[#082028]/90 pl-10 pr-4 py-3 text-[15px] text-[#f3fbf9] placeholder:text-[#6f8f8b] focus:border-[#65f2c6] focus:outline-none"
        />
      </div>

      <button
        type="button"
        onClick={onOpenWizard}
        className="w-full rounded-2xl bg-[#65f2c6] px-4 py-3 text-[14px] font-bold text-[#052326] hover:brightness-105 cursor-pointer"
      >
        Não sei a marca · Testar famílias
      </button>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={onOpenManual}
          className="flex-1 rounded-2xl border border-[#74e0c6]/25 bg-[#0b232b] px-4 py-3 text-[14px] font-semibold text-[#65f2c6] hover:border-[#65f2c6]/60 cursor-pointer"
        >
          Códigos NEC manuais
        </button>
        <button
          type="button"
          onClick={onBack}
          className="rounded-2xl border border-[#74e0c6]/20 bg-[#082028] px-4 py-3 text-[14px] font-medium text-[#d8efeb] cursor-pointer"
        >
          Voltar
        </button>
      </div>

      {loadError && (
        <div className="rounded-2xl border border-[#ff7b82]/35 bg-[#321519]/70 p-4 text-[14px] text-[#ffafb3]">
          {loadError}
        </div>
      )}

      {!catalog && !loadError && (
        <div className="rounded-2xl border border-[#74e0c6]/20 bg-[#092028]/70 p-6 text-center text-[14px] text-[#9eb9b5]">
          Carregando catálogo infravermelho…
        </div>
      )}

      {catalog && (
        <div className="space-y-2 max-h-[52vh] overflow-y-auto pr-1 brisa-scrollbar">
          {filteredBrands.map((brand) => {
            const items = catalog.get(brand) ?? [];
            const isPriority = PRIORITY_BRANDS.includes(
              brand as (typeof PRIORITY_BRANDS)[number],
            );
            const protocols = Array.from(new Set(items.map((i) => i.protocol))).join(', ');
            return (
              <button
                key={brand}
                type="button"
                onClick={() => openBrand(brand)}
                className={`w-full flex items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 text-left transition cursor-pointer ${
                  isPriority
                    ? 'border-[#65f2c6]/35 bg-[#0d2a33]/90 hover:border-[#65f2c6]'
                    : 'border-[#74e0c6]/18 bg-[#082028]/85 hover:border-[#65f2c6]/50'
                }`}
              >
                <div>
                  <div className="text-[16px] font-semibold text-[#f3fbf9]">{brand}</div>
                  <div className="text-[12px] text-[#9eb9b5] mt-0.5">
                    {items.length} {items.length === 1 ? 'código' : 'códigos'} · {protocols}
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-[#65f2c6]/80 shrink-0" />
              </button>
            );
          })}
          {filteredBrands.length === 0 && (
            <div className="rounded-2xl border border-[#74e0c6]/15 bg-[#082028]/70 p-6 text-center text-[14px] text-[#9eb9b5]">
              Nenhuma marca encontrada para “{query}”.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
