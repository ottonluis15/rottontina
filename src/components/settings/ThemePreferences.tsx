import { Check } from 'lucide-react';
import { THEME_PRESETS } from '../../config/appInfo';
import { useApp } from '../../store/AppContext';

export function ThemePreferences() {
  const { theme, updateTheme } = useApp();
  return <>
    <fieldset className="theme-presets">
      <legend className="field-label">Temas prontos</legend>
      <div className="theme-options">
        {THEME_PRESETS.map(({ name, colors }) => {
          const selected = colors.bgColor === theme.bgColor.toLowerCase() &&
            colors.textColor === theme.textColor.toLowerCase() &&
            colors.accentColor === theme.accentColor.toLowerCase();
          return <button type="button" className="theme-choice" key={name} aria-pressed={selected}
            onClick={() => updateTheme(colors)}>
            <span className="theme-preview" aria-hidden="true"
              style={{ background: colors.bgColor, color: colors.textColor }}>
              <i style={{ background: colors.accentColor }} />Aa
            </span>
            <span className="theme-name">{name}{selected && <Check size={14} />}</span>
          </button>;
        })}
      </div>
    </fieldset>
    <div className="theme-controls">
      <label className="field-label">Densidade visual
        <select className="input" value={theme.density}
          onChange={e => updateTheme({ density: e.target.value === 'compact' ? 'compact' : 'comfortable' })}>
          <option value="comfortable">Confortável</option><option value="compact">Compacta</option>
        </select>
      </label>
      <label className="field-label">Tamanho da fonte · {theme.fontSize} px
        <input type="range" min={12} max={22} step={1} value={theme.fontSize}
          aria-label="Tamanho da fonte" aria-valuetext={theme.fontSize + ' pixels'}
          onChange={e => updateTheme({ fontSize: Number(e.target.value) })} />
      </label>
    </div>
  </>;
}
