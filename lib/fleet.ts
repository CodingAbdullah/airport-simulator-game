import type { Stand } from './types'

export type PlaneType = { len: number; span: number; body: number; sweep: number; engines: number[]; eng: number; prop?: boolean; high?: boolean; hump?: boolean }
/** Real dimensions in metres. `engines` are positions along the half-span, 0 = fuselage, 1 = wingtip. */
export const TYPES: Record<string, PlaneType> = {
  A220: { len: 38.7, span: 35.1, body: 3.7, sweep: 0.42, engines: [0.32], eng: 2.6 },
  A320: { len: 37.6, span: 35.8, body: 4, sweep: 0.42, engines: [0.32], eng: 2.4 },
  A321: { len: 44.5, span: 35.8, body: 4, sweep: 0.42, engines: [0.32], eng: 2.6 },
  B737: { len: 39.5, span: 35.9, body: 3.8, sweep: 0.42, engines: [0.28], eng: 2.5 },
  B757: { len: 47.3, span: 38, body: 3.8, sweep: 0.42, engines: [0.34], eng: 2.8 },
  B767: { len: 54.9, span: 47.6, body: 5, sweep: 0.52, engines: [0.33], eng: 3.2 },
  A330: { len: 63.7, span: 60.3, body: 5.6, sweep: 0.5, engines: [0.31], eng: 3.4 },
  A350: { len: 66.8, span: 64.8, body: 6, sweep: 0.55, engines: [0.32], eng: 3.9 },
  B787: { len: 62.8, span: 60.1, body: 5.8, sweep: 0.55, engines: [0.33], eng: 3.7 },
  B777: { len: 73.9, span: 64.8, body: 6.2, sweep: 0.55, engines: [0.3], eng: 4.3 },
  B747: { len: 76.3, span: 68.4, body: 6.5, sweep: 0.66, engines: [0.34, 0.61], eng: 3.2, hump: true },
  A380: { len: 72.7, span: 79.8, body: 7.1, sweep: 0.58, engines: [0.37, 0.65], eng: 3.7 },
  E175: { len: 31.7, span: 28.7, body: 3, sweep: 0.42, engines: [0.32], eng: 1.9 },
  E195: { len: 41.5, span: 35.1, body: 3, sweep: 0.42, engines: [0.32], eng: 2.5 },
  CRJ9: { len: 36.2, span: 24.9, body: 2.7, sweep: 0.44, engines: [-1], eng: 1.7 },
  Q400: { len: 32.8, span: 28.4, body: 2.7, sweep: 0.04, engines: [0.31], eng: 1.5, prop: true, high: true },
  C208: { len: 11.5, span: 15.9, body: 1.6, sweep: 0, engines: [0], eng: 1, prop: true, high: true },
  C130J: { len: 34.4, span: 40.4, body: 4.3, sweep: 0.02, engines: [0.24, 0.5], eng: 1.6, prop: true, high: true },
  C17: { len: 53, span: 51.7, body: 6.9, sweep: 0.42, engines: [0.32, 0.56], eng: 3.1, high: true },
}

