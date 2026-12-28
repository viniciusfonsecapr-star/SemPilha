import { useState } from 'react';
import { QrCode, Volume2 } from 'lucide-react';
import { ROOM_OPTIONS, type RoomName } from '../lib/storage';
import {
  getIrCodeAt,
  IR_WIZARD_FAMILIES,
  irFrequency,
  irPulses,
  type DeviceCategory,
} from '../lib/wire';
import { IrPulseChart } from './IrPulseChart';

export function IrWizardView({
  category,
  onSaveProfile,
  onBack,
  onOpenShare,
}: {
  category: DeviceCategory;
  onSaveProfile: (entry: {
    name: string;
    room: RoomName;
    protocol: string;
    codes: string;
    source: string;
  }) => void;
  onBack: () => void;
  onOpenShare?: (draft: { name: string; room: RoomName; protocol: string; codes: string }) => void;
}) {
  const [step, setStep] = useState(0);
  const [testedStep, setTestedStep] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [room, setRoom] = useState<RoomName>('Sala');
  const [error, setError] = useState('');

  const family = IR_WIZARD_FAMILIES[step];
  const volPlusHex = getIrCodeAt(family.codes, family.testIndex) ?? '00000000';
  const freqKHz = irFrequency(family.protocol) / 1000;
  const pulseCount = irPulses(family.protocol, volPlusHex).length;
  const progress = ((step + 1) / IR_WIZARD_FAMILIES.length) * 100;
  const isTested = testedStep === step;

  const nextFamily = () => {
    setStep((s) => (s + 1) % IR_WIZARD_FAMILIES.length);
    setTestedStep(null);
    setError('');
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[28px] font-bold tracking-tight text-[#ffffff]">
          Não sei a marca
        </h1>
        <p className="text-[14px] text-[#94a3b8] mt-1">
          Vamos testar as famílias infravermelhas mais comuns.
        </p>
      </div>

      {/* Progress */}
      <div className="space-y-2">
        <div className="h-2 w-full rounded-full bg-[#232a2f] overflow-hidden">
          <div
            className="h-full rounded-full bg-[#4ade80] transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[13px]">
          <span className="text-[#cde5e1]">
            Passo <strong className="text-[#ffffff]">{step + 1} de {IR_WIZARD_FAMILIES.length}</strong>
          </span>
          <span className="font-semibold text-[#4ade80]">{family.label}</span>
        </div>
      </div>

      {/* Main Card */}
      <div className="rounded-3xl border border-[#4ade80]/38 bg-[#1d2327]/92 p-5 space-y-4 shadow-xl">
        <p className="text-[13px] leading-relaxed text-[#94a3b8]">{family.hint}</p>

        <IrPulseChart
          protocol={family.protocol}
          hexCode={volPlusHex}
          label="Volume +"
        />

        <div className="text-center text-[13px] font-medium text-[#4ade80]">
          {freqKHz} kHz · {family.protocol} · {pulseCount} pulsos
        </div>

        <button
          type="button"
          onClick={() => {
            setTestedStep(step);
            if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
              navigator.vibrate(18);
            }
          }}
          className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#4ade80] px-4 py-3.5 text-[16px] font-bold text-[#09130d] active:scale-[0.98] transition cursor-pointer"
        >
          <Volume2 className="w-5 h-5" />
          {isTested ? 'Sinal testado · Enviar novamente' : 'Testar Volume +'}
        </button>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={nextFamily}
            className="rounded-2xl border border-[#74e0c6]/30 bg-[#232a2f] px-3 py-3 text-[14px] font-semibold text-[#d8efeb] hover:border-[#4ade80]/60 cursor-pointer"
          >
            Próxima família
          </button>
          <button
            type="button"
            disabled={!isTested}
            onClick={() => {
              const cleanName =
                name.trim() || `${category === 'PROJECTOR' ? 'Projetor' : 'TV'} ${family.label.split('·')[0].trim()}`;
              onSaveProfile({
                name: cleanName,
                room,
                protocol: family.protocol,
                codes: family.codes,
                source: `wizard:${family.id}`,
              });
            }}
            className="rounded-2xl bg-[#4ade80] px-3 py-3 text-[14px] font-bold text-[#09130d] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            Funcionou · Salvar
          </button>
        </div>

        <div className="pt-3 border-t border-[#74e0c6]/15 space-y-3">
          <input
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError('');
            }}
            placeholder={`Nome opcional (ex: ${category === 'PROJECTOR' ? 'Projetor da sala' : 'TV da sala'})`}
            className="w-full rounded-xl border border-[#74e0c6]/22 bg-[#121619] px-3.5 py-2.5 text-[14px] text-[#ffffff] placeholder:text-[#6f8f8b] focus:border-[#4ade80] focus:outline-none"
          />
          <div className="flex items-center gap-2">
            {ROOM_OPTIONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRoom(r)}
                className={`flex-1 rounded-full py-1.5 text-[12px] font-semibold border transition cursor-pointer ${
                  room === r
                    ? 'border-[#4ade80] bg-[#1b2e23] text-[#4ade80]'
                    : 'border-[#74e0c6]/20 bg-[#121619] text-[#94a3b8]'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
          {error && <p className="text-[12px] text-[#ff9398]">{error}</p>}
        </div>
      </div>

      {/* Share / QR hint card */}
      {onOpenShare && (
        <button
          type="button"
          onClick={() =>
            onOpenShare({
              name: name.trim() || family.label.split('·')[0].trim(),
              room,
              protocol: family.protocol,
              codes: family.codes,
            })
          }
          className="w-full flex items-center justify-center gap-3 rounded-2xl border border-[#74e0c6]/25 bg-[#1d2327]/90 px-4 py-3.5 text-[#ffffff] hover:border-[#4ade80]/60 cursor-pointer"
        >
          <QrCode className="w-6 h-6 text-[#4ade80]" />
          <div className="text-left">
            <div className="text-[13px] font-semibold">Exportar ou compartilhar perfil</div>
            <div className="text-[12px] text-[#94a3b8]">Gerar QR Code</div>
          </div>
        </button>
      )}

      <button
        type="button"
        onClick={onBack}
        className="w-full rounded-2xl border border-[#74e0c6]/20 bg-[#1d2327] px-4 py-3 text-[14px] font-medium text-[#d8efeb] cursor-pointer"
      >
        Voltar ao catálogo
      </button>
    </div>
  );
}
