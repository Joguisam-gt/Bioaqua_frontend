import { X } from 'lucide-react';
import { useState, type KeyboardEvent } from 'react';

import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';

/**
 * Lista de etiquetas editable: se agregan con Enter, coma o el botón y se quitan con su botón.
 * `normalize` aplica la misma normalización que el backend (slug para necesidades, minúsculas para
 * etiquetas); los vacíos y repetidos se ignoran.
 */
export function TagInput({
  id,
  values,
  onChange,
  normalize,
  max,
  describedBy,
  invalid,
  placeholder,
  itemLabel,
}: {
  id?: string;
  values: readonly string[];
  onChange: (next: string[]) => void;
  normalize: (raw: string) => string;
  max: number;
  describedBy?: string;
  invalid?: true;
  placeholder?: string;
  /** Singular para los textos accesibles ("etiqueta", "necesidad"). */
  itemLabel: string;
}) {
  const [draft, setDraft] = useState('');
  const full = values.length >= max;

  const add = () => {
    const candidates = draft.split(',').map(normalize).filter(Boolean);
    if (candidates.length === 0) {
      setDraft('');
      return;
    }
    const merged = [...values];
    for (const c of candidates) if (!merged.includes(c) && merged.length < max) merged.push(c);
    onChange(merged);
    setDraft('');
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      add();
    } else if (e.key === 'Backspace' && draft === '' && values.length > 0) {
      onChange(values.slice(0, -1));
    }
  };

  return (
    <div className="flex flex-col gap-2">
      {values.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label={`${itemLabel}s agregadas`}>
          {values.map((v) => (
            <li
              key={v}
              className="inline-flex items-center gap-1 border border-line bg-background pl-3 text-sm"
            >
              {v}
              <button
                type="button"
                className="inline-flex size-9 items-center justify-center hover:text-destructive"
                aria-label={`Quitar ${itemLabel} ${v}`}
                onClick={() => onChange(values.filter((x) => x !== v))}
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <Input
          id={id}
          value={draft}
          disabled={full}
          placeholder={full ? `Máximo ${max}` : placeholder}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
        />
        <Button type="button" variant="secondary" disabled={full || !draft.trim()} onClick={add}>
          Agregar
        </Button>
      </div>
    </div>
  );
}