/** Paint by zone. Airline names are drawn as plain lettering; optional artwork goes in public/logos/<code>.png. */
export type Livery = { name: string; label: string; body: string; rear?: string; tail: string; engine: string; ink: string; wing?: string }
export const LIVERY: Record<string, Livery> = {
  ACA: { name: 'Air Canada', label: 'AIR CANADA', body: '#f7f7f5', tail: '#17181a', engine: '#f1f1ef', ink: '#c8102e' },
  ROU: { name: 'Air Canada Rouge', label: 'rouge', body: '#f5f4f2', tail: '#8c1d2f', engine: '#8c1d2f', ink: '#8c1d2f' },
  JZA: { name: 'Air Canada Express', label: 'EXPRESS', body: '#f7f7f5', tail: '#17181a', engine: '#e9e9e7', ink: '#c8102e' },
  WJA: { name: 'WestJet', label: 'WESTJET', body: '#f7f8f8', tail: '#0b3b5c', engine: '#f1f3f3', ink: '#00798c' },
  POE: { name: 'Porter', label: 'porter', body: '#f6f6f3', tail: '#1b2b4b', engine: '#1b2b4b', ink: '#1b2b4b' },
  TSC: { name: 'Air Transat', label: 'air transat', body: '#f5f8fa', rear: '#8fd0ea', tail: '#1787c0', engine: '#e8f1f5', ink: '#0c5f91' },
  SWG: { name: 'Sunwing', label: 'sunwing', body: '#fbfaf6', rear: '#f7a51c', tail: '#ef7f1a', engine: '#f7a51c', ink: '#d9541e' },
  FLE: { name: 'Flair', label: 'flair', body: '#f7f7f5', tail: '#8ddc3a', engine: '#1c1c1c', ink: '#1c1c1c' },
  AAL: { name: 'American', label: 'American', body: '#d9dde1', tail: '#9e2a37', engine: '#cfd4d8', ink: '#1d4f86' },
  DAL: { name: 'Delta', label: 'DELTA', body: '#f7f7f7', tail: '#9b1a33', engine: '#1c2f5e', ink: '#1c2f5e' },
  UAL: { name: 'United', label: 'UNITED', body: '#f3f5f7', tail: '#1550a0', engine: '#1c4a94', ink: '#14376e' },
  UAE: { name: 'Emirates', label: 'Emirates', body: '#faf8f3', tail: '#b3282d', engine: '#f3f0e8', ink: '#b08d3c' },
  BAW: { name: 'British Airways', label: 'BRITISH AIRWAYS', body: '#f5f6f8', tail: '#a5283a', engine: '#1e3464', ink: '#1e3464' },
  DLH: { name: 'Lufthansa', label: 'Lufthansa', body: '#f7f7f7', tail: '#0c1c46', engine: '#eceef0', ink: '#0c1c46' },
  AFR: { name: 'Air France', label: 'AIRFRANCE', body: '#f8f8f8', tail: '#25408f', engine: '#eeeeee', ink: '#162a63' },
  KLM: { name: 'KLM', label: 'KLM', body: '#58b4e4', tail: '#f4f7f9', engine: '#58b4e4', ink: '#ffffff' },
  CPA: { name: 'Cathay Pacific', label: 'CATHAY PACIFIC', body: '#f6f7f6', tail: '#0d5c58', engine: '#ecefee', ink: '#0d5c58' },
  FDX: { name: 'FedEx', label: 'FedEx', body: '#f7f7f8', rear: '#4d2a86', tail: '#4d2a86', engine: '#f0f0f2', ink: '#4d2a86' },
  UPS: { name: 'UPS', label: 'UPS', body: '#f6f4ef', rear: '#5b3a1e', tail: '#5b3a1e', engine: '#f0ede6', ink: '#5b3a1e' },
  DHL: { name: 'DHL', label: 'DHL', body: '#f8c512', tail: '#f8c512', engine: '#f8c512', ink: '#cf1524' },
  CGN: { name: 'Air Canada Cargo', label: 'CARGO', body: '#f7f7f5', tail: '#17181a', engine: '#f1f1ef', ink: '#c8102e' },
  KAL: { name: 'Korean Air', label: 'KOREAN AIR', body: '#a9d3e4', tail: '#a9d3e4', engine: '#d5dde0', ink: '#153a7a' },
  THY: { name: 'Turkish Airlines', label: 'TURKISH', body: '#f6f6f6', tail: '#c0202b', engine: '#eceeee', ink: '#c0202b' },
  AIC: { name: 'Air India', label: 'AIR INDIA', body: '#f8f5ef', tail: '#9c1c2c', engine: '#8f2032', ink: '#9c1c2c' },
  QTR: { name: 'Qatar Airways', label: 'QATAR', body: '#dfe0e1', tail: '#6b1238', engine: '#d3d5d7', ink: '#6b1238' },
  ETD: { name: 'Etihad', label: 'ETIHAD', body: '#ece6da', tail: '#b58a3c', engine: '#e2dbcd', ink: '#8a6a2c' },
  ETH: { name: 'Ethiopian', label: 'Ethiopian', body: '#f7f7f4', tail: '#2f8a3d', engine: '#eeeeea', ink: '#a3231f' },
  MSR: { name: 'EgyptAir', label: 'EGYPTAIR', body: '#f6f6f4', tail: '#12306b', engine: '#12306b', ink: '#12306b' },
  SVA: { name: 'Saudia', label: 'SAUDIA', body: '#f2ede0', tail: '#0f5a3c', engine: '#e9e3d4', ink: '#0f5a3c' },
  EVA: { name: 'EVA Air', label: 'EVA AIR', body: '#f7f7f6', rear: '#0f6b46', tail: '#0f6b46', engine: '#eef0ee', ink: '#0f6b46' },
  PAL: { name: 'Philippine Airlines', label: 'Philippines', body: '#f7f7f7', tail: '#1d3f94', engine: '#eeeeef', ink: '#1d3f94' },
  CCA: { name: 'Air China', label: 'AIR CHINA', body: '#f4f4f4', tail: '#eceef0', engine: '#e6e8ea', ink: '#b01824' },
  LOT: { name: 'LOT Polish', label: 'LOT', body: '#f6f7f8', tail: '#13306b', engine: '#e9ebee', ink: '#13306b' },
  SAS: { name: 'SAS', label: 'SAS', body: '#e9eaea', tail: '#1b2a63', engine: '#dcdedf', ink: '#1b2a63' },
  TAP: { name: 'TAP Air Portugal', label: 'TAP', body: '#f7f7f5', tail: '#c7232b', engine: '#f0f0ee', ink: '#1f7a43' },
  EIN: { name: 'Aer Lingus', label: 'Aer Lingus', body: '#f6f8f7', tail: '#0b6b62', engine: '#0b6b62', ink: '#0b6b62' },
  ICE: { name: 'Icelandair', label: 'ICELANDAIR', body: '#f7f8f9', tail: '#e6c21a', engine: '#14295c', ink: '#14295c' },
  CMP: { name: 'Copa', label: 'Copa', body: '#f7f7f7', tail: '#1c4f91', engine: '#efefef', ink: '#1c4f91' },
  AVA: { name: 'Avianca', label: 'avianca', body: '#f8f7f7', rear: '#d3212b', tail: '#d3212b', engine: '#f0efef', ink: '#d3212b' },
  AMX: { name: 'Aeroméxico', label: 'AEROMEXICO', body: '#eef0f3', tail: '#14285a', engine: '#e2e5ea', ink: '#14285a' },
  BWA: { name: 'Caribbean Airlines', label: 'Caribbean', body: '#f8f8f7', tail: '#5b2a86', engine: '#efefee', ink: '#5b2a86' },
  ASA: { name: 'Alaska Airlines', label: 'Alaska', body: '#f6f8f9', tail: '#123b63', engine: '#e9edf0', ink: '#123b63' },
  ANT: { name: 'Air North', label: 'AIR NORTH', body: '#f7f5ee', tail: '#c9a227', engine: '#efece2', ink: '#23457a' },
  ASL: { name: 'Air Serbia', label: 'Air SERBIA', body: '#f5f6f8', tail: '#1a2f6b', engine: '#1a2f6b', ink: '#1a2f6b' },
  DWI: { name: 'Arajet', label: 'arajet', body: '#f7f7f9', tail: '#5a3bb0', engine: '#5a3bb0', ink: '#5a3bb0' },
  RZO: { name: 'Azores Airlines', label: 'Azores', body: '#f6f9fa', tail: '#1fa3a8', engine: '#e8eff0', ink: '#1b5f86' },
  BMA: { name: 'BermudAir', label: 'BermudAir', body: '#f8f7f5', tail: '#d9678f', engine: '#f0eeea', ink: '#1f6f8a' },
  BBC: { name: 'Biman Bangladesh', label: 'Biman', body: '#f7f8f6', tail: '#0f6b3f', engine: '#eceeea', ink: '#0f6b3f' },
  CES: { name: 'China Eastern', label: 'CHINA EASTERN', body: '#f7f7f8', tail: '#20386f', engine: '#eeeef0', ink: '#b3202c' },
  CSN: { name: 'China Southern', label: 'CHINA SOUTHERN', body: '#f5f8fa', tail: '#1a6ea8', engine: '#e8eef2', ink: '#1a6ea8' },
  CFG: { name: 'Condor', label: 'Condor', body: '#f3e4b0', tail: '#e0a820', engine: '#f3e4b0', ink: '#3a3a3a' },
  FIN: { name: 'Finnair', label: 'FINNAIR', body: '#f9fafb', tail: '#10226b', engine: '#f0f1f3', ink: '#10226b' },
  CHH: { name: 'Hainan Airlines', label: 'HAINAN', body: '#f7f5f0', tail: '#c0252c', engine: '#d9a62e', ink: '#b8232a' },
  IBE: { name: 'Iberia', label: 'IBERIA', body: '#f6f6f5', tail: '#c4242b', engine: '#e4e4e3', ink: '#c4242b' },
  ITY: { name: 'ITA Airways', label: 'ITA AIRWAYS', body: '#1f56a5', tail: '#1f56a5', engine: '#1f56a5', ink: '#ffffff' },
  PIA: { name: 'Pakistan International', label: 'PAKISTAN', body: '#f6f7f2', tail: '#0c5a38', engine: '#eaece4', ink: '#0c5a38' },
  RAM: { name: 'Royal Air Maroc', label: 'royal air maroc', body: '#f7f7f5', tail: '#b3202c', engine: '#eeeeea', ink: '#b3202c' },
  RJA: { name: 'Royal Jordanian', label: 'ROYAL JORDANIAN', body: '#eceae6', tail: '#3a3a40', engine: '#3a3a40', ink: '#8d6b3c' },
  SCX: { name: 'Sun Country', label: 'sun country', body: '#f7f7f6', tail: '#1b3f7c', engine: '#ee7f22', ink: '#1b3f7c' },
  SWR: { name: 'Swiss', label: 'SWISS', body: '#f8f8f8', tail: '#c8202c', engine: '#f0f0f0', ink: '#c8202c' },
  VIR: { name: 'Virgin Atlantic', label: 'virgin atlantic', body: '#f0f0f2', tail: '#b3202f', engine: '#b3202f', ink: '#5b2a6b' },
  CAL: { name: 'China Airlines Cargo', label: 'CHINA AIRLINES', body: '#f3f3f7', tail: '#8a93c4', engine: '#e6e7ee', ink: '#2b3a78' },
  CJT: { name: 'Cargojet', label: 'CARGOJET', body: '#f7f7f6', tail: '#1c1d1f', engine: '#e9e9e7', ink: '#b9252d' },
  CFC: { name: 'Canadian Forces', label: 'CANADA', body: '#8b949a', tail: '#838c92', engine: '#6f787e', ink: '#30383d', wing: '#7f888e' },
}

