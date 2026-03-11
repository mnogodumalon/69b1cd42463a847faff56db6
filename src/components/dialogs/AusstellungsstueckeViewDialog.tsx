import type { Ausstellungsstuecke, Ausstellungen, Kunstwerke } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Pencil } from 'lucide-react';

interface AusstellungsstueckeViewDialogProps {
  open: boolean;
  onClose: () => void;
  record: Ausstellungsstuecke | null;
  onEdit: (record: Ausstellungsstuecke) => void;
  ausstellungenList: Ausstellungen[];
  kunstwerkeList: Kunstwerke[];
}

export function AusstellungsstueckeViewDialog({ open, onClose, record, onEdit, ausstellungenList, kunstwerkeList }: AusstellungsstueckeViewDialogProps) {
  function getAusstellungenDisplayName(url?: unknown) {
    if (!url) return '—';
    const id = extractRecordId(url);
    return ausstellungenList.find(r => r.record_id === id)?.fields.ausstellungsname ?? '—';
  }

  function getKunstwerkeDisplayName(url?: unknown) {
    if (!url) return '—';
    const id = extractRecordId(url);
    return kunstwerkeList.find(r => r.record_id === id)?.fields.titel ?? '—';
  }

  if (!record) return null;

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Ausstellungsstücke anzeigen</DialogTitle>
        </DialogHeader>
        <div className="flex justify-end">
          <Button size="sm" onClick={() => { onClose(); onEdit(record); }}>
            <Pencil className="h-3.5 w-3.5 mr-1.5" />
            Bearbeiten
          </Button>
        </div>

        <div className="space-y-4">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Ausstellung</Label>
            <p className="text-sm">{getAusstellungenDisplayName(record.fields.ausstellung)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Kunstwerk</Label>
            <p className="text-sm">{getKunstwerkeDisplayName(record.fields.kunstwerk)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Standort in der Ausstellung</Label>
            <p className="text-sm">{record.fields.standort_in_ausstellung ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Besondere Hinweise</Label>
            <p className="text-sm whitespace-pre-wrap">{record.fields.besondere_hinweise ?? '—'}</p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}