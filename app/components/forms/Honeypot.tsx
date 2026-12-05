import type { UseFormRegisterReturn } from 'react-hook-form';

/** Campo trampa `website`: invisible y fuera del orden de tabulación; un humano nunca lo llena. */
export function Honeypot({ registration }: { registration: UseFormRegisterReturn<'website'> }) {
  return (
    <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
      <label>
        No llenes este campo
        <input type="text" tabIndex={-1} autoComplete="off" {...registration} />
      </label>
    </div>
  );
}
