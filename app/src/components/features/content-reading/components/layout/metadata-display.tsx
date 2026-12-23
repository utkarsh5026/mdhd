import type { MarkdownMetadata } from '@/services/section/parsing';

interface MetadataDisplayProps {
  metadata: MarkdownMetadata;
  /** Title already on the page, so the same words aren't shown twice. */
  shownTitle?: string;
}

type MetadataValue = string | number | boolean | string[] | number[] | object | null | undefined;

const formatKey = (key: string): string => {
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/[_-]/g, ' ')
    .replace(/^\w/, (c) => c.toUpperCase())
    .trim();
};

/** Longest value shown. Front matter sometimes carries whole paragraphs. */
const MAX_VALUE = 160;

const formatValue = (value: MetadataValue): string => {
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  const text = Array.isArray(value)
    ? value.map((item) => (typeof item === 'object' ? JSON.stringify(item) : item)).join(', ')
    : typeof value === 'object'
      ? JSON.stringify(value)
      : String(value);
  return text.length > MAX_VALUE ? `${text.slice(0, MAX_VALUE).trimEnd()}…` : text;
};

/** The document's front matter, set small above the first section. */
const MetadataDisplay: React.FC<MetadataDisplayProps> = ({ metadata, shownTitle }) => {
  const entries = Object.entries(metadata).filter(
    ([key, value]) =>
      value !== null &&
      value !== undefined &&
      value !== '' &&
      !(key === 'title' && value === shownTitle)
  );
  if (entries.length === 0) return null;

  return (
    <dl
      dir="auto"
      className="mb-8 flex flex-wrap gap-x-6 gap-y-1 border-b-3 border-line pr-6 pb-5 text-base"
    >
      {entries.map(([key, value]) => (
        <div key={key} className="flex min-w-0 max-w-full gap-1.5">
          <dt className="shrink-0 text-muted-foreground">{formatKey(key)}</dt>
          <dd className="min-w-0 font-bold [overflow-wrap:anywhere]">
            {formatValue(value as MetadataValue)}
          </dd>
        </div>
      ))}
    </dl>
  );
};

export default MetadataDisplay;
