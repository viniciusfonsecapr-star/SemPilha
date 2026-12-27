export type ConnectionType = 'WIFI' | 'BT' | 'IR' | 'DEMO';
export type DeviceCategory = 'TV' | 'PROJECTOR';

export const CONNECTION_LABELS: Record<Exclude<ConnectionType, 'DEMO'>, string> = {
  WIFI: 'Android TV / Google TV',
  BT: 'Bluetooth HID',
  IR: 'Infravermelho NEC',
};

export const KEY_CODES = [19, 21, 23, 22, 20, 4, 3, 25, 24] as const;
export const KEY_LABELS = ['▲', '◀', 'OK', '▶', '▼', 'Voltar', 'Início', 'Vol −', 'Vol +'] as const;
export const KEY_NAMES = ['Cima', 'Esquerda', 'OK', 'Direita', 'Baixo', 'Voltar', 'Início', 'Vol −', 'Vol +'] as const;

export const EXTRA_KEY_CODES = {
  POWER: 26,
  MUTE: 164,
  PLAY_PAUSE: 85,
  REWIND: 89,
  FAST_FORWARD: 90,
  BACKSPACE: 67,
  HDMI_1: 243,
  HDMI_2: 244,
  HDMI_3: 245,
} as const;

export const HDMI_INPUTS = [
  { id: 'HDMI 1', code: EXTRA_KEY_CODES.HDMI_1 },
  { id: 'HDMI 2', code: EXTRA_KEY_CODES.HDMI_2 },
  { id: 'HDMI 3', code: EXTRA_KEY_CODES.HDMI_3 },
] as const;

export const APP_SHORTCUTS = {
  NETFLIX: 'netflix://',
  PRIME: 'https://app.primevideo.com',
  YOUTUBE: 'https://www.youtube.com',
  DISNEY_PLUS: 'https://www.disneyplus.com',
  MAX: 'https://play.max.com',
} as const;

export const NEC_PRESETS = [
  {
    label: 'Preencher TCL · família 57E3',
    protocol: 'NECext',
    codes: '57E39867 57E37887 57E354AB 57E3B44B 57E3CC33 57E36699 57E3C03F 57E308F7 57E3F00F',
  },
  {
    label: 'Preencher LG · família 20DF',
    protocol: 'NEC',
    codes: '20DF02FD 20DFE01F 20DF22DD 20DF609F 20DF827D 20DF14EB 20DFC23D 20DFC03F 20DF40BF',
  },
] as const;

export const IR_WIZARD_FAMILIES = [
  {
    id: 'lg-20df',
    label: 'LG · Família NEC 20DF',
    hint: 'Comum em TVs LG, WebOS antigas e modelos compatíveis.',
    protocol: 'NEC',
    codes: '20DF02FD 20DFE01F 20DF22DD 20DF609F 20DF827D 20DF14EB 20DFC23D 20DFC03F 20DF40BF',
    testIndex: 8,
  },
  {
    id: 'tcl-57e3',
    label: 'TCL · Família NEC 57E3',
    hint: 'Presente em várias TVs TCL, Semp e Android TVs rebatizadas.',
    protocol: 'NECext',
    codes: '57E39867 57E37887 57E354AB 57E3B44B 57E3CC33 57E36699 57E3C03F 57E308F7 57E3F00F',
    testIndex: 8,
  },
  {
    id: 'samsung-32',
    label: 'Samsung · Família Samsung32',
    hint: 'Padrão clássico 38 kHz das TVs Samsung LED e Smart TV.',
    protocol: 'Samsung32',
    codes: 'E0E006F9 E0E0A659 E0E016E9 E0E046B9 E0E08679 E0E01AE5 E0E09E61 E0E0D02F E0E0E01F',
    testIndex: 8,
  },
  {
    id: 'fire-40be',
    label: 'Amazon / Bolva · NECext 40BE',
    hint: 'Usada em TVs Fire TV, AmazonBasics e várias telas genéricas.',
    protocol: 'NECext',
    codes: '40BE12ED 40BE728D 40BE52AD 40BE926D 40BEB24D 40BEB04F 40BEF906 40BE9867 40BE30CF',
    testIndex: 8,
  },
  {
    id: 'sony-sirc',
    label: 'Sony · Família SIRC (40 kHz)',
    hint: 'Frequência de 40 kHz usada em TVs Sony Bravia e projetores Sony.',
    protocol: 'SIRC',
    codes: '000002F0 000002D0 00000A70 00000CD0 00000AF0 000062E9 00000070 00000C90 00000490',
    testIndex: 8,
  },
  {
    id: 'rca-generic',
    label: 'RCA / Genérica · Família RCA',
    hint: 'Alternativa comum em aparelhos econômicos e TVs RCA/Essentiel B.',
    protocol: 'RCA',
    codes: '00F590A6 00F560A9 00FF400B 00F570A8 00F580A7 - - 00F2E0D1 00F2F0D0',
    testIndex: 8,
  },
] as const;

