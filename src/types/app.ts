// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

export interface Kuenstler {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    vorname?: string;
    nachname?: string;
    kuenstlername?: string;
    email?: string;
    telefon?: string;
    webseite?: string;
    biografie?: string;
    profilfoto?: string;
  };
}

export interface Kunstwerke {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    titel?: string;
    kuenstler?: string; // applookup -> URL zu 'Kuenstler' Record
    erstellungsdatum?: string; // Format: YYYY-MM-DD oder ISO String
    hoehe?: number;
    breite?: number;
    tiefe?: number;
    beschreibung?: string;
    technik?: string;
    materialien?: string;
    zustand?: LookupValue;
    preis?: number;
    verfuegbarkeit?: LookupValue;
    fotos?: string;
  };
}

export interface Ausstellungen {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    ausstellungsname?: string;
    beschreibung?: string;
    startdatum?: string; // Format: YYYY-MM-DD oder ISO String
    enddatum?: string; // Format: YYYY-MM-DD oder ISO String
    veranstaltungsort?: string;
    strasse?: string;
    hausnummer?: string;
    postleitzahl?: string;
    stadt?: string;
    kurator?: string;
    oeffnungszeiten?: string;
    webseite?: string;
  };
}

export interface Ausstellungsstuecke {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    ausstellung?: string; // applookup -> URL zu 'Ausstellungen' Record
    kunstwerk?: string; // applookup -> URL zu 'Kunstwerke' Record
    standort_in_ausstellung?: string;
    besondere_hinweise?: string;
  };
}

export const APP_IDS = {
  KUENSTLER: '69b1cd1bd5d9462e3998233b',
  KUNSTWERKE: '69b1cd22050176e9e784c885',
  AUSSTELLUNGEN: '69b1cd23f9f385861667e81f',
  AUSSTELLUNGSSTUECKE: '69b1cd2468574a5c0005b80a',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  kunstwerke: {
    zustand: [{ key: "ausgezeichnet", label: "Ausgezeichnet" }, { key: "gut", label: "Gut" }, { key: "befriedigend", label: "Befriedigend" }, { key: "restaurierungsbeduerftig", label: "Restaurierungsbedürftig" }],
    verfuegbarkeit: [{ key: "verfuegbar", label: "Verfügbar" }, { key: "verkauft", label: "Verkauft" }, { key: "reserviert", label: "Reserviert" }, { key: "nicht_zum_verkauf", label: "Nicht zum Verkauf" }],
  },
};

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'kuenstler': {
    'vorname': 'string/text',
    'nachname': 'string/text',
    'kuenstlername': 'string/text',
    'email': 'string/email',
    'telefon': 'string/tel',
    'webseite': 'string/url',
    'biografie': 'string/textarea',
    'profilfoto': 'file',
  },
  'kunstwerke': {
    'titel': 'string/text',
    'kuenstler': 'applookup/select',
    'erstellungsdatum': 'date/date',
    'hoehe': 'number',
    'breite': 'number',
    'tiefe': 'number',
    'beschreibung': 'string/textarea',
    'technik': 'string/text',
    'materialien': 'string/textarea',
    'zustand': 'lookup/select',
    'preis': 'number',
    'verfuegbarkeit': 'lookup/select',
    'fotos': 'file',
  },
  'ausstellungen': {
    'ausstellungsname': 'string/text',
    'beschreibung': 'string/textarea',
    'startdatum': 'date/datetimeminute',
    'enddatum': 'date/datetimeminute',
    'veranstaltungsort': 'string/text',
    'strasse': 'string/text',
    'hausnummer': 'string/text',
    'postleitzahl': 'string/text',
    'stadt': 'string/text',
    'kurator': 'string/text',
    'oeffnungszeiten': 'string/textarea',
    'webseite': 'string/url',
  },
  'ausstellungsstuecke': {
    'ausstellung': 'applookup/select',
    'kunstwerk': 'applookup/select',
    'standort_in_ausstellung': 'string/text',
    'besondere_hinweise': 'string/textarea',
  },
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateKuenstler = StripLookup<Kuenstler['fields']>;
export type CreateKunstwerke = StripLookup<Kunstwerke['fields']>;
export type CreateAusstellungen = StripLookup<Ausstellungen['fields']>;
export type CreateAusstellungsstuecke = StripLookup<Ausstellungsstuecke['fields']>;