import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, QrCode, Upload, X } from 'lucide-react';
import { parseImportedProfiles, type DeviceProfile } from '../lib/storage';

export function QrShareModal({
  title,
  payload,
  fileName,
  onImport,
  onClose,
}: {
  title: string;
  payload: string;
  fileName: string;
  onImport?: (profiles: DeviceProfile[]) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'export' | 'import'>('export');
  const [qrUrl, setQrUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(payload, {
      width: 240,
      margin: 2,
      color: {
        dark: '#121619',
        light: '#ffffff',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setQrUrl(url);
      })
      .catch(() => {
        if (active) setQrUrl('');
      });
    return () => {
      active = false;
    };
  }, [payload]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(payload);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be blocked in some contexts
    }
  };

  const handleDownload = () => {
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = () => {
    try {
      const imported = parseImportedProfiles(importText);
      if (imported.length === 0) {
        setImportError('Nenhum perfil válido encontrado neste JSON.');
        return;
      }
      onImport?.(imported);
      onClose();
    } catch {
      setImportError('JSON inválido. Cole o texto exportado pelo SemPilha.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-3xl border border-[#74e0c6]/30 bg-[#161b1f] p-5 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-[#ffffff]">{title}</h2>
            <p className="text-[12px] text-[#94a3b8] mt-0.5">
              Compartilhe perfis sem chaves ou senhas.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-1.5 rounded-full text-[#94a3b8] hover:bg-white/5 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {onImport && (
          <div className="grid grid-cols-2 rounded-full border border-[#74e0c6]/20 bg-[#121619] p-1">
            <button
              type="button"
              onClick={() => setTab('export')}
              className={`rounded-full py-1.5 text-[13px] font-semibold cursor-pointer ${
                tab === 'export'
                  ? 'bg-[#1b2e23] text-[#4ade80]'
                  : 'text-[#94a3b8]'
              }`}
            >
              Exportar / QR
            </button>
            <button
              type="button"
              onClick={() => setTab('import')}
              className={`rounded-full py-1.5 text-[13px] font-semibold cursor-pointer ${
                tab === 'import'
                  ? 'bg-[#1b2e23] text-[#4ade80]'
                  : 'text-[#94a3b8]'
              }`}
            >
              Importar JSON
            </button>
          </div>
        )}

        {tab === 'export' ? (
          <div className="space-y-3">
            <div className="flex justify-center">
              {qrUrl ? (
                <div className="rounded-2xl bg-[#ffffff] p-2.5 shadow-lg">
                  <img
                    src={qrUrl}
                    alt="QR Code do perfil SemPilha"
                    className="h-44 w-44"
                  />
                </div>
              ) : (
                <div className="h-48 w-48 rounded-2xl border border-[#74e0c6]/20 bg-[#121619] flex flex-col items-center justify-center gap-2 text-[#94a3b8] text-[12px] p-4 text-center">
                  <QrCode className="w-8 h-8 text-[#4ade80]/60" />
                  <span>Payload grande demais para QR único. Use copiar ou baixar JSON.</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#74e0c6]/25 bg-[#232a2f] px-3 py-2.5 text-[13px] font-semibold text-[#e7f7f4] cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4 text-[#4ade80]" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copiado' : 'Copiar JSON'}
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#4ade80] px-3 py-2.5 text-[13px] font-bold text-[#09130d] cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Baixar
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <textarea
              value={importText}
              onChange={(e) => {
                setImportText(e.target.value);
                setImportError('');
              }}
              rows={5}
              placeholder='Cole aqui o JSON exportado pelo SemPilha...'
              className="w-full rounded-2xl border border-[#74e0c6]/25 bg-[#121619] p-3 text-[12px] font-mono text-[#ffffff] placeholder:text-[#6f8f8b] placeholder:font-sans focus:border-[#4ade80] focus:outline-none"
            />
            {importError && <p className="text-[12px] text-[#ff9398]">{importError}</p>}
            <button
              type="button"
              onClick={handleImport}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#4ade80] px-4 py-2.5 text-[14px] font-bold text-[#09130d] cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              Importar perfis
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
