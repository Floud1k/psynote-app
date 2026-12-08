/** Shapes of the legacy on-device data (permissive: real data is messy). */

export type LegacyId = string | number;

export interface LegacyClient {
  id: LegacyId;
  name?: string;
  contact?: string;
  mode?: string;
  req?: string;
  past?: { count?: number; received?: number | string; debt?: number | string; last?: string[] };
  arch?: { date?: string; why?: string; sum?: string } | null;
  notes?: { id?: string; date?: string; d?: string; t?: string }[];
  goals?: { id: string; t?: string }[];
  scales?: { id?: string; type?: string; date?: string; score?: number; i9?: number }[];
  pkgs?: { id: string; n?: number; price?: number | string; date?: string }[];
}

export interface LegacySession {
  id: LegacyId;
  sid?: LegacyId;
  cid?: LegacyId;
  date?: string;
  day?: number;
  t?: string;
  dur?: number | string;
  price?: number | string;
  pay?: string;
  svc?: string | null;
  mode?: string;
  paid?: boolean;
  rep?: boolean;
  cx?: boolean;
  ns?: boolean;
  pkg?: string;
  nopkg?: boolean;
  note?: { did?: string; obs?: string; hw?: string; plan?: string };
  tech?: { id: string; title?: string; r?: number }[];
  gm?: Record<string, number>;
  load?: number;
}

export interface LegacyPsyData {
  clients?: LegacyClient[];
  sessions?: LegacySession[];
  nid?: number;
  exp?: Record<string, { name?: string; amount?: number | string }[]>;
  rate?: string | number;
  base?: string;
  slots?: string[];
  services?: { name: string; price?: number | string }[];
  dnotes?: { id?: string; date?: string; t?: string }[];
  hmode?: string;
  hexp?: { id?: string; date?: string; amount?: number | string; cat?: string; note?: string }[];
  hbudget?: number | string;
  sup?: { id?: string; type?: string; date?: string; h?: number | string; cost?: number | string; t?: string }[];
  supTopics?: { id?: string; cid?: LegacyId; date?: string; t?: string }[];
  crisisOwn?: string;
  work?: { days?: number[]; dur?: number | string; vac?: { id?: string; from?: string; to?: string }[] };
  diary?: { id?: string; date?: string; ts?: number; t?: string; tag?: string; mood?: number }[];
}

export interface LegacyTechniqueFields {
  title?: string;
  modality?: string;
  formats?: string[];
  duration?: number | string;
  goal?: string;
  materials?: string[];
  steps?: string[];
  reflection?: string[];
  limits?: string[];
  keywords?: string;
}

export interface LegacyPodrukoy {
  favorites?: string[];
  notes?: Record<string, { id?: string; date?: string; text?: string }[]>;
  custom?: (LegacyTechniqueFields & { id: string; created?: string; updated?: string })[];
  overrides?: Record<string, LegacyTechniqueFields>;
  recent?: string[];
  settings?: { theme?: string; font?: string };
}

export interface LegacyBackupPayload {
  data: LegacyPsyData;
  theme?: string | null;
  /** podrukoy.v1 as a JSON string (or already parsed). */
  ter?: string | LegacyPodrukoy | null;
  savedAt?: string | null;
}
