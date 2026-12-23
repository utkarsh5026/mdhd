import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { DocumentLinkProvider } from '../index';
import MarkdownRender from './markdown-render';

describe('MarkdownRender heading anchors', () => {
  it('gives headings ids that survive sanitization', () => {
    const { container } = render(<MarkdownRender markdown={'## Getting Started\n\ntext'} />);

    expect(container.querySelector('h2')?.id).toBe('getting-started');
  });

  it('deduplicates repeated headings within one render', () => {
    const { container } = render(<MarkdownRender markdown={'## Setup\n\na\n\n## Setup\n\nb'} />);

    const ids = Array.from(container.querySelectorAll('h2')).map((h) => h.id);
    expect(ids).toEqual(['setup', 'setup-1']);
  });

  it('keeps in-page fragment links clickable', () => {
    const { container } = render(<MarkdownRender markdown={'[jump](#getting-started)'} />);

    expect(container.querySelector('a[href="#getting-started"]')).not.toBeNull();
  });
});

describe('MarkdownRender document links', () => {
  it('renders a relative link as an anchor when a host provides wiring', () => {
    const { container } = render(
      <DocumentLinkProvider value={{ basePath: '/docs/a.md', openDocument: () => {} }}>
        <MarkdownRender markdown={'[setup](./setup.md)'} />
      </DocumentLinkProvider>
    );

    const link = container.querySelector('a');
    expect(link).not.toBeNull();
    expect(link?.textContent).toBe('setup');
  });

  it('calls openDocument with the raw href instead of navigating', () => {
    const opened: string[] = [];
    const { container } = render(
      <DocumentLinkProvider
        value={{ basePath: '/docs/guide/a.md', openDocument: (href) => opened.push(href) }}
      >
        <MarkdownRender markdown={'[api](../api.md#usage)'} />
      </DocumentLinkProvider>
    );

    container.querySelector('a')?.click();
    expect(opened).toEqual(['../api.md#usage']);
  });

  it('degrades to plain text when no host wiring is present', () => {
    const { container } = render(<MarkdownRender markdown={'[setup](./setup.md)'} />);

    expect(container.querySelector('a')).toBeNull();
    expect(container.textContent).toContain('setup');
  });

  it('still opens external links in a new tab', () => {
    const { container } = render(<MarkdownRender markdown={'[x](https://example.com)'} />);

    const link = container.querySelector('a');
    expect(link?.getAttribute('href')).toBe('https://example.com');
    expect(link?.getAttribute('target')).toBe('_blank');
    expect(link?.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('strips unsafe schemes', () => {
    const { container } = render(<MarkdownRender markdown={'[x](javascript:alert(1))'} />);

    expect(container.querySelector('a')?.hasAttribute('href')).toBe(false);
  });
});

describe('MarkdownRender HTML and images', () => {
  beforeAll(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      }
    );
  });
  afterAll(() => vi.unstubAllGlobals());

  it('shows HTML tables and hidden details, but never scripts or styles', async () => {
    const { container } = render(
      <MarkdownRender
        markdown={
          '<table><tr><td>cell</td></tr></table>\n\n<details><summary>More</summary>inside</details>\n\n<script>bad()</script>\n\n<style>p{}</style>\n\n<img src="x" onerror="bad()">'
        }
      />
    );

    await waitFor(() => expect(container.querySelector('td')?.textContent).toBe('cell'), {
      timeout: 4000,
    });
    expect(container.querySelector('details')?.textContent).toContain('inside');
    expect(container.textContent).not.toContain('bad()');
    expect(container.textContent).not.toContain('p{}');
    expect(container.innerHTML).not.toContain('onerror');
  });

  describe('expanding a table', () => {
    const markdown = '| Name | Site |\n| --- | --- |\n| Ada | [home](https://example.com) |';
    afterEach(() => window.getSelection()?.removeAllRanges());

    it('opens from the corner button, however small the table', () => {
      render(<MarkdownRender markdown={markdown} />);
      fireEvent.click(screen.getByRole('button', { name: 'Expand table' }));

      expect(screen.getByRole('dialog').querySelector('td')?.textContent).toBe('Ada');
    });

    it('opens from a click on a cell', () => {
      render(<MarkdownRender markdown={markdown} />);
      fireEvent.click(screen.getByText('Ada'));

      expect(screen.queryByRole('dialog')).not.toBeNull();
    });

    it('stays closed for a click on a link or one that ends a selection', () => {
      render(<MarkdownRender markdown={markdown} />);
      fireEvent.click(screen.getByText('home'));
      expect(screen.queryByRole('dialog')).toBeNull();

      const cell = screen.getByText('Ada');
      window.getSelection()?.selectAllChildren(cell);
      fireEvent.click(cell);
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });

  it('gives an image a figure only when it has the paragraph to itself', () => {
    const { container } = render(
      <MarkdownRender markdown={'![alone](a.png)\n\n![one](b.png) ![two](c.png)'} />
    );

    expect(container.querySelectorAll('figure')).toHaveLength(1);
    expect(container.querySelector('p figure')).toBeNull();
    expect(container.querySelectorAll('p img')).toHaveLength(2);
  });
});
