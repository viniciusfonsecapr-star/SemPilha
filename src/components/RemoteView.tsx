import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  FastForward,
  Home,
  Keyboard,
  Menu,
  Moon,
  Play,
  Plus,
  Power,
  QrCode,
  Rewind,
  Send,
  Sparkles,
  Timer,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { MonetizationSnapshot } from '../lib/monetization';
import type { AppSettings, DeviceProfile, FavoriteApp, RemoteMode } from '../lib/storage';
import {
  APP_SHORTCUTS,
  EXTRA_KEY_CODES,
  getIrCodeAt,
  HDMI_INPUTS,
  HID_REPORT_DESCRIPTOR_HEX,
  hidUsageForKey,
  irFrequency,
  isPrivateIPv4,
  KEY_CODES,
  KEY_NAMES,
} from '../lib/wire';
import { AdBannerSlot } from './AdBannerSlot';
import { HoldButton, SemPilhaLogo } from './BrisaChrome';
import { IrPulseChart } from './IrPulseChart';
import { ConfirmModal, FavoriteModal, PairingModal } from './Modals';
import { VirtualKeyboard } from './VirtualKeyboard';

const SEARCH_TOPICS = [
  'YouTube', 'Netflix', 'Filmes', 'Séries', 'Música', 'Planeta Terra', 'Planeta Azul',
  'Futebol', 'Notícias', 'Animação', 'Comédia', 'Documentários', 'Desenhos', 'Aventura',
  'Harry Potter', 'O Senhor dos Anéis', 'Game of Thrones', 'Stranger Things', 'Wandinha',
  'Round 6', 'Dark', 'The Last of Us', 'Breaking Bad', 'One Piece', 'Naruto', 'Dragon Ball',
  'Star Wars', 'Interestelar', 'Duna', 'Oppenheimer', 'Barbie', 'Batman', 'Homem-Aranha',
  'Vingadores', 'Frozen', 'Moana', 'Divertida Mente', 'Chaves', 'Cidade de Deus',
  'Brasileirão', 'Fórmula 1', 'Sertanejo', 'Rock', 'Gospel', 'MPB', 'Podcasts', 'Karaokê',
];

