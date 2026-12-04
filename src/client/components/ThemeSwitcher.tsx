import React from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { ThemePreference, useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';

export const ThemeSwitcher: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { preference, setTheme } = useTheme();
  const { user } = useAuth();

  const handleChange = (next: ThemePreference) => {
    setTheme(next);
    if (user) {
      api.updateUserPreferences({ themePreference: next }).catch(() => {});
    }
  };

  const options: { key: ThemePreference; label: string; Icon: React.FC<{ className?: string }> }[] = [
    { key: 'light', label: 'Light', Icon: Sun },
    { key: 'dark', label: 'Dark', Icon: Moon },
    { key: 'system', label: 'System', Icon: Monitor },
  ];

  return (
    <div
      className="inline-flex items-center rounded-lg p-0.5 border"
      style={{
        backgroundColor: 'var(--bg-subtle)',
        borderColor: 'var(--border-subtle)',
      }}
      role="group"
      aria-label="Color theme"
    >
      {options.map(({ key, label, Icon }) => {
        const active = preference === key;
        return (
          <button
            key={key}
            type="button"
            onClick={() => handleChange(key)}
            aria-label={`Switch to ${label} theme`}
            aria-pressed={active}
            title={`${label} theme`}
            className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-md text-[13px] font-semibold transition-colors cursor-pointer"
            style={{
              backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
              color: active ? 'var(--accent-primary)' : 'var(--text-secondary)',
              boxShadow: active ? 'var(--shadow-sm)' : 'none',
            }}
          >
            <Icon className="w-3.5 h-3.5" />
            {!compact && <span>{label}</span>}
          </button>
        );
      })}
    </div>
  );
};
