import { Search } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';

import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';

/** Búsqueda por texto de un listado; envía al pulsar Enter o "Buscar" (el valor vive en la URL). */
export function ListSearch({
  label,
  value,
  onSearch,
  placeholder,
}: {
  label: string;
  value: string | undefined;
  onSearch: (q: string | undefined) => void;
  placeholder?: string;
}) {
  const id = useId();
  const [text, setText] = useState(value ?? '');
  // Si la URL cambia desde fuera (atrás/adelante), el campo se sincroniza.
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    setText(value ?? '');
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSearch(text.trim() || undefined);
  };

  return (
    <form role="search" onSubmit={submit} className="flex items-end gap-2">
      <div className="flex flex-col gap-1.5">
        <label htmlFor={id} className="text-sm">
          {label}
        </label>
        <Input
          id={id}
          type="search"
          value={text}
          maxLength={100}
          placeholder={placeholder}
          onChange={(e) => setText(e.target.value)}
          className="w-56"
        />
      </div>
      <Button type="submit" variant="secondary">
        <Search aria-hidden="true" className="size-4" />
        Buscar
      </Button>
    </form>
  );
}
