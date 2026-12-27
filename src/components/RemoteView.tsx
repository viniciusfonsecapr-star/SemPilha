import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  FastForward,
  Hand,
  Home,
  Minus,
  Moon,
  MoreHorizontal,
  Play,
  Plus,
  Power,
  QrCode,
  Rewind,
  Timer,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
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
import { BrisaLogo, HoldButton } from './BrisaChrome';
import { IrPulseChart } from './IrPulseChart';
import { ConfirmModal, FavoriteModal, PairingModal } from './Modals';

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
  sleepSecondsLeft,
  initialVolume = 12,
  initialStatus,
  onSetSleepMinutes,
  onToggleOled,
  onToggleEasy,
  onSelectDevice,
  onGoHome,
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
  sleepSecondsLeft: number | null;
  initialVolume?: number;
  initialStatus?: string;
  onSetSleepMinutes: (minutes: number | null) => void;
  onToggleOled: () => void;
  onToggleEasy: () => void;
  onSelectDevice: (id: string) => void;
  onGoHome: () => void;
  onSaveFavorite: (fav: FavoriteApp, editIndex: number | null) => void;
  onRemoveFavorite: (index: number) => void;
  onUpdateIp: (ip: string) => void;
  onPairPin: (pin: string) => void;
  onDeleteProfile: () => void;
  onOpenIrBrands: () => void;
  onShareProfile: () => void;
}) {
  const [mode, setMode] = useState<RemoteMode>(settings.startInTouch ? 'toque' : 'anel');
  const [volume, setVolume] = useState(initialVolume);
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
        if (code !== 24 && code !== 25) {
          setStatus(`Simulação · ${name}`);
        }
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
    [isDemo, profile, volume, vibrate],
  );

  // Desktop keyboard support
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

  const triggerGestureHint = (label: string) => {
    setGestureHint(label);
    if (gestureHintTimer.current !== null) window.clearTimeout(gestureHintTimer.current);
    gestureHintTimer.current = window.setTimeout(() => setGestureHint(null), 500);
  };

  const badgeLabel = isDemo
    ? 'Demo'
    : profile?.type === 'IR'
      ? 'IR'
      : profile?.type === 'BT'
        ? 'BT'
        : 'Wi-Fi';

  const deviceTitle = isDemo ? 'Demonstração' : profile?.name ?? 'Controle';

  // --- MODO FÁCIL (ACESSIBILIDADE) ---
  if (easy) {
    return (
      <div className="relative flex flex-col min-h-[calc(100vh-24px)] justify-between gap-4 pb-4">
        <header className="flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onGoHome}
              aria-label="Voltar para Meus aparelhos"
              className="cursor-pointer shrink-0"
            >
              <BrisaLogo compact />
            </button>
            <div className="text-[22px] font-extrabold text-[#65f2c6] truncate">
              Modo Fácil
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowPowerModal(true)}
            className="rounded-full bg-[#e53945] px-5 py-2.5 text-[16px] font-bold text-white shadow-lg active:scale-95 transition cursor-pointer shrink-0"
          >
            Energia
          </button>
        </header>

        <div className="text-center text-[14px] font-medium text-[#b6cfcb]">
          {deviceTitle} · {status}
        </div>

        {sleepSecondsLeft !== null && (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => onSetSleepMinutes(null)}
              className="inline-flex items-center gap-2 rounded-full border border-[#65f2c6]/45 bg-[#0a232b] px-4 py-1.5 text-[13px] font-semibold text-[#65f2c6] cursor-pointer"
            >
              <Moon className="w-4 h-4" />
              Sleep Timer · {formatCountdown(sleepSecondsLeft)}
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Extra-Large D-Pad */}
        <div className="grid grid-cols-3 gap-3.5 items-center justify-items-center my-auto px-1">
          <div />
          <HoldButton
            repeat={settings.repeatOnHold}
            onTrigger={() => sendKey(19)}
            aria-label="Cima"
            className="h-22 w-24 rounded-3xl border-[2.5px] border-[#65f2c6] bg-[#0b232b] flex items-center justify-center text-[#65f2c6] active:scale-95 transition cursor-pointer"
          >
            <ChevronUp className="w-11 h-11 fill-current" />
          </HoldButton>
          <div />

          <HoldButton
            repeat={settings.repeatOnHold}
            onTrigger={() => sendKey(21)}
            aria-label="Esquerda"
            className="h-24 w-22 rounded-3xl border-[2.5px] border-[#65f2c6] bg-[#0b232b] flex items-center justify-center text-[#65f2c6] active:scale-95 transition cursor-pointer"
          >
            <ChevronLeft className="w-11 h-11 fill-current" />
          </HoldButton>

          <button
            type="button"
            onClick={() => sendKey(23)}
            aria-label="OK"
            className="h-28 w-28 rounded-full bg-[#65f2c6] text-[30px] font-extrabold text-[#041d21] shadow-xl active:scale-95 transition cursor-pointer"
          >
            OK
          </button>

          <HoldButton
            repeat={settings.repeatOnHold}
            onTrigger={() => sendKey(22)}
            aria-label="Direita"
            className="h-24 w-22 rounded-3xl border-[2.5px] border-[#65f2c6] bg-[#0b232b] flex items-center justify-center text-[#65f2c6] active:scale-95 transition cursor-pointer"
          >
            <ChevronRight className="w-11 h-11 fill-current" />
          </HoldButton>

          <div />
          <HoldButton
            repeat={settings.repeatOnHold}
            onTrigger={() => sendKey(20)}
            aria-label="Baixo"
            className="h-22 w-24 rounded-3xl border-[2.5px] border-[#65f2c6] bg-[#0b232b] flex items-center justify-center text-[#65f2c6] active:scale-95 transition cursor-pointer"
          >
            <ChevronDown className="w-11 h-11 fill-current" />
          </HoldButton>
          <div />
        </div>

        {/* Giant Volume Row */}
        <div className="rounded-3xl border-[2.5px] border-[#65f2c6] bg-[#092028] p-2.5 grid grid-cols-3 gap-2">
          <HoldButton
            repeat={settings.repeatOnHold}
            onTrigger={() => sendKey(25)}
            className="h-20 rounded-2xl border-2 border-[#65f2c6]/70 bg-[#0d2a33] text-[22px] font-extrabold text-[#65f2c6] flex flex-col items-center justify-center active:scale-95 transition cursor-pointer"
          >
            <span>VOL</span>
            <span className="-mt-1">−</span>
          </HoldButton>
          <button
            type="button"
            onClick={() => sendKey(EXTRA_KEY_CODES.MUTE, 'Mudo')}
            className={`h-20 rounded-2xl text-[20px] font-extrabold flex items-center justify-center active:scale-95 transition cursor-pointer ${
              muted
                ? 'bg-[#e53945] text-white'
                : 'text-[#65f2c6] hover:bg-white/5'
            }`}
          >
            MUDO
          </button>
          <HoldButton
            repeat={settings.repeatOnHold}
            onTrigger={() => sendKey(24)}
            className="h-20 rounded-2xl border-2 border-[#65f2c6]/70 bg-[#0d2a33] text-[22px] font-extrabold text-[#65f2c6] flex flex-col items-center justify-center active:scale-95 transition cursor-pointer"
          >
            <span>VOL</span>
            <span className="-mt-1">+</span>
          </HoldButton>
        </div>

        {/* Huge Back & Home */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => sendKey(4)}
            className="h-18 rounded-2xl border-[2.5px] border-[#65f2c6] bg-[#092028] text-[22px] font-bold text-[#65f2c6] active:scale-95 transition cursor-pointer"
          >
            Voltar
          </button>
          <button
            type="button"
            onClick={() => sendKey(3)}
            className="h-18 rounded-2xl border-[2.5px] border-[#65f2c6] bg-[#092028] text-[22px] font-bold text-[#65f2c6] active:scale-95 transition cursor-pointer"
          >
            Início
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleEasy}
          className="text-center text-[13px] font-semibold text-[#9eb9b5] hover:text-[#65f2c6] cursor-pointer"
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
    <div className="relative flex flex-col min-h-[calc(100vh-24px)] justify-between gap-3 pb-4">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={onGoHome}
          aria-label="Voltar para Meus aparelhos"
          className={`cursor-pointer shrink-0 ${oled ? 'opacity-75' : ''}`}
        >
          <BrisaLogo compact />
        </button>

        <div className="flex items-center gap-1.5 min-w-0">
          <div className="relative min-w-0">
            <button
              type="button"
              onClick={() => setShowDeviceMenu((v) => !v)}
              className={`flex items-center gap-1 rounded-full border px-3 py-1.5 text-[13px] font-semibold max-w-[138px] cursor-pointer ${
                oled
                  ? 'border-[#335e54]/50 bg-[#0b0f0e] text-[#a9c7bf]'
                  : 'border-[#74e0c6]/30 bg-[#0b232b]/90 text-[#f3fbf9]'
              }`}
            >
              <span className="truncate">{deviceTitle}</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#9eb9b5] shrink-0" />
            </button>

            {showDeviceMenu && (
              <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-[#74e0c6]/30 bg-[#081f27] p-1.5 shadow-2xl z-40">
                <button
                  type="button"
                  onClick={() => {
                    setShowDeviceMenu(false);
                    onSelectDevice('demo');
                  }}
                  className={`w-full rounded-xl px-3 py-2 text-left text-[13px] font-medium cursor-pointer ${
                    isDemo
                      ? 'bg-[#65f2c6]/15 text-[#65f2c6]'
                      : 'text-[#e7f7f4] hover:bg-white/5'
                  }`}
                >
                  Demonstração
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
                        ? 'bg-[#65f2c6]/15 text-[#65f2c6]'
                        : 'text-[#e7f7f4] hover:bg-white/5'
                    }`}
                  >
                    {p.name} · {p.room}
                  </button>
                ))}
                <div className="my-1 border-t border-[#74e0c6]/15" />
                <button
                  type="button"
                  onClick={() => {
                    setShowDeviceMenu(false);
                    onGoHome();
                  }}
                  className="w-full rounded-xl px-3 py-2 text-left text-[13px] font-medium text-[#9eb9b5] hover:bg-white/5 cursor-pointer"
                >
                  Meus aparelhos
                </button>
              </div>
            )}
          </div>

          {!oled && (
            <span className="rounded-full border border-[#65f2c6]/45 bg-[#08242b] px-2.5 py-1 text-[11px] font-semibold text-[#65f2c6] shrink-0">
              {badgeLabel}
            </span>
          )}

          <button
            type="button"
            onClick={() => setShowPowerModal(true)}
            aria-label="Energia"
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border cursor-pointer ${
              oled
                ? 'border-[#6d3238]/60 bg-[#1a0b0d] text-[#a95860]'
                : 'border-[#e36c77]/45 bg-[#361c22]/85 text-[#ff8e96] hover:bg-[#4b232b]'
            }`}
          >
            <Power className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Sleep Timer Pill + Status */}
      <div className="flex flex-col items-center gap-1.5 px-2">
        {sleepSecondsLeft !== null && (
          <button
            type="button"
            onClick={() => onSetSleepMinutes(null)}
            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-[12px] font-medium cursor-pointer ${
              oled
                ? 'border-[#33665a]/50 bg-[#0b1412] text-[#8dc0b4]'
                : 'border-[#65f2c6]/40 bg-[#09232b]/90 text-[#65f2c6]'
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            Sleep Timer · {formatCountdown(sleepSecondsLeft)}
            <X className="w-3.5 h-3.5 opacity-80" />
          </button>
        )}

        <div
          className={`text-[13px] font-medium truncate max-w-full ${
            oled ? 'text-[#738f89]' : 'text-[#b6cfcb]'
          }`}
        >
          {status}
        </div>
        {isDemo && (
          <div
            className={`mx-auto w-full max-w-[180px] h-1 rounded-full overflow-hidden ${
              oled ? 'bg-[#101917]' : 'bg-[#0e2a33]'
            }`}
          >
            <div
              className={`h-full transition-all duration-150 ${
                muted
                  ? oled
                    ? 'bg-[#8d454d]'
                    : 'bg-[#ff8e96]'
                  : oled
                    ? 'bg-[#459f87]'
                    : 'bg-[#65f2c6]'
              }`}
              style={{ width: `${muted ? 0 : volume}%` }}
            />
          </div>
        )}
      </div>

      {/* App Shortcuts & HDMI (hidden in OLED mode to keep screen clean like mockup) */}
      {mode !== 'teclado' && !oled && (
        <div className="space-y-2">
          <div className="flex items-center gap-2 overflow-x-auto brisa-no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => handleShortcut('Netflix', APP_SHORTCUTS.NETFLIX)}
              className="shrink-0 h-[56px] w-[76px] rounded-2xl border border-[#74e0c6]/20 bg-[#0d1820] flex items-center justify-center font-extrabold text-[13px] tracking-tight text-[#e50914] hover:border-[#65f2c6]/50 active:scale-[0.97] transition cursor-pointer"
            >
              Netflix
            </button>
            <button
              type="button"
              onClick={() => handleShortcut('Prime Video', APP_SHORTCUTS.PRIME)}
              className="shrink-0 h-[56px] w-[76px] rounded-2xl bg-gradient-to-br from-[#0f8fe6] to-[#005eb8] flex flex-col items-center justify-center leading-tight text-white font-bold text-[11px] shadow-md active:scale-[0.97] transition cursor-pointer"
            >
              <span>prime</span>
              <span className="-mt-0.5 font-semibold">video</span>
            </button>
            <button
              type="button"
              onClick={() => handleShortcut('YouTube', APP_SHORTCUTS.YOUTUBE)}
              aria-label="YouTube"
              className="shrink-0 h-[56px] w-[76px] rounded-2xl bg-[#f3f8f7] flex items-center justify-center shadow-md active:scale-[0.97] transition cursor-pointer"
            >
              <span className="inline-flex h-6 w-9 items-center justify-center rounded-lg bg-[#ff0000]">
                <Play className="w-3 h-3 fill-white text-white ml-0.5" />
              </span>
            </button>
            {favorites.map((fav, idx) => (
              <button
                key={`${fav.name}-${idx}`}
                type="button"
                onClick={() => handleShortcut(fav.name, fav.link)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setFavModal({ index: idx });
                }}
                title="Clique para abrir · clique com botão direito para editar"
                className="shrink-0 h-[56px] min-w-[76px] max-w-[100px] rounded-2xl border border-[#65f2c6]/28 bg-[#0f2b36] px-2.5 flex items-center justify-center text-[12px] font-bold text-[#65f2c6] hover:border-[#65f2c6] active:scale-[0.97] transition cursor-pointer"
              >
                <span className="truncate">{fav.name}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => setFavModal({ index: null })}
              className="shrink-0 h-[56px] w-[74px] rounded-2xl border border-dashed border-[#74e0c6]/30 bg-[#0c232b]/70 flex flex-col items-center justify-center text-[#d4ece8] hover:border-[#65f2c6]/60 active:scale-[0.97] transition cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#f3fbf9]" />
              <span className="text-[10px] font-medium mt-0.5">Favorito</span>
            </button>
          </div>

          {/* HDMI quick selector */}
          <div className="grid grid-cols-3 gap-2">
            {HDMI_INPUTS.map((input) => (
              <button
                key={input.id}
                type="button"
                onClick={() => {
                  setActiveHdmi(input.id);
                  sendKey(input.code, input.id);
                }}
                className={`rounded-full border py-1 text-[11px] font-semibold transition cursor-pointer ${
                  activeHdmi === input.id
                    ? 'border-[#65f2c6]/55 bg-[#0f343b] text-[#65f2c6]'
                    : 'border-[#74e0c6]/18 bg-[#082028]/70 text-[#9eb9b5]'
                }`}
              >
                {input.id}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Mode Switcher */}
      {!oled && (
        <div className="grid grid-cols-3 rounded-full border border-[#74e0c6]/20 bg-[#071c23]/90 p-1">
          {(
            [
              { id: 'anel', label: 'Anel' },
              { id: 'toque', label: 'Toque' },
              { id: 'teclado', label: 'Teclado' },
            ] as const
          ).map((tab) => {
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`rounded-full py-2 text-[14px] font-semibold transition cursor-pointer ${
                  active
                    ? 'border border-[#65f2c6]/60 bg-[#0f343b] text-[#65f2c6]'
                    : 'border border-transparent text-[#c8dfdb] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Main Interactive Area */}
      <div className="flex-1 flex flex-col items-center justify-center my-1">
        {mode === 'anel' && (
          <div
            className={`relative h-[248px] w-[248px] rounded-full flex items-center justify-center select-none ${
              oled
                ? 'bg-[#040706] brisa-oled-ring'
                : 'bg-gradient-to-b from-[#0b2730] via-[#071c24] to-[#0a232b] brisa-ring-glow'
            }`}
          >
            <HoldButton
              repeat={settings.repeatOnHold}
              onTrigger={() => sendKey(19)}
              aria-label="Cima"
              className={`absolute top-2 left-1/2 -translate-x-1/2 h-16 w-24 rounded-t-full flex items-start justify-center pt-4 cursor-pointer transition ${
                oled ? 'text-[#5b7e76]' : 'text-[#f3fbf9] hover:text-[#65f2c6]'
              } ${flashKey === 19 ? 'scale-95 text-[#65f2c6]' : ''}`}
            >
              <ChevronUp className="w-7 h-7 fill-current" />
            </HoldButton>

            <HoldButton
              repeat={settings.repeatOnHold}
              onTrigger={() => sendKey(20)}
              aria-label="Baixo"
              className={`absolute bottom-2 left-1/2 -translate-x-1/2 h-16 w-24 rounded-b-full flex items-end justify-center pb-4 cursor-pointer transition ${
                oled ? 'text-[#5b7e76]' : 'text-[#f3fbf9] hover:text-[#65f2c6]'
              } ${flashKey === 20 ? 'scale-95 text-[#65f2c6]' : ''}`}
            >
              <ChevronDown className="w-7 h-7 fill-current" />
            </HoldButton>

            <HoldButton
              repeat={settings.repeatOnHold}
              onTrigger={() => sendKey(21)}
              aria-label="Esquerda"
              className={`absolute left-2 top-1/2 -translate-y-1/2 h-24 w-16 rounded-l-full flex items-center justify-start pl-4 cursor-pointer transition ${
                oled ? 'text-[#5b7e76]' : 'text-[#f3fbf9] hover:text-[#65f2c6]'
              } ${flashKey === 21 ? 'scale-95 text-[#65f2c6]' : ''}`}
            >
              <ChevronLeft className="w-7 h-7 fill-current" />
            </HoldButton>

            <HoldButton
              repeat={settings.repeatOnHold}
              onTrigger={() => sendKey(22)}
              aria-label="Direita"
              className={`absolute right-2 top-1/2 -translate-y-1/2 h-24 w-16 rounded-r-full flex items-center justify-end pr-4 cursor-pointer transition ${
                oled ? 'text-[#5b7e76]' : 'text-[#f3fbf9] hover:text-[#65f2c6]'
              } ${flashKey === 22 ? 'scale-95 text-[#65f2c6]' : ''}`}
            >
              <ChevronRight className="w-7 h-7 fill-current" />
            </HoldButton>

            <div
              className={`h-[112px] w-[112px] rounded-full flex items-center justify-center ${
                oled
                  ? 'bg-black border border-[#2a4a42]/40'
                  : 'bg-[#041318]/90 border border-[#74e0c6]/15 shadow-inner'
              }`}
            >
              <button
                type="button"
                onClick={() => sendKey(23)}
                aria-label="OK"
                className={`h-[88px] w-[88px] rounded-full text-[20px] font-extrabold tracking-wide active:scale-95 transition cursor-pointer ${
                  oled
                    ? 'brisa-oled-ok text-[#071613]'
                    : 'brisa-ok-glow text-[#052326]'
                } ${flashKey === 23 ? 'scale-95 brightness-110' : ''}`}
              >
                OK
              </button>
            </div>
          </div>
        )}

        {mode === 'toque' && (
          <div
            role="button"
            tabIndex={0}
            aria-label="Área de toque. Deslize para navegar ou toque para OK."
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
                const code = dx > 0 ? 22 : 21;
                sendKey(code);
                triggerGestureHint(dx > 0 ? '▶ Direita' : '◀ Esquerda');
              } else {
                const code = dy > 0 ? 20 : 19;
                sendKey(code);
                triggerGestureHint(dy > 0 ? '▼ Baixo' : '▲ Cima');
              }
            }}
            className={`w-full h-[248px] rounded-[36px] border brisa-touchpad-grid flex flex-col items-center justify-center gap-3 select-none touch-none cursor-pointer ${
              oled
                ? 'border-[#33665a]/50 bg-[#050807] brisa-oled-ring'
                : 'border-[#65f2c6]/60 bg-[#072129]/85 brisa-ring-glow'
            }`}
          >
            <Hand className={`w-12 h-12 ${oled ? 'text-[#5ea895]' : 'text-[#8bf5d4]'}`} strokeWidth={1.6} />
            <div className="text-center">
              <div className="text-[16px] font-semibold text-[#f3fbf9]">
                {gestureHint ?? 'Deslize para navegar'}
              </div>
              <div className="text-[14px] text-[#9eb9b5] mt-0.5">Toque para OK</div>
            </div>
          </div>
        )}

        {mode === 'teclado' && (
          <div className="w-full rounded-[28px] border border-[#74e0c6]/25 bg-[#092028]/92 p-5 shadow-xl">
            <h2 className="text-[18px] font-bold text-[#f3fbf9]">Escrever na TV</h2>
            <p className="text-[13px] text-[#9eb9b5] mt-1">
              Selecione um campo de busca na TV. Evite senhas.
            </p>

            <textarea
              value={draftText}
              onChange={(e) => setDraftText(e.target.value.slice(0, 500))}
              rows={3}
              maxLength={500}
              placeholder="Ex: Planeta Terra"
              className="mt-4 w-full resize-none rounded-2xl border border-[#65f2c6]/50 bg-[#04141a] px-4 py-3 text-[16px] text-[#f3fbf9] placeholder:text-[#6f8f8b] focus:border-[#65f2c6] focus:outline-none"
            />

            <div className="mt-2 flex items-center justify-between text-[13px]">
              <span className="text-[#9eb9b5]">{draftText.length} / 500</span>
              <button
                type="button"
                onClick={() => setDraftText('')}
                className="font-semibold text-[#65f2c6] hover:underline cursor-pointer"
              >
                Limpar texto
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => sendKey(EXTRA_KEY_CODES.BACKSPACE, 'Apagar')}
                className="rounded-2xl border border-[#74e0c6]/25 bg-[#0d2831] px-4 py-3 text-[14px] font-semibold text-[#f3fbf9] hover:border-[#65f2c6]/55 cursor-pointer"
              >
                Apagar na TV
              </button>
              <button
                type="button"
                disabled={!draftText.trim()}
                onClick={() => {
                  const text = draftText.trim();
                  if (isDemo) {
                    setStatus(`Simulação · texto pronto (${text.length} caracteres)`);
                  } else if (profile?.type === 'WIFI' && profile.pin) {
                    setStatus(`IME · enviado (${text.length} caracteres)`);
                  } else {
                    setStatus('Teclado requer Android TV Remote via Wi-Fi.');
                  }
                  setDraftText('');
                }}
                className="rounded-2xl bg-[#65f2c6] px-4 py-3 text-[14px] font-bold text-[#042126] disabled:opacity-40 cursor-pointer"
              >
                Enviar
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Media & Volume Controls */}
      {mode !== 'teclado' && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-3 gap-2.5">
            <HoldButton
              repeat={settings.repeatOnHold}
              onTrigger={() => sendKey(EXTRA_KEY_CODES.REWIND, 'Retroceder')}
              aria-label="Retroceder"
              className={`h-11 rounded-2xl flex items-center justify-center cursor-pointer ${
                oled
                  ? 'text-[#6c8a83] hover:text-[#a8cec5]'
                  : 'border border-[#74e0c6]/25 bg-[#0b232b] text-[#e7f7f4] hover:border-[#65f2c6]/55'
              }`}
            >
              <Rewind className="w-5 h-5" />
            </HoldButton>
            <button
              type="button"
              onClick={() =>
                sendKey(EXTRA_KEY_CODES.PLAY_PAUSE, playing ? 'Pausar' : 'Reproduzir')
              }
              aria-label="Reproduzir ou pausar"
              className={`h-11 rounded-2xl flex items-center justify-center cursor-pointer ${
                oled
                  ? 'text-[#87b8ac] hover:text-[#b4ded3]'
                  : 'border border-[#65f2c6]/45 bg-[#0e3038] text-[#65f2c6] hover:bg-[#133c45]'
              }`}
            >
              <Play className="w-5 h-5 fill-current" />
            </button>
            <HoldButton
              repeat={settings.repeatOnHold}
              onTrigger={() => sendKey(EXTRA_KEY_CODES.FAST_FORWARD, 'Avançar')}
              aria-label="Avançar"
              className={`h-11 rounded-2xl flex items-center justify-center cursor-pointer ${
                oled
                  ? 'text-[#6c8a83] hover:text-[#a8cec5]'
                  : 'border border-[#74e0c6]/25 bg-[#0b232b] text-[#e7f7f4] hover:border-[#65f2c6]/55'
              }`}
            >
              <FastForward className="w-5 h-5" />
            </HoldButton>
          </div>

          <div
            className={`grid grid-cols-[1fr_76px_1fr] rounded-full border overflow-hidden ${
              oled
                ? 'border-[#335e54]/45 bg-[#050807]'
                : 'border-[#65f2c6]/45 bg-[#092129]/95'
            }`}
          >
            <HoldButton
              repeat={settings.repeatOnHold}
              onTrigger={() => sendKey(25)}
              aria-label="Diminuir volume"
              className={`h-12 flex items-center justify-center cursor-pointer ${
                oled ? 'text-[#8aa8a1]' : 'text-[#f3fbf9] hover:bg-white/5'
              }`}
            >
              <Minus className="w-5 h-5" />
            </HoldButton>
            <button
              type="button"
              onClick={() => sendKey(EXTRA_KEY_CODES.MUTE, 'Mudo')}
              aria-label={muted ? 'Ativar som' : 'Mudo'}
              className={`h-12 border-x flex items-center justify-center cursor-pointer ${
                oled ? 'border-[#25403a]/50' : 'border-[#74e0c6]/25'
              } ${
                muted
                  ? oled
                    ? 'text-[#b5666e]'
                    : 'text-[#ff8e96] bg-[#361c22]/50'
                  : oled
                    ? 'text-[#8aa8a1]'
                    : 'text-[#e7f7f4] hover:bg-white/5'
              }`}
            >
              {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            </button>
            <HoldButton
              repeat={settings.repeatOnHold}
              onTrigger={() => sendKey(24)}
              aria-label="Aumentar volume"
              className={`h-12 flex items-center justify-center cursor-pointer ${
                oled ? 'text-[#8aa8a1]' : 'text-[#f3fbf9] hover:bg-white/5'
              }`}
            >
              <Plus className="w-5 h-5" />
            </HoldButton>
          </div>
        </div>
      )}

      {/* Bottom Navigation Bar */}
      <div className="grid grid-cols-3 gap-2.5 pt-1">
        <HoldButton
          repeat={settings.repeatOnHold}
          repeatIntervalMs={280}
          onTrigger={() => sendKey(4)}
          className={`h-13 rounded-2xl flex flex-col items-center justify-center cursor-pointer ${
            oled
              ? 'text-[#738f89] hover:text-[#b4ded3]'
              : 'border border-[#74e0c6]/22 bg-[#0b232b] text-[#f3fbf9] hover:border-[#65f2c6]/50'
          }`}
        >
          <Undo2 className="w-5 h-5" />
          <span className="text-[11px] font-medium mt-0.5">Voltar</span>
        </HoldButton>
        <button
          type="button"
          onClick={() => sendKey(3)}
          className={`h-13 rounded-2xl flex flex-col items-center justify-center cursor-pointer ${
            oled
              ? 'text-[#87b8ac] hover:text-[#b4ded3]'
              : 'border border-[#65f2c6]/50 bg-[#0d2d36] text-[#65f2c6] hover:bg-[#123943]'
          }`}
        >
          <Home className="w-5 h-5" />
          <span className="text-[11px] font-semibold mt-0.5">Início</span>
        </button>
        <button
          type="button"
          onClick={() => setShowMoreSheet(true)}
          className={`h-13 rounded-2xl flex flex-col items-center justify-center cursor-pointer ${
            oled
              ? 'text-[#738f89] hover:text-[#b4ded3]'
              : 'border border-[#74e0c6]/22 bg-[#0b232b] text-[#f3fbf9] hover:border-[#65f2c6]/50'
          }`}
        >
          <MoreHorizontal className="w-5 h-5" />
          <span className="text-[11px] font-medium mt-0.5">Mais</span>
        </button>
      </div>

      {/* Live IR Pulse Chart */}
      {lastIrPulse && profile?.type === 'IR' && (
        <IrPulseChart
          protocol={profile.protocol ?? 'NEC'}
          hexCode={lastIrPulse.hex}
          label={lastIrPulse.label}
        />
      )}

      {/* More Sheet */}
      {showMoreSheet && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 px-3 pb-3 backdrop-blur-sm">
          <div className="w-full max-w-[440px] rounded-3xl border border-[#74e0c6]/30 bg-[#081f27] p-5 shadow-2xl space-y-3 max-h-[85vh] overflow-y-auto brisa-scrollbar">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#f3fbf9]">Mais opções</h2>
              <button
                type="button"
                onClick={() => setShowMoreSheet(false)}
                aria-label="Fechar"
                className="p-1.5 rounded-full text-[#9eb9b5] hover:bg-white/5 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Mode Toggles */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onToggleOled}
                className={`rounded-2xl border px-3 py-3 text-left text-[13px] font-semibold cursor-pointer ${
                  oled
                    ? 'border-[#65f2c6] bg-[#10363f] text-[#65f2c6]'
                    : 'border-[#74e0c6]/22 bg-[#0c262f] text-[#e7f7f4]'
                }`}
              >
                <Moon className="w-4 h-4 mb-1" />
                {oled ? 'OLED Ativo' : 'Modo Sala Escura'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMoreSheet(false);
                  onToggleEasy();
                }}
                className="rounded-2xl border border-[#74e0c6]/22 bg-[#0c262f] px-3 py-3 text-left text-[13px] font-semibold text-[#e7f7f4] hover:border-[#65f2c6]/50 cursor-pointer"
              >
                <Volume2 className="w-4 h-4 mb-1 text-[#65f2c6]" />
                Modo Fácil
              </button>
            </div>

            {/* Sleep Timer */}
            <div className="rounded-2xl border border-[#74e0c6]/20 bg-[#06181f] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-[13px]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#65f2c6]">
                  <Timer className="w-4 h-4" />
                  Sleep Timer
                </span>
                {sleepSecondsLeft !== null && (
                  <button
                    type="button"
                    onClick={() => onSetSleepMinutes(null)}
                    className="text-[12px] font-medium text-[#ff9398] cursor-pointer"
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
                    className="rounded-xl border border-[#74e0c6]/25 bg-[#0d2831] py-2 text-[13px] font-semibold text-[#e7f7f4] hover:border-[#65f2c6]/60 cursor-pointer"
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
                setFavModal({ index: null });
              }}
              className="w-full rounded-2xl border border-[#74e0c6]/22 bg-[#0c262f] px-4 py-3 text-left text-[14px] font-semibold text-[#f3fbf9] cursor-pointer"
            >
              Adicionar aplicativo favorito
            </button>

            {!isDemo && profile && (
              <button
                type="button"
                onClick={() => {
                  setShowMoreSheet(false);
                  onShareProfile();
                }}
                className="w-full inline-flex items-center gap-2 rounded-2xl border border-[#74e0c6]/22 bg-[#0c262f] px-4 py-3 text-left text-[14px] font-semibold text-[#65f2c6] cursor-pointer"
              >
                <QrCode className="w-4 h-4" />
                Compartilhar perfil (QR Code / JSON)
              </button>
            )}

            {profile?.type === 'WIFI' && (
              <div className="rounded-2xl border border-[#74e0c6]/20 bg-[#06181f] p-3.5 space-y-2.5">
                <div className="text-[13px] font-semibold text-[#65f2c6]">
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
                  className="w-full rounded-xl border border-[#74e0c6]/25 bg-[#04141a] px-3 py-2 text-[14px] text-[#f3fbf9] focus:border-[#65f2c6] focus:outline-none"
                />
                {ipError && <p className="text-[12px] text-[#ff9398]">{ipError}</p>}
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
                    className="flex-1 rounded-xl border border-[#74e0c6]/25 bg-[#0d2831] px-3 py-2 text-[13px] font-medium text-[#e7f7f4] cursor-pointer"
                  >
                    Atualizar IP
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreSheet(false);
                      setShowPairingModal(true);
                    }}
                    className="flex-1 rounded-xl bg-[#65f2c6] px-3 py-2 text-[13px] font-bold text-[#042126] cursor-pointer"
                  >
                    Parear por código
                  </button>
                </div>
              </div>
            )}

            {profile?.type === 'BT' && (
              <div className="rounded-2xl border border-[#74e0c6]/20 bg-[#06181f] p-3.5 text-[12px] text-[#9eb9b5]">
                <div className="font-semibold text-[#65f2c6] mb-1">
                  Descritor HID Bluetooth
                </div>
                <div className="font-mono break-all text-[11px] text-[#cde5e1]">
                  {HID_REPORT_DESCRIPTOR_HEX}
                </div>
              </div>
            )}

            {profile?.type === 'IR' && (
              <button
                type="button"
                onClick={() => {
                  setShowMoreSheet(false);
                  onOpenIrBrands();
                }}
                className="w-full rounded-2xl border border-[#74e0c6]/22 bg-[#0c262f] px-4 py-3 text-left text-[14px] font-semibold text-[#f3fbf9] cursor-pointer"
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
                className="w-full rounded-2xl border border-[#ff7b82]/30 bg-[#321519]/70 px-4 py-3 text-left text-[14px] font-semibold text-[#ffafb3] cursor-pointer"
              >
                Apagar este perfil
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setShowMoreSheet(false);
                onGoHome();
              }}
              className="w-full rounded-2xl border border-[#74e0c6]/20 bg-[#0d2831] px-4 py-3 text-center text-[14px] font-semibold text-[#e7f7f4] cursor-pointer"
            >
              {profile?.type === 'IR' ? 'Trocar TV' : 'Desconectar e voltar'}
            </button>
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
