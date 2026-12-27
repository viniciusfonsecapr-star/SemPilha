import { useEffect, useMemo, useState } from 'react';
import {
  Bluetooth,
  ChevronRight,
  Home,
  Keyboard,
  Moon,
  MoreHorizontal,
  Play,
  Projector,
  QrCode,
  Radio,
  Search,
  SlidersHorizontal,
  Trash2,
  Tv,
  Wifi,
} from 'lucide-react';
import { BrisaLogo, BrisaWaves, ToggleSwitch } from './components/BrisaChrome';
import { IrCatalogView } from './components/IrCatalogView';
import { IrWizardView } from './components/IrWizardView';
import { ConfirmModal } from './components/Modals';
import { QrShareModal } from './components/QrShareModal';
import { RemoteView } from './components/RemoteView';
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
  type RoomName,
} from './lib/storage';
import {
  APP_SHORTCUTS,
  CONNECTION_LABELS,
  HDMI_INPUTS,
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
    body: 'Na versão Android, o Brisa usa WSS na porta 8002 (samsung.remote.control) com autorização na tela da TV e token cifrado via Android Keystore. Navegadores não permitem conexões WebSocket inseguras/não confiáveis diretas à TV na LAN.',
    hint: 'Para uso real com Samsung Tizen, utilize o aplicativo Android ou o catálogo Infravermelho Samsung (NEC/Samsung32) disponível aqui.',
  },
  lg: {
    title: 'LG webOS',
    body: 'O protocolo SSAP da LG utiliza WSS na porta 3001 com autorização PROMPT e chave de cliente. A navegação por setas abre um segundo canal seguro aprovado na TV.',
    hint: 'Você pode consultar e testar os códigos IR da marca LG no catálogo offline do Brisa.',
  },
  roku: {
    title: 'Opções para Roku',
    body: 'A documentação oficial do Roku restringe comandos ECP vindos de aplicativos móveis de terceiros. Por isso o Brisa não implementa descoberta ou controle ECP para Roku.',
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
  const [demoFavorites, setDemoFavorites] = useState<FavoriteApp[]>(() =>
    loadDemoFavorites(),
  );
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

  useEffect(() => {
    saveProfiles(profiles);
  }, [profiles]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveLastIR(lastIR);
  }, [lastIR]);

  useEffect(() => {
    saveDemoFavorites(demoFavorites);
  }, [demoFavorites]);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 3600);
    return () => window.clearTimeout(t);
  }, [notice]);

  // Apply OLED pure black background when inside Remote with OLED mode on
  const oledActive = settings.oledMode && screen.name === 'remote' && !settings.easyMode;
  useEffect(() => {
    document.body.classList.toggle('brisa-oled-body', oledActive);
    return () => document.body.classList.remove('brisa-oled-body');
  }, [oledActive]);

  // Real Sleep Timer countdown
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

  const openRemote = (id: string, opts?: { initialVolume?: number; initialStatus?: string }) => {
    const found = profiles.find((p) => p.id === id);
    if (found?.type === 'IR') {
      setLastIR(found.id);
    }
    setScreen({
      name: 'remote',
      id,
      initialVolume: opts?.initialVolume,
      initialStatus: opts?.initialStatus,
    });
  };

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
    setScreen({ name: 'remote', id: created.id });
  };

  const removeProfiles = (ids: Set<string>) => {
    setProfiles((prev) => prev.filter((p) => !ids.has(p.id)));
    if (ids.has(lastIR)) setLastIR('');
    setDeleteTarget(null);
    setManageMode(false);
    setScreen({ name: 'home' });
  };

  const runCinemaRoutine = () => {
    const target = filteredProfiles[0] ?? profiles[0];
    const targetId = target ? target.id : 'demo';
    openRemote(targetId, {
      initialVolume: 18,
      initialStatus: 'Modo Cinema · Energia → HDMI 1 → Volume 18',
    });
    setNotice('Rotina Modo Cinema iniciada.');
  };

  const runBedtimeRoutine = () => {
    const target = filteredProfiles[0] ?? profiles[0];
    const targetId = target ? target.id : 'demo';
    setSleepMinutes(30);
    setSettings((s) => ({ ...s, oledMode: true, easyMode: false }));
    openRemote(targetId, {
      initialStatus: 'Hora de dormir · Modo OLED + Sleep Timer 30 min',
    });
    setNotice('Hora de dormir ativada · Desligamento em 30 min.');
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
    <header className="flex items-center justify-between gap-3 pt-1 mb-5">
      <button
        type="button"
        onClick={() => setScreen({ name: 'home' })}
        aria-label="Brisa Controle"
        className="cursor-pointer"
      >
        <BrisaLogo />
      </button>
      <button
        type="button"
        onClick={() => setScreen({ name: 'home' })}
        className="inline-flex items-center gap-2 rounded-full border border-[#74e0c6]/28 bg-[#0b232b]/90 px-4 py-2 text-[14px] font-medium text-[#e7f7f4] hover:border-[#65f2c6]/60 cursor-pointer"
      >
        <Home className="w-4 h-4" />
        Início
      </button>
    </header>
  );

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden">
      {!oledActive && <BrisaWaves />}

      <main className="relative z-10 mx-auto w-full max-w-[440px] px-4 py-3">
        {notice && (
          <div className="mb-3 rounded-2xl border border-[#65f2c6]/45 bg-[#0b2c33]/95 px-4 py-2.5 text-[13px] font-medium text-[#d8f7f1] shadow-lg">
            {notice}
          </div>
        )}

        {/* HOME */}
        {screen.name === 'home' && (
          <div className="space-y-5 pb-16">
            <header className="flex items-center justify-between gap-3 pt-1">
              <BrisaLogo />
              <button
                type="button"
                onClick={() => setScreen({ name: 'settings' })}
                className="inline-flex items-center gap-2 rounded-full border border-[#74e0c6]/28 bg-[#0b232b]/90 px-4 py-2 text-[14px] font-medium text-[#e7f7f4] hover:border-[#65f2c6]/60 cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4" />
                Ajustes
              </button>
            </header>

            <div>
              <h1 className="text-[30px] font-bold tracking-tight text-[#f3fbf9]">
                Meus aparelhos
              </h1>
              <p className="text-[14px] text-[#9eb9b5] mt-0.5">
                Escolha o controle ou uma rotina rápida.
              </p>
            </div>

            {/* Room Filter Pills */}
            <div className="flex items-center gap-2 overflow-x-auto brisa-no-scrollbar">
              {(['Todos', ...ROOM_OPTIONS] as const).map((room) => {
                const active = selectedRoom === room;
                return (
                  <button
                    key={room}
                    type="button"
                    onClick={() => setSelectedRoom(room)}
                    className={`shrink-0 rounded-full border px-4 py-1.5 text-[13px] font-semibold transition cursor-pointer ${
                      active
                        ? 'border-[#65f2c6] bg-[#10363f] text-[#65f2c6]'
                        : 'border-[#74e0c6]/20 bg-[#082028]/85 text-[#cde5e1] hover:border-[#65f2c6]/45'
                    }`}
                  >
                    {room}
                  </button>
                );
              })}
            </div>

            {/* Saved Profiles */}
            {filteredProfiles.length > 0 && (
              <div className="space-y-2.5">
                {filteredProfiles.map((item, idx) => {
                  const Icon = item.category === 'PROJECTOR' ? Projector : Tv;
                  const subtitle =
                    item.type === 'IR'
                      ? `${item.protocol ?? 'NEC'} · ${irFrequency(item.protocol ?? 'NEC') / 1000} kHz · ${item.room}`
                      : item.type === 'WIFI'
                        ? `Android TV · ${item.data} · ${item.room}`
                        : `Bluetooth HID · ${item.room}`;
                  return (
                    <div
                      key={item.id}
                      className={`flex items-center gap-3 rounded-3xl border px-4 py-3.5 transition ${
                        idx === 0
                          ? 'border-[#65f2c6]/40 bg-[#0d2a33]/92'
                          : 'border-[#74e0c6]/20 bg-[#082028]/88'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => openRemote(item.id)}
                        className="flex flex-1 items-center gap-3.5 text-left min-w-0 cursor-pointer"
                      >
                        <div
                          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
                            idx === 0
                              ? 'bg-[#65f2c6] text-[#052326]'
                              : 'bg-[#12363e] text-[#65f2c6]'
                          }`}
                        >
                          <Icon className="w-6 h-6" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[17px] font-bold text-[#f3fbf9] truncate">
                            {item.name}
                          </div>
                          <div className="text-[13px] text-[#9eb9b5] truncate">
                            {subtitle}
                          </div>
                        </div>
                      </button>

                      {manageMode ? (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget([item])}
                          aria-label={`Apagar ${item.name}`}
                          className="p-2.5 rounded-2xl border border-[#ff7b82]/35 bg-[#36161b]/70 text-[#ff9fa4] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setShareModal({
                              title: `Compartilhar ${item.name}`,
                              payload: exportProfilePayload(item),
                              fileName: `${item.name.toLowerCase().replace(/\s+/g, '-')}-brisa.json`,
                            })
                          }
                          aria-label={`Compartilhar ${item.name}`}
                          className="p-2 rounded-full text-[#9eb9b5] hover:bg-white/5 hover:text-[#65f2c6] cursor-pointer"
                        >
                          <MoreHorizontal className="w-5 h-5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Quick Routines */}
            <section className="space-y-2.5">
              <h2 className="text-[16px] font-bold text-[#f3fbf9]">
                Rotinas rápidas
              </h2>
              <button
                type="button"
                onClick={runCinemaRoutine}
                className="w-full flex items-center justify-between gap-3 rounded-3xl border border-[#65f2c6]/60 bg-[#0c2932]/92 px-4 py-4 text-left shadow-[0_0_24px_rgba(101,242,198,0.12)] hover:brightness-110 transition cursor-pointer"
              >
                <div>
                  <div className="text-[17px] font-bold text-[#f3fbf9]">
                    Modo Cinema
                  </div>
                  <div className="text-[13px] text-[#a9c7c2] mt-0.5">
                    Ligar Projetor · HDMI 1 · Vol 18
                  </div>
                </div>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#65f2c6]/45 bg-[#123d46] text-[#65f2c6]">
                  <Play className="w-4 h-4 ml-0.5" />
                </span>
              </button>

              <button
                type="button"
                onClick={runBedtimeRoutine}
                className="w-full flex items-center justify-between gap-3 rounded-3xl border border-[#74e0c6]/22 bg-[#092028]/90 px-4 py-4 text-left hover:border-[#65f2c6]/50 transition cursor-pointer"
              >
                <div>
                  <div className="text-[17px] font-bold text-[#f3fbf9]">
                    Hora de dormir
                  </div>
                  <div className="text-[13px] text-[#9eb9b5] mt-0.5">
                    Modo OLED · Desligar em 30 min
                  </div>
                </div>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#11343c] text-[#65f2c6]">
                  <Moon className="w-4 h-4" />
                </span>
              </button>
            </section>

            {/* Quick Inputs & Favorites strip */}
            <section className="space-y-2.5">
              <h2 className="text-[16px] font-bold text-[#f3fbf9]">
                Entradas e favoritos
              </h2>
              <div className="grid grid-cols-3 gap-2">
                {HDMI_INPUTS.map((input) => (
                  <button
                    key={input.id}
                    type="button"
                    onClick={() =>
                      openRemote(filteredProfiles[0]?.id ?? profiles[0]?.id ?? 'demo', {
                        initialStatus: `Entrada selecionada · ${input.id}`,
                      })
                    }
                    className="rounded-full border border-[#74e0c6]/25 bg-[#092028]/90 py-2 text-[13px] font-semibold text-[#d8efeb] hover:border-[#65f2c6]/60 cursor-pointer"
                  >
                    {input.id}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 overflow-x-auto brisa-no-scrollbar pb-0.5">
                {[
                  { label: 'N', name: 'Netflix', link: APP_SHORTCUTS.NETFLIX, cls: 'bg-[#080d12] text-[#e50914] text-[22px] font-black' },
                  { label: 'prime', name: 'Prime Video', link: APP_SHORTCUTS.PRIME, cls: 'bg-gradient-to-br from-[#0f8fe6] to-[#005eb8] text-white text-[12px] font-bold' },
                  { label: '▶', name: 'YouTube', link: APP_SHORTCUTS.YOUTUBE, cls: 'bg-[#f3f8f7] text-[#ff0000] text-[18px]' },
                  { label: 'Disney+', name: 'Disney+', link: APP_SHORTCUTS.DISNEY_PLUS, cls: 'bg-gradient-to-br from-[#0b1f4d] to-[#1a3f88] text-white text-[11px] font-bold' },
                  { label: 'max', name: 'Max', link: APP_SHORTCUTS.MAX, cls: 'bg-gradient-to-br from-[#0629c7] to-[#0c1d7c] text-white text-[14px] font-extrabold' },
                ].map((app) => (
                  <button
                    key={app.name}
                    type="button"
                    onClick={() =>
                      openRemote(filteredProfiles[0]?.id ?? profiles[0]?.id ?? 'demo', {
                        initialStatus: `Atalho · ${app.name}`,
                      })
                    }
                    className={`shrink-0 h-14 w-[70px] rounded-2xl border border-white/10 flex items-center justify-center shadow-md active:scale-95 transition cursor-pointer ${app.cls}`}
                  >
                    {app.label}
                  </button>
                ))}
              </div>
            </section>

            {/* Add Device */}
            <section className="space-y-3">
              <h2 className="text-[16px] font-bold text-[#f3fbf9]">
                Adicionar aparelho
              </h2>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setScreen({ name: 'add', category: 'TV' })}
                  className="h-24 rounded-3xl border border-[#74e0c6]/22 bg-[#09212a]/90 flex flex-col items-center justify-center gap-1.5 hover:border-[#65f2c6]/60 transition cursor-pointer"
                >
                  <Tv className="w-6 h-6 text-[#65f2c6]" />
                  <span className="text-[15px] font-semibold text-[#f3fbf9]">TV</span>
                </button>
                <button
                  type="button"
                  onClick={() => setScreen({ name: 'add', category: 'PROJECTOR' })}
                  className="h-24 rounded-3xl border border-[#74e0c6]/22 bg-[#09212a]/90 flex flex-col items-center justify-center gap-1.5 hover:border-[#65f2c6]/60 transition cursor-pointer"
                >
                  <Projector className="w-6 h-6 text-[#65f2c6]" />
                  <span className="text-[15px] font-semibold text-[#f3fbf9]">
                    Projetor
                  </span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => openRemote('demo')}
                className="w-full flex items-center justify-between gap-3 rounded-3xl border border-[#74e0c6]/22 bg-[#09212a]/90 px-4 py-3.5 text-left hover:border-[#65f2c6]/60 transition cursor-pointer"
              >
                <div className="flex items-center gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#11343c] text-[#65f2c6]">
                    <Play className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-[15px] font-bold text-[#f3fbf9]">
                      Experimentar o controle
                    </div>
                    <div className="text-[12px] text-[#9eb9b5]">
                      Simule as teclas sem conectar.
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-[#9eb9b5] shrink-0" />
              </button>
            </section>

            {profiles.length > 0 && (
              <div className="flex items-center justify-center gap-5 pt-1">
                <button
                  type="button"
                  onClick={() => setManageMode((m) => !m)}
                  className="text-[14px] font-semibold text-[#65f2c6] hover:underline cursor-pointer"
                >
                  {manageMode ? 'Concluir' : 'Gerenciar aparelhos'}
                </button>
                {manageMode && (
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(profiles)}
                    className="text-[14px] font-semibold text-[#ff9398] hover:underline cursor-pointer"
                  >
                    Apagar todas
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* ADD TV / PROJECTOR */}
        {screen.name === 'add' && (
          <div className="space-y-5 pb-16">
            {headerWithHome}

            <div>
              <h1 className="text-[28px] font-bold tracking-tight text-[#f3fbf9]">
                {screen.category === 'PROJECTOR' ? 'Adicionar projetor' : 'Adicionar TV'}
              </h1>
              <p className="text-[14px] text-[#9eb9b5] mt-1">
                Como você quer conectar?
              </p>
            </div>

            <section className="space-y-2.5">
              <h2 className="text-[15px] font-bold text-[#f3fbf9]">
                Conexões principais
              </h2>

              <button
                type="button"
                onClick={() => setScreen({ name: 'discover', category: screen.category })}
                className="w-full flex items-center justify-between gap-3 rounded-3xl border border-[#65f2c6]/38 bg-[#0c2831]/92 px-4 py-4 text-left hover:border-[#65f2c6] cursor-pointer"
              >
                <div className="flex items-center gap-3.5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#65f2c6] text-[#052326]">
                    <Wifi className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="text-[16px] font-bold text-[#f3fbf9]">
                      Buscar no Wi-Fi
                    </div>
                    <div className="text-[13px] text-[#9eb9b5]">
                      Android TV ou Google TV na mesma rede.
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-[#9eb9b5] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setScreen({ name: 'ir-brands', category: screen.category })}
                className="w-full flex items-center justify-between gap-3 rounded-3xl border border-[#74e0c6]/20 bg-[#082028]/88 px-4 py-4 text-left hover:border-[#65f2c6]/55 cursor-pointer"
              >
                <div className="flex items-center gap-3.5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#11343c] text-[#65f2c6]">
                    <Radio className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="text-[16px] font-bold text-[#f3fbf9]">
                      Infravermelho
                    </div>
                    <div className="text-[13px] text-[#9eb9b5]">
                      116 perfis offline ou assistente guiado.
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-[#9eb9b5] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => openForm(screen.category, 'WIFI')}
                className="w-full flex items-center justify-between gap-3 rounded-3xl border border-[#74e0c6]/20 bg-[#082028]/88 px-4 py-4 text-left hover:border-[#65f2c6]/55 cursor-pointer"
              >
                <div className="flex items-center gap-3.5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#11343c] text-[#65f2c6]">
                    <Keyboard className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="text-[16px] font-bold text-[#f3fbf9]">
                      Digitar IP
                    </div>
                    <div className="text-[13px] text-[#9eb9b5]">
                      Android TV Remote por endereço.
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-[#9eb9b5] shrink-0" />
              </button>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-[15px] font-bold text-[#f3fbf9]">
                Outras conexões
              </h2>

              <button
                type="button"
                onClick={() => openForm(screen.category, 'BT')}
                className="w-full flex items-center justify-between gap-3 rounded-3xl border border-[#74e0c6]/20 bg-[#082028]/88 px-4 py-4 text-left hover:border-[#65f2c6]/55 cursor-pointer"
              >
                <div className="flex items-center gap-3.5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#11343c] text-[#65f2c6]">
                    <Bluetooth className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="text-[16px] font-bold text-[#f3fbf9]">
                      Bluetooth
                    </div>
                    <div className="text-[13px] text-[#9eb9b5]">
                      Usar como teclado já vinculado.
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-[#9eb9b5] shrink-0" />
              </button>

              {screen.category === 'TV' ? (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setScreen({ name: 'info', platform: 'samsung', category: 'TV' })
                    }
                    className="w-full flex items-center justify-between gap-3 rounded-3xl border border-[#74e0c6]/20 bg-[#082028]/88 px-4 py-4 text-left hover:border-[#65f2c6]/55 cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#11343c] text-[#65f2c6]">
                        <Tv className="w-6 h-6" />
                      </div>
                      <div>
                        <div className="text-[16px] font-bold text-[#f3fbf9]">
                          Samsung Tizen
                        </div>
                        <div className="text-[13px] text-[#9eb9b5]">
                          Experimental · autorização na TV.
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-[#9eb9b5] shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setScreen({ name: 'info', platform: 'lg', category: 'TV' })
                    }
                    className="w-full flex items-center justify-between gap-3 rounded-3xl border border-[#74e0c6]/20 bg-[#082028]/88 px-4 py-4 text-left hover:border-[#65f2c6]/55 cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#11343c] text-[#65f2c6]">
                        <Tv className="w-6 h-6" />
                      </div>
                      <div>
                        <div className="text-[16px] font-bold text-[#f3fbf9]">
                          LG webOS
                        </div>
                        <div className="text-[13px] text-[#9eb9b5]">
                          Experimental · autorização na TV.
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-[#9eb9b5] shrink-0" />
                  </button>

                  <div className="text-center pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        setScreen({ name: 'info', platform: 'roku', category: 'TV' })
                      }
                      className="text-[14px] font-semibold text-[#65f2c6] hover:underline cursor-pointer"
                    >
                      Opções para Roku
                    </button>
                  </div>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    setScreen({ name: 'info', platform: 'pjlink', category: 'PROJECTOR' })
                  }
                  className="w-full flex items-center justify-between gap-3 rounded-3xl border border-[#74e0c6]/20 bg-[#082028]/88 px-4 py-4 text-left hover:border-[#65f2c6]/55 cursor-pointer"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#11343c] text-[#65f2c6]">
                      <Projector className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="text-[16px] font-bold text-[#f3fbf9]">
                        PJLink
                      </div>
                      <div className="text-[13px] text-[#9eb9b5]">
                        Projetores com IP e senha.
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-[#9eb9b5] shrink-0" />
                </button>
              )}
            </section>
          </div>
        )}

        {/* DISCOVER */}
        {screen.name === 'discover' && (
          <div className="space-y-5 pb-16">
            {headerWithHome}
            <div>
              <h1 className="text-[28px] font-bold tracking-tight text-[#f3fbf9]">
                Buscar TVs
              </h1>
              <p className="text-[14px] text-[#9eb9b5] mt-1">
                Descoberta mDNS (_androidtvremote2._tcp.) disponível no aplicativo Android nativo.
              </p>
            </div>

            <div className="rounded-3xl border border-[#74e0c6]/25 bg-[#092028]/90 p-5 space-y-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#11343c] text-[#65f2c6]">
                <Search className="w-6 h-6" />
              </div>
              <p className="text-[14px] leading-relaxed text-[#b6cfcb]">
                Navegadores não podem executar varredura NSD/mDNS nem abrir sockets TLS nas portas 6466/6467 da rede local. Você pode cadastrar um perfil com IP privado para explorar o fluxo completo de controle e pareamento.
              </p>
              <button
                type="button"
                onClick={() => openForm(screen.category, 'WIFI')}
                className="w-full rounded-2xl bg-[#65f2c6] px-4 py-3 text-[15px] font-bold text-[#052326] cursor-pointer"
              >
                Digitar IP manualmente
              </button>
              <button
                type="button"
                onClick={() => setScreen({ name: 'add', category: screen.category })}
                className="w-full rounded-2xl border border-[#74e0c6]/22 bg-[#0d2831] px-4 py-3 text-[14px] font-medium text-[#e7f7f4] cursor-pointer"
              >
                Voltar
              </button>
            </div>
          </div>
        )}

        {/* MANUAL FORM (WIFI / IR / BT) */}
        {screen.name === 'form' && (
          <div className="space-y-5 pb-16">
            {headerWithHome}
            <div>
              <h1 className="text-[28px] font-bold tracking-tight text-[#f3fbf9]">
                {CONNECTION_LABELS[screen.type]}
              </h1>
              <p className="text-[14px] text-[#9eb9b5] mt-1">
                {screen.type === 'WIFI' &&
                  'Informe um IPv4 privado (10.x.x.x, 192.168.x.x ou 172.16–31.x.x).'}
                {screen.type === 'IR' &&
                  'Códigos NEC de 32 bits em hexadecimal separados por espaço (use - para omitir). Ordem: cima, esquerda, OK, direita, baixo, voltar, início, vol−, vol+.'}
                {screen.type === 'BT' &&
                  'Cadastre o perfil de teclado Bluetooth HID já vinculado no aparelho Android.'}
              </p>
            </div>

            <div className="rounded-3xl border border-[#74e0c6]/25 bg-[#092028]/90 p-5 space-y-4">
              <div>
                <label className="block text-[12px] font-medium text-[#9eb9b5] mb-1.5">
                  Nome e local da TV
                </label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => {
                    setFormName(e.target.value);
                    setFormError('');
                  }}
                  placeholder={
                    screen.category === 'PROJECTOR' ? 'Ex: Projetor da sala' : 'Ex: TV da sala'
                  }
                  className="w-full rounded-xl border border-[#74e0c6]/25 bg-[#04141a] px-3.5 py-2.5 text-[15px] text-[#f3fbf9] placeholder:text-[#6f8f8b] focus:border-[#65f2c6] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#9eb9b5] mb-1.5">
                  Cômodo
                </label>
                <div className="flex gap-2">
                  {ROOM_OPTIONS.map((room) => (
                    <button
                      key={room}
                      type="button"
                      onClick={() => setFormRoom(room)}
                      className={`flex-1 rounded-full py-2 text-[13px] font-semibold border transition cursor-pointer ${
                        formRoom === room
                          ? 'border-[#65f2c6] bg-[#10363f] text-[#65f2c6]'
                          : 'border-[#74e0c6]/20 bg-[#071c23] text-[#9eb9b5]'
                      }`}
                    >
                      {room}
                    </button>
                  ))}
                </div>
              </div>

              {screen.type !== 'BT' && (
                <div>
                  <label className="block text-[12px] font-medium text-[#9eb9b5] mb-1.5">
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
                      screen.type === 'IR'
                        ? '57E39867 57E37887 ...'
                        : '192.168.1.50'
                    }
                    className="w-full rounded-xl border border-[#74e0c6]/25 bg-[#04141a] px-3.5 py-2.5 text-[14px] font-mono text-[#f3fbf9] placeholder:text-[#6f8f8b] placeholder:font-sans focus:border-[#65f2c6] focus:outline-none"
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
                          setFormName(
                            preset.protocol === 'NECext' ? 'TCL NEC' : 'LG NEC',
                          );
                        }
                        setFormError('');
                      }}
                      className="w-full rounded-xl border border-[#74e0c6]/22 bg-[#0d2831] px-3.5 py-2.5 text-[13px] font-medium text-[#65f2c6] hover:border-[#65f2c6]/55 cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              )}

              {formError && <p className="text-[13px] text-[#ff9398]">{formError}</p>}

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
                    setFormError(
                      'Informe exatamente 9 códigos hexadecimais de 8 dígitos (ou -), com ao menos um código válido.',
                    );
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
                className="w-full rounded-2xl bg-[#65f2c6] px-4 py-3 text-[15px] font-bold text-[#052326] cursor-pointer"
              >
                Salvar perfil
              </button>
              <button
                type="button"
                onClick={() => setScreen({ name: 'home' })}
                className="w-full rounded-2xl border border-[#74e0c6]/22 bg-[#0d2831] px-4 py-3 text-[14px] font-medium text-[#e7f7f4] cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        {/* IR CATALOG */}
        {screen.name === 'ir-brands' && (
          <div className="pb-16">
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

        {/* IR WIZARD ("NÃO SEI A MARCA") */}
        {screen.name === 'ir-wizard' && (
          <div className="pb-16">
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

        {/* PLATFORM INFO */}
        {screen.name === 'info' && (
          <div className="space-y-5 pb-16">
            {headerWithHome}
            <div>
              <h1 className="text-[28px] font-bold tracking-tight text-[#f3fbf9]">
                {PLATFORM_INFO[screen.platform].title}
              </h1>
            </div>
            <div className="rounded-3xl border border-[#74e0c6]/25 bg-[#092028]/90 p-5 space-y-4">
              <p className="text-[14px] leading-relaxed text-[#d4ece8]">
                {PLATFORM_INFO[screen.platform].body}
              </p>
              <p className="text-[13px] leading-relaxed text-[#9eb9b5]">
                {PLATFORM_INFO[screen.platform].hint}
              </p>
              <button
                type="button"
                onClick={() => setScreen({ name: 'ir-brands', category: screen.category })}
                className="w-full rounded-2xl bg-[#65f2c6] px-4 py-3 text-[15px] font-bold text-[#052326] cursor-pointer"
              >
                Abrir catálogo Infravermelho
              </button>
              <button
                type="button"
                onClick={() => setScreen({ name: 'add', category: screen.category })}
                className="w-full rounded-2xl border border-[#74e0c6]/22 bg-[#0d2831] px-4 py-3 text-[14px] font-medium text-[#e7f7f4] cursor-pointer"
              >
                Voltar
              </button>
            </div>
          </div>
        )}

        {/* SETTINGS */}
        {screen.name === 'settings' && (
          <div className="space-y-5 pb-16">
            {headerWithHome}

            <div>
              <h1 className="text-[30px] font-bold tracking-tight text-[#f3fbf9]">
                Ajustes
              </h1>
            </div>

            <section className="space-y-3">
              <h2 className="text-[16px] font-bold text-[#f3fbf9]">
                Como você controla
              </h2>
              <div className="rounded-3xl border border-[#74e0c6]/22 bg-[#092028]/92 px-5 divide-y divide-[#74e0c6]/15">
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
                  label="Abrir no modo Toque"
                  description="Desative para começar pelo anel."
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
              </div>
            </section>

            <section className="space-y-3">
              <h2 className="text-[16px] font-bold text-[#f3fbf9]">
                Perfis e backup
              </h2>
              <button
                type="button"
                onClick={() =>
                  setShareModal({
                    title: 'Exportar ou importar perfis',
                    payload: exportAllProfilesPayload(profiles),
                    fileName: 'brisa-controle-perfis.json',
                    allowImport: true,
                  })
                }
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-[#74e0c6]/28 bg-[#0c262f] px-4 py-3.5 text-[14px] font-semibold text-[#65f2c6] hover:border-[#65f2c6]/60 cursor-pointer"
              >
                <QrCode className="w-5 h-5" />
                Exportar / Importar (QR Code ou JSON)
              </button>
            </section>

            <section className="space-y-2">
              <div className="rounded-3xl border border-[#74e0c6]/22 bg-[#092028]/92 p-4 space-y-1">
                <div className="text-[14px] font-semibold text-[#65f2c6]">
                  Brisa Controle · 0.9 Web
                </div>
                <p className="text-[12px] leading-relaxed text-[#9eb9b5]">
                  Perfis, favoritos e preferências ficam salvos localmente no navegador. Transmissão IR física, TLS Android TV Remote e Bluetooth HID exigem o aplicativo Android.
                </p>
              </div>
            </section>

            <button
              type="button"
              onClick={() => openRemote('demo')}
              className="w-full rounded-2xl bg-[#65f2c6] px-4 py-3.5 text-[15px] font-bold text-[#052326] cursor-pointer"
            >
              Testar demonstração
            </button>
          </div>
        )}

        {/* REMOTE */}
        {screen.name === 'remote' && (
          <RemoteView
            profile={activeProfile}
            isDemo={isDemo}
            profiles={profiles}
            favorites={activeFavorites}
            settings={settings}
            sleepSecondsLeft={sleepSecondsLeft}
            initialVolume={screen.initialVolume}
            initialStatus={screen.initialStatus}
            onSetSleepMinutes={setSleepMinutes}
            onToggleOled={() => setSettings((s) => ({ ...s, oledMode: !s.oledMode }))}
            onToggleEasy={() => setSettings((s) => ({ ...s, easyMode: !s.easyMode }))}
            onSelectDevice={openRemote}
            onGoHome={() => setScreen({ name: 'home' })}
            onSaveFavorite={(fav, editIndex) => {
              const update = (list: FavoriteApp[]) => {
                if (editIndex === null) return [...list, fav];
                return list.map((item, i) => (i === editIndex ? fav : item));
              };
              if (isDemo) {
                setDemoFavorites((prev) => update(prev));
              } else if (activeProfile) {
                setProfiles((prev) =>
                  prev.map((p) =>
                    p.id === activeProfile.id
                      ? { ...p, favorites: update(normalizeFavorites(p)) }
                      : p,
                  ),
                );
              }
            }}
            onRemoveFavorite={(index) => {
              if (isDemo) {
                setDemoFavorites((prev) => prev.filter((_, i) => i !== index));
              } else if (activeProfile) {
                setProfiles((prev) =>
                  prev.map((p) =>
                    p.id === activeProfile.id
                      ? { ...p, favorites: normalizeFavorites(p).filter((_, i) => i !== index) }
                      : p,
                  ),
                );
              }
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
              setScreen({
                name: 'ir-brands',
                category: activeProfile?.category ?? 'TV',
              })
            }
            onShareProfile={() => {
              if (!activeProfile) return;
              setShareModal({
                title: `Compartilhar ${activeProfile.name}`,
                payload: exportProfilePayload(activeProfile),
                fileName: `${activeProfile.name.toLowerCase().replace(/\s+/g, '-')}-brisa.json`,
              });
            }}
          />
        )}
      </main>

      {deleteTarget && (
        <ConfirmModal
          title={
            deleteTarget.length > 1
              ? 'Apagar todas as TVs?'
              : `Apagar ${deleteTarget[0].name}?`
          }
          message="Os perfis selecionados e favoritos serão apagados apenas deste navegador. Nenhuma TV será alterada."
          confirmLabel={deleteTarget.length > 1 ? 'Apagar todas' : 'Apagar'}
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
