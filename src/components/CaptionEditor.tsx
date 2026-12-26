import type { CSSProperties } from 'react';
import type { CaptionSettings, CaptionFont, CaptionPlacement } from '../../captionConfig';
import { captionColors, captionFonts, captionPlacements } from '../../captionConfig';

interface Props {
  settings: CaptionSettings;
  onChange: (patch: Partial<CaptionSettings>) => void;
  onApply: () => void;
  selected: boolean;
}

export function CaptionEditor({ settings, onChange, onApply, selected }: Props) {
  return (
    <section className="caption-editor" aria-labelledby="caption-editor-title">
      <div className="caption-editor__heading">
        <div>
          <h2 id="caption-editor-title">Custom caption</h2>
        </div>
        <span className="caption-editor__counter">{settings.text.length}/80</span>
      </div>

      <label className="field">
        <span className="field__label">Caption text</span>
        <textarea
          className="field__input caption-editor__textarea"
          value={settings.text}
          maxLength={80}
          rows={3}
          placeholder="Type your meme caption…"
          onChange={(event) => onChange({ text: event.target.value.replace(/[\r\n\t]+/g, ' ') })}
        />
      </label>

      <div className="field">
        <span className="field__label">Text color</span>
        <div className="caption-editor__colors" role="group" aria-label="Caption text color">
          {captionColors.map((color) => (
            <button
              key={color.value}
              type="button"
              className={
                settings.color === color.value
                  ? 'caption-editor__swatch is-selected'
                  : 'caption-editor__swatch'
              }
              style={{ '--swatch-color': color.value } as CSSProperties}
              aria-label={color.label}
              aria-pressed={settings.color === color.value}
              onClick={() => onChange({ color: color.value })}
            />
          ))}
        </div>
      </div>

      <label className="field">
        <span className="field__label">Font style</span>
        <select
          className="field__input"
          value={settings.font}
          onChange={(event) => onChange({ font: event.target.value as CaptionFont })}
        >
          {captionFonts.map((font) => (
            <option key={font} value={font}>
              {font}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        <span className="field__label">Placement</span>
        <select
          className="field__input"
          value={settings.placement}
          onChange={(event) => onChange({ placement: event.target.value as CaptionPlacement })}
        >
          {captionPlacements.map((placement) => (
            <option key={placement.value} value={placement.value}>
              {placement.label}
            </option>
          ))}
        </select>
      </label>

      <div className="caption-editor__sample" aria-label="Caption style sample">
        <span style={{ color: settings.color, fontFamily: settings.font }}>
          {settings.text.trim() || 'YOUR CAPTION'}
        </span>
      </div>

      <button
        className="btn btn--primary caption-editor__apply"
        type="button"
        onClick={onApply}
        disabled={!selected && !settings.text.trim()}
      >
        {selected ? 'Remove caption' : 'Apply caption'}
      </button>
      <p className="caption-editor__note">Top and bottom stay fixed. Face placements follow you.</p>
    </section>
  );
}
