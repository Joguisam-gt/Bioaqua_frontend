import { Editor } from '@tiptap/core';
import { describe, expect, it } from 'vitest';

import {
  createEditorExtensions,
  isAllowedLink,
  normalizeLink,
  SANITIZER_ALLOWED_TAGS,
} from './editorExtensions';

const tagsOf = (html: string) =>
  [...html.matchAll(/<\/?([a-z0-9]+)/gi)].map((m) => (m[1] ?? '').toLowerCase());

function render(content: string, opts?: { withImages?: boolean }) {
  const editor = new Editor({ extensions: createEditorExtensions(opts), content });
  const html = editor.getHTML();
  editor.destroy();
  return html;
}

describe('editor del blog vs. sanitizador del backend', () => {
  const ALL = [
    '<h2>Dos</h2><h3>Tres</h3><h4>Cuatro</h4>',
    '<p><strong>negrita</strong> <em>cursiva</em> <u>subrayado</u> <code>código</code>',
    ' <a href="https://bioaqua.test">enlace</a><br>salto</p>',
    '<ul><li>uno</li></ul><ol><li>dos</li></ol><blockquote><p>cita</p></blockquote>',
    '<pre><code>bloque</code></pre><hr>',
  ].join('');

  it('toda etiqueta que produce está en la lista blanca del sanitizador', () => {
    const html = render(ALL);
    const allowed = new Set<string>(SANITIZER_ALLOWED_TAGS);
    const used = new Set(tagsOf(html));
    expect([...used].filter((t) => !allowed.has(t))).toEqual([]);
    // y realmente usa los formatos principales
    for (const t of [
      'h2',
      'h3',
      'h4',
      'strong',
      'em',
      'u',
      'code',
      'pre',
      'a',
      'ul',
      'ol',
      'blockquote',
      'hr',
      'br',
    ]) {
      expect(used.has(t)).toBe(true);
    }
  });

  it('no genera etiquetas fuera de la lista aunque el contenido las traiga (tachado, h1, tablas, scripts)', () => {
    const html = render(
      '<h1>Uno</h1><p><s>tachado</s></p><table><tr><td>x</td></tr></table><script>alert(1)</script>',
    );
    const allowed = new Set<string>(SANITIZER_ALLOWED_TAGS);
    expect(tagsOf(html).filter((t) => !allowed.has(t))).toEqual([]);
    expect(html).not.toContain('<s>');
    expect(html).not.toContain('<h1');
    expect(html).not.toContain('script');
  });

  it('los enlaces llevan rel="noopener noreferrer" y descartan esquemas no permitidos', () => {
    const html = render(
      '<p><a href="https://a.test">a</a> <a href="javascript:alert(1)">x</a> <a href="tel:123">t</a></p>',
    );
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).not.toContain('javascript:');
    expect(html).not.toContain('tel:');
  });

  it('la imagen solo existe si se habilita (con R2 con URL pública)', () => {
    const src = '<img src="https://cdn.example/blog/a.png" alt="a">';
    expect(render(src)).not.toContain('<img');
    expect(render(src, { withImages: true })).toContain('<img');
    expect(render('<img src="data:image/png;base64,AAAA">', { withImages: true })).not.toContain(
      'data:',
    );
  });
});

describe('enlaces', () => {
  it('solo http, https y mailto', () => {
    expect(isAllowedLink('https://a.test')).toBe(true);
    expect(isAllowedLink('HTTP://a.test')).toBe(true);
    expect(isAllowedLink('mailto:a@b.test')).toBe(true);
    expect(isAllowedLink('javascript:alert(1)')).toBe(false);
    expect(isAllowedLink('//evil.test')).toBe(false);
    expect(isAllowedLink('')).toBe(false);
  });
  it('añade https:// si falta el esquema y deja pasar (para rechazar) otros esquemas', () => {
    expect(normalizeLink(' bioaqua.test/x ')).toBe('https://bioaqua.test/x');
    expect(normalizeLink('mailto:a@b.test')).toBe('mailto:a@b.test');
    expect(isAllowedLink(normalizeLink('javascript:alert(1)'))).toBe(false);
  });
});
