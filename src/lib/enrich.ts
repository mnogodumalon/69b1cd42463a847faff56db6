import type { EnrichedAusstellungsstuecke, EnrichedKunstwerke } from '@/types/enriched';
import type { Ausstellungen, Ausstellungsstuecke, Kuenstler, Kunstwerke } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function resolveDisplay(url: unknown, map: Map<string, any>, ...fields: string[]): string {
  if (!url) return '';
  const id = extractRecordId(url);
  if (!id) return '';
  const r = map.get(id);
  if (!r) return '';
  return fields.map(f => String(r.fields[f] ?? '')).join(' ').trim();
}

interface KunstwerkeMaps {
  kuenstlerMap: Map<string, Kuenstler>;
}

export function enrichKunstwerke(
  kunstwerke: Kunstwerke[],
  maps: KunstwerkeMaps
): EnrichedKunstwerke[] {
  return kunstwerke.map(r => ({
    ...r,
    kuenstlerName: resolveDisplay(r.fields.kuenstler, maps.kuenstlerMap, 'vorname', 'nachname'),
  }));
}

interface AusstellungsstueckeMaps {
  ausstellungenMap: Map<string, Ausstellungen>;
  kunstwerkeMap: Map<string, Kunstwerke>;
}

export function enrichAusstellungsstuecke(
  ausstellungsstuecke: Ausstellungsstuecke[],
  maps: AusstellungsstueckeMaps
): EnrichedAusstellungsstuecke[] {
  return ausstellungsstuecke.map(r => ({
    ...r,
    ausstellungName: resolveDisplay(r.fields.ausstellung, maps.ausstellungenMap, 'ausstellungsname'),
    kunstwerkName: resolveDisplay(r.fields.kunstwerk, maps.kunstwerkeMap, 'titel'),
  }));
}
