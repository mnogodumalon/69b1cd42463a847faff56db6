import type { Ausstellungsstuecke, Kunstwerke } from './app';

export type EnrichedKunstwerke = Kunstwerke & {
  kuenstlerName: string;
};

export type EnrichedAusstellungsstuecke = Ausstellungsstuecke & {
  ausstellungName: string;
  kunstwerkName: string;
};
