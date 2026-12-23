import { toPng } from 'html-to-image';
import { Check, Copy, Maximize2 } from 'lucide-react';
import React, { useMemo, useRef } from 'react';

import { CodeImageExportDialog } from '@/components/features/image-export';
import { useExportSnippets } from '@/components/features/image-export/context/export-snippets-context';
import { LanguageIcon } from '@/components/features/image-export/utils/language-icons';
import { useMarkdownStyleStore } from '@/components/features/markdown-style/store/markdown-style-store';
import {
  getThemeBackground,
  useCodeDisplaySettingsStore,
  useReadingSettingsStore,
} from '@/components/features/settings';
import type { CodeDisplaySettings } from '@/components/features/settings/store/code-display-settings';
import type { ThemeKey } from '@/components/features/settings/store/code-theme';
import { useThemeMode } from '@/components/shared/theme/store/theme-store';
import { BottomSheet, BottomSheetContent, BottomSheetTitle } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import ExportContextMenu from '@/components/ui/export-context-menu';
import { useCopyToClipboard, useToggle } from '@/hooks';
import { cn } from '@/lib/utils';
import { download, getNearestHeading, toFilename } from '@/utils/download';
import { tryAsync } from '@/utils/error';

import type { TextSizeScale } from '../../utils/text-size-classes';
import CodeMirrorDisplay from './codemirror-display';

const CODE_BLOCK_CONTAINER_CLASSES = {
  rounded: { wrapper: 'rounded-xl border-3 border-line', inner: 'rounded-lg' },
  sharp: { wrapper: 'border-3 border-line', inner: '' },
  bordered: { wrapper: 'rounded-xl', inner: 'rounded-xl' },
} as const;

const CODE_FONT_SIZES: Record<TextSizeScale, string> = {
  xs: '0.75rem',
  sm: '0.8rem',
  base: '0.875rem',
  lg: '1rem',
  xl: '1.125rem',
};

const LANGUAGE_TO_EXT: Record<string, string> = {
  javascript: 'js',
  typescript: 'ts',
  python: 'py',
  ruby: 'rb',
  shell: 'sh',
  bash: 'sh',
  text: 'txt',
  plaintext: 'txt',
};

interface CodeFullscreenSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  code: string;
  language: string;
  title: string;
  backgroundColor: string;
  displaySettings: CodeDisplaySettings;
  themeKey: ThemeKey;
}

const CodeFullscreenSheet: React.FC<CodeFullscreenSheetProps> = ({
  open,
  onOpenChange,
  code,
  language,
  title,
  backgroundColor,
  displaySettings,
  themeKey,
}) => {
  return (
    <BottomSheet open={open} onOpenChange={onOpenChange}>
      <BottomSheetContent>
        <BottomSheetTitle>{title}</BottomSheetTitle>

        {language && (
          <div className="flex items-center justify-center gap-1.5 text-muted-foreground mt-1">
            <LanguageIcon language={language} className="w-4 h-4" />
            <span className="text-sm font-medium lowercase ">{language}</span>
          </div>
        )}

        <div
          className="mt-4 overflow-x-auto rounded-2xl border-3 border-line"
          style={{ backgroundColor }}
        >
          <div className="p-5">
            <CodeMirrorDisplay
              code={code}
              language={language}
              themeKey={themeKey}
              showLineNumbers={displaySettings.showLineNumbers}
              enableCodeFolding={displaySettings.enableCodeFolding}
              enableWordWrap
              fontSize="0.95rem"
              fontFamily={displaySettings.fontFamily}
              fontLigatures={displaySettings.fontLigatures}
              lineHeightValue={displaySettings.lineHeight}
              letterSpacing={displaySettings.letterSpacing}
              className="rounded-xl"
            />
          </div>
        </div>
      </BottomSheetContent>
    </BottomSheet>
  );
};

/**
 * CodeRender — renders fenced code blocks with CodeMirror.
 *
 * Inline code detection is handled at the markdown-render level so this
 * component only mounts for actual block-level code. No DOM traversal needed.
 */
