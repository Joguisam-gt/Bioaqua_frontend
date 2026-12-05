import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react';
import {
  Bold,
  Code,
  FileCode,
  Heading2,
  Heading3,
  Heading4,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  Underline,
  Undo2,
  Unlink,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { ImageUploader } from '~/components/media/ImageUploader';
import { cn } from '~/lib/utils';

import { createEditorExtensions, isAllowedLink, normalizeLink } from './editorExtensions';

type ToolButtonProps = {
  label: string;
  icon: ReactNode;
  onClick: () => void;
  /** Para botones de formato (alternan): se anuncia con `aria-pressed`. */
  pressed?: boolean;
  disabled?: boolean;
};

function ToolButton({ label, icon, onClick, pressed, disabled }: ToolButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'inline-flex size-10 items-center justify-center border border-transparent hover:border-line focus-visible:outline-2 disabled:opacity-40',
        pressed && 'border-ink bg-ink text-background',
      )}
    >
      <span aria-hidden="true">{icon}</span>
    </button>
  );
}

function Toolbar({ editor, canInsertImages }: { editor: Editor; canInsertImages: boolean }) {
  const [panel, setPanel] = useState<'link' | 'image' | null>(null);
  const [url, setUrl] = useState('');
  const [urlError, setUrlError] = useState('');
  const urlRef = useRef<HTMLInputElement>(null);

  // Al abrir el panel del enlace el foco pasa a su campo (y vuelve al editor al aplicar).
  useEffect(() => {
    if (panel === 'link') urlRef.current?.focus();
  }, [panel]);

  // Estado que cambia con la selección: se vuelve a leer en cada transacción del editor.
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      underline: e.isActive('underline'),
      h2: e.isActive('heading', { level: 2 }),
      h3: e.isActive('heading', { level: 3 }),
      h4: e.isActive('heading', { level: 4 }),
      bullet: e.isActive('bulletList'),
      ordered: e.isActive('orderedList'),
      quote: e.isActive('blockquote'),
      code: e.isActive('code'),
      codeBlock: e.isActive('codeBlock'),
      link: e.isActive('link'),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });

  const chain = () => editor.chain().focus();

  const openLink = () => {
    setUrl((editor.getAttributes('link').href as string | undefined) ?? '');
    setUrlError('');
    setPanel(panel === 'link' ? null : 'link');
  };

  const applyLink = () => {
    const href = normalizeLink(url);
    if (!isAllowedLink(href)) {
      setUrlError('Usa un enlace que empiece por http://, https:// o mailto:.');
      return;
    }
    chain().extendMarkRange('link').setLink({ href }).run();
    setPanel(null);
    setUrl('');
  };

  return (
    <div className="border-b border-line bg-background">
      <div role="toolbar" aria-label="Formato del texto" className="flex flex-wrap gap-1 p-1">
        <ToolButton
          label="Negrita"
          icon={<Bold className="size-4" />}
          pressed={s.bold}
          onClick={() => chain().toggleBold().run()}
        />
        <ToolButton
          label="Cursiva"
          icon={<Italic className="size-4" />}
          pressed={s.italic}
          onClick={() => chain().toggleItalic().run()}
        />
        <ToolButton
          label="Subrayado"
          icon={<Underline className="size-4" />}
          pressed={s.underline}
          onClick={() => chain().toggleUnderline().run()}
        />
        <ToolButton
          label="Título 2"
          icon={<Heading2 className="size-4" />}
          pressed={s.h2}
          onClick={() => chain().toggleHeading({ level: 2 }).run()}
        />
        <ToolButton
          label="Título 3"
          icon={<Heading3 className="size-4" />}
          pressed={s.h3}
          onClick={() => chain().toggleHeading({ level: 3 }).run()}
        />
        <ToolButton
          label="Título 4"
          icon={<Heading4 className="size-4" />}
          pressed={s.h4}
          onClick={() => chain().toggleHeading({ level: 4 }).run()}
        />
        <ToolButton
          label="Lista con viñetas"
          icon={<List className="size-4" />}
          pressed={s.bullet}
          onClick={() => chain().toggleBulletList().run()}
        />
        <ToolButton
          label="Lista numerada"
          icon={<ListOrdered className="size-4" />}
          pressed={s.ordered}
          onClick={() => chain().toggleOrderedList().run()}
        />
        <ToolButton
          label="Cita"
          icon={<Quote className="size-4" />}
          pressed={s.quote}
          onClick={() => chain().toggleBlockquote().run()}
        />
        <ToolButton
          label="Código en línea"
          icon={<Code className="size-4" />}
          pressed={s.code}
          onClick={() => chain().toggleCode().run()}
        />
        <ToolButton
          label="Bloque de código"
          icon={<FileCode className="size-4" />}
          pressed={s.codeBlock}
          onClick={() => chain().toggleCodeBlock().run()}
        />
        <ToolButton
          label="Línea separadora"
          icon={<Minus className="size-4" />}
          onClick={() => chain().setHorizontalRule().run()}
        />
        <ToolButton
          label="Enlace"
          icon={<Link2 className="size-4" />}
          pressed={s.link || panel === 'link'}
          onClick={openLink}
        />
        <ToolButton
          label="Quitar enlace"
          icon={<Unlink className="size-4" />}
          disabled={!s.link}
          onClick={() => chain().extendMarkRange('link').unsetLink().run()}
        />
        {canInsertImages && (
          <ToolButton
            label="Insertar imagen"
            icon={<ImagePlus className="size-4" />}
            pressed={panel === 'image'}
            onClick={() => setPanel(panel === 'image' ? null : 'image')}
          />
        )}
        <ToolButton
          label="Deshacer"
          icon={<Undo2 className="size-4" />}
          disabled={!s.canUndo}
          onClick={() => chain().undo().run()}
        />
        <ToolButton
          label="Rehacer"
          icon={<Redo2 className="size-4" />}
          disabled={!s.canRedo}
          onClick={() => chain().redo().run()}
        />
      </div>

      {panel === 'link' && (
        <div className="flex flex-wrap items-start gap-2 border-t border-line p-3">
          <div className="flex min-w-60 flex-1 flex-col gap-1">
            <label htmlFor="editor-enlace" className="text-sm">
              Dirección del enlace
            </label>
            <Input
              ref={urlRef}
              id="editor-enlace"
              type="url"
              value={url}
              placeholder="https://…"
              aria-invalid={urlError ? true : undefined}
              aria-describedby={urlError ? 'editor-enlace-error' : undefined}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  applyLink();
                }
              }}
            />
            {urlError && (
              <p id="editor-enlace-error" role="alert" className="text-sm text-destructive">
                {urlError}
              </p>
            )}
          </div>
          <Button type="button" className="mt-6" onClick={applyLink}>
            Aplicar enlace
          </Button>
          <Button type="button" variant="ghost" className="mt-6" onClick={() => setPanel(null)}>
            Cerrar
          </Button>
        </div>
      )}

      {panel === 'image' && canInsertImages && (
        <div className="border-t border-line p-3">
          <ImageUploader
            folder="blog"
            label="Imagen del artículo"
            onUploaded={({ publicUrl }) => {
              // Solo se inserta con URL pública de R2: el backend elimina las imágenes de otros hosts.
              if (publicUrl) {
                chain().setImage({ src: publicUrl, alt: '' }).run();
                setPanel(null);
              }
            }}
          />
        </div>
      )}
    </div>
  );
}

