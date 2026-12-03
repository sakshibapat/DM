export const DATE_FORMAT_OPTIONS = ['dd/mm/yyyy', 'mm/dd/yyyy'] as const;

export type DateFormatPreference = (typeof DATE_FORMAT_OPTIONS)[number];

export interface UserSettings {
  dateFormat: DateFormatPreference;
}

export const DEFAULT_USER_SETTINGS: UserSettings = {
  dateFormat: 'mm/dd/yyyy',
};

// Settings are stored per account: { [accountId]: UserSettings }.
const ACCOUNT_SETTINGS_STORAGE_KEY = 'privamap_account_settings_v1';

type AccountSettingsStore = Record<string, Partial<UserSettings>>;

const readAccountSettingsStore = (): AccountSettingsStore => {
  try {
    const raw = localStorage.getItem(ACCOUNT_SETTINGS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as AccountSettingsStore) : {};
  } catch {
    return {};
  }
};

export const loadAccountSettings = (accountId: string): UserSettings => {
  const saved = readAccountSettingsStore()[accountId] ?? {};
  const dateFormat = DATE_FORMAT_OPTIONS.includes(saved.dateFormat as DateFormatPreference)
    ? (saved.dateFormat as DateFormatPreference)
    : DEFAULT_USER_SETTINGS.dateFormat;
  return { ...DEFAULT_USER_SETTINGS, dateFormat };
};

export const saveAccountSettings = (accountId: string, settings: UserSettings) => {
  try {
    const store = readAccountSettingsStore();
    store[accountId] = { ...settings };
    localStorage.setItem(ACCOUNT_SETTINGS_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Storage may be unavailable (private mode); the setting still applies for this session.
  }
};

const toDate = (value: string | Date): Date | null => {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

/**
 * Formats a date-only value using the preferred format.
 * Returns null when no value is provided. Unparseable strings are returned unchanged.
 */
export const formatDateValue = (
  value: string | Date | null | undefined,
  format: DateFormatPreference,
): string | null => {
  if (!value) return null;
  const date = toDate(value);
  if (!date) return typeof value === 'string' ? value : null;

  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = String(date.getFullYear());

  return format === 'dd/mm/yyyy' ? `${day}/${month}/${year}` : `${month}/${day}/${year}`;
};

/**
 * Formats a timestamp as the preferred date followed by the local time (HH:MM).
 */
export const formatDateTimeValue = (
  value: string | Date | null | undefined,
  format: DateFormatPreference,
): string | null => {
  const datePart = formatDateValue(value, format);
  if (!datePart || !value) return datePart;
  const date = toDate(value);
  if (!date) return datePart;
  const time = date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  return `${datePart} ${time}`;
};
