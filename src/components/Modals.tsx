import { useState } from 'react';
import { X } from 'lucide-react';
import type { FavoriteApp } from '../lib/storage';
import { APP_SHORTCUTS, isValidFavoriteName, isValidLink, isValidPairingCode } from '../lib/wire';

export function FavoriteModal({
  initial,
  onSave,
  onClear,
  onClose,
}: {
  initial?: FavoriteApp;
  onSave: (fav: FavoriteApp) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [link, setLink] = useState(initial?.link ?? '');
  const [error, setError] = useState('');

  const submit = () => {
    const cleanName = name.trim();
    const cleanLink = link.trim();
    if (!isValidFavoriteName(cleanName)) {
      setError('Use de 1 a 24 caracteres no nome do aplicativo.');
      return;
    }
    if (!isValidLink(cleanLink)) {
      setError('Informe um link HTTPS válido (sem usuário ou senha).');
      return;
    }
    onSave({ name: cleanName, link: cleanLink });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-3xl border border-[#74e0c6]/30 bg-[#081f27] p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#f3fbf9]">Aplicativo favorito</h2>
            <p className="text-[13px] text-[#9eb9b5] mt-1">
              Use um link HTTPS que a TV reconheça.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-1.5 rounded-full text-[#9eb9b5] hover:bg-white/5 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <input
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError('');
            }}
            placeholder="Nome do aplicativo"
            maxLength={24}
            className="w-full rounded-xl border border-[#74e0c6]/25 bg-[#04141a] px-3.5 py-2.5 text-[15px] text-[#f3fbf9] placeholder:text-[#6f8f8b] focus:border-[#65f2c6] focus:outline-none"
          />
          <input
            type="url"
            value={link}
            onChange={(e) => {
              setLink(e.target.value);
              setError('');
            }}
            placeholder="https://www.exemplo.com"
            className="w-full rounded-xl border border-[#74e0c6]/25 bg-[#04141a] px-3.5 py-2.5 text-[15px] text-[#f3fbf9] placeholder:text-[#6f8f8b] focus:border-[#65f2c6] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => {
              setName('Disney+');
              setLink(APP_SHORTCUTS.DISNEY_PLUS);
              setError('');
            }}
            className="w-full rounded-xl border border-[#74e0c6]/25 bg-[#0e2d38] px-3.5 py-2 text-[13px] font-medium text-[#d4ece8] hover:border-[#65f2c6]/50 cursor-pointer"
          >
            Preencher Disney+
          </button>
          {error && <p className="text-[13px] text-[#ff9398]">{error}</p>}
        </div>

        <div className="mt-5 flex items-center gap-2">
          {initial && (
            <button
              type="button"
              onClick={onClear}
              className="rounded-xl border border-[#ff7b82]/30 bg-[#3a161b]/70 px-3.5 py-2.5 text-[14px] font-medium text-[#ffafb3] cursor-pointer"
            >
              Limpar
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-[#74e0c6]/20 bg-[#0d2831] px-3.5 py-2.5 text-[14px] font-medium text-[#d4ece8] cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={submit}
            className="flex-1 rounded-xl bg-[#65f2c6] px-3.5 py-2.5 text-[14px] font-bold text-[#052226] cursor-pointer"
          >
            Salvar
          </button>
        </div>
      </div>
    </div>
  );
}

export function PairingModal({
  deviceName,
  onConfirm,
  onClose,
}: {
  deviceName: string;
  onConfirm: (code: string) => void;
  onClose: () => void;
}) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  const handleConfirm = () => {
    const clean = code.trim().toUpperCase();
    if (!isValidPairingCode(clean)) {
      setError('Digite seis caracteres de 0 a 9 ou A a F.');
      return;
    }
    onConfirm(clean);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-3xl border border-[#74e0c6]/30 bg-[#081f27] p-5 shadow-2xl">
        <h2 className="text-lg font-bold text-[#f3fbf9]">Código exibido na TV</h2>
        <p className="text-[13px] text-[#9eb9b5] mt-1">
          Valide o código hexadecimal de 6 dígitos para {deviceName}. No navegador, o vínculo TLS é simulado localmente.
        </p>
        <input
          type="text"
          value={code}
          onChange={(e) => {
            setCode(e.target.value.toUpperCase());
            setError('');
          }}
          placeholder="6 caracteres · 0–9 e A–F"
          maxLength={6}
          autoComplete="off"
          className="mt-4 w-full rounded-xl border border-[#74e0c6]/25 bg-[#04141a] px-3.5 py-3 text-center text-xl font-mono tracking-[0.25em] text-[#65f2c6] placeholder:text-[#6f8f8b] placeholder:text-sm placeholder:tracking-normal focus:border-[#65f2c6] focus:outline-none"
        />
        {error && <p className="mt-2 text-[13px] text-[#ff9398]">{error}</p>}
        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-[#74e0c6]/20 bg-[#0d2831] px-4 py-2.5 text-[14px] font-medium text-[#d4ece8] cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="flex-1 rounded-xl bg-[#65f2c6] px-4 py-2.5 text-[14px] font-bold text-[#052226] cursor-pointer"
          >
            Confirmar
          </button>
        </div>
      </div>
    </div>
  );
}

export function ConfirmModal({
  title,
  message,
  confirmLabel,
  danger = false,
  onConfirm,
  onClose,
}: {
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-3xl border border-[#74e0c6]/30 bg-[#081f27] p-5 shadow-2xl">
        <h2 className="text-lg font-bold text-[#f3fbf9]">{title}</h2>
        <p className="text-[14px] leading-relaxed text-[#9eb9b5] mt-2">{message}</p>
        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-[#74e0c6]/20 bg-[#0d2831] px-4 py-2.5 text-[14px] font-medium text-[#d4ece8] cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`flex-1 rounded-xl px-4 py-2.5 text-[14px] font-bold cursor-pointer ${
              danger
                ? 'bg-[#e35d67] text-white'
                : 'bg-[#65f2c6] text-[#052226]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
