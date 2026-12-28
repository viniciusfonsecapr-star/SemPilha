import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bluetooth,
  ChevronRight,
  Home,
  Keyboard,
  Moon,
  Play,
  Plus,
  Projector,
  QrCode,
  Radio,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Trash2,
  Tv,
  Wifi,
} from 'lucide-react';
import { AdBannerSlot } from './components/AdBannerSlot';
import { BottomDock, type DockTab } from './components/BottomDock';
import { SemPilhaLogo, ToggleSwitch } from './components/BrisaChrome';
import { IrCatalogView } from './components/IrCatalogView';
import { IrWizardView } from './components/IrWizardView';
import { ConfirmModal } from './components/Modals';
import { PremiumModal } from './components/PremiumModal';
import { QrShareModal } from './components/QrShareModal';
import { RemoteView } from './components/RemoteView';
import {
  evaluateMonetization,
  extractRefreshCandidate,
  loadMonetization,
  redeemCheckoutSession,
  REFRESH_WINDOW_MS,
  refreshSubscriptionToken,
  saveMonetization,
  verifyLicenseToken,
  type QaMonetizationOverride,
  type StoredMonetization,
  type VerifiedLicense,
} from './lib/monetization';
import {
  createProfileId,
  exportAllProfilesPayload,
  exportProfilePayload,
  loadDemoFavorites,
  loadLastIR,
  loadProfiles,
  loadSettings,
  normalizeFavorites,
  ROOM_OPTIONS,
  saveDemoFavorites,
  saveLastIR,
  saveProfiles,
  saveSettings,
  type AppSettings,
  type DeviceProfile,
  type FavoriteApp,
  type RemoteMode,
  type RoomName,
} from './lib/storage';
import {
  CONNECTION_LABELS,
  irFrequency,
  isPrivateIPv4,
  isValidIR,
  NEC_PRESETS,
  type ConnectionType,
  type DeviceCategory,
} from './lib/wire';

type Screen =
  | { name: 'home' }
  | { name: 'add'; category: DeviceCategory }
  | { name: 'discover'; category: DeviceCategory }
  | { name: 'form'; category: DeviceCategory; type: Exclude<ConnectionType, 'DEMO'> }
  | { name: 'ir-brands'; category: DeviceCategory }
  | { name: 'ir-wizard'; category: DeviceCategory }
  | { name: 'remote'; id: string; initialVolume?: number; initialStatus?: string }
  | { name: 'settings' }
  | { name: 'info'; platform: 'samsung' | 'lg' | 'roku' | 'pjlink'; category: DeviceCategory };

const PLATFORM_INFO = {
  samsung: {
    title: 'Samsung Tizen',
    body: 'Na versão Android, o SemPilha usa WSS na porta 8002 (samsung.remote.control) com autorização na tela da TV e token cifrado via Android Keystore. Navegadores não permitem conexões WebSocket inseguras/não confiáveis diretas à TV na LAN.',
    hint: 'Para uso real com Samsung Tizen, utilize o aplicativo Android ou o catálogo Infravermelho Samsung disponível aqui.',
  },
  lg: {
    title: 'LG webOS',
    body: 'O protocolo SSAP da LG utiliza WSS na porta 3001 com autorização PROMPT e chave de cliente. A navegação por setas abre um segundo canal seguro aprovado na TV.',
    hint: 'Você pode consultar e testar os códigos IR da marca LG no catálogo offline do SemPilha.',
  },
  roku: {
    title: 'Opções para Roku',
    body: 'A documentação oficial do Roku restringe comandos ECP vindos de aplicativos móveis de terceiros. Por isso o SemPilha não implementa descoberta ou controle ECP para Roku.',
    hint: 'Use o catálogo Infravermelho quando o aparelho Roku possuir receptor IR físico.',
  },
  pjlink: {
    title: 'Projetores PJLink',
    body: 'Projetores PJLink usam TCP porta 4352 com desafio MD5 (PJLINK 1) sem TLS. Esse protocolo de socket bruto não pode ser aberto diretamente pelo navegador.',
    hint: 'Utilize o APK Android na rede local privada ou consulte códigos IR para o seu projetor.',
  },
} as const;