/** Share of arrivals by group, and how often each airline appears within its group. */
export const GROUPS: { share: number; air: Record<string, number> }[] = [
  { share: 45, air: { ACA: 14, JZA: 8, ROU: 5, WJA: 6, POE: 5, TSC: 4, FLE: 3, SWG: 3, ANT: 0.5 } },
  { share: 9, air: { AAL: 3, DAL: 3, UAL: 3, ASA: 1, SCX: 0.6 } },
  { share: 34, air: { BAW: 3, AFR: 3, DLH: 3, KLM: 3, THY: 3, CPA: 3, UAE: 3, QTR: 3, AIC: 2, KAL: 2, ETD: 2, ETH: 2, EVA: 2, SWR: 2, TAP: 2, LOT: 2, EIN: 2, ICE: 2, VIR: 2, FIN: 1.5, IBE: 1.5, ITY: 1.5, SAS: 1.5, MSR: 1.5, SVA: 1.5, PIA: 1.5, PAL: 1.5, CCA: 1.5, CES: 1.5, CSN: 1.5, CHH: 1.5, RAM: 1.5, RJA: 1.5, BBC: 1, CFG: 1.5, ASL: 1, RZO: 1, CMP: 1.5, AVA: 1.5, AMX: 1.5, BWA: 1.5, DWI: 1, BMA: 1 } },
  { share: 11, air: { FDX: 5, UPS: 2, DHL: 2, CGN: 2, CJT: 2, CAL: 1 } },
  { share: 1, air: { CFC: 1 } },
]
export function drawAirline(rnd: () => number) {
  const pick = <T,>(l: [T, number][]) => { let x = rnd() * l.reduce((a, [, w]) => a + w, 0); for (const [v, w] of l) if ((x -= w) < 0) return v; return l[0][0] }
  return pick(Object.entries(pick(GROUPS.map((g) => [g.air, g.share]))))
}