/**
 * Editor de contenido del blog (Tiptap). Emite HTML con `onChange`; las extensiones se limitan a lo que
 * el sanitizador del backend conserva (ver `editorExtensions.ts`).
 */
export function RichTextEditor({
  id,
  value,
  onChange,
  invalid,
  describedBy,
  labelledBy,
  canInsertImages = false,
}: {
  id: string;
  value: string;
  onChange: (html: string) => void;
  invalid?: true;
  describedBy?: string;
  labelledBy: string;
  /** Solo con R2 configurado y `R2_PUBLIC_URL` (el backend elimina imágenes de otros hosts). */
  canInsertImages?: boolean;
}) {
  const extensions = useMemo(
    () => createEditorExtensions({ withImages: canInsertImages }),
    [canInsertImages],
  );

  const editor = useEditor({
    extensions,
    content: value,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        id,
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-labelledby': labelledBy,
        ...(describedBy ? { 'aria-describedby': describedBy } : {}),
        ...(invalid ? { 'aria-invalid': 'true' } : {}),
        class: 'prose-bioaqua min-h-72 max-w-none px-4 py-3 focus:outline-none',
      },
    },
    onUpdate: ({ editor: e }) => onChange(e.isEmpty ? '' : e.getHTML()),
  });

  return (
    <div
      className={cn(
        'border bg-surface focus-within:outline-2 focus-within:outline-offset-2',
        invalid ? 'border-2 border-destructive' : 'border-input',
      )}
    >
      {editor ? (
        <Toolbar editor={editor} canInsertImages={canInsertImages} />
      ) : (
        <div className="h-12 border-b border-line bg-background" aria-hidden="true" />
      )}
      <EditorContent editor={editor} />
    </div>
  );
}