export default function App() {
  const [profiles, setProfiles] = useState<DeviceProfile[]>(() => loadProfiles());
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [lastIR, setLastIR] = useState<string>(() => loadLastIR());
  const [demoFavorites, setDemoFavorites] = useState<FavoriteApp[]>(() => loadDemoFavorites());
  const [remoteMode, setRemoteMode] = useState<RemoteMode>(() =>
    loadSettings().startInTouch ? 'toque' : 'anel',
  );
  const [activeRemoteId, setActiveRemoteId] = useState<string>('demo');

  const [monetizationRecord, setMonetizationRecord] = useState<StoredMonetization>(() =>
    loadMonetization(),
  );
  const [verifiedLicense, setVerifiedLicense] = useState<VerifiedLicense | null>(null);
  const [showPremiumModal, setShowPremiumModal] = useState(false);
  const lastRefreshAttemptRef = useRef<string | null>(null);

  const [screen, setScreen] = useState<Screen>(() => {
    const initialSettings = loadSettings();
    const savedLastIR = loadLastIR();
    const savedProfiles = loadProfiles();
    if (
      initialSettings.resumeLastIR &&
      savedLastIR &&
      savedProfiles.some((p) => p.id === savedLastIR && p.type === 'IR')
    ) {
      return { name: 'remote', id: savedLastIR };
    }
    return { name: 'home' };
  });

  const [selectedRoom, setSelectedRoom] = useState<'Todos' | RoomName>('Todos');
  const [sleepSecondsLeft, setSleepSecondsLeft] = useState<number | null>(null);
  const [manageMode, setManageMode] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DeviceProfile[] | null>(null);
  const [shareModal, setShareModal] = useState<{
    title: string;
    payload: string;
    fileName: string;
    allowImport?: boolean;
  } | null>(null);

  const [formName, setFormName] = useState('');
  const [formData, setFormData] = useState('');
  const [formRoom, setFormRoom] = useState<RoomName>('Sala');
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => saveProfiles(profiles), [profiles]);
  useEffect(() => saveSettings(settings), [settings]);
  useEffect(() => saveLastIR(lastIR), [lastIR]);
  useEffect(() => saveDemoFavorites(demoFavorites), [demoFavorites]);
  useEffect(() => saveMonetization(monetizationRecord), [monetizationRecord]);

  useEffect(() => {
    let active = true;
    const token = monetizationRecord.licenseToken;
    if (!token) {
      setVerifiedLicense(null);
      return;
    }
    const effectiveNow = Math.max(Date.now(), monetizationRecord.maxSeenAt);
    verifyLicenseToken(token, effectiveNow).then((res) => {
      if (active) setVerifiedLicense(res);
    });
    return () => {
      active = false;
    };
  }, [monetizationRecord.licenseToken, monetizationRecord.maxSeenAt]);

  // Processa retorno do checkout Stripe (?sempilha_token=SP1... ou ?session_id=cs_...)
  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams(window.location.search);
    const directToken = params.get('sempilha_token')?.trim() || '';
    const sessionId = params.get('session_id')?.trim() || '';

    const clearQueryParam = (name: string) => {
      try {
        const nextUrl = new URL(window.location.href);
        nextUrl.searchParams.delete(name);
        const search = nextUrl.searchParams.toString();
        const cleanPath = `${nextUrl.pathname}${search ? `?${search}` : ''}${nextUrl.hash}`;
        window.history.replaceState({}, '', cleanPath);
      } catch {
        // Ignora erro caso history.replaceState não esteja disponível
      }
    };

    if (directToken.startsWith('SP1.')) {
      clearQueryParam('sempilha_token');
      verifyLicenseToken(directToken, Date.now()).then((verified) => {
        if (cancelled) return;
        if (verified) {
          setMonetizationRecord((prev) => ({
            ...prev,
            licenseToken: directToken,
            qaOverride: 'auto',
          }));
          setNotice('SemPilha Premium ativado!');
        } else {
          setNotice('Código de licença inválido ou expirado.');
        }
      });
      return () => {
        cancelled = true;
      };
    }

    if (sessionId.startsWith('cs_')) {
      clearQueryParam('session_id');
      setNotice('Confirmando pagamento SemPilha Premium…');

      const pollSession = async () => {
        const maxAttempts = 8;
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
          if (cancelled) return;
          const result = await redeemCheckoutSession(sessionId);
          if (cancelled) return;

          if (result.status === 'active' && result.token) {
            const verified = await verifyLicenseToken(result.token, Date.now());
            if (cancelled) return;
            if (verified) {
              setMonetizationRecord((prev) => ({
                ...prev,
                licenseToken: result.token!,
                qaOverride: 'auto',
              }));
              setNotice('SemPilha Premium ativado!');
              return;
            }
          }

          if (result.status === 'inactive') {
            setNotice('Assinatura não encontrada ou inativa.');
            return;
          }

          if (attempt < maxAttempts) {
            await new Promise((resolve) => window.setTimeout(resolve, 2000));
          }
        }
        if (!cancelled) {
          setNotice('Pagamento ainda em processamento. Aguarde alguns instantes ou cole seu código SP1.');
        }
      };

      void pollSession();
      return () => {
        cancelled = true;
      };
    }
  }, []);

  // Renova automaticamente assinaturas com rid expiradas ou a <= 3 dias do vencimento
  useEffect(() => {
    const token = monetizationRecord.licenseToken;
    if (!token || lastRefreshAttemptRef.current === token) return;

    const candidate = extractRefreshCandidate(token);
    if (!candidate?.rid) return;

    const effectiveNow = Math.max(Date.now(), monetizationRecord.maxSeenAt);
    const exp = candidate.exp;
    const needsRefresh = exp !== null && exp !== undefined && exp - effectiveNow <= REFRESH_WINDOW_MS;
    if (!needsRefresh) return;

    let cancelled = false;
    lastRefreshAttemptRef.current = token;

    refreshSubscriptionToken(token).then(async (result) => {
      if (cancelled) return;
      if (result.status === 'active' && result.token) {
        const verified = await verifyLicenseToken(result.token, Date.now());
        if (cancelled || !verified) return;
        setMonetizationRecord((prev) =>
          prev.licenseToken === token
            ? { ...prev, licenseToken: result.token! }
            : prev,
        );
      } else if (result.status === 'inactive') {
        setMonetizationRecord((prev) =>
          prev.licenseToken === token ? { ...prev, licenseToken: '' } : prev,
        );
        setNotice('Sua assinatura SemPilha Premium expirou.');
      }
      // Em 'error', mantém o token atual em tolerância offline.
    });

    return () => {
      cancelled = true;
    };
  }, [monetizationRecord.licenseToken, monetizationRecord.maxSeenAt]);

  const monetization = useMemo(
    () => evaluateMonetization(monetizationRecord, verifiedLicense),
    [monetizationRecord, verifiedLicense],
  );

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 3600);
    return () => window.clearTimeout(t);
  }, [notice]);

  const oledActive = settings.oledMode && screen.name === 'remote' && !settings.easyMode;
  useEffect(() => {
    document.body.classList.toggle('sempilha-oled-body', oledActive);
    return () => document.body.classList.remove('sempilha-oled-body');
  }, [oledActive]);

  useEffect(() => {
    document.body.classList.toggle('sempilha-cyan', Boolean(settings.cyanTheme));
    return () => document.body.classList.remove('sempilha-cyan');
  }, [settings.cyanTheme]);

  useEffect(() => {
    if (sleepSecondsLeft === null) return;
    if (sleepSecondsLeft <= 0) {
      setSleepSecondsLeft(null);
      setNotice('Sleep Timer concluído · Comando de energia enviado.');
      return;
    }
    const timer = window.setTimeout(() => {
      setSleepSecondsLeft((prev) => (prev !== null ? Math.max(0, prev - 1) : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [sleepSecondsLeft]);

  const setSleepMinutes = (minutes: number | null) => {
    if (minutes === null) setSleepSecondsLeft(null);
    else setSleepSecondsLeft(minutes * 60);
  };

  const filteredProfiles = useMemo(() => {
    if (selectedRoom === 'Todos') return profiles;
    return profiles.filter((p) => p.room === selectedRoom);
  }, [profiles, selectedRoom]);

  const openRemote = (
    id: string,
    opts?: { initialVolume?: number; initialStatus?: string; mode?: RemoteMode },
  ) => {
    const found = profiles.find((p) => p.id === id);
    if (found?.type === 'IR') setLastIR(found.id);
    if (opts?.mode) setRemoteMode(opts.mode);
    setActiveRemoteId(id);
    setScreen({
      name: 'remote',
      id,
      initialVolume: opts?.initialVolume,
      initialStatus: opts?.initialStatus,
    });
  };

  const handleDockSelect = (tab: DockTab) => {
    if (tab === 'aparelhos') {
      setScreen({ name: 'home' });
      return;
    }
    const targetMode: RemoteMode =
      tab === 'gestos' ? 'toque' : tab === 'teclado' ? 'teclado' : 'anel';
    setRemoteMode(targetMode);
    if (screen.name === 'remote') return;
    const preferred =
      profiles.find((p) => p.id === activeRemoteId)?.id ?? profiles[0]?.id ?? 'demo';
    openRemote(preferred, { mode: targetMode });
  };

  const currentDockTab: DockTab =
    screen.name === 'remote'
      ? remoteMode === 'toque'
        ? 'gestos'
        : remoteMode === 'teclado'
          ? 'teclado'
          : 'controle'
      : 'aparelhos';

  const openForm = (category: DeviceCategory, type: Exclude<ConnectionType, 'DEMO'>) => {
    setFormName('');
    setFormData('');
    setFormRoom(selectedRoom === 'Todos' ? 'Sala' : selectedRoom);
    setFormError('');
    setScreen({ name: 'form', category, type });
  };

  const createProfile = (profile: Omit<DeviceProfile, 'id' | 'createdAt'>) => {
    const created: DeviceProfile = {
      ...profile,
      id: createProfileId(),
      favorites: profile.favorites ?? [],
      createdAt: Date.now(),
    };
    setProfiles((prev) => [created, ...prev]);
    if (created.type === 'IR') setLastIR(created.id);
    setActiveRemoteId(created.id);
    setScreen({ name: 'remote', id: created.id });
  };

  const removeProfiles = (ids: Set<string>) => {
    setProfiles((prev) => prev.filter((p) => !ids.has(p.id)));
    if (ids.has(lastIR)) setLastIR('');
    if (ids.has(activeRemoteId)) setActiveRemoteId('demo');
    setDeleteTarget(null);
    setManageMode(false);
    setScreen({ name: 'home' });
  };

  const activeProfile =
    screen.name === 'remote' && screen.id !== 'demo'
      ? profiles.find((p) => p.id === screen.id) ?? null
      : null;
  const isDemo = screen.name === 'remote' && screen.id === 'demo';
  const activeFavorites = isDemo
    ? demoFavorites
    : activeProfile
      ? normalizeFavorites(activeProfile)
      : [];

  const headerWithHome = (
    <header className="flex items-center justify-between gap-3 pt-1 mb-4">
      <button
        type="button"
        onClick={() => setScreen({ name: 'home' })}
        aria-label="SemPilha"
        className="cursor-pointer"
      >
        <SemPilhaLogo showDot />
      </button>
      <button
        type="button"
        onClick={() => setScreen({ name: 'home' })}
        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--sp-border)] bg-[#1d2327] px-3.5 py-2 text-[13px] font-medium text-white hover:border-[var(--sp-accent)]/60 cursor-pointer"
      >
        <Home className="w-4 h-4 text-[var(--sp-accent)]" />
        Aparelhos
      </button>
    </header>
  );

  const trialBadgeLabel =
    monetization.tier === 'PREMIUM_ACTIVE'
      ? monetization.isSimulated
        ? 'Premium (Sim.)'
        : 'Premium Ativo'
      : monetization.tier === 'TRIAL_ACTIVE'
        ? `${monetization.daysRemaining}d sem anúncios`
        : 'Remover anúncios';

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden">
      <main className="relative z-10 mx-auto w-full max-w-[440px] px-4 py-3">
        {notice && (
          <div className="mb-3 rounded-2xl border border-[var(--sp-accent)]/45 bg-[#1d2327] px-4 py-2.5 text-[13px] font-medium text-white shadow-lg">
            {notice}
          </div>
        )}

        {/* === HOME / APARELHOS (Mockup 09) === */}
        {screen.name === 'home' && (
          <div className="space-y-4 pb-24">
            <header className="flex items-start justify-between gap-3 pt-1 pb-2 border-b border-[var(--sp-border)]/70">
              <div>
                <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[#cbd5e1]">
                  <span>SemPilha</span>
                  <span className="h-2 w-2 rounded-full bg-[var(--sp-accent)] shadow-[0_0_8px_var(--sp-accent)]" />
                </div>
                <h1 className="text-[28px] font-extrabold tracking-tight text-white mt-0.5">
                  Seus aparelhos
                </h1>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setScreen({ name: 'settings' })}
                  aria-label="Ajustes"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--sp-border)] bg-[#1d2327] text-[#cbd5e1] hover:border-[var(--sp-accent)]/60 cursor-pointer"
                >
                  <Settings className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setScreen({ name: 'discover', category: 'TV' })}
                  aria-label="Buscar aparelhos na rede"
                  className="sp-power-glow flex h-10 w-10 items-center justify-center rounded-full cursor-pointer active:scale-95 transition"
                >
                  <RefreshCw className="w-5 h-5" strokeWidth={2.3} />
                </button>
              </div>
            </header>

            {/* Status pills: Network scan + Trial/Premium */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setScreen({ name: 'discover', category: 'TV' })}
                className="inline-flex items-center gap-2 rounded-full border border-[var(--sp-border)] bg-[#1a2024] px-3.5 py-1.5 text-[12px] font-medium text-[var(--sp-accent)] hover:border-[var(--sp-accent)]/60 cursor-pointer"
              >
                <Wifi className="w-3.5 h-3.5" />
                <span>Buscando na rede...</span>
              </button>

              <button
                type="button"
                onClick={() => setShowPremiumModal(true)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold cursor-pointer ${
                  monetization.tier === 'PREMIUM_ACTIVE'
                    ? 'border-[var(--sp-accent)]/60 bg-[var(--sp-accent-dim)] text-[var(--sp-accent)]'
                    : monetization.tier === 'TRIAL_ACTIVE'
                      ? 'border-[var(--sp-cyan)]/45 bg-[var(--sp-cyan-dim)] text-[var(--sp-cyan)]'
                      : 'border-amber-400/50 bg-amber-500/10 text-amber-300'
                }`}
              >
                <Sparkles className="w-3 h-3" />
                {trialBadgeLabel}
              </button>
            </div>

            {/* Room Filter Pills */}
            <div className="flex items-center gap-2 overflow-x-auto sp-no-scrollbar">
              {(['Todos', ...ROOM_OPTIONS] as const).map((room) => {
                const active = selectedRoom === room;
                return (
                  <button
                    key={room}
                    type="button"
                    onClick={() => setSelectedRoom(room)}
                    className={`shrink-0 rounded-full border px-3.5 py-1 text-[12px] font-semibold transition cursor-pointer ${
                      active
                        ? 'border-[var(--sp-accent)] bg-[var(--sp-accent-dim)] text-[var(--sp-accent)]'
                        : 'border-[var(--sp-border)] bg-[#1d2327] text-[var(--sp-muted)] hover:text-white'
                    }`}
                  >
                    {room}
                  </button>
                );
              })}
            </div>

            {/* Device Cards (Mockup 09) */}
            <div className="space-y-3">
              {filteredProfiles.map((item, idx) => {
                const Icon = item.category === 'PROJECTOR' ? Projector : Tv;
                const isBt = item.type === 'BT';
                const isIr = item.type === 'IR';
                const badgeText = isBt
                  ? 'Bluetooth'
                  : isIr
                    ? 'Infravermelho'
                    : item.pin
                      ? 'Wi-Fi • Conectado'
                      : 'Wi-Fi • Parear';
                return (
                  <div
                    key={item.id}
                    className={`sp-card flex items-center gap-3 rounded-2xl px-4 py-3.5 transition ${
                      idx === 0 ? 'border-[var(--sp-accent)]/50' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => openRemote(item.id)}
                      className="flex flex-1 items-center gap-3.5 text-left min-w-0 cursor-pointer"
                    >
                      <div
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full border ${
                          idx === 0
                            ? 'border-[var(--sp-accent)] bg-[var(--sp-accent-dim)] text-[var(--sp-accent)] shadow-[0_0_16px_var(--sp-accent-dim)]'
                            : isBt
                              ? 'border-[var(--sp-cyan)]/50 bg-[var(--sp-cyan-dim)] text-[var(--sp-cyan)]'
                              : 'border-[var(--sp-border)] bg-[#161b1f] text-[var(--sp-muted)]'
                        }`}
                      >
                        <Icon className="w-6 h-6" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[16px] font-bold text-white truncate">{item.name}</div>
                        <span
                          className={`mt-1 inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                            isBt
                              ? 'border-[var(--sp-cyan)]/45 bg-[var(--sp-cyan-dim)] text-[var(--sp-cyan)]'
                              : isIr
                                ? 'border-[var(--sp-accent)]/30 bg-[#18241d] text-[#86efac]'
                                : 'border-[var(--sp-accent)]/50 bg-[var(--sp-accent-dim)] text-[var(--sp-accent)]'
                          }`}
                        >
                          {isBt ? (
                            <Bluetooth className="w-3 h-3" />
                          ) : isIr ? (
                            <Radio className="w-3 h-3" />
                          ) : (
                            <Wifi className="w-3 h-3" />
                          )}
                          {badgeText}
                        </span>
                      </div>
                    </button>

                    {manageMode ? (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget([item])}
                        aria-label={`Apagar ${item.name}`}
                        className="p-2 rounded-xl border border-[#ef4444]/40 bg-[#31171a] text-[#fca5a5] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    ) : (
                      <ChevronRight
                        className={`w-5 h-5 shrink-0 ${
                          idx === 0 ? 'text-[var(--sp-accent)]' : 'text-[var(--sp-muted)]'
                        }`}
                      />
                    )}
                  </div>
                );
              })}

              {filteredProfiles.length === 0 && (
                <div className="sp-card rounded-2xl p-4 space-y-2">
                  <div className="text-[15px] font-bold text-white">Seu primeiro controle</div>
                  <p className="text-[13px] text-[var(--sp-muted)] leading-relaxed">
                    Adicione uma TV ou projetor por Wi-Fi, infravermelho ou Bluetooth — ou toque em
                    Demonstração para testar agora.
                  </p>
                </div>
              )}

              {/* Add Device CTA button matching Mockup 09 */}
              <button
                type="button"
                onClick={() => setScreen({ name: 'add', category: 'TV' })}
                className="w-full sp-btn-key h-14 rounded-2xl border-[var(--sp-accent)]/35 flex items-center justify-center gap-2 text-[15px] font-bold text-[var(--sp-accent)] hover:border-[var(--sp-accent)] cursor-pointer"
              >
                <Plus className="w-5 h-5" />
                <span>Adicionar aparelho</span>
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setScreen({ name: 'add', category: 'PROJECTOR' })}
                  className="sp-card rounded-2xl px-3 py-3 flex items-center justify-center gap-2 text-[13px] font-semibold text-white hover:border-[var(--sp-accent)]/60 cursor-pointer"
                >
                  <Projector className="w-4 h-4 text-[var(--sp-accent)]" />
                  Projetor
                </button>
                <button
                  type="button"
                  onClick={() => openRemote('demo')}
                  className="sp-card rounded-2xl px-3 py-3 flex items-center justify-center gap-2 text-[13px] font-semibold text-white hover:border-[var(--sp-accent)]/60 cursor-pointer"
                >
                  <Play className="w-4 h-4 text-[var(--sp-accent)]" />
                  Demonstração
                </button>
              </div>
            </div>

            {/* Preserved Quick Routines */}
            <section className="space-y-2 pt-1">
              <div className="text-[13px] font-bold text-[var(--sp-muted)]">Rotinas rápidas</div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const target = filteredProfiles[0] ?? profiles[0];
                    openRemote(target ? target.id : 'demo', {
                      initialVolume: 18,
                      initialStatus: 'Modo Cinema · Energia → HDMI 1 → Vol 18',
                    });
                    setNotice('Rotina Modo Cinema iniciada.');
                  }}
                  className="sp-card rounded-2xl p-3 text-left hover:border-[var(--sp-accent)]/60 cursor-pointer"
                >
                  <div className="text-[13px] font-bold text-white flex items-center gap-1.5">
                    <Play className="w-3.5 h-3.5 text-[var(--sp-accent)]" />
                    Modo Cinema
                  </div>
                  <div className="text-[11px] text-[var(--sp-muted)] mt-0.5">HDMI 1 · Vol 18</div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = filteredProfiles[0] ?? profiles[0];
                    setSleepMinutes(30);
                    setSettings((s) => ({ ...s, oledMode: true, easyMode: false }));
                    openRemote(target ? target.id : 'demo', {
                      initialStatus: 'Hora de dormir · OLED + Sleep 30 min',
                    });
                    setNotice('Hora de dormir ativada · 30 min.');
                  }}
                  className="sp-card rounded-2xl p-3 text-left hover:border-[var(--sp-accent)]/60 cursor-pointer"
                >
                  <div className="text-[13px] font-bold text-white flex items-center gap-1.5">
                    <Moon className="w-3.5 h-3.5 text-[var(--sp-accent)]" />
                    Hora de dormir
                  </div>
                  <div className="text-[11px] text-[var(--sp-muted)] mt-0.5">OLED · 30 min</div>
                </button>
              </div>
            </section>

            {profiles.length > 0 && (
              <div className="flex items-center justify-center gap-5 pt-1">
                <button
                  type="button"
                  onClick={() => setManageMode((m) => !m)}
                  className="text-[13px] font-semibold text-[var(--sp-accent)] hover:underline cursor-pointer"
                >
                  {manageMode ? 'Concluir' : 'Gerenciar aparelhos'}
                </button>
                {manageMode && (
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(profiles)}
                    className="text-[13px] font-semibold text-[#fca5a5] hover:underline cursor-pointer"
                  >
                    Apagar todos
                  </button>
                )}
              </div>
            )}

            {/* Non-intrusive Ad Slot in Aparelhos after day 7 */}
            <AdBannerSlot snapshot={monetization} onUpgrade={() => setShowPremiumModal(true)} />
          </div>
        )}

        {/* === ADD TV / PROJECTOR === */}
        {screen.name === 'add' && (
          <div className="space-y-4 pb-24">
            {headerWithHome}
            <div>
              <h1 className="text-[26px] font-extrabold text-white">
                {screen.category === 'PROJECTOR' ? 'Adicionar projetor' : 'Adicionar TV'}
              </h1>
              <p className="text-[13px] text-[var(--sp-muted)] mt-0.5">Como você quer conectar?</p>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => setScreen({ name: 'discover', category: screen.category })}
                className="w-full sp-card border-[var(--sp-accent)]/45 flex items-center justify-between gap-3 rounded-2xl px-4 py-3.5 text-left cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--sp-accent)] text-[var(--sp-ink)]">
                    <Wifi className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-[15px] font-bold text-white">Buscar no Wi-Fi</div>
                    <div className="text-[12px] text-[var(--sp-muted)]">
                      Android TV ou Google TV na mesma rede.
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-[var(--sp-accent)]" />
              </button>

              <button
                type="button"
                onClick={() => setScreen({ name: 'ir-brands', category: screen.category })}
                className="w-full sp-card flex items-center justify-between gap-3 rounded-2xl px-4 py-3.5 text-left cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--sp-accent-dim)] text-[var(--sp-accent)]">
                    <Radio className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-[15px] font-bold text-white">Infravermelho</div>
                    <div className="text-[12px] text-[var(--sp-muted)]">
                      Catálogo offline ou assistente guiado.
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-[var(--sp-muted)]" />
              </button>

              <button
                type="button"
                onClick={() => openForm(screen.category, 'WIFI')}
                className="w-full sp-card flex items-center justify-between gap-3 rounded-2xl px-4 py-3.5 text-left cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#232a2f] text-[var(--sp-accent)]">
                    <Keyboard className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-[15px] font-bold text-white">Digitar IP</div>
                    <div className="text-[12px] text-[var(--sp-muted)]">
                      Android TV Remote por endereço.
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-[var(--sp-muted)]" />
              </button>

              <button
                type="button"
                onClick={() => openForm(screen.category, 'BT')}
                className="w-full sp-card flex items-center justify-between gap-3 rounded-2xl px-4 py-3.5 text-left cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--sp-cyan-dim)] text-[var(--sp-cyan)]">
                    <Bluetooth className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-[15px] font-bold text-white">Bluetooth</div>
                    <div className="text-[12px] text-[var(--sp-muted)]">
                      Usar como teclado já vinculado.
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-[var(--sp-muted)]" />
              </button>

              {screen.category === 'TV' ? (
                <>
                  {(['samsung', 'lg', 'roku'] as const).map((plat) => (
                    <button
                      key={plat}
                      type="button"
                      onClick={() => setScreen({ name: 'info', platform: plat, category: 'TV' })}
                      className="w-full sp-card flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left cursor-pointer"
                    >
                      <div className="text-[14px] font-semibold text-white">
                        {PLATFORM_INFO[plat].title}
                      </div>
                      <ChevronRight className="w-4 h-4 text-[var(--sp-muted)]" />
                    </button>
                  ))}
                </>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    setScreen({ name: 'info', platform: 'pjlink', category: 'PROJECTOR' })
                  }
                  className="w-full sp-card flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left cursor-pointer"
                >
                  <div className="text-[14px] font-semibold text-white">PJLink</div>
                  <ChevronRight className="w-4 h-4 text-[var(--sp-muted)]" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* === DISCOVER === */}
        {screen.name === 'discover' && (
          <div className="space-y-4 pb-24">
            {headerWithHome}
            <div>
              <h1 className="text-[26px] font-extrabold text-white">Buscar aparelhos</h1>
              <p className="text-[13px] text-[var(--sp-muted)] mt-1">
                Descoberta mDNS (_androidtvremote2._tcp.) disponível no app Android nativo.
              </p>
            </div>
            <div className="sp-card rounded-3xl p-5 space-y-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--sp-accent-dim)] text-[var(--sp-accent)]">
                <Search className="w-6 h-6" />
              </div>
              <p className="text-[13px] leading-relaxed text-[#cbd5e1]">
                Navegadores não podem executar varredura NSD/mDNS nem abrir sockets TLS nas portas
                6466/6467 da rede local. Cadastre um perfil por IP privado para testar o fluxo aqui,
                ou use o APK Android na mesma rede Wi-Fi.
              </p>
              <button
                type="button"
                onClick={() => openForm(screen.category, 'WIFI')}
                className="w-full rounded-2xl bg-[var(--sp-accent)] px-4 py-3 text-[15px] font-bold text-[var(--sp-ink)] cursor-pointer"
              >
                Digitar IP manualmente
              </button>
            </div>
          </div>
        )}

        {/* === MANUAL FORM === */}
        {screen.name === 'form' && (
          <div className="space-y-4 pb-24">
            {headerWithHome}
            <div>
              <h1 className="text-[26px] font-extrabold text-white">
                {CONNECTION_LABELS[screen.type]}
              </h1>
              <p className="text-[13px] text-[var(--sp-muted)] mt-1">
                {screen.type === 'WIFI' &&
                  'Informe um IPv4 privado (10.x.x.x, 192.168.x.x ou 172.16–31.x.x).'}
                {screen.type === 'IR' &&
                  'Códigos NEC de 32 bits em hexadecimal separados por espaço (use - para omitir).'}
                {screen.type === 'BT' &&
                  'Cadastre o perfil de teclado Bluetooth HID já vinculado no aparelho Android.'}
              </p>
            </div>

            <div className="sp-card rounded-3xl p-5 space-y-4">
              <div>
                <label className="block text-[12px] font-medium text-[var(--sp-muted)] mb-1.5">
                  Nome e local
                </label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => {
                    setFormName(e.target.value);
                    setFormError('');
                  }}
                  placeholder={
                    screen.category === 'PROJECTOR' ? 'Ex: Projetor Quarto' : 'Ex: Smart TV Sala'
                  }
                  className="w-full rounded-xl border border-[var(--sp-border)] bg-[#121619] px-3.5 py-2.5 text-[15px] text-white focus:border-[var(--sp-accent)] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[var(--sp-muted)] mb-1.5">
                  Cômodo
                </label>
                <div className="flex gap-2">
                  {ROOM_OPTIONS.map((room) => (
                    <button
                      key={room}
                      type="button"
                      onClick={() => setFormRoom(room)}
                      className={`flex-1 rounded-full py-2 text-[12px] font-semibold border cursor-pointer ${
                        formRoom === room
                          ? 'border-[var(--sp-accent)] bg-[var(--sp-accent-dim)] text-[var(--sp-accent)]'
                          : 'border-[var(--sp-border)] bg-[#121619] text-[var(--sp-muted)]'
                      }`}
                    >
                      {room}
                    </button>
                  ))}
                </div>
              </div>

              {screen.type !== 'BT' && (
                <div>
                  <label className="block text-[12px] font-medium text-[var(--sp-muted)] mb-1.5">
                    {screen.type === 'IR' ? '9 códigos NEC' : 'IPv4 privado'}
                  </label>
                  <input
                    type="text"
                    value={formData}
                    onChange={(e) => {
                      setFormData(e.target.value);
                      setFormError('');
                    }}
                    placeholder={
                      screen.type === 'IR' ? '57E39867 57E37887 ...' : '192.168.1.50'
                    }
                    className="w-full rounded-xl border border-[var(--sp-border)] bg-[#121619] px-3.5 py-2.5 text-[14px] font-mono text-white focus:border-[var(--sp-accent)] focus:outline-none"
                  />
                </div>
              )}

              {screen.type === 'IR' && (
                <div className="space-y-2">
                  {NEC_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setFormData(preset.codes);
                        if (!formName.trim()) {
                          setFormName(preset.protocol === 'NECext' ? 'TCL NEC' : 'LG NEC');
                        }
                        setFormError('');
                      }}
                      className="w-full rounded-xl border border-[var(--sp-border)] bg-[#121619] px-3.5 py-2.5 text-[13px] font-medium text-[var(--sp-accent)] cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              )}

              {formError && <p className="text-[13px] text-[#fca5a5]">{formError}</p>}

              <button
                type="button"
                onClick={() => {
                  const name = formName.trim();
                  const data = formData.trim();
                  if (!name) {
                    setFormError('Informe um nome para o aparelho.');
                    return;
                  }
                  if (screen.type === 'WIFI' && !isPrivateIPv4(data)) {
                    setFormError('Informe um IPv4 privado válido.');
                    return;
                  }
                  if (screen.type === 'IR' && !isValidIR(data)) {
                    setFormError('Informe exatamente 9 códigos hexadecimais de 8 dígitos (ou -).');
                    return;
                  }
                  createProfile({
                    name,
                    category: screen.category,
                    room: formRoom,
                    type: screen.type,
                    data: screen.type === 'BT' ? 'Teclado HID' : data,
                    protocol: screen.type === 'IR' ? 'NEC' : undefined,
                  });
                }}
                className="w-full rounded-2xl bg-[var(--sp-accent)] px-4 py-3 text-[15px] font-bold text-[var(--sp-ink)] cursor-pointer"
              >
                Salvar perfil
              </button>
            </div>
          </div>
        )}

        {/* === IR CATALOG === */}
        {screen.name === 'ir-brands' && (
          <div className="pb-24">
            {headerWithHome}
            <IrCatalogView
              category={screen.category}
              onBack={() => setScreen({ name: 'add', category: screen.category })}
              onOpenManual={() => openForm(screen.category, 'IR')}
              onOpenWizard={() => setScreen({ name: 'ir-wizard', category: screen.category })}
              onSaveProfile={({ name, protocol, codes, source }) =>
                createProfile({
                  name,
                  category: screen.category,
                  room: selectedRoom === 'Todos' ? 'Sala' : selectedRoom,
                  type: 'IR',
                  protocol,
                  data: codes,
                  source,
                })
              }
            />
          </div>
        )}

        {/* === IR WIZARD === */}
        {screen.name === 'ir-wizard' && (
          <div className="pb-24">
            {headerWithHome}
            <IrWizardView
              category={screen.category}
              onBack={() => setScreen({ name: 'ir-brands', category: screen.category })}
              onSaveProfile={({ name, room, protocol, codes, source }) =>
                createProfile({
                  name,
                  category: screen.category,
                  room,
                  type: 'IR',
                  protocol,
                  data: codes,
                  source,
                })
              }
              onOpenShare={(draft) =>
                setShareModal({
                  title: `Compartilhar ${draft.name}`,
                  payload: exportProfilePayload({
                    id: 'draft',
                    name: draft.name,
                    category: screen.category,
                    room: draft.room,
                    type: 'IR',
                    protocol: draft.protocol,
                    data: draft.codes,
                    createdAt: Date.now(),
                  }),
                  fileName: `${draft.name.toLowerCase().replace(/\s+/g, '-')}-ir.json`,
                })
              }
            />
          </div>
        )}

        {/* === PLATFORM INFO === */}
        {screen.name === 'info' && (
          <div className="space-y-4 pb-24">
            {headerWithHome}
            <h1 className="text-[26px] font-extrabold text-white">
              {PLATFORM_INFO[screen.platform].title}
            </h1>
            <div className="sp-card rounded-3xl p-5 space-y-4">
              <p className="text-[14px] leading-relaxed text-[#e2e8f0]">
                {PLATFORM_INFO[screen.platform].body}
              </p>
              <p className="text-[13px] leading-relaxed text-[var(--sp-muted)]">
                {PLATFORM_INFO[screen.platform].hint}
              </p>
              <button
                type="button"
                onClick={() => setScreen({ name: 'ir-brands', category: screen.category })}
                className="w-full rounded-2xl bg-[var(--sp-accent)] px-4 py-3 text-[15px] font-bold text-[var(--sp-ink)] cursor-pointer"
              >
                Abrir catálogo Infravermelho
              </button>
            </div>
          </div>
        )}

        {/* === SETTINGS === */}
        {screen.name === 'settings' && (
          <div className="space-y-4 pb-24">
            {headerWithHome}
            <h1 className="text-[28px] font-extrabold text-white">Ajustes</h1>

            {/* Monetization & Premium Card */}
            <section className="sp-card border-[var(--sp-accent)]/40 rounded-3xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[15px] font-extrabold text-white flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[var(--sp-accent)]" />
                    SemPilha Premium
                  </div>
                  <div className="text-[12px] text-[var(--sp-muted)] mt-0.5">{trialBadgeLabel}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPremiumModal(true)}
                  className="rounded-xl bg-[var(--sp-accent)] px-3.5 py-2 text-[12px] font-bold text-[var(--sp-ink)] cursor-pointer"
                >
                  Gerenciar
                </button>
              </div>

              {Boolean((import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV) && (
                <div className="pt-2 border-t border-[var(--sp-border)] space-y-1.5">
                  <div className="text-[11px] font-semibold text-[var(--sp-muted)]">
                    Simulador de Monetização (QA local)
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(
                      [
                        ['auto', 'Auto 7d'],
                        ['trial', 'Trial'],
                        ['ads', 'Pós-7d'],
                        ['premium', 'Premium'],
                      ] as [QaMonetizationOverride, string][]
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() =>
                          setMonetizationRecord((prev) => ({ ...prev, qaOverride: val }))
                        }
                        className={`rounded-xl border py-1.5 text-[11px] font-bold cursor-pointer ${
                          monetizationRecord.qaOverride === val
                            ? 'border-[var(--sp-accent)] bg-[var(--sp-accent-dim)] text-[var(--sp-accent)]'
                            : 'border-[var(--sp-border)] bg-[#121619] text-[var(--sp-muted)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </section>

            <section className="sp-card rounded-3xl px-4 divide-y divide-[var(--sp-border)]">
              <ToggleSwitch
                checked={settings.cyanTheme}
                onChange={(v) => setSettings((s) => ({ ...s, cyanTheme: v }))}
                label="Tema Fósforo Ciano"
                description="Alterna o brilho verde para ciano (#38BDF8)."
              />
              <ToggleSwitch
                checked={settings.oledMode}
                onChange={(v) => setSettings((s) => ({ ...s, oledMode: v }))}
                label="Modo sala escura (OLED)"
                description="Fundo preto puro e brilho reduzido."
              />
              <ToggleSwitch
                checked={settings.easyMode}
                onChange={(v) => setSettings((s) => ({ ...s, easyMode: v }))}
                label="Modo Fácil (Acessibilidade)"
                description="Botões grandes e alto contraste."
              />
              <ToggleSwitch
                checked={settings.startInTouch}
                onChange={(v) => setSettings((s) => ({ ...s, startInTouch: v }))}
                label="Abrir na aba Gestos"
                description="Desative para começar em Controle."
              />
              <ToggleSwitch
                checked={settings.repeatOnHold}
                onChange={(v) => setSettings((s) => ({ ...s, repeatOnHold: v }))}
                label="Repetir ao segurar"
                description="Setas, volume, mídia e Voltar."
              />
              <ToggleSwitch
                checked={settings.haptics}
                onChange={(v) => setSettings((s) => ({ ...s, haptics: v }))}
                label="Vibração ao tocar"
                description="Pulso tátil curto em celulares compatíveis."
              />
              <ToggleSwitch
                checked={settings.resumeLastIR}
                onChange={(v) => setSettings((s) => ({ ...s, resumeLastIR: v }))}
                label="Retomar infravermelho"
                description="Abrir o último perfil IR usado."
              />
            </section>

            <button
              type="button"
              onClick={() =>
                setShareModal({
                  title: 'Exportar ou importar perfis',
                  payload: exportAllProfilesPayload(profiles),
                  fileName: 'sempilha-perfis.json',
                  allowImport: true,
                })
              }
              className="w-full sp-card inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-[14px] font-semibold text-[var(--sp-accent)] cursor-pointer"
            >
              <QrCode className="w-5 h-5" />
              Exportar / Importar (QR Code ou JSON)
            </button>

            <div className="sp-card rounded-3xl p-4 flex items-center gap-3">
              <img
                src="/icon.png"
                alt="SemPilha"
                className="h-12 w-12 rounded-2xl border border-[var(--sp-border)]"
              />
              <div>
                <div className="text-[14px] font-bold text-white">SemPilha · 1.0 Web</div>
                <p className="text-[12px] text-[var(--sp-muted)] leading-snug">
                  7 dias grátis sem anúncios. Transmissão física IR, TLS Android TV e Bluetooth HID
                  rodam no app Android.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* === REMOTE (Controle / Gestos / Teclado) === */}
        {screen.name === 'remote' && (
          <RemoteView
            profile={activeProfile}
            isDemo={isDemo}
            profiles={profiles}
            favorites={activeFavorites}
            settings={settings}
            mode={remoteMode}
            onChangeMode={setRemoteMode}
            monetization={monetization}
            sleepSecondsLeft={sleepSecondsLeft}
            initialVolume={screen.initialVolume}
            initialStatus={screen.initialStatus}
            onSetSleepMinutes={setSleepMinutes}
            onToggleOled={() => setSettings((s) => ({ ...s, oledMode: !s.oledMode }))}
            onToggleEasy={() => setSettings((s) => ({ ...s, easyMode: !s.easyMode }))}
            onSelectDevice={(id) => openRemote(id)}
            onGoHome={() => setScreen({ name: 'home' })}
            onOpenSettings={() => setScreen({ name: 'settings' })}
            onOpenPremium={() => setShowPremiumModal(true)}
            onSaveFavorite={(fav, editIndex) => {
              const update = (list: FavoriteApp[]) =>
                editIndex === null ? [...list, fav] : list.map((item, i) => (i === editIndex ? fav : item));
              if (isDemo) setDemoFavorites((prev) => update(prev));
              else if (activeProfile)
                setProfiles((prev) =>
                  prev.map((p) =>
                    p.id === activeProfile.id ? { ...p, favorites: update(normalizeFavorites(p)) } : p,
                  ),
                );
            }}
            onRemoveFavorite={(index) => {
              if (isDemo) setDemoFavorites((prev) => prev.filter((_, i) => i !== index));
              else if (activeProfile)
                setProfiles((prev) =>
                  prev.map((p) =>
                    p.id === activeProfile.id
                      ? { ...p, favorites: normalizeFavorites(p).filter((_, i) => i !== index) }
                      : p,
                  ),
                );
            }}
            onUpdateIp={(ip) => {
              if (!activeProfile) return;
              setProfiles((prev) =>
                prev.map((p) => (p.id === activeProfile.id ? { ...p, data: ip } : p)),
              );
              setNotice('IP atualizado mantendo o perfil.');
            }}
            onPairPin={(pin) => {
              if (!activeProfile) return;
              setProfiles((prev) =>
                prev.map((p) => (p.id === activeProfile.id ? { ...p, pin } : p)),
              );
            }}
            onDeleteProfile={() => {
              if (!activeProfile) return;
              removeProfiles(new Set([activeProfile.id]));
            }}
            onOpenIrBrands={() =>
              setScreen({ name: 'ir-brands', category: activeProfile?.category ?? 'TV' })
            }
            onShareProfile={() => {
              if (!activeProfile) return;
              setShareModal({
                title: `Compartilhar ${activeProfile.name}`,
                payload: exportProfilePayload(activeProfile),
                fileName: `${activeProfile.name.toLowerCase().replace(/\s+/g, '-')}-sempilha.json`,
              });
            }}
          />
        )}
      </main>

      {/* Persistent 4-tab Bottom Dock (mockups 06-09) */}
      <BottomDock active={currentDockTab} onSelect={handleDockSelect} />

      {showPremiumModal && (
        <PremiumModal
          snapshot={monetization}
          hasSavedToken={Boolean(monetizationRecord.licenseToken)}
          onActivateToken={(token) => {
            setMonetizationRecord((prev) => ({
              ...prev,
              licenseToken: token,
              qaOverride: 'auto',
            }));
            setNotice('SemPilha Premium ativado!');
          }}
          onClearToken={() => setMonetizationRecord((prev) => ({ ...prev, licenseToken: '' }))}
          onClose={() => setShowPremiumModal(false)}
        />
      )}

      {deleteTarget && (
        <ConfirmModal
          title={
            deleteTarget.length > 1
              ? 'Apagar todos os aparelhos?'
              : `Apagar ${deleteTarget[0].name}?`
          }
          message="Os perfis selecionados e favoritos serão apagados apenas deste navegador. Nenhum aparelho será alterado."
          confirmLabel={deleteTarget.length > 1 ? 'Apagar todos' : 'Apagar'}
          danger
          onConfirm={() => removeProfiles(new Set(deleteTarget.map((p) => p.id)))}
          onClose={() => setDeleteTarget(null)}
        />
      )}

      {shareModal && (
        <QrShareModal
          title={shareModal.title}
          payload={shareModal.payload}
          fileName={shareModal.fileName}
          onImport={
            shareModal.allowImport
              ? (imported) => {
                  setProfiles((prev) => [...imported, ...prev]);
                  setNotice(`${imported.length} perfil(is) importado(s).`);
                }
              : undefined
          }
          onClose={() => setShareModal(null)}
        />
      )}
    </div>
  );
}
