/** Reads OpenDocument text (`.odt`, from LibreOffice and Google Docs) via HTML. */
import { openContainer } from './container';
import { htmlToMarkdown } from './html';
import { normalizeMarkdown } from './markdown-cleanup';
import { DocumentConversionError } from './types';

const escapeHtml = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Tags to wrap a text style's content in, by style name. */
type StyleTags = Map<string, string[]>;

/** Finds which automatic styles mean bold, italic or strikethrough. */
function readStyles(doc: Document): StyleTags {
  const styles: StyleTags = new Map();
  for (const style of Array.from(doc.getElementsByTagName('style:style'))) {
    const properties = style.getElementsByTagName('style:text-properties')[0];
    if (!properties || style.getAttribute('style:family') !== 'text') continue;

    const tags: string[] = [];
    if (properties.getAttribute('fo:font-weight') === 'bold') tags.push('strong');
    if (properties.getAttribute('fo:font-style') === 'italic') tags.push('em');
    const strike = properties.getAttribute('style:text-line-through-style');
    if (strike && strike !== 'none') tags.push('del');
    styles.set(style.getAttribute('style:name') ?? '', tags);
  }
  return styles;
}

/**
 * Heading level of a paragraph style, following an automatic style to the named
 * one it is based on. Titles, and headings Writer stored as plain paragraphs,
 * are only recognisable this way.
 */
function readHeadingStyle(doc: Document): (name: string) => number {
  const parents = new Map(
    Array.from(doc.getElementsByTagName('style:style'), (style) => [
      style.getAttribute('style:name') ?? '',
      style.getAttribute('style:parent-style-name') ?? '',
    ])
  );
  return (name) => {
    const style = parents.get(name) || name;
    if (style === 'Title') return 1;
    return Number(/^Heading_20_([1-6])$/.exec(style)?.[1] ?? 0);
  };
}

/** Names of list styles whose first level is numbered. */
function readNumberedLists(doc: Document): Set<string> {
  const numbered = new Set<string>();
  for (const list of Array.from(doc.getElementsByTagName('text:list-style'))) {
    if (list.firstElementChild?.tagName === 'text:list-level-style-number') {
      numbered.add(list.getAttribute('style:name') ?? '');
    }
  }
  return numbered;
}

/** Converts a `content.xml` body to HTML the shared converter understands. */
function bodyToHtml(doc: Document): string {
  const styles = readStyles(doc);
  const numberedLists = readNumberedLists(doc);
  const headingLevel = readHeadingStyle(doc);

  const children = (node: Node, ordered = false): string =>
    Array.from(node.childNodes, (child) => render(child, ordered)).join('');

  const render = (node: Node, ordered: boolean): string => {
    if (node.nodeType === Node.TEXT_NODE) return escapeHtml(node.textContent ?? '');
    if (node.nodeType !== Node.ELEMENT_NODE) return '';

    const element = node as Element;
    const attr = (name: string) => element.getAttribute(name) ?? '';

    switch (element.tagName) {
      case 'text:h': {
        const level = Math.min(6, Math.max(1, Number(attr('text:outline-level')) || 1));
        return `<h${level}>${children(element)}</h${level}>`;
      }
      case 'text:p': {
        const level = headingLevel(attr('text:style-name'));
        const tag = level > 0 ? `h${level}` : 'p';
        return `<${tag}>${children(element)}</${tag}>`;
      }
      case 'text:list': {
        // Nested lists carry no style of their own and follow the outer one.
        const name = attr('text:style-name');
        const isOrdered = name ? numberedLists.has(name) : ordered;
        const tag = isOrdered ? 'ol' : 'ul';
        return `<${tag}>${children(element, isOrdered)}</${tag}>`;
      }
      case 'text:list-item':
        return `<li>${children(element, ordered).replace(/^<p>([\s\S]*?)<\/p>/, '$1')}</li>`;
      case 'text:span': {
        const content = children(element);
        const tags = content.trim() ? (styles.get(attr('text:style-name')) ?? []) : [];
        return tags.reduce((inner, tag) => `<${tag}>${inner}</${tag}>`, content);
      }
      case 'text:a':
        return `<a href="${escapeHtml(attr('xlink:href'))}">${children(element)}</a>`;
      case 'text:line-break':
        return '<br>';
      case 'text:tab':
      case 'text:s':
        return ' ';
      case 'table:table':
        return `<table>${children(element)}</table>`;
      case 'table:table-row':
        return `<tr>${children(element)}</tr>`;
      case 'table:table-cell':
        return `<td>${children(element)}</td>`;
      // Machinery and marginalia that would read as stray text.
      case 'text:sequence-decls':
      case 'text:tracked-changes':
      case 'office:annotation':
      case 'office:forms':
      case 'text:note':
        return '';
      default:
        return children(element, ordered);
    }
  };

  const body = doc.getElementsByTagName('office:text')[0];
  if (!body) throw new Error('No text body');
  return children(body);
}

/**
 * Converts an OpenDocument text file to markdown.
 *
 * @param file - The `.odt` file.
 * @returns Normalized markdown, without a guaranteed title.
 * @throws {DocumentConversionError} When the file is damaged or isn't one.
 */
export async function odtToMarkdown(file: File): Promise<string> {
  try {
    const read = await openContainer(await file.arrayBuffer());
    const content = read('content.xml');
    if (!content) throw new Error('No content.xml');

    const xml = new TextDecoder().decode(content);
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    return normalizeMarkdown(htmlToMarkdown(bodyToHtml(doc)));
  } catch (error) {
    throw new DocumentConversionError(file.name, 'Could not read this OpenDocument file', error);
  }
}
