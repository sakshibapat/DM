import React, { useEffect, useState } from 'react';
import { Save, Settings } from 'lucide-react';
import { useUserSettings } from '../../context/UserSettingsContext';
import { DATE_FORMAT_OPTIONS, DateFormatPreference, UserSettings } from '../../utils/dateFormat';

export const UserSettingsView: React.FC = () => {
  const { accountId, settings, saveSettings } = useUserSettings();

  // Edits are held in a draft and only applied to the account when Save Changes is clicked.
  const [draft, setDraft] = useState<UserSettings>(settings);
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const hasChanges = draft.dateFormat !== settings.dateFormat;

  const handleDateFormatChange = (format: DateFormatPreference) => {
    setDraft(prev => ({ ...prev, dateFormat: format }));
    setJustSaved(false);
  };

  const handleSave = () => {
    saveSettings(draft);
    setJustSaved(true);
  };

  return (
    <div className="p-6 space-y-5 max-w-7xl mx-auto">
      <div>
        <h1 className="text-xl font-bold text-slate-950 flex items-center gap-2">
          <Settings className="w-5 h-5 text-[#c8102e]" />
          User Settings
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Settings for {accountId}. Changes apply to this account across the platform.
        </p>
      </div>

      <section className="bg-white rounded-lg border border-slate-200 shadow-2xs">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h2 className="text-base font-bold text-slate-900">View Options</h2>
        </div>
        <div className="p-5 max-w-sm">
          <label htmlFor="date-format" className="block text-sm font-medium text-slate-800 mb-1.5">
            Date Format
          </label>
          <select
            id="date-format"
            value={draft.dateFormat}
            onChange={e => handleDateFormatChange(e.target.value as DateFormatPreference)}
            className="w-full bg-white border border-slate-300 text-slate-800 text-sm rounded px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-indigo-600"
          >
            {DATE_FORMAT_OPTIONS.map(option => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          <p className="text-xs text-slate-500 mt-2">Applies to every date shown across the platform.</p>
        </div>
      </section>

      <div className="flex items-center justify-end gap-3">
        <span className="text-sm text-slate-500">
          {hasChanges ? 'You have unsaved changes.' : justSaved ? 'Changes saved to this account.' : ''}
        </span>
        <button
          type="button"
          onClick={handleSave}
          disabled={!hasChanges}
          className="px-4 py-2 rounded-md bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
        >
          <Save className="w-4 h-4" />
          Save Changes
        </button>
      </div>
    </div>
  );
};