function normalizeTerm(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[-:’']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatCountdown(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function RemoteView({
  profile,
  isDemo,
  profiles,
  favorites,
  settings,
  mode,
  onChangeMode,
  monetization,
  sleepSecondsLeft,
  initialVolume = 12,
  initialStatus,
  onSetSleepMinutes,
  onToggleOled,
  onToggleEasy,
  onSelectDevice,
  onGoHome,
  onOpenSettings,
  onOpenPremium,
  onSaveFavorite,
  onRemoveFavorite,
  onUpdateIp,
  onPairPin,
  onDeleteProfile,
  onOpenIrBrands,
  onShareProfile,
}: {
  profile: DeviceProfile | null;
  isDemo: boolean;
  profiles: DeviceProfile[];
  favorites: FavoriteApp[];
  settings: AppSettings;
  mode: RemoteMode;
  onChangeMode: (next: RemoteMode) => void;
  monetization: MonetizationSnapshot;
  sleepSecondsLeft: number | null;
  initialVolume?: number;
  initialStatus?: string;
  onSetSleepMinutes: (minutes: number | null) => void;
  onToggleOled: () => void;
  onToggleEasy: () => void;
  onSelectDevice: (id: string) => void;
  onGoHome: () => void;
  onOpenSettings: () => void;
  onOpenPremium: () => void;
  onSaveFavorite: (fav: FavoriteApp, editIndex: number | null) => void;
  onRemoveFavorite: (index: number) => void;
  onUpdateIp: (ip: string) => void;
  onPairPin: (pin: string) => void;
  onDeleteProfile: () => void;
  onOpenIrBrands: () => void;
  onShareProfile: () => void;
}) {
  const [volume, setVolume] = useState(initialVolume);
  const [channel, setChannel] = useState(4);
  const [muted, setMuted] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [activeHdmi, setActiveHdmi] = useState<string>('HDMI 1');
  const [status, setStatus] = useState(() => {
    if (initialStatus) return initialStatus;
    if (isDemo) return 'Simulação local · Toque nas teclas';
    if (profile?.type === 'IR') {
      const proto = profile.protocol ?? 'NEC';
      return `${proto} · ${irFrequency(proto) / 1000} kHz`;
    }
    if (profile?.type === 'BT') return 'Bluetooth HID · Referência';
    if (profile?.type === 'WIFI') {
      return profile.pin
        ? 'Perfil Wi-Fi · Pronto (simulação web)'
        : 'Aguardando pareamento por código';
    }
    return 'Pronto';
  });
  const [lastIrPulse, setLastIrPulse] = useState<{ hex: string; label: string } | null>(null);
  const [draftText, setDraftText] = useState('');
  const [useSystemKeyboard, setUseSystemKeyboard] = useState(false);
  const [showDeviceMenu, setShowDeviceMenu] = useState(false);
  const [showMoreSheet, setShowMoreSheet] = useState(false);
  const [favModal, setFavModal] = useState<{ index: number | null } | null>(null);
  const [showPowerModal, setShowPowerModal] = useState(false);
  const [showPairingModal, setShowPairingModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [ipDraft, setIpDraft] = useState(profile?.data ?? '');
  const [ipError, setIpError] = useState('');
  const [gestureHint, setGestureHint] = useState<string | null>(null);
  const [flashKey, setFlashKey] = useState<number | null>(null);

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const gestureHintTimer = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setIpDraft(profile?.data ?? '');
    setLastIrPulse(null);
    if (initialStatus) {
      setStatus(initialStatus);
    } else if (isDemo) {
      setStatus('Simulação local · Toque nas teclas');
    } else if (profile?.type === 'IR') {
      const proto = profile.protocol ?? 'NEC';
      setStatus(`${proto} · ${irFrequency(proto) / 1000} kHz`);
    } else if (profile?.type === 'BT') {
      setStatus('Bluetooth HID · Referência');
    } else if (profile?.type === 'WIFI') {
      setStatus(profile.pin ? 'Perfil Wi-Fi · Simulação web' : 'Parear por código');
    }
  }, [profile?.id, profile?.type, profile?.protocol, profile?.pin, profile?.data, isDemo, initialStatus]);

  useEffect(() => {
    if (typeof initialVolume === 'number') setVolume(initialVolume);
  }, [initialVolume]);

  const oled = settings.oledMode;
  const easy = settings.easyMode;
  const imeSupported = isDemo || profile?.type === 'WIFI';

  const suggestions = useMemo(() => {
    const q = normalizeTerm(draftText);
    if (!q) return ['YouTube', 'Netflix', 'Filmes', 'Séries', 'Planeta Terra'];
    return SEARCH_TOPICS.filter((t) => {
      const norm = normalizeTerm(t);
      return norm !== q && norm.includes(q);
    }).slice(0, 5);
  }, [draftText]);

  const vibrate = useCallback(() => {
    if (settings.haptics && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(14);
    }
  }, [settings.haptics]);

  const pulseFlash = (code: number) => {
    setFlashKey(code);
    window.setTimeout(() => {
      setFlashKey((prev) => (prev === code ? null : prev));
    }, 150);
  };

  const sendKey = useCallback(
    (code: number, labelOverride?: string) => {
      vibrate();
      pulseFlash(code);
      if (code === 24) {
        setVolume((v) => {
          const next = Math.min(100, v + 1);
          setMuted(false);
          if (isDemo) setStatus(`Simulação · Vol + · Volume ${next}`);
          return next;
        });
      } else if (code === 25) {
        setVolume((v) => {
          const next = Math.max(0, v - 1);
          if (isDemo) setStatus(`Simulação · Vol − · Volume ${next}`);
          return next;
        });
      } else if (code === 166) {
        setChannel((c) => c + 1);
        setStatus(`Canal + · Canal ${channel + 1}`);
        return;
      } else if (code === 167) {
        setChannel((c) => Math.max(1, c - 1));
        setStatus(`Canal − · Canal ${Math.max(1, channel - 1)}`);
        return;
      } else if (code === EXTRA_KEY_CODES.MUTE) {
        setMuted((prev) => {
          const next = !prev;
          setStatus(next ? 'Mudo ativado' : `Som ativo · Volume ${volume}`);
          return next;
        });
        return;
      } else if (code === EXTRA_KEY_CODES.PLAY_PAUSE) {
        setPlaying((prev) => {
          const next = !prev;
          setStatus(next ? 'Reproduzir · tecla 85' : 'Pausar · tecla 85');
          return next;
        });
        return;
      }

      const keyIndex = KEY_CODES.indexOf(code as (typeof KEY_CODES)[number]);
      const name = labelOverride ?? (keyIndex >= 0 ? KEY_NAMES[keyIndex] : `Tecla ${code}`);

      if (isDemo) {
        if (code !== 24 && code !== 25) setStatus(`Simulação · ${name}`);
        return;
      }

      if (profile?.type === 'IR') {
        const proto = profile.protocol ?? 'NEC';
        if (keyIndex < 0) {
          setStatus(`Tecla ${name} disponível em perfis Wi-Fi/Demo`);
          return;
        }
        const hex = getIrCodeAt(profile.data, keyIndex);
        if (!hex) {
          setStatus(`Tecla sem código neste perfil (${name})`);
          return;
        }
        setLastIrPulse({ hex, label: name });
        setStatus(`IR ${proto} · ${name} · 0x${hex}`);
        return;
      }

      if (profile?.type === 'BT') {
        const hid = hidUsageForKey(code);
        setStatus(`HID report #${hid.reportId} · ${hid.label}`);
        return;
      }

      if (profile?.type === 'WIFI') {
        if (!profile.pin) {
          setStatus('Pareie por código para ativar o controle Wi-Fi');
          setShowPairingModal(true);
          return;
        }
        setStatus(`Wi-Fi · ${name} (keycode ${code})`);
      }
    },
    [isDemo, profile, volume, channel, vibrate],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (favModal || showPairingModal || showPowerModal || showDeleteModal) return;
      switch (e.key) {
        case 'ArrowUp':
          e.preventDefault();
          sendKey(19);
          break;
        case 'ArrowLeft':
          e.preventDefault();
          sendKey(21);
          break;
        case 'ArrowRight':
          e.preventDefault();
          sendKey(22);
          break;
        case 'ArrowDown':
          e.preventDefault();
          sendKey(20);
          break;
        case 'Enter':
          e.preventDefault();
          sendKey(23);
          break;
        case 'Backspace':
        case 'Escape':
          sendKey(4);
          break;
        case 'h':
        case 'H':
          sendKey(3);
          break;
        case '+':
        case '=':
          sendKey(24);
          break;
        case '-':
          sendKey(25);
          break;
        case 'm':
        case 'M':
          sendKey(EXTRA_KEY_CODES.MUTE);
          break;
        case ' ':
          e.preventDefault();
          sendKey(EXTRA_KEY_CODES.PLAY_PAUSE);
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sendKey, favModal, showPairingModal, showPowerModal, showDeleteModal]);

  const handleShortcut = (name: string, link: string) => {
    vibrate();
    if (isDemo) {
      setStatus(`Simulação · ${name}`);
      return;
    }
    if (profile?.type !== 'WIFI') {
      setStatus('Atalhos de apps exigem Wi-Fi compatível.');
      return;
    }
    if (!profile.pin) {
      setShowPairingModal(true);
      return;
    }
    setStatus(`APP_LINK · ${name} (${link})`);
  };

  const handleSendText = () => {
    const clean = draftText.trim();
    if (!clean) {
      setStatus('Digite algo antes de enviar.');
      return;
    }
    vibrate();
    if (isDemo) {
      setStatus(`Simulação · Texto e Enter enviados (${clean.length} carac.)`);
    } else if (profile?.type === 'WIFI' && profile.pin) {
      setStatus(`IME · Texto enviado (${clean.length} carac.)`);
    } else {
      setStatus('Teclado requer Android TV Remote via Wi-Fi.');
    }
    setDraftText('');
  };

  const handlePaste = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) setDraftText((prev) => (prev + clip).slice(0, 500));
    } catch {
      inputRef.current?.focus();
      setUseSystemKeyboard(true);
      setStatus('Use Ctrl+V ou segure no campo para colar.');
    }
  };

  const triggerGestureHint = (label: string) => {
    setGestureHint(label);
    if (gestureHintTimer.current !== null) window.clearTimeout(gestureHintTimer.current);
    gestureHintTimer.current = window.setTimeout(() => setGestureHint(null), 550);
  };

  const badgeLabel = isDemo
    ? 'Demo'
    : profile?.type === 'IR'
      ? 'IR'
      : profile?.type === 'BT'
        ? 'Bluetooth'
        : 'Wi-Fi';

  const deviceTitle = isDemo ? 'Demonstração' : profile?.name ?? 'TV Sala';
  const showConnectedDot = isDemo || (profile?.type === 'WIFI' && Boolean(profile.pin));

  // --- MODO FÁCIL (ACESSIBILIDADE) ---
  if (easy) {
    return (
      <div className="relative flex flex-col min-h-[calc(100vh-88px)] justify-between gap-4 pb-6">
        <header className="flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2 min-w-0">
            <button type="button" onClick={onGoHome} className="cursor-pointer shrink-0">
              <SemPilhaLogo compact />
            </button>
            <span className="text-[18px] font-extrabold text-[var(--sp-accent)] truncate">
              Modo Fácil
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowPowerModal(true)}
            className="rounded-full bg-[#e53945] px-5 py-2.5 text-[15px] font-bold text-white shadow-lg cursor-pointer shrink-0"
          >
            Energia
          </button>
        </header>

        <div className="text-center text-[13px] text-[var(--sp-muted)]">
          {deviceTitle} · {status}
        </div>

        <div className="grid grid-cols-3 gap-3 items-center justify-items-center my-auto px-1">
          <div />
          <HoldButton
            repeat={settings.repeatOnHold}
            onTrigger={() => sendKey(19)}
            aria-label="Cima"
            className="h-20 w-24 rounded-3xl border-2 border-[var(--sp-accent)] bg-[#1d2327] flex items-center justify-center text-[var(--sp-accent)] cursor-pointer"
          >
            <ChevronUp className="w-10 h-10" />
          </HoldButton>
          <div />
          <HoldButton
            repeat={settings.repeatOnHold}
            onTrigger={() => sendKey(21)}
            aria-label="Esquerda"
            className="h-24 w-20 rounded-3xl border-2 border-[var(--sp-accent)] bg-[#1d2327] flex items-center justify-center text-[var(--sp-accent)] cursor-pointer"
          >
            <ChevronLeft className="w-10 h-10" />
          </HoldButton>
          <button
            type="button"
            onClick={() => sendKey(23)}
            aria-label="OK"
            className="h-28 w-28 rounded-full bg-[var(--sp-accent)] text-[28px] font-extrabold text-[var(--sp-ink)] cursor-pointer"
          >
            OK
          </button>
          <HoldButton
            repeat={settings.repeatOnHold}
            onTrigger={() => sendKey(22)}
            aria-label="Direita"
            className="h-24 w-20 rounded-3xl border-2 border-[var(--sp-accent)] bg-[#1d2327] flex items-center justify-center text-[var(--sp-accent)] cursor-pointer"
          >
            <ChevronRight className="w-10 h-10" />
          </HoldButton>
          <div />
          <HoldButton
            repeat={settings.repeatOnHold}
            onTrigger={() => sendKey(20)}
            aria-label="Baixo"
            className="h-20 w-24 rounded-3xl border-2 border-[var(--sp-accent)] bg-[#1d2327] flex items-center justify-center text-[var(--sp-accent)] cursor-pointer"
          >
            <ChevronDown className="w-10 h-10" />
          </HoldButton>
          <div />
        </div>

        <div className="rounded-3xl border-2 border-[var(--sp-accent)] bg-[#1d2327] p-2 grid grid-cols-3 gap-2">
          <HoldButton
            repeat={settings.repeatOnHold}
            onTrigger={() => sendKey(25)}
            className="h-18 rounded-2xl border border-[var(--sp-border)] bg-[#121619] text-[20px] font-extrabold text-[var(--sp-accent)] flex flex-col items-center justify-center cursor-pointer"
          >
            <span>VOL −</span>
          </HoldButton>
          <button
            type="button"
            onClick={() => sendKey(EXTRA_KEY_CODES.MUTE, 'Mudo')}
            className={`h-18 rounded-2xl text-[18px] font-extrabold cursor-pointer ${
              muted ? 'bg-[#e53945] text-white' : 'text-[var(--sp-accent)]'
            }`}
          >
            MUDO
          </button>
          <HoldButton
            repeat={settings.repeatOnHold}
            onTrigger={() => sendKey(24)}
            className="h-18 rounded-2xl border border-[var(--sp-border)] bg-[#121619] text-[20px] font-extrabold text-[var(--sp-accent)] flex flex-col items-center justify-center cursor-pointer"
          >
            <span>VOL +</span>
          </HoldButton>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => sendKey(4)}
            className="h-16 rounded-2xl border-2 border-[var(--sp-accent)] bg-[#1d2327] text-[20px] font-bold text-[var(--sp-accent)] cursor-pointer"
          >
            Voltar
          </button>
          <button
            type="button"
            onClick={() => sendKey(3)}
            className="h-16 rounded-2xl border-2 border-[var(--sp-accent)] bg-[#1d2327] text-[20px] font-bold text-[var(--sp-accent)] cursor-pointer"
          >
            Início
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleEasy}
          className="text-center text-[13px] font-semibold text-[var(--sp-muted)] hover:text-[var(--sp-accent)] cursor-pointer"
        >
          Sair do Modo Fácil
        </button>

        {showPowerModal && (
          <ConfirmModal
            title="Enviar comando de energia?"
            message="O comportamento depende do aparelho e pode apenas desligá-lo."
            confirmLabel="Enviar energia"
            onConfirm={() => {
              setShowPowerModal(false);
              sendKey(EXTRA_KEY_CODES.POWER, 'Energia');
            }}
            onClose={() => setShowPowerModal(false)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="relative flex flex-col min-h-[calc(100vh-84px)] justify-between gap-3 pb-24">
      {/* Top Bar matching mockups 06, 07, 08 */}
      <header className="flex items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={onGoHome}
          aria-label="SemPilha"
          className={`cursor-pointer shrink-0 ${oled ? 'opacity-70' : ''}`}
        >
          <SemPilhaLogo compact />
        </button>

        <div className="relative min-w-0 flex-1 flex justify-center">
          <button
            type="button"
            onClick={() => setShowDeviceMenu((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--sp-border)] bg-[#1d2327] px-3 py-1.5 text-[12px] font-medium text-[#e2e8f0] max-w-full cursor-pointer hover:border-[var(--sp-accent)]/50"
          >
            <span
              className={`h-2 w-2 rounded-full shrink-0 ${
                showConnectedDot
                  ? 'bg-[var(--sp-accent)] shadow-[0_0_8px_var(--sp-accent)]'
                  : 'bg-[#64748b]'
              }`}
            />
            <span className="truncate">
              {deviceTitle} • {badgeLabel}
            </span>
          </button>

          {showDeviceMenu && (
            <div className="absolute top-full mt-2 w-56 rounded-2xl border border-[var(--sp-border)] bg-[#181d21] p-1.5 shadow-2xl z-40">
              <button
                type="button"
                onClick={() => {
                  setShowDeviceMenu(false);
                  onSelectDevice('demo');
                }}
                className={`w-full rounded-xl px-3 py-2 text-left text-[13px] font-medium cursor-pointer ${
                  isDemo
                    ? 'bg-[var(--sp-accent-dim)] text-[var(--sp-accent)]'
                    : 'text-[#e2e8f0] hover:bg-white/5'
                }`}
              >
                Demonstração • Local
              </button>
              {profiles.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setShowDeviceMenu(false);
                    onSelectDevice(p.id);
                  }}
                  className={`w-full rounded-xl px-3 py-2 text-left text-[13px] font-medium cursor-pointer truncate ${
                    profile?.id === p.id
                      ? 'bg-[var(--sp-accent-dim)] text-[var(--sp-accent)]'
                      : 'text-[#e2e8f0] hover:bg-white/5'
                  }`}
                >
                  {p.name} · {p.room}
                </button>
              ))}
              <div className="my-1 border-t border-[var(--sp-border)]" />
              <button
                type="button"
                onClick={() => {
                  setShowDeviceMenu(false);
                  onGoHome();
                }}
                className="w-full rounded-xl px-3 py-2 text-left text-[13px] font-medium text-[var(--sp-muted)] hover:bg-white/5 cursor-pointer"
              >
                Gerenciar aparelhos
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowPowerModal(true)}
          aria-label="Energia"
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full cursor-pointer transition active:scale-95 ${
            oled
              ? 'border border-[#335e54] bg-[#0d1714] text-[#7fb3a6]'
              : 'sp-power-glow'
          }`}
        >
          <Power className="w-5 h-5" strokeWidth={2.4} />
        </button>
      </header>

      {/* Optional Sleep Timer pill + subtle status */}
      {(sleepSecondsLeft !== null || mode === 'anel') && (
        <div className="flex flex-col items-center gap-1 -mt-1">
          {sleepSecondsLeft !== null && (
            <button
              type="button"
              onClick={() => onSetSleepMinutes(null)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--sp-accent)]/40 bg-[#1a2024] px-3 py-0.5 text-[11px] font-semibold text-[var(--sp-accent)] cursor-pointer"
            >
              <Moon className="w-3 h-3" />
              Sleep Timer · {formatCountdown(sleepSecondsLeft)}
              <X className="w-3 h-3 opacity-80" />
            </button>
          )}
          <div className="text-[11px] font-medium text-[var(--sp-muted)] truncate max-w-full">
            {status}
          </div>
        </div>
      )}

      {/* === TAB 1: CONTROLE (Mockup 06) === */}
      {mode === 'anel' && (
        <div className="flex-1 flex flex-col items-center justify-center gap-5 my-1">
          {/* Circular matte-dark D-Pad with double phosphor ring */}
          <div
            className={`relative h-[256px] w-[256px] rounded-full flex items-center justify-center select-none ${
              oled ? 'bg-[#040706] sempilha-oled-ring' : 'sp-dpad-outer'
            }`}
          >
            {/* Subtle diagonal quadrant dividers */}
            <div className="pointer-events-none absolute inset-3 rounded-full overflow-hidden opacity-45">
              <div className="absolute left-1/2 top-0 bottom-0 w-px bg-[#0b0f12] rotate-45 origin-center" />
              <div className="absolute left-1/2 top-0 bottom-0 w-px bg-[#0b0f12] -rotate-45 origin-center" />
            </div>

            <HoldButton
              repeat={settings.repeatOnHold}
              onTrigger={() => sendKey(19)}
              aria-label="Cima"
              className={`absolute top-2 left-1/2 -translate-x-1/2 h-16 w-28 rounded-t-full flex items-start justify-center pt-5 cursor-pointer transition ${
                oled ? 'text-[#5b7e76]' : 'text-[var(--sp-accent)] hover:text-[var(--sp-accent-glow)]'
              } ${flashKey === 19 ? 'scale-95 brightness-125' : ''}`}
            >
              <span className="w-0 h-0 border-l-[9px] border-r-[9px] border-b-[13px] border-l-transparent border-r-transparent border-b-current" />
            </HoldButton>

            <HoldButton
              repeat={settings.repeatOnHold}
              onTrigger={() => sendKey(20)}
              aria-label="Baixo"
              className={`absolute bottom-2 left-1/2 -translate-x-1/2 h-16 w-28 rounded-b-full flex items-end justify-center pb-5 cursor-pointer transition ${
                oled ? 'text-[#5b7e76]' : 'text-[var(--sp-accent)] hover:text-[var(--sp-accent-glow)]'
              } ${flashKey === 20 ? 'scale-95 brightness-125' : ''}`}
            >
              <span className="w-0 h-0 border-l-[9px] border-r-[9px] border-t-[13px] border-l-transparent border-r-transparent border-t-current" />
            </HoldButton>

            <HoldButton
              repeat={settings.repeatOnHold}
              onTrigger={() => sendKey(21)}
              aria-label="Esquerda"
              className={`absolute left-2 top-1/2 -translate-y-1/2 h-28 w-16 rounded-l-full flex items-center justify-start pl-5 cursor-pointer transition ${
                oled ? 'text-[#5b7e76]' : 'text-[var(--sp-accent)] hover:text-[var(--sp-accent-glow)]'
              } ${flashKey === 21 ? 'scale-95 brightness-125' : ''}`}
            >
              <span className="w-0 h-0 border-t-[9px] border-b-[9px] border-r-[13px] border-t-transparent border-b-transparent border-r-current" />
            </HoldButton>

            <HoldButton
              repeat={settings.repeatOnHold}
              onTrigger={() => sendKey(22)}
              aria-label="Direita"
              className={`absolute right-2 top-1/2 -translate-y-1/2 h-28 w-16 rounded-r-full flex items-center justify-end pr-5 cursor-pointer transition ${
                oled ? 'text-[#5b7e76]' : 'text-[var(--sp-accent)] hover:text-[var(--sp-accent-glow)]'
              } ${flashKey === 22 ? 'scale-95 brightness-125' : ''}`}
            >
              <span className="w-0 h-0 border-t-[9px] border-b-[9px] border-l-[13px] border-t-transparent border-b-transparent border-l-current" />
            </HoldButton>

            <button
              type="button"
              onClick={() => sendKey(23)}
              aria-label="OK"
              className={`relative z-10 h-[98px] w-[98px] rounded-full text-[24px] font-extrabold tracking-wide active:scale-95 transition cursor-pointer ${
                oled
                  ? 'sempilha-oled-ok text-[#071613]'
                  : 'sp-dpad-inner text-[var(--sp-accent-glow)]'
              } ${flashKey === 23 ? 'scale-95 brightness-125' : ''}`}
            >
              OK
            </button>
          </div>

          {/* Row: Voltar / Início / Menu */}
          <div className="w-full max-w-[300px] grid grid-cols-3 gap-4">
            <HoldButton
              repeat={settings.repeatOnHold}
              repeatIntervalMs={280}
              onTrigger={() => sendKey(4)}
              aria-label="Voltar"
              className="sp-btn-key h-13 rounded-2xl flex items-center justify-center text-[var(--sp-accent)] cursor-pointer"
            >
              <Undo2 className="w-5 h-5" />
            </HoldButton>
            <button
              type="button"
              onClick={() => sendKey(3)}
              aria-label="Início"
              className="sp-btn-key h-13 rounded-2xl flex items-center justify-center text-[var(--sp-accent)] cursor-pointer"
            >
              <Home className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setShowMoreSheet(true)}
              aria-label="Menu e mais opções"
              className="sp-btn-key h-13 rounded-2xl flex items-center justify-center text-[var(--sp-accent)] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>

          {/* Row: VOL vertical pill / Mudo / CH vertical pill */}
          <div className="w-full max-w-[300px] grid grid-cols-[1fr_auto_1fr] items-center gap-6">
            <div className="sp-btn-key h-[128px] w-[72px] justify-self-center rounded-full flex flex-col items-center justify-between py-2">
              <HoldButton
                repeat={settings.repeatOnHold}
                onTrigger={() => sendKey(24)}
                aria-label="Aumentar volume"
                className="w-full h-11 flex items-center justify-center text-[24px] font-medium text-[var(--sp-accent)] cursor-pointer"
              >
                +
              </HoldButton>
              <span className="text-[11px] font-bold tracking-wider text-[var(--sp-muted)]">
                VOL
              </span>
              <HoldButton
                repeat={settings.repeatOnHold}
                onTrigger={() => sendKey(25)}
                aria-label="Diminuir volume"
                className="w-full h-11 flex items-center justify-center text-[26px] font-medium text-[var(--sp-accent)] cursor-pointer"
              >
                −
              </HoldButton>
            </div>

            <button
              type="button"
              onClick={() => sendKey(EXTRA_KEY_CODES.MUTE, 'Mudo')}
              aria-label={muted ? 'Ativar som' : 'Mudo'}
              className={`sp-btn-key h-[68px] w-[68px] rounded-full flex items-center justify-center cursor-pointer ${
                muted ? 'text-[#fca5a5] border-[#ef4444]/60' : 'text-[var(--sp-accent)]'
              }`}
            >
              {muted ? <VolumeX className="w-6 h-6" /> : <Volume2 className="w-6 h-6" />}
            </button>

            <div className="sp-btn-key h-[128px] w-[72px] justify-self-center rounded-full flex flex-col items-center justify-between py-2">
              <HoldButton
                repeat={settings.repeatOnHold}
                onTrigger={() => sendKey(166, 'Canal +')}
                aria-label="Próximo canal"
                className="w-full h-11 flex items-center justify-center text-[24px] font-medium text-[var(--sp-accent)] cursor-pointer"
              >
                +
              </HoldButton>
              <span className="text-[11px] font-bold tracking-wider text-[var(--sp-muted)]">
                CH
              </span>
              <HoldButton
                repeat={settings.repeatOnHold}
                onTrigger={() => sendKey(167, 'Canal −')}
                aria-label="Canal anterior"
                className="w-full h-11 flex items-center justify-center text-[26px] font-medium text-[var(--sp-accent)] cursor-pointer"
              >
                −
              </HoldButton>
            </div>
          </div>

          {/* Media Row */}
          <div className="w-full max-w-[300px] grid grid-cols-3 gap-4">
            <HoldButton
              repeat={settings.repeatOnHold}
              onTrigger={() => sendKey(EXTRA_KEY_CODES.REWIND, 'Retroceder')}
              aria-label="Retroceder"
              className="sp-btn-key h-12 rounded-2xl flex items-center justify-center text-[var(--sp-accent)] cursor-pointer"
            >
              <Rewind className="w-5 h-5 fill-current" />
            </HoldButton>
            <button
              type="button"
              onClick={() =>
                sendKey(EXTRA_KEY_CODES.PLAY_PAUSE, playing ? 'Pausar' : 'Reproduzir')
              }
              aria-label="Reproduzir ou pausar"
              className="sp-btn-key h-12 rounded-2xl flex items-center justify-center text-[var(--sp-accent)] cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
            </button>
            <HoldButton
              repeat={settings.repeatOnHold}
              onTrigger={() => sendKey(EXTRA_KEY_CODES.FAST_FORWARD, 'Avançar')}
              aria-label="Avançar"
              className="sp-btn-key h-12 rounded-2xl flex items-center justify-center text-[var(--sp-accent)] cursor-pointer"
            >
              <FastForward className="w-5 h-5 fill-current" />
            </HoldButton>
          </div>
        </div>
      )}

      {/* === TAB 2: GESTOS (Mockup 07 — NO ad banner on this tab!) === */}
      {mode === 'toque' && (
        <div className="flex-1 flex flex-col justify-between gap-4 my-1">
          <div
            role="button"
            tabIndex={0}
            aria-label="Área de toque. Deslize ou toque para OK."
            onPointerDown={(e) => {
              touchStartRef.current = { x: e.clientX, y: e.clientY };
            }}
            onPointerUp={(e) => {
              const start = touchStartRef.current;
              touchStartRef.current = null;
              if (!start) return;
              const dx = e.clientX - start.x;
              const dy = e.clientY - start.y;
              const threshold = 28;
              if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) {
                sendKey(23);
                triggerGestureHint('OK');
              } else if (Math.abs(dx) > Math.abs(dy)) {
                sendKey(dx > 0 ? 22 : 21);
                triggerGestureHint(dx > 0 ? '▶ Direita' : '◀ Esquerda');
              } else {
                sendKey(dy > 0 ? 20 : 19);
                triggerGestureHint(dy > 0 ? '▼ Baixo' : '▲ Cima');
              }
            }}
            className="sp-touchpad relative flex-1 min-h-[360px] w-full rounded-[32px] flex flex-col items-center justify-center select-none touch-none cursor-pointer"
          >
            <ChevronUp className="absolute top-5 left-1/2 -translate-x-1/2 w-6 h-6 text-[var(--sp-muted)]/70" />
            <ChevronDown className="absolute bottom-5 left-1/2 -translate-x-1/2 w-6 h-6 text-[var(--sp-muted)]/70" />
            <ChevronLeft className="absolute left-5 top-1/2 -translate-y-1/2 w-6 h-6 text-[var(--sp-muted)]/70" />
            <ChevronRight className="absolute right-5 top-1/2 -translate-y-1/2 w-6 h-6 text-[var(--sp-muted)]/70" />

            <div className="sp-touch-orb h-14 w-14 rounded-full mb-7" />
            <div className="text-[16px] font-semibold text-[var(--sp-accent-glow)]">
              {gestureHint ?? 'Deslize ou toque'}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 px-2">
            <HoldButton
              repeat={settings.repeatOnHold}
              repeatIntervalMs={280}
              onTrigger={() => sendKey(4)}
              aria-label="Voltar"
              className="sp-btn-key h-13 rounded-2xl flex items-center justify-center text-[var(--sp-accent)] cursor-pointer"
            >
              <Undo2 className="w-5 h-5" />
            </HoldButton>
            <button
              type="button"
              onClick={() => sendKey(3)}
              aria-label="Início"
              className="sp-btn-key h-13 rounded-2xl flex items-center justify-center text-[var(--sp-accent)] cursor-pointer"
            >
              <Home className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => onChangeMode('teclado')}
              aria-label="Abrir teclado"
              className="sp-btn-key h-13 rounded-2xl flex items-center justify-center text-[var(--sp-accent)] cursor-pointer"
            >
              <Keyboard className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* === TAB 3: TECLADO (Mockup 08) === */}
      {mode === 'teclado' && (
        <div className="flex-1 flex flex-col justify-between gap-3 pt-1">
          <div className="space-y-3">
            {!imeSupported && (
              <div className="rounded-2xl border border-amber-400/35 bg-amber-500/10 px-3.5 py-2.5 text-[12px] text-amber-200 flex items-center justify-between gap-2">
                <span>Digitação remota requer Android TV por Wi-Fi (ou Demonstração).</span>
                <button
                  type="button"
                  onClick={() => onSelectDevice('demo')}
                  className="shrink-0 font-bold text-[var(--sp-accent)] underline cursor-pointer"
                >
                  Testar Demo
                </button>
              </div>
            )}

            {/* Search Input with green border and circular send button */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendText();
              }}
              className="flex items-center gap-2 rounded-2xl border-2 border-[var(--sp-accent)] bg-[#192024] pl-4 pr-2 py-1.5 shadow-[0_0_20px_var(--sp-accent-dim)]"
            >
              <input
                ref={inputRef}
                type="text"
                value={draftText}
                inputMode={useSystemKeyboard ? 'text' : 'none'}
                onChange={(e) => setDraftText(e.target.value.slice(0, 500))}
                maxLength={500}
                placeholder="Digite para buscar na TV..."
                className="flex-1 min-w-0 bg-transparent text-[15px] text-white placeholder:text-[var(--sp-muted)] focus:outline-none py-1.5"
              />
              <button
                type="submit"
                aria-label="Enviar texto"
                disabled={!imeSupported}
                className="sp-power-glow h-9 w-9 shrink-0 rounded-full flex items-center justify-center cursor-pointer disabled:opacity-40"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>

            {/* Quick action pills */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!imeSupported}
                onClick={handleSendText}
                className="rounded-full border border-[var(--sp-accent)]/45 bg-[#1d2327] px-4 py-1.5 text-[13px] font-semibold text-white hover:border-[var(--sp-accent)] cursor-pointer disabled:opacity-40"
              >
                Buscar
              </button>
              <button
                type="button"
                onClick={() => setDraftText('')}
                className="rounded-full border border-[var(--sp-border)] bg-[#1d2327] px-4 py-1.5 text-[13px] font-semibold text-white hover:border-[var(--sp-accent)]/50 cursor-pointer"
              >
                Limpar
              </button>
              <button
                type="button"
                onClick={handlePaste}
                className="rounded-full border border-[var(--sp-border)] bg-[#1d2327] px-4 py-1.5 text-[13px] font-semibold text-white hover:border-[var(--sp-accent)]/50 cursor-pointer"
              >
                Colar
              </button>
              <button
                type="button"
                onClick={() => {
                  setUseSystemKeyboard((prev) => {
                    const next = !prev;
                    if (next) window.setTimeout(() => inputRef.current?.focus(), 40);
                    return next;
                  });
                }}
                className={`rounded-full border px-3 py-1.5 text-[12px] font-medium cursor-pointer ${
                  useSystemKeyboard
                    ? 'border-[var(--sp-accent)] bg-[var(--sp-accent-dim)] text-[var(--sp-accent)]'
                    : 'border-[var(--sp-border)] bg-[#1d2327] text-[var(--sp-muted)]'
                }`}
              >
                {useSystemKeyboard ? 'Sistema ativo' : 'Teclado nativo'}
              </button>
            </div>
          </div>

          <div className="space-y-2.5 mt-auto">
            <div>
              <div className="text-[12px] font-medium text-[var(--sp-muted)] mb-1.5 flex items-center justify-between">
                <span>Recentes e sugestões</span>
                <span>{draftText.length} / 500</span>
              </div>
              <div className="flex items-center gap-2 overflow-x-auto sp-no-scrollbar pb-0.5">
                {suggestions.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setDraftText(chip)}
                    className="shrink-0 rounded-full border border-[var(--sp-border)] bg-[#1d2327] px-3.5 py-1.5 text-[12px] font-medium text-[#e2e8f0] hover:border-[var(--sp-accent)]/60 cursor-pointer"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>

            <VirtualKeyboard
              disabled={!imeSupported}
              onInsert={(ch) => setDraftText((prev) => (prev + ch).slice(0, 500))}
              onBackspace={() => {
                if (draftText.length > 0) setDraftText((prev) => prev.slice(0, -1));
                else sendKey(EXTRA_KEY_CODES.BACKSPACE, 'Apagar');
              }}
              onSubmit={handleSendText}
              onRequestSystemKeyboard={() => {
                setUseSystemKeyboard(true);
                window.setTimeout(() => inputRef.current?.focus(), 40);
              }}
            />
          </div>
        </div>
      )}

      {/* Live IR Pulse Chart */}
      {lastIrPulse && profile?.type === 'IR' && mode === 'anel' && (
        <IrPulseChart
          protocol={profile.protocol ?? 'NEC'}
          hexCode={lastIrPulse.hex}
          label={lastIrPulse.label}
        />
      )}

      {/* Non-intrusive Ad Slot (only FREE_WITH_ADS and never on Gestos!) */}
      <AdBannerSlot
        snapshot={monetization}
        hidden={mode === 'toque' || oled}
        onUpgrade={onOpenPremium}
      />

      {/* More Sheet — preserves ALL advanced features cleanly */}
      {showMoreSheet && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 px-3 pb-3 backdrop-blur-sm">
          <div className="w-full max-w-[440px] rounded-3xl border border-[var(--sp-border)] bg-[#161b1f] p-5 shadow-2xl space-y-3.5 max-h-[85vh] overflow-y-auto sp-scrollbar">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Menu e atalhos</h2>
              <button
                type="button"
                onClick={() => setShowMoreSheet(false)}
                aria-label="Fechar"
                className="p-1.5 rounded-full text-[var(--sp-muted)] hover:bg-white/5 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* App Shortcuts */}
            <div className="space-y-2">
              <div className="text-[12px] font-semibold text-[var(--sp-muted)]">
                Aplicativos rápidos
              </div>
              <div className="grid grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreSheet(false);
                    handleShortcut('Netflix', APP_SHORTCUTS.NETFLIX);
                  }}
                  className="h-12 rounded-xl border border-[var(--sp-border)] bg-[#0f1316] font-extrabold text-[12px] text-[#e50914] cursor-pointer"
                >
                  Netflix
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreSheet(false);
                    handleShortcut('Prime Video', APP_SHORTCUTS.PRIME);
                  }}
                  className="h-12 rounded-xl bg-gradient-to-br from-[#0f8fe6] to-[#005eb8] text-[10px] font-bold text-white leading-tight cursor-pointer"
                >
                  prime<br />video
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreSheet(false);
                    handleShortcut('YouTube', APP_SHORTCUTS.YOUTUBE);
                  }}
                  className="h-12 rounded-xl bg-white flex items-center justify-center cursor-pointer"
                >
                  <span className="inline-flex h-5 w-7 items-center justify-center rounded bg-[#ff0000]">
                    <Play className="w-2.5 h-2.5 fill-white text-white ml-0.5" />
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreSheet(false);
                    setFavModal({ index: null });
                  }}
                  className="h-12 rounded-xl border border-dashed border-[var(--sp-accent)]/40 bg-[#1d2327] flex flex-col items-center justify-center text-[10px] font-semibold text-[var(--sp-accent)] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Favorito
                </button>
              </div>
              {favorites.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {favorites.map((fav, idx) => (
                    <button
                      key={`${fav.name}-${idx}`}
                      type="button"
                      onClick={() => {
                        setShowMoreSheet(false);
                        handleShortcut(fav.name, fav.link);
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        setShowMoreSheet(false);
                        setFavModal({ index: idx });
                      }}
                      className="rounded-full border border-[var(--sp-accent)]/35 bg-[#1d2327] px-3 py-1 text-[12px] font-semibold text-[var(--sp-accent)] cursor-pointer"
                    >
                      ☆ {fav.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* HDMI inputs */}
            <div className="space-y-1.5">
              <div className="text-[12px] font-semibold text-[var(--sp-muted)]">Entradas HDMI</div>
              <div className="grid grid-cols-3 gap-2">
                {HDMI_INPUTS.map((input) => (
                  <button
                    key={input.id}
                    type="button"
                    onClick={() => {
                      setActiveHdmi(input.id);
                      sendKey(input.code, input.id);
                      setShowMoreSheet(false);
                    }}
                    className={`rounded-xl border py-2 text-[12px] font-semibold cursor-pointer ${
                      activeHdmi === input.id
                        ? 'border-[var(--sp-accent)] bg-[var(--sp-accent-dim)] text-[var(--sp-accent)]'
                        : 'border-[var(--sp-border)] bg-[#1d2327] text-white'
                    }`}
                  >
                    {input.id}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Mode Toggles */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onToggleOled}
                className={`rounded-2xl border px-3 py-2.5 text-left text-[13px] font-semibold cursor-pointer ${
                  oled
                    ? 'border-[var(--sp-accent)] bg-[var(--sp-accent-dim)] text-[var(--sp-accent)]'
                    : 'border-[var(--sp-border)] bg-[#1d2327] text-white'
                }`}
              >
                <Moon className="w-4 h-4 mb-1" />
                {oled ? 'OLED Ativo' : 'Sala Escura OLED'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMoreSheet(false);
                  onToggleEasy();
                }}
                className="rounded-2xl border border-[var(--sp-border)] bg-[#1d2327] px-3 py-2.5 text-left text-[13px] font-semibold text-white cursor-pointer"
              >
                <Volume2 className="w-4 h-4 mb-1 text-[var(--sp-accent)]" />
                Modo Fácil
              </button>
            </div>

            {/* Sleep Timer */}
            <div className="rounded-2xl border border-[var(--sp-border)] bg-[#121619] p-3 space-y-2">
              <div className="flex items-center justify-between text-[13px]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--sp-accent)]">
                  <Timer className="w-4 h-4" />
                  Sleep Timer
                </span>
                {sleepSecondsLeft !== null && (
                  <button
                    type="button"
                    onClick={() => onSetSleepMinutes(null)}
                    className="text-[12px] font-medium text-[#fca5a5] cursor-pointer"
                  >
                    Cancelar
                  </button>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[15, 30, 60].map((min) => (
                  <button
                    key={min}
                    type="button"
                    onClick={() => {
                      onSetSleepMinutes(min);
                      setShowMoreSheet(false);
                      setStatus(`Sleep Timer ativo · ${min} min`);
                    }}
                    className="rounded-xl border border-[var(--sp-border)] bg-[#1d2327] py-2 text-[13px] font-semibold text-white cursor-pointer"
                  >
                    {min} min
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowMoreSheet(false);
                onOpenPremium();
              }}
              className="w-full inline-flex items-center justify-between rounded-2xl border border-[var(--sp-accent)]/45 bg-[var(--sp-accent-dim)] px-4 py-3 text-[13px] font-bold text-[var(--sp-accent)] cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Sparkles className="w-4 h-4" />
                SemPilha Premium
              </span>
              <span>
                {monetization.tier === 'PREMIUM_ACTIVE'
                  ? 'Ativo'
                  : monetization.tier === 'TRIAL_ACTIVE'
                    ? `${monetization.daysRemaining}d grátis`
                    : 'Remover anúncios'}
              </span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowMoreSheet(false);
                  onOpenSettings();
                }}
                className="rounded-2xl border border-[var(--sp-border)] bg-[#1d2327] px-3 py-2.5 text-[13px] font-semibold text-white cursor-pointer"
              >
                Ajustes
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMoreSheet(false);
                  onGoHome();
                }}
                className="rounded-2xl border border-[var(--sp-border)] bg-[#1d2327] px-3 py-2.5 text-[13px] font-semibold text-white cursor-pointer"
              >
                Aparelhos
              </button>
            </div>

            {!isDemo && profile && (
              <button
                type="button"
                onClick={() => {
                  setShowMoreSheet(false);
                  onShareProfile();
                }}
                className="w-full inline-flex items-center gap-2 rounded-2xl border border-[var(--sp-border)] bg-[#1d2327] px-4 py-2.5 text-[13px] font-semibold text-[var(--sp-accent)] cursor-pointer"
              >
                <QrCode className="w-4 h-4" />
                Compartilhar perfil (QR Code / JSON)
              </button>
            )}

            {profile?.type === 'WIFI' && (
              <div className="rounded-2xl border border-[var(--sp-border)] bg-[#121619] p-3 space-y-2">
                <div className="text-[12px] font-semibold text-[var(--sp-accent)]">
                  Endereço Wi-Fi (Android TV Remote)
                </div>
                <input
                  type="text"
                  value={ipDraft}
                  onChange={(e) => {
                    setIpDraft(e.target.value);
                    setIpError('');
                  }}
                  placeholder="192.168.1.50"
                  className="w-full rounded-xl border border-[var(--sp-border)] bg-[#1d2327] px-3 py-2 text-[14px] text-white focus:border-[var(--sp-accent)] focus:outline-none"
                />
                {ipError && <p className="text-[12px] text-[#fca5a5]">{ipError}</p>}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (!isPrivateIPv4(ipDraft)) {
                        setIpError('IPv4 privado inválido.');
                        return;
                      }
                      onUpdateIp(ipDraft.trim());
                      setShowMoreSheet(false);
                    }}
                    className="flex-1 rounded-xl border border-[var(--sp-border)] bg-[#1d2327] px-3 py-2 text-[12px] font-medium text-white cursor-pointer"
                  >
                    Atualizar IP
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreSheet(false);
                      setShowPairingModal(true);
                    }}
                    className="flex-1 rounded-xl bg-[var(--sp-accent)] px-3 py-2 text-[12px] font-bold text-[var(--sp-ink)] cursor-pointer"
                  >
                    Parear por código
                  </button>
                </div>
              </div>
            )}

            {profile?.type === 'BT' && (
              <div className="rounded-2xl border border-[var(--sp-border)] bg-[#121619] p-3 text-[11px] text-[var(--sp-muted)]">
                <div className="font-semibold text-[var(--sp-cyan)] mb-1">Descritor HID Bluetooth</div>
                <div className="font-mono break-all text-[#cbd5e1]">{HID_REPORT_DESCRIPTOR_HEX}</div>
              </div>
            )}

            {profile?.type === 'IR' && (
              <button
                type="button"
                onClick={() => {
                  setShowMoreSheet(false);
                  onOpenIrBrands();
                }}
                className="w-full rounded-2xl border border-[var(--sp-border)] bg-[#1d2327] px-4 py-2.5 text-left text-[13px] font-semibold text-white cursor-pointer"
              >
                Testar outros códigos IR
              </button>
            )}

            {!isDemo && profile && (
              <button
                type="button"
                onClick={() => {
                  setShowMoreSheet(false);
                  setShowDeleteModal(true);
                }}
                className="w-full rounded-2xl border border-[#ef4444]/35 bg-[#31171a] px-4 py-2.5 text-left text-[13px] font-semibold text-[#fca5a5] cursor-pointer"
              >
                Apagar este perfil
              </button>
            )}
          </div>
        </div>
      )}

      {favModal && (
        <FavoriteModal
          initial={favModal.index !== null ? favorites[favModal.index] : undefined}
          onSave={(fav) => {
            onSaveFavorite(fav, favModal.index);
            setFavModal(null);
          }}
          onClear={() => {
            if (favModal.index !== null) onRemoveFavorite(favModal.index);
            setFavModal(null);
          }}
          onClose={() => setFavModal(null)}
        />
      )}

      {showPairingModal && (
        <PairingModal
          deviceName={deviceTitle}
          onConfirm={(code) => {
            onPairPin(code);
            setShowPairingModal(false);
            setStatus(`Código ${code} validado · Simulação Wi-Fi pronta`);
          }}
          onClose={() => setShowPairingModal(false)}
        />
      )}

      {showPowerModal && (
        <ConfirmModal
          title="Enviar comando de energia?"
          message="O comportamento depende do aparelho e pode apenas desligá-lo. Alguns aparelhos não ligam pela rede."
          confirmLabel="Enviar energia"
          onConfirm={() => {
            setShowPowerModal(false);
            sendKey(EXTRA_KEY_CODES.POWER, 'Energia');
          }}
          onClose={() => setShowPowerModal(false)}
        />
      )}

      {showDeleteModal && profile && (
        <ConfirmModal
          title={`Apagar ${profile.name}?`}
          message="O perfil e os favoritos serão removidos apenas deste navegador. Nenhuma TV será alterada."
          confirmLabel="Apagar"
          danger
          onConfirm={() => {
            setShowDeleteModal(false);
            onDeleteProfile();
          }}
          onClose={() => setShowDeleteModal(false)}
        />
      )}
    </div>
  );
}
