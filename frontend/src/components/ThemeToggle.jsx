import { useTheme } from '../context/ThemeContext';
import { MonitorIcon, MoonIcon, SunIcon } from './icons';
import { cx } from './ui';

const OPTIONS = [
  { value: 'light', label: 'Light', Icon: SunIcon },
  { value: 'dark', label: 'Dark', Icon: MoonIcon },
  { value: 'system', label: 'System', Icon: MonitorIcon },
];

/** Three-way switch used in the sidebar. */
export function ThemeSwitch() {
  const { theme, setTheme } = useTheme();
  return (
    <div role="group" aria-label="Theme" className="grid grid-cols-3 gap-1 rounded-lg bg-subtle p-1">
      {OPTIONS.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          aria-pressed={theme === value}
          title={label}
          onClick={() => setTheme(value)}
          className={cx(
            'flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand',
            theme === value ? 'bg-surface text-ink shadow-sm' : 'text-ink-3 hover:text-ink'
          )}
        >
          <Icon width={14} height={14} />
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}

/** Compact button for screens without a sidebar (login, register): cycles light, dark, system. */
export function ThemeIconButton() {
  const { theme, setTheme } = useTheme();
  const next = { light: 'dark', dark: 'system', system: 'light' }[theme];
  const { Icon } = OPTIONS.find((o) => o.value === theme);
  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      aria-label={`Theme: ${theme}. Switch to ${next}`}
      title={`Theme: ${theme}`}
      className="rounded-lg border border-line bg-surface p-2 text-ink-2 hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
    >
      <Icon />
    </button>
  );
}
