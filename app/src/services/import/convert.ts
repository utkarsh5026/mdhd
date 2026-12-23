import { detectCodeLanguage } from './code-languages';
import { decodeText } from './decode';
import { detectFormat, getExtension, toMarkdownFilename } from './formats';
import { type ConvertedDocument, DocumentConversionError, type ImportFormat } from './types';

/**
 * Derives a human-readable document title from a filename.
 *
 * Drops the extension and normalizes the separators export tools leave behind
 * (`Q3_Report-final.docx` → `Q3 Report final`).
 *
 * @param filename - The source filename.
 */
function titleFromFilename(filename: string): string {
  const ext = getExtension(filename);
  const base = ext ? filename.slice(0, -ext.length) : filename;
  return base.replace(/[_-]+/g, ' ').trim() || 'Untitled';
}

/** Decodes a file, refusing it with a readable reason when it isn't text. */
async function readText(file: File): Promise<string> {
  const text = decodeText(await file.arrayBuffer());
  if (text !== null) return text;

  const extension = getExtension(file.name);
  throw new DocumentConversionError(
    file.name,
    extension === '.pdf'
      ? "MDHD can't read PDFs. If you have the original document, add that instead."
      : "There's no text in this file that MDHD can read."
  );
}

/**
 * Reads any supported document and returns it as markdown.
 *
 * Markdown files keep their text and filename, so this is safe to call for
 * every file in an upload batch. Everything else is converted in the browser;
 * the converters are dynamically imported so their ~500 KB of dependencies only
 * load when a user actually imports one. Source files are wrapped in fenced
 * blocks, one section per top-level construct.
 *
 * A file whose name says nothing is opened as plain text if its bytes are text.
 *
 * @param file - The file to read.
 * @returns The markdown body, the filename to store it under (extension
 *   rewritten to `.md` for converted formats), and any conversion warnings.
 * @throws {DocumentConversionError} When the file isn't text, or is damaged.
 */
export async function convertToMarkdown(file: File): Promise<ConvertedDocument> {
  const format = detectFormat(file.name) ?? 'text';

  if (format === 'markdown') {
    return { markdown: await readText(file), filename: file.name, format, warnings: [] };
  }

  const filename = toMarkdownFilename(file.name);
  const title = titleFromFilename(file.name);

  if (format === 'docx') {
    const { docxToMarkdown } = await import('./docx');
    const { markdown, warnings } = await docxToMarkdown(file, title);
    return { markdown, filename, format, warnings };
  }

  return { markdown: await convertBody(file, format, title), filename, format, warnings: [] };
}

/** Runs the converter for a format that yields nothing but markdown. */
async function convertBody(
  file: File,
  format: Exclude<ImportFormat, 'markdown' | 'docx'>,
  title: string
): Promise<string> {
  const extension = getExtension(file.name);

  switch (format) {
    case 'doc': {
      // Plenty of files called .doc are really RTF or HTML that Word saved
      // under the old name, and Word opens them without a word about it.
      const text = decodeText(await file.arrayBuffer());
      if (text?.trimStart().startsWith('{\\rtf')) return convertRtf(text, file.name, title);
      if (text !== null) {
        return /<html|<body|<!doctype html/i.test(text.slice(0, 2000))
          ? convertHtml(text, file.name, title)
          : (await import('./text')).textToMarkdown(text, title);
      }
      return (await import('./doc')).docToMarkdown(file, title);
    }
    case 'odt': {
      const { odtToMarkdown } = await import('./odt');
      return withTitle(await odtToMarkdown(file), title);
    }
    case 'rtf':
      return convertRtf(await readText(file), file.name, title);
    case 'html':
      return convertHtml(await readText(file), file.name, title);
    case 'table': {
      const { delimitedToMarkdown } = await import('./delimited');
      return delimitedToMarkdown(await readText(file), title, extension);
    }
    case 'log': {
      const { logToMarkdown } = await import('./text');
      return logToMarkdown(await readText(file), title);
    }
    case 'code': {
      const { codeToMarkdown } = await import('./code');
      return codeToMarkdown(
        await readText(file),
        file.name,
        detectCodeLanguage(file.name) ?? 'text'
      );
    }
    case 'text': {
      const { textToMarkdown } = await import('./text');
      return textToMarkdown(await readText(file), title, extension);
    }
  }
}

async function withTitle(markdown: string, title: string): Promise<string> {
  const { ensureTitleHeading } = await import('./markdown-cleanup');
  return markdown.trim() ? ensureTitleHeading(markdown, title) : '';
}

async function convertRtf(text: string, filename: string, title: string): Promise<string> {
  const { rtfToMarkdown } = await import('./rtf');
  return withTitle(rtfToMarkdown(text, filename), title);
}

async function convertHtml(text: string, filename: string, title: string): Promise<string> {
  const [{ htmlToMarkdown }, { normalizeMarkdown }] = await Promise.all([
    import('./html'),
    import('./markdown-cleanup'),
  ]);

  try {
    return withTitle(normalizeMarkdown(htmlToMarkdown(text)), title);
  } catch (error) {
    throw new DocumentConversionError(filename, 'Could not read this HTML document', error);
  }
}
