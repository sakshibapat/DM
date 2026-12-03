import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { CURRENT_ACCOUNT_ID } from '../utils/account';
import {
  DateFormatPreference,
  UserSettings,
  formatDateTimeValue,
  formatDateValue,
  loadAccountSettings,
  saveAccountSettings,
} from '../utils/dateFormat';

interface UserSettingsContextValue {
  accountId: string;
  /** The saved settings for the account. Changes only take effect here after they are saved. */
  settings: UserSettings;
  dateFormat: DateFormatPreference;
  saveSettings: (next: UserSettings) => void;
  formatDate: (value: string | Date | null | undefined) => string | null;
  formatDateTime: (value: string | Date | null | undefined) => string | null;
}

const UserSettingsContext = createContext<UserSettingsContextValue | null>(null);

export const UserSettingsProvider: React.FC<{ children: React.ReactNode; accountId?: string }> = ({
  children,
  accountId = CURRENT_ACCOUNT_ID,
}) => {
  const [settings, setSettings] = useState<UserSettings>(() => loadAccountSettings(accountId));

  const saveSettings = useCallback(
    (next: UserSettings) => {
      saveAccountSettings(accountId, next);
      setSettings({ ...next });
    },
    [accountId],
  );

  const value = useMemo<UserSettingsContextValue>(() => {
    const format = settings.dateFormat;
    return {
      accountId,
      settings,
      dateFormat: format,
      saveSettings,
      formatDate: date => formatDateValue(date, format),
      formatDateTime: date => formatDateTimeValue(date, format),
    };
  }, [accountId, settings, saveSettings]);

  return <UserSettingsContext.Provider value={value}>{children}</UserSettingsContext.Provider>;
};

export const useUserSettings = () => {
  const context = useContext(UserSettingsContext);
  if (!context) {
    throw new Error('useUserSettings must be used within a UserSettingsProvider');
  }
  return context;
};