/** Airlines with aircraft based here: the Air Canada family and the cargo carriers. Everyone else has to land before it can depart. */
export const BASED = new Set(['ACA', 'ROU', 'JZA', 'CGN', 'FDX', 'UPS', 'DHL', 'CJT', 'CAL'])

/** Which airlines and types use each surveyed stand. */
export function standOptions(stand: Stand): [string, string][] {
  const n = stand.name, num = Number(n.match(/\d+/)?.[0] ?? 0)
  if (/^Gate [ABC] /.test(n)) {
    const wide: [string, string][] = [['TSC', 'A330'], ['BAW', 'B777'], ['AFR', 'B777'], ['KLM', 'B787'], ['CPA', 'B777'], ['KAL', 'B787'], ['QTR', 'A350'], ['ETD', 'B787'], ['SVA', 'B787'], ['PAL', 'B777'], ['SAS', 'A330'], ['BBC', 'B787'], ['CES', 'B777'], ['CSN', 'B787'], ['CFG', 'A330'], ['FIN', 'A330'], ['CHH', 'B787'], ['IBE', 'A330'], ['ITY', 'A330'], ['PIA', 'B777'], ['RAM', 'B787'], ['RJA', 'B787'], ['VIR', 'A330'], ['ASL', 'A330'], ['TSC', 'A330'], ['WJA', 'B737'], ['POE', 'E195']]
    const slim: [string, string][] = [['WJA', 'B737'], ['WJA', 'B737'], ['POE', 'E195'], ['POE', 'E195'], ['TSC', 'A321'], ['SWG', 'B737'], ['FLE', 'B737'], ['AAL', 'A321'], ['DAL', 'A220'], ['AAL', 'E175'], ['WJA', 'B737'], ['TSC', 'A321'], ['EIN', 'A321'], ['ICE', 'B737'], ['AMX', 'B737'], ['BWA', 'B737'], ['ASA', 'B737'], ['ANT', 'B737'], ['DWI', 'B737'], ['RZO', 'A321'], ['BMA', 'E175'], ['SCX', 'B737'], ['WJA', 'B737'], ['POE', 'E195'], ['FLE', 'B737'], ['SWG', 'B737']]
    return n.startsWith('Gate C') && num >= 27 && num <= 39 && num % 2 ? wide : slim
  }
  if (/^Gate \d/.test(n)) {
    if (num === 175) return [['UAE', 'A380']]
    if (num >= 169 && num <= 179) return [['ACA', 'B777'], ['ACA', 'B787'], ['DLH', 'A330'], ['ACA', 'A330'], ['THY', 'A330'], ['AIC', 'B777'], ['ETH', 'A350'], ['MSR', 'B787'], ['EVA', 'B777'], ['CCA', 'B787'], ['LOT', 'B787'], ['SWR', 'A330'], ['ACA', 'B787']]
    if (num >= 160 && num <= 181) return [['ACA', 'A321'], ['ACA', 'A220'], ['UAL', 'B737'], ['ACA', 'B787'], ['TAP', 'A321'], ['CMP', 'B737'], ['AVA', 'A320']]
    if (num >= 244 && num <= 274) return [['JZA', 'Q400'], ['JZA', 'CRJ9'], ['JZA', 'E175']]
    if (num >= 521) return [['TSC', 'A321'], ['SWG', 'B737'], ['ROU', 'B737']]
    if (num < 160) return [['ACA', 'A220'], ['ACA', 'A321'], ['ROU', 'B737'], ['ACA', 'A320'], ['JZA', 'E175'], ['JZA', 'Q400']]
  }
  if (/Cargo Ramp 60/.test(n)) return [['FDX', 'B767'], ['FDX', 'B757'], ['FDX', 'C208']]
  if (/Military/.test(n)) return [['CFC', 'C130J'], ['CFC', 'C17'], ['CFC', 'A330']]
  if (/Cargo/.test(n)) return [['CGN', 'B767'], ['UPS', 'B767'], ['DHL', 'B767'], ['DHL', 'B757'], ['UPS', 'B757'], ['CPA', 'B747'], ['KAL', 'B747'], ['DLH', 'B777'], ['QTR', 'B777'], ['UAE', 'B777'], ['EVA', 'B777'], ['CAL', 'B777'], ['CJT', 'B767'], ['CJT', 'B757']]
  return []
}
