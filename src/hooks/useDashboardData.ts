import { useState, useEffect, useMemo, useCallback } from 'react';
import type { Kuenstler, Kunstwerke, Ausstellungen, Ausstellungsstuecke } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';

export function useDashboardData() {
  const [kuenstler, setKuenstler] = useState<Kuenstler[]>([]);
  const [kunstwerke, setKunstwerke] = useState<Kunstwerke[]>([]);
  const [ausstellungen, setAusstellungen] = useState<Ausstellungen[]>([]);
  const [ausstellungsstuecke, setAusstellungsstuecke] = useState<Ausstellungsstuecke[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchAll = useCallback(async () => {
    setError(null);
    try {
      const [kuenstlerData, kunstwerkeData, ausstellungenData, ausstellungsstueckeData] = await Promise.all([
        LivingAppsService.getKuenstler(),
        LivingAppsService.getKunstwerke(),
        LivingAppsService.getAusstellungen(),
        LivingAppsService.getAusstellungsstuecke(),
      ]);
      setKuenstler(kuenstlerData);
      setKunstwerke(kunstwerkeData);
      setAusstellungen(ausstellungenData);
      setAusstellungsstuecke(ausstellungsstueckeData);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Fehler beim Laden der Daten'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const kuenstlerMap = useMemo(() => {
    const m = new Map<string, Kuenstler>();
    kuenstler.forEach(r => m.set(r.record_id, r));
    return m;
  }, [kuenstler]);

  const kunstwerkeMap = useMemo(() => {
    const m = new Map<string, Kunstwerke>();
    kunstwerke.forEach(r => m.set(r.record_id, r));
    return m;
  }, [kunstwerke]);

  const ausstellungenMap = useMemo(() => {
    const m = new Map<string, Ausstellungen>();
    ausstellungen.forEach(r => m.set(r.record_id, r));
    return m;
  }, [ausstellungen]);

  return { kuenstler, setKuenstler, kunstwerke, setKunstwerke, ausstellungen, setAusstellungen, ausstellungsstuecke, setAusstellungsstuecke, loading, error, fetchAll, kuenstlerMap, kunstwerkeMap, ausstellungenMap };
}