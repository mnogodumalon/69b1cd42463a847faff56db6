import { useState, useMemo } from 'react';
import { useDashboardData } from '@/hooks/useDashboardData';
import { enrichKunstwerke, enrichAusstellungsstuecke } from '@/lib/enrich';
import type { EnrichedKunstwerke } from '@/types/enriched';
import type { Kuenstler, Kunstwerke, Ausstellungen, Ausstellungsstuecke } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { LivingAppsService, extractRecordId, createRecordUrl } from '@/services/livingAppsService';
import { formatDate, formatCurrency } from '@/lib/formatters';
import { Skeleton } from '@/components/ui/skeleton';
import { AlertCircle, Plus, Pencil, Trash2, Palette, Frame, MapPin, User, Euro, Calendar, Eye, ChevronRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { StatCard } from '@/components/StatCard';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { KuenstlerDialog } from '@/components/dialogs/KuenstlerDialog';
import { KunstwerkeDialog } from '@/components/dialogs/KunstwerkeDialog';
import { AusstellungenDialog } from '@/components/dialogs/AusstellungenDialog';
import { AusstellungsstueckeDialog } from '@/components/dialogs/AusstellungsstueckeDialog';
import { AI_PHOTO_SCAN } from '@/config/ai-features';

type ActiveTab = 'ausstellungen' | 'kunstwerke' | 'kuenstler';

function getVerfuegbarkeitsColor(key: string | undefined) {
  switch (key) {
    case 'verfuegbar': return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    case 'verkauft': return 'bg-red-100 text-red-800 border-red-200';
    case 'reserviert': return 'bg-amber-100 text-amber-800 border-amber-200';
    case 'nicht_zum_verkauf': return 'bg-slate-100 text-slate-700 border-slate-200';
    default: return 'bg-muted text-muted-foreground border-border';
  }
}

function getAusstellungsStatus(ausstellung: Ausstellungen): { label: string; color: string } {
  const now = new Date();
  const start = ausstellung.fields.startdatum ? new Date(ausstellung.fields.startdatum) : null;
  const end = ausstellung.fields.enddatum ? new Date(ausstellung.fields.enddatum) : null;
  if (!start) return { label: 'Kein Datum', color: 'bg-muted text-muted-foreground border-border' };
  if (now < start) return { label: 'Geplant', color: 'bg-blue-100 text-blue-800 border-blue-200' };
  if (!end || now <= end) return { label: 'Laufend', color: 'bg-emerald-100 text-emerald-800 border-emerald-200' };
  return { label: 'Beendet', color: 'bg-slate-100 text-slate-600 border-slate-200' };
}

export default function DashboardOverview() {
  const {
    kuenstler, kunstwerke, ausstellungen, ausstellungsstuecke,
    kuenstlerMap, kunstwerkeMap, ausstellungenMap,
    loading, error, fetchAll,
  } = useDashboardData();

  const enrichedKunstwerke = enrichKunstwerke(kunstwerke, { kuenstlerMap });
  const enrichedAusstellungsstuecke = enrichAusstellungsstuecke(ausstellungsstuecke, { ausstellungenMap, kunstwerkeMap });

  const [activeTab, setActiveTab] = useState<ActiveTab>('ausstellungen');
  const [selectedAusstellung, setSelectedAusstellung] = useState<string | null>(null);

  // Dialog states - ALL hooks before early returns
  const [kuenstlerDialogOpen, setKuenstlerDialogOpen] = useState(false);
  const [kunstwerkeDialogOpen, setKunstwerkeDialogOpen] = useState(false);
  const [ausstellungenDialogOpen, setAusstellungenDialogOpen] = useState(false);
  const [ausstellungsstueckeDialogOpen, setAusstellungsstueckeDialogOpen] = useState(false);

  const [editKuenstler, setEditKuenstler] = useState<Kuenstler | null>(null);
  const [editKunstwerk, setEditKunstwerk] = useState<Kunstwerke | null>(null);
  const [editAusstellung, setEditAusstellung] = useState<Ausstellungen | null>(null);
  const [editAusstellungsstueck, setEditAusstellungsstueck] = useState<Ausstellungsstuecke | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<{ type: string; id: string; label: string } | null>(null);
  const [kunstwerkDetailId, setKunstwerkDetailId] = useState<string | null>(null);

  const stueckeByAusstellung = useMemo(() => {
    const map = new Map<string, typeof enrichedAusstellungsstuecke>();
    enrichedAusstellungsstuecke.forEach(s => {
      const id = extractRecordId(s.fields.ausstellung);
      if (!id) return;
      if (!map.has(id)) map.set(id, []);
      map.get(id)!.push(s);
    });
    return map;
  }, [enrichedAusstellungsstuecke]);

  const kunstwerkeInAusstellung = useMemo(() => {
    if (!selectedAusstellung) return [];
    const stuecke = stueckeByAusstellung.get(selectedAusstellung) ?? [];
    return stuecke.map(s => {
      const kwId = extractRecordId(s.fields.kunstwerk);
      const kw = kwId ? kunstwerkeMap.get(kwId) : undefined;
      return { stueck: s, kunstwerk: kw ? enrichedKunstwerke.find(e => e.record_id === kw.record_id) : undefined };
    });
  }, [selectedAusstellung, stueckeByAusstellung, kunstwerkeMap, enrichedKunstwerke]);

  const totalWert = useMemo(() => {
    return kunstwerke.reduce((sum, kw) => sum + (kw.fields.preis ?? 0), 0);
  }, [kunstwerke]);

  const verfuegbarCount = useMemo(() => {
    return kunstwerke.filter(kw => kw.fields.verfuegbarkeit?.key === 'verfuegbar').length;
  }, [kunstwerke]);

  const laufendeAusstellungen = useMemo(() => {
    return ausstellungen.filter(a => {
      const now = new Date();
      const start = a.fields.startdatum ? new Date(a.fields.startdatum) : null;
      const end = a.fields.enddatum ? new Date(a.fields.enddatum) : null;
      return start && now >= start && (!end || now <= end);
    }).length;
  }, [ausstellungen]);

  const kunstwerkDetail = kunstwerkDetailId
    ? enrichedKunstwerke.find(k => k.record_id === kunstwerkDetailId)
    : null;

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      if (deleteTarget.type === 'kuenstler') await LivingAppsService.deleteKuenstlerEntry(deleteTarget.id);
      if (deleteTarget.type === 'kunstwerke') await LivingAppsService.deleteKunstwerkeEntry(deleteTarget.id);
      if (deleteTarget.type === 'ausstellungen') await LivingAppsService.deleteAusstellungenEntry(deleteTarget.id);
      if (deleteTarget.type === 'ausstellungsstuecke') await LivingAppsService.deleteAusstellungsstueckeEntry(deleteTarget.id);
      setDeleteTarget(null);
      fetchAll();
    } catch (e) {
      console.error(e);
    }
  };

  const currentAusstellung = selectedAusstellung
    ? ausstellungen.find(a => a.record_id === selectedAusstellung)
    : null;

  return (
    <div className="space-y-6">
      {/* KPI Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          title="Künstler"
          value={String(kuenstler.length)}
          description="Registriert"
          icon={<User size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Kunstwerke"
          value={String(kunstwerke.length)}
          description={`${verfuegbarCount} verfügbar`}
          icon={<Frame size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Ausstellungen"
          value={String(ausstellungen.length)}
          description={`${laufendeAusstellungen} laufend`}
          icon={<Palette size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Gesamtwert"
          value={formatCurrency(totalWert)}
          description="Alle Kunstwerke"
          icon={<Euro size={18} className="text-muted-foreground" />}
        />
      </div>

      {/* Tab Navigation */}
      <div className="flex items-center gap-1 border-b border-border">
        {([
          { id: 'ausstellungen', label: 'Ausstellungen', icon: Palette },
          { id: 'kunstwerke', label: 'Kunstwerke', icon: Frame },
          { id: 'kuenstler', label: 'Künstler', icon: User },
        ] as { id: ActiveTab; label: string; icon: typeof Palette }[]).map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as ActiveTab)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px ${
              activeTab === tab.id
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
            }`}
          >
            <tab.icon size={15} />
            {tab.label}
            <span className={`text-xs px-1.5 py-0.5 rounded-full ${
              activeTab === tab.id ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'
            }`}>
              {tab.id === 'ausstellungen' ? ausstellungen.length
                : tab.id === 'kunstwerke' ? kunstwerke.length
                : kuenstler.length}
            </span>
          </button>
        ))}
      </div>

      {/* AUSSTELLUNGEN TAB */}
      {activeTab === 'ausstellungen' && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          {/* Ausstellungen List */}
          <div className="lg:col-span-2 space-y-2">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-foreground">Ausstellungen</h2>
              <Button size="sm" onClick={() => { setEditAusstellung(null); setAusstellungenDialogOpen(true); }}>
                <Plus size={14} className="mr-1" /> Neu
              </Button>
            </div>
            {ausstellungen.length === 0 && (
              <div className="text-center py-12 text-muted-foreground text-sm">
                Noch keine Ausstellungen. Erstellen Sie die erste!
              </div>
            )}
            {ausstellungen.map(a => {
              const status = getAusstellungsStatus(a);
              const stueckeCount = (stueckeByAusstellung.get(a.record_id) ?? []).length;
              const isSelected = selectedAusstellung === a.record_id;
              return (
                <div
                  key={a.record_id}
                  onClick={() => setSelectedAusstellung(isSelected ? null : a.record_id)}
                  className={`group relative p-4 rounded-2xl border cursor-pointer transition-all ${
                    isSelected
                      ? 'border-primary bg-primary/5 shadow-sm'
                      : 'border-border bg-card hover:border-primary/40 hover:bg-accent/30'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${status.color}`}>
                          {status.label}
                        </span>
                      </div>
                      <h3 className="font-semibold text-sm text-foreground truncate">
                        {a.fields.ausstellungsname ?? '(kein Name)'}
                      </h3>
                      {a.fields.veranstaltungsort && (
                        <div className="flex items-center gap-1 mt-1 text-xs text-muted-foreground">
                          <MapPin size={11} />
                          <span className="truncate">{a.fields.veranstaltungsort}{a.fields.stadt ? `, ${a.fields.stadt}` : ''}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-1 mt-1 text-xs text-muted-foreground">
                        <Calendar size={11} />
                        <span>{formatDate(a.fields.startdatum)} – {formatDate(a.fields.enddatum)}</span>
                      </div>
                      <div className="mt-2 text-xs text-muted-foreground">
                        {stueckeCount} Kunstwerk{stueckeCount !== 1 ? 'e' : ''}
                      </div>
                    </div>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                      <button
                        onClick={e => { e.stopPropagation(); setEditAusstellung(a); setAusstellungenDialogOpen(true); }}
                        className="p-1.5 rounded-lg hover:bg-accent transition-colors text-muted-foreground hover:text-foreground"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        onClick={e => { e.stopPropagation(); setDeleteTarget({ type: 'ausstellungen', id: a.record_id, label: a.fields.ausstellungsname ?? 'Ausstellung' }); }}
                        className="p-1.5 rounded-lg hover:bg-destructive/10 transition-colors text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                  {isSelected && (
                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                      <ChevronRight size={16} className="text-primary" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Ausstellung Detail / Kunstwerke */}
          <div className="lg:col-span-3">
            {!selectedAusstellung ? (
              <div className="flex flex-col items-center justify-center h-64 rounded-2xl border border-dashed border-border text-center gap-3">
                <Palette size={32} className="text-muted-foreground/40" />
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Ausstellung wählen</p>
                  <p className="text-xs text-muted-foreground/70 mt-1">Klicken Sie auf eine Ausstellung, um die Kunstwerke zu sehen</p>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-semibold text-foreground">{currentAusstellung?.fields.ausstellungsname}</h2>
                    {currentAusstellung?.fields.veranstaltungsort && (
                      <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                        <MapPin size={11} /> {currentAusstellung.fields.veranstaltungsort}
                      </p>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditAusstellungsstueck(null);
                      setAusstellungsstueckeDialogOpen(true);
                    }}
                  >
                    <Plus size={14} className="mr-1" /> Kunstwerk zuweisen
                  </Button>
                </div>

                {kunstwerkeInAusstellung.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-48 rounded-2xl border border-dashed border-border text-center gap-2">
                    <Frame size={28} className="text-muted-foreground/40" />
                    <p className="text-sm text-muted-foreground">Noch keine Kunstwerke in dieser Ausstellung</p>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => { setEditAusstellungsstueck(null); setAusstellungsstueckeDialogOpen(true); }}
                    >
                      <Plus size={14} className="mr-1" /> Kunstwerk zuweisen
                    </Button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {kunstwerkeInAusstellung.map(({ stueck, kunstwerk }) => (
                      <div
                        key={stueck.record_id}
                        className="group p-3 rounded-xl border border-border bg-card hover:border-primary/30 hover:bg-accent/20 transition-all"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="font-medium text-sm text-foreground truncate">
                              {stueck.kunstwerkName || '(Kunstwerk)'}
                            </p>
                            {kunstwerk && (
                              <>
                                <p className="text-xs text-muted-foreground mt-0.5">{kunstwerk.kuenstlerName || '—'}</p>
                                <div className="flex items-center gap-2 mt-1.5">
                                  {kunstwerk.fields.verfuegbarkeit && (
                                    <span className={`text-xs px-1.5 py-0.5 rounded-full border ${getVerfuegbarkeitsColor(kunstwerk.fields.verfuegbarkeit.key)}`}>
                                      {kunstwerk.fields.verfuegbarkeit.label}
                                    </span>
                                  )}
                                  {kunstwerk.fields.preis != null && (
                                    <span className="text-xs font-semibold text-foreground">
                                      {formatCurrency(kunstwerk.fields.preis)}
                                    </span>
                                  )}
                                </div>
                                {stueck.fields.standort_in_ausstellung && (
                                  <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                                    <MapPin size={10} /> {stueck.fields.standort_in_ausstellung}
                                  </p>
                                )}
                              </>
                            )}
                          </div>
                          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                            <button
                              onClick={() => setKunstwerkDetailId(kunstwerk?.record_id ?? null)}
                              className="p-1.5 rounded-lg hover:bg-accent transition-colors text-muted-foreground hover:text-foreground"
                            >
                              <Eye size={12} />
                            </button>
                            <button
                              onClick={() => { setEditAusstellungsstueck(stueck); setAusstellungsstueckeDialogOpen(true); }}
                              className="p-1.5 rounded-lg hover:bg-accent transition-colors text-muted-foreground hover:text-foreground"
                            >
                              <Pencil size={12} />
                            </button>
                            <button
                              onClick={() => setDeleteTarget({ type: 'ausstellungsstuecke', id: stueck.record_id, label: stueck.kunstwerkName || 'Eintrag' })}
                              className="p-1.5 rounded-lg hover:bg-destructive/10 transition-colors text-muted-foreground hover:text-destructive"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* KUNSTWERKE TAB */}
      {activeTab === 'kunstwerke' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">Alle Kunstwerke</h2>
            <Button size="sm" onClick={() => { setEditKunstwerk(null); setKunstwerkeDialogOpen(true); }}>
              <Plus size={14} className="mr-1" /> Neues Kunstwerk
            </Button>
          </div>
          {kunstwerke.length === 0 && (
            <div className="text-center py-16 text-muted-foreground text-sm">
              Noch keine Kunstwerke erfasst. Erstellen Sie das erste!
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {enrichedKunstwerke.map(kw => (
              <div
                key={kw.record_id}
                className="group p-4 rounded-2xl border border-border bg-card hover:border-primary/30 hover:shadow-sm transition-all"
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-sm text-foreground truncate">{kw.fields.titel ?? '(kein Titel)'}</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">{kw.kuenstlerName || '—'}</p>
                  </div>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                    <button
                      onClick={() => setKunstwerkDetailId(kw.record_id)}
                      className="p-1.5 rounded-lg hover:bg-accent transition-colors text-muted-foreground hover:text-foreground"
                    >
                      <Eye size={13} />
                    </button>
                    <button
                      onClick={() => { setEditKunstwerk(kw); setKunstwerkeDialogOpen(true); }}
                      className="p-1.5 rounded-lg hover:bg-accent transition-colors text-muted-foreground hover:text-foreground"
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      onClick={() => setDeleteTarget({ type: 'kunstwerke', id: kw.record_id, label: kw.fields.titel ?? 'Kunstwerk' })}
                      className="p-1.5 rounded-lg hover:bg-destructive/10 transition-colors text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {kw.fields.verfuegbarkeit && (
                    <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${getVerfuegbarkeitsColor(kw.fields.verfuegbarkeit.key)}`}>
                      {kw.fields.verfuegbarkeit.label}
                    </span>
                  )}
                  {kw.fields.zustand && (
                    <span className="text-xs px-2 py-0.5 rounded-full border bg-muted text-muted-foreground border-border">
                      {kw.fields.zustand.label}
                    </span>
                  )}
                </div>

                <div className="mt-3 flex items-center justify-between">
                  {kw.fields.preis != null ? (
                    <span className="text-base font-bold text-foreground">{formatCurrency(kw.fields.preis)}</span>
                  ) : (
                    <span className="text-sm text-muted-foreground">Kein Preis</span>
                  )}
                  {kw.fields.erstellungsdatum && (
                    <span className="text-xs text-muted-foreground">{formatDate(kw.fields.erstellungsdatum)}</span>
                  )}
                </div>

                {(kw.fields.technik || kw.fields.hoehe || kw.fields.breite) && (
                  <div className="mt-2 pt-2 border-t border-border/50 text-xs text-muted-foreground space-y-0.5">
                    {kw.fields.technik && <p className="truncate">{kw.fields.technik}</p>}
                    {(kw.fields.hoehe || kw.fields.breite) && (
                      <p>{[kw.fields.hoehe && `${kw.fields.hoehe}h`, kw.fields.breite && `${kw.fields.breite}b`, kw.fields.tiefe && `${kw.fields.tiefe}t`].filter(Boolean).join(' × ')} cm</p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* KUENSTLER TAB */}
      {activeTab === 'kuenstler' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">Alle Künstler</h2>
            <Button size="sm" onClick={() => { setEditKuenstler(null); setKuenstlerDialogOpen(true); }}>
              <Plus size={14} className="mr-1" /> Neuer Künstler
            </Button>
          </div>
          {kuenstler.length === 0 && (
            <div className="text-center py-16 text-muted-foreground text-sm">
              Noch keine Künstler erfasst. Erstellen Sie den ersten!
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {kuenstler.map(k => {
              const werkeCount = kunstwerke.filter(kw => {
                const id = extractRecordId(kw.fields.kuenstler);
                return id === k.record_id;
              }).length;
              return (
                <div
                  key={k.record_id}
                  className="group p-4 rounded-2xl border border-border bg-card hover:border-primary/30 hover:shadow-sm transition-all"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0 font-semibold text-primary text-sm">
                          {(k.fields.vorname?.[0] ?? '') + (k.fields.nachname?.[0] ?? '') || '?'}
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-semibold text-sm text-foreground truncate">
                            {[k.fields.vorname, k.fields.nachname].filter(Boolean).join(' ') || '(kein Name)'}
                          </h3>
                          {k.fields.kuenstlername && (
                            <p className="text-xs text-muted-foreground truncate">&ldquo;{k.fields.kuenstlername}&rdquo;</p>
                          )}
                        </div>
                      </div>
                      <div className="mt-2 text-xs text-muted-foreground space-y-0.5">
                        {k.fields.email && <p className="truncate">{k.fields.email}</p>}
                        {k.fields.telefon && <p>{k.fields.telefon}</p>}
                        <p className="font-medium text-foreground/70">{werkeCount} Kunstwerk{werkeCount !== 1 ? 'e' : ''}</p>
                      </div>
                    </div>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                      <button
                        onClick={() => { setEditKuenstler(k); setKuenstlerDialogOpen(true); }}
                        className="p-1.5 rounded-lg hover:bg-accent transition-colors text-muted-foreground hover:text-foreground"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        onClick={() => setDeleteTarget({ type: 'kuenstler', id: k.record_id, label: [k.fields.vorname, k.fields.nachname].filter(Boolean).join(' ') || 'Künstler' })}
                        className="p-1.5 rounded-lg hover:bg-destructive/10 transition-colors text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Kunstwerk Detail Overlay */}
      {kunstwerkDetail && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setKunstwerkDetailId(null)}>
          <div className="bg-card rounded-2xl border border-border shadow-2xl max-w-md w-full p-6" onClick={e => e.stopPropagation()}>
            <div className="flex items-start justify-between mb-4">
              <div>
                <h2 className="font-bold text-lg text-foreground">{kunstwerkDetail.fields.titel ?? '(kein Titel)'}</h2>
                <p className="text-sm text-muted-foreground mt-0.5">{kunstwerkDetail.kuenstlerName || '—'}</p>
              </div>
              <button onClick={() => setKunstwerkDetailId(null)} className="p-1.5 rounded-lg hover:bg-accent transition-colors text-muted-foreground">
                <X size={16} />
              </button>
            </div>
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                {kunstwerkDetail.fields.verfuegbarkeit && (
                  <span className={`text-xs px-2 py-1 rounded-full border font-medium ${getVerfuegbarkeitsColor(kunstwerkDetail.fields.verfuegbarkeit.key)}`}>
                    {kunstwerkDetail.fields.verfuegbarkeit.label}
                  </span>
                )}
                {kunstwerkDetail.fields.zustand && (
                  <span className="text-xs px-2 py-1 rounded-full border bg-muted text-muted-foreground border-border">
                    Zustand: {kunstwerkDetail.fields.zustand.label}
                  </span>
                )}
              </div>
              {kunstwerkDetail.fields.preis != null && (
                <div className="text-2xl font-bold text-foreground">{formatCurrency(kunstwerkDetail.fields.preis)}</div>
              )}
              {kunstwerkDetail.fields.beschreibung && (
                <p className="text-sm text-muted-foreground leading-relaxed">{kunstwerkDetail.fields.beschreibung}</p>
              )}
              <div className="grid grid-cols-2 gap-2 text-xs">
                {kunstwerkDetail.fields.technik && (
                  <div className="p-2 rounded-lg bg-muted/50">
                    <p className="text-muted-foreground mb-0.5">Technik</p>
                    <p className="font-medium text-foreground">{kunstwerkDetail.fields.technik}</p>
                  </div>
                )}
                {kunstwerkDetail.fields.erstellungsdatum && (
                  <div className="p-2 rounded-lg bg-muted/50">
                    <p className="text-muted-foreground mb-0.5">Erstellt</p>
                    <p className="font-medium text-foreground">{formatDate(kunstwerkDetail.fields.erstellungsdatum)}</p>
                  </div>
                )}
                {(kunstwerkDetail.fields.hoehe || kunstwerkDetail.fields.breite) && (
                  <div className="p-2 rounded-lg bg-muted/50">
                    <p className="text-muted-foreground mb-0.5">Maße</p>
                    <p className="font-medium text-foreground">
                      {[kunstwerkDetail.fields.hoehe && `${kunstwerkDetail.fields.hoehe}h`, kunstwerkDetail.fields.breite && `${kunstwerkDetail.fields.breite}b`, kunstwerkDetail.fields.tiefe && `${kunstwerkDetail.fields.tiefe}t`].filter(Boolean).join(' × ')} cm
                    </p>
                  </div>
                )}
                {kunstwerkDetail.fields.materialien && (
                  <div className="p-2 rounded-lg bg-muted/50">
                    <p className="text-muted-foreground mb-0.5">Materialien</p>
                    <p className="font-medium text-foreground truncate">{kunstwerkDetail.fields.materialien}</p>
                  </div>
                )}
              </div>
            </div>
            <div className="flex gap-2 mt-5">
              <Button
                className="flex-1"
                variant="outline"
                onClick={() => { setKunstwerkDetailId(null); setEditKunstwerk(kunstwerkDetail); setKunstwerkeDialogOpen(true); }}
              >
                <Pencil size={14} className="mr-1.5" /> Bearbeiten
              </Button>
              <Button variant="ghost" onClick={() => setKunstwerkDetailId(null)}>Schließen</Button>
            </div>
          </div>
        </div>
      )}

      {/* Dialogs */}
      <KuenstlerDialog
        open={kuenstlerDialogOpen}
        onClose={() => { setKuenstlerDialogOpen(false); setEditKuenstler(null); }}
        onSubmit={async (fields) => {
          if (editKuenstler) {
            await LivingAppsService.updateKuenstlerEntry(editKuenstler.record_id, fields);
          } else {
            await LivingAppsService.createKuenstlerEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editKuenstler?.fields}
        enablePhotoScan={AI_PHOTO_SCAN['Kuenstler']}
      />

      <KunstwerkeDialog
        open={kunstwerkeDialogOpen}
        onClose={() => { setKunstwerkeDialogOpen(false); setEditKunstwerk(null); }}
        onSubmit={async (fields) => {
          if (editKunstwerk) {
            await LivingAppsService.updateKunstwerkeEntry(editKunstwerk.record_id, fields);
          } else {
            await LivingAppsService.createKunstwerkeEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editKunstwerk?.fields}
        kuenstlerList={kuenstler}
        enablePhotoScan={AI_PHOTO_SCAN['Kunstwerke']}
      />

      <AusstellungenDialog
        open={ausstellungenDialogOpen}
        onClose={() => { setAusstellungenDialogOpen(false); setEditAusstellung(null); }}
        onSubmit={async (fields) => {
          if (editAusstellung) {
            await LivingAppsService.updateAusstellungenEntry(editAusstellung.record_id, fields);
          } else {
            await LivingAppsService.createAusstellungenEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editAusstellung?.fields}
        enablePhotoScan={AI_PHOTO_SCAN['Ausstellungen']}
      />

      <AusstellungsstueckeDialog
        open={ausstellungsstueckeDialogOpen}
        onClose={() => { setAusstellungsstueckeDialogOpen(false); setEditAusstellungsstueck(null); }}
        onSubmit={async (fields) => {
          if (editAusstellungsstueck) {
            await LivingAppsService.updateAusstellungsstueckeEntry(editAusstellungsstueck.record_id, fields);
          } else {
            const submitFields = { ...fields };
            if (!submitFields.ausstellung && selectedAusstellung) {
              submitFields.ausstellung = createRecordUrl(APP_IDS.AUSSTELLUNGEN, selectedAusstellung);
            }
            await LivingAppsService.createAusstellungsstueckeEntry(submitFields);
          }
          fetchAll();
        }}
        defaultValues={editAusstellungsstueck
          ? {
              ...editAusstellungsstueck.fields,
              ausstellung: editAusstellungsstueck.fields.ausstellung,
              kunstwerk: editAusstellungsstueck.fields.kunstwerk,
            }
          : selectedAusstellung
          ? { ausstellung: createRecordUrl(APP_IDS.AUSSTELLUNGEN, selectedAusstellung) }
          : undefined
        }
        ausstellungenList={ausstellungen}
        kunstwerkeList={kunstwerke}
        enablePhotoScan={AI_PHOTO_SCAN['Ausstellungsstuecke']}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title="Eintrag löschen"
        description={`"${deleteTarget?.label}" wirklich löschen? Diese Aktion kann nicht rückgängig gemacht werden.`}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <Skeleton className="h-10 rounded-lg w-72" />
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <div className="lg:col-span-2 space-y-2">
          {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}
        </div>
        <div className="lg:col-span-3">
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      </div>
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <AlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">{error.message}</p>
      </div>
      <Button variant="outline" size="sm" onClick={onRetry}>Erneut versuchen</Button>
    </div>
  );
}
