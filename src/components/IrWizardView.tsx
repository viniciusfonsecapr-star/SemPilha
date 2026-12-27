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
        <h1 className="text-[28px] font-bold tracking-tight text-[#f3fbf9]">
          Não sei a marca
        </h1>
        <p className="text-[14px] text-[#9eb9b5] mt-1">
          Vamos testar as famílias infravermelhas mais comuns.
        </p>
      </div>

      {/* Progress */}
      <div className="space-y-2">
        <div className="h-2 w-full rounded-full bg-[#102932] overflow-hidden">
          <div
            className="h-full rounded-full bg-[#65f2c6] transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[13px]">
          <span className="text-[#cde5e1]">
            Passo <strong className="text-[#f3fbf9]">{step + 1} de {IR_WIZARD_FAMILIES.length}</strong>
          </span>
          <span className="font-semibold text-[#65f2c6]">{family.label}</span>
        </div>
      </div>

      {/* Main Card */}
      <div className="rounded-3xl border border-[#65f2c6]/38 bg-[#092028]/92 p-5 space-y-4 shadow-xl">
        <p className="text-[13px] leading-relaxed text-[#9eb9b5]">{family.hint}</p>

        <IrPulseChart
          protocol={family.protocol}
          hexCode={volPlusHex}
          label="Volume +"
        />

        <div className="text-center text-[13px] font-medium text-[#65f2c6]">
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
          className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#65f2c6] px-4 py-3.5 text-[16px] font-bold text-[#052326] active:scale-[0.98] transition cursor-pointer"
        >
          <Volume2 className="w-5 h-5" />
          {isTested ? 'Sinal testado · Enviar novamente' : 'Testar Volume +'}
        </button>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={nextFamily}
            className="rounded-2xl border border-[#74e0c6]/30 bg-[#0c262f] px-3 py-3 text-[14px] font-semibold text-[#d8efeb] hover:border-[#65f2c6]/60 cursor-pointer"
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
            className="rounded-2xl bg-[#65f2c6] px-3 py-3 text-[14px] font-bold text-[#052326] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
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
            className="w-full rounded-xl border border-[#74e0c6]/22 bg-[#04141a] px-3.5 py-2.5 text-[14px] text-[#f3fbf9] placeholder:text-[#6f8f8b] focus:border-[#65f2c6] focus:outline-none"
          />
          <div className="flex items-center gap-2">
            {ROOM_OPTIONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRoom(r)}
                className={`flex-1 rounded-full py-1.5 text-[12px] font-semibold border transition cursor-pointer ${
                  room === r
                    ? 'border-[#65f2c6] bg-[#10363f] text-[#65f2c6]'
                    : 'border-[#74e0c6]/20 bg-[#071c23] text-[#9eb9b5]'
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
          className="w-full flex items-center justify-center gap-3 rounded-2xl border border-[#74e0c6]/25 bg-[#092028]/90 px-4 py-3.5 text-[#f3fbf9] hover:border-[#65f2c6]/60 cursor-pointer"
        >
          <QrCode className="w-6 h-6 text-[#65f2c6]" />
          <div className="text-left">
            <div className="text-[13px] font-semibold">Exportar ou compartilhar perfil</div>
            <div className="text-[12px] text-[#9eb9b5]">Gerar QR Code</div>
          </div>
        </button>
      )}

      <button
        type="button"
        onClick={onBack}
        className="w-full rounded-2xl border border-[#74e0c6]/20 bg-[#082028] px-4 py-3 text-[14px] font-medium text-[#d8efeb] cursor-pointer"
      >
        Voltar ao catálogo
      </button>
    </div>
  );
}
