// Protocols: how long the Eating window lasts each day. The Fast is the rest of the 24 hours.
export const PROTOCOLS = [
  { id: 'omad', label: 'OMAD', eatingWindowMinutes: 60 },
  { id: '20:4', label: '20:4', eatingWindowMinutes: 240 },
  { id: '18:6', label: '18:6', eatingWindowMinutes: 360 },
  { id: '16:8', label: '16:8', eatingWindowMinutes: 480 },
  { id: 'custom', label: 'Personnalisé', eatingWindowMinutes: null },
] as const;

export type ProtocolId = (typeof PROTOCOLS)[number]['id'];