export const HID_REPORT_DESCRIPTOR_HEX =
  '05010906a10185010507150026650019002965750895018100c0050c0901a1018502150026ff0319002aff03751095018100c0';

export function isPrivateIPv4(ip: string): boolean {
  const parts = ip.trim().split('.');
  if (parts.length !== 4) return false;
  for (const part of parts) {
    if (!/^(0|[1-9][0-9]{0,2})$/.test(part) || Number(part) > 255) return false;
  }
  const a = Number(parts[0]);
  const b = Number(parts[1]);
  return a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
}

export function isValidIR(value: string): boolean {
  const trimmed = value.trim();
  return (
    /^([a-fA-F0-9]{8}|-)( +([a-fA-F0-9]{8}|-)){8}$/.test(trimmed) &&
    /[a-fA-F0-9]/.test(trimmed)
  );
}

export function isValidPairingCode(code: string): boolean {
  return /^[a-fA-F0-9]{6}$/.test(code.trim());
}

export function isValidLink(link: string): boolean {
  try {
    const trimmed = link.trim();
    if (trimmed.length > 1024) return false;
    const url = new URL(trimmed);
    return (
      url.protocol.toLowerCase() === 'https:' &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

export function isValidFavoriteName(name: string): boolean {
  const trimmed = name.trim();
  return trimmed.length >= 1 && trimmed.length <= 24 && !trimmed.includes('\n');
}

export function irFrequency(protocol: string): number {
  return protocol.startsWith('SIRC') ? 40000 : 38000;
}

export function necPulses(code: bigint): number[] {
  const p: number[] = new Array(67);
  p[0] = 9000;
  p[1] = 4500;
  for (let i = 0; i < 32; i++) {
    p[2 + i * 2] = 560;
    const bit = (code >> BigInt(31 - i)) & 1n;
    p[3 + i * 2] = bit === 0n ? 560 : 1690;
  }
  p[66] = 560;
  return p;
}

export function irPulses(protocol: string, hexCode: string): number[] {
  const code = BigInt(`0x${hexCode}`);
  if (protocol.startsWith('SIRC')) {
    const bits = protocol === 'SIRC' ? 12 : Number.parseInt(protocol.slice(4), 10) || 12;
    const p: number[] = [];
    for (let frame = 0; frame < 3; frame++) {
      p.push(2400, 600);
      let duration = 3000;
      for (let i = bits - 1; i >= 0; i--) {
        const bit = (code >> BigInt(i)) & 1n;
        const mark = bit === 0n ? 600 : 1200;
        p.push(mark);
        duration += mark;
        if (i > 0) {
          p.push(600);
          duration += 600;
        }
      }
      if (frame < 2) {
        p.push(Math.max(600, 45000 - duration));
      }
    }
    return p;
  }

  if (protocol === 'RCA') {
    const p: number[] = new Array(51);
    p[0] = 4000;
    p[1] = 4000;
    for (let i = 0; i < 24; i++) {
      p[2 + i * 2] = 500;
      const bit = (code >> BigInt(23 - i)) & 1n;
      p[3 + i * 2] = bit === 0n ? 1000 : 2000;
    }
    p[50] = 500;
    return p;
  }

  const p = necPulses(code);
  if (protocol === 'Samsung32') {
    p[0] = 4500;
  }
  return p;
}

export function hidUsageForKey(keyCode: number): { reportId: number; usage: number; label: string } {
  switch (keyCode) {
    case 19:
      return { reportId: 1, usage: 82, label: 'Keyboard Up Arrow (0x52)' };
    case 20:
      return { reportId: 1, usage: 81, label: 'Keyboard Down Arrow (0x51)' };
    case 21:
      return { reportId: 1, usage: 80, label: 'Keyboard Left Arrow (0x50)' };
    case 22:
      return { reportId: 1, usage: 79, label: 'Keyboard Right Arrow (0x4F)' };
    case 23:
      return { reportId: 1, usage: 40, label: 'Keyboard Return / Enter (0x28)' };
    case 4:
      return { reportId: 1, usage: 41, label: 'Keyboard Escape (0x29)' };
    case 3:
      return { reportId: 2, usage: 547, label: 'Consumer AC Home (0x0223)' };
    case 24:
      return { reportId: 2, usage: 233, label: 'Consumer Volume Increment (0x00E9)' };
    case 25:
      return { reportId: 2, usage: 234, label: 'Consumer Volume Decrement (0x00EA)' };
    default:
      return { reportId: 1, usage: 0, label: `Key ${keyCode}` };
  }
}

export function getIrCodeAt(data: string, index: number): string | null {
  const tokens = data.trim().split(/ +/);
  const code = tokens[index];
  if (!code || code === '-') return null;
  return code.toUpperCase();
}

export function totalPulseDurationMs(pulses: number[]): number {
  const totalUs = pulses.reduce((sum, v) => sum + v, 0);
  return Math.round(totalUs / 100) / 10;
}