const CodeRender: React.FC<React.ComponentPropsWithoutRef<'code'>> = ({ className, children }) => {
  const { copiedText: copiedCode, copy } = useCopyToClipboard();
  const { state: imageDialogOpen, setTrue: openImageDialog, set: setImageDialogOpen } = useToggle();
  const { state: sheetOpen, setTrue: openSheet, set: setSheetOpen } = useToggle();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const codeBlockRef = useRef<HTMLDivElement>(null);

  const match = /language-([\w+#-]+)/.exec(className ?? '');
  const language = match ? match[1] : '';
  const selectedTheme = useThemeMode();
  const { settings: displaySettings } = useCodeDisplaySettingsStore();
  const textSizeScale = useReadingSettingsStore((s) => s.typography.textSizeScale);
  const codeBlockContainerStyle = useMarkdownStyleStore((s) => s.settings.codeBlockContainerStyle);
  const { codeSnippets } = useExportSnippets();
  const containerClasses = CODE_BLOCK_CONTAINER_CLASSES[codeBlockContainerStyle];

  const codeContent = useMemo(() => {
    return typeof children === 'string'
      ? children.replace(/\n$/, '')
      : React.Children.toArray(children).join('');
  }, [children]);

  const ext = LANGUAGE_TO_EXT[language.toLowerCase()] ?? (language || 'txt');

  const exportItems = [
    {
      label: 'Download as file',
      description: `.${ext} file`,
      onSelect: () => {
        const blob = new Blob([codeContent], { type: 'text/plain;charset=utf-8;' });
        download(
          URL.createObjectURL(blob),
          toFilename(getNearestHeading(wrapperRef.current), ext, 'code'),
          true
        );
      },
    },
    {
      label: 'Image',
      description: 'PNG · 2× resolution',
      onSelect: async () => {
        const el = codeBlockRef.current;
        if (!el) return;

        const dataUrl = await tryAsync(() => toPng(el, { pixelRatio: 2 }), null);
        if (dataUrl)
          download(dataUrl, toFilename(getNearestHeading(wrapperRef.current), 'png', 'code'));
      },
    },
    {
      label: 'Copy with line numbers',
      description: 'Numbered lines',
      onSelect: async () => {
        const lines = codeContent.split('\n');
        const pad = lines.length.toString().length;
        const numbered = lines
          .map((line, i) => `${String(i + 1).padStart(pad, ' ')}  ${line}`)
          .join('\n');
        await copy(numbered);
      },
    },
    {
      label: 'Customize image',
      description: 'Carbon-style export',
      onSelect: openImageDialog,
    },
  ];

  const copyToClipboard = () => copy(codeContent);

  const backgroundColor = getThemeBackground(selectedTheme);

  /**
   * Click-to-zoom, minus the case that made partial copying impossible:
   * drag-selecting inside the block ends with a click, which would open the
   * sheet and discard the selection the reader just made.
   */
  const handleCodeClick = () => {
    const selection = window.getSelection();
    const hasSelectionInBlock =
      selection !== null &&
      !selection.isCollapsed &&
      selection.anchorNode !== null &&
      codeBlockRef.current?.contains(selection.anchorNode);

    if (hasSelectionInBlock) return;
    openSheet();
  };

  return (
    <>
      <ExportContextMenu title={language ? `${language} block` : 'Code block'} items={exportItems}>
        <div
          ref={wrapperRef}
          data-wide
          data-keys
          className={cn('relative my-7 no-swipe', containerClasses.wrapper)}
        >
          {/* Language Label */}
          {displaySettings.showLanguageLabel && language && (
            <div className="absolute top-2 left-3 z-10 flex items-center gap-1.5 text-muted-foreground select-none">
              <LanguageIcon language={language} className="w-3.5 h-3.5" />
              <span className="font-(family-name:--font-ui) text-sm font-bold lowercase">
                {language}
              </span>
            </div>
          )}

          {/* Expand Button — the accessible route to the fullscreen sheet, now
              that clicking the block itself yields to text selection. */}
          <Button
            variant="ghost"
            size="sm"
            onClick={openSheet}
            aria-label="Expand code block"
            title="Expand"
            style={{ backgroundColor }}
            className="absolute top-2 right-12 z-10 h-8 w-8 px-0"
          >
            <Maximize2 className="w-4 h-4 text-muted-foreground" />
          </Button>

          {/* Copy Button */}
          <Button
            variant="ghost"
            size="sm"
            onClick={copyToClipboard}
            aria-label="Copy code"
            title="Copy"
            style={{ backgroundColor }}
            className="absolute top-2 right-2 z-10 gap-2 h-8 px-3"
          >
            <div className="relative">
              <Copy
                className={cn(
                  'w-4 h-4 transition-all duration-300 text-muted-foreground',
                  copiedCode !== null
                    ? 'opacity-0 scale-0 rotate-90'
                    : 'opacity-100 scale-100 rotate-0'
                )}
              />
              <Check
                className={cn(
                  'absolute inset-0 w-4 h-4 transition-all duration-300',
                  copiedCode !== null
                    ? 'opacity-100 scale-100 rotate-0 text-link'
                    : 'opacity-0 scale-0 -rotate-90'
                )}
              />
            </div>
          </Button>

          {/* Code Content */}
          <div
            ref={codeBlockRef}
            className={cn(
              'overflow-hidden px-1 pb-1',
              displaySettings.showLanguageLabel && language ? 'pt-9' : 'pt-1',
              containerClasses.inner
            )}
            style={{ backgroundColor }}
            onClick={handleCodeClick}
          >
            <CodeMirrorDisplay
              code={codeContent}
              language={language}
              themeKey={selectedTheme}
              showLineNumbers={displaySettings.showLineNumbers}
              enableCodeFolding={displaySettings.enableCodeFolding}
              enableWordWrap={displaySettings.enableWordWrap}
              fontSize={CODE_FONT_SIZES[textSizeScale]}
              fontFamily={displaySettings.fontFamily}
              fontLigatures={displaySettings.fontLigatures}
              lineHeightValue={displaySettings.lineHeight}
              letterSpacing={displaySettings.letterSpacing}
              className={containerClasses.inner}
            />
          </div>
        </div>
      </ExportContextMenu>

      {imageDialogOpen && (
        <CodeImageExportDialog
          open={imageDialogOpen}
          onOpenChange={setImageDialogOpen}
          code={codeContent}
          language={language}
          codeSnippets={codeSnippets}
        />
      )}

      <CodeFullscreenSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        code={codeContent}
        language={language}
        title={getNearestHeading(wrapperRef.current) || 'Code block'}
        backgroundColor={backgroundColor}
        displaySettings={displaySettings}
        themeKey={selectedTheme}
      />
    </>
  );
};

export default CodeRender;
