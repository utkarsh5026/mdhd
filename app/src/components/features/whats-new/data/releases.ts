import type { LucideIcon } from 'lucide-react';
import {
  BookOpen,
  Clock,
  CloudUpload,
  FileText,
  KeyRound,
  LibraryBig,
  Maximize,
  Moon,
  PanelLeft,
  ScrollText,
  WifiOff,
} from 'lucide-react';

/**
 * One thing that changed, written for someone who has never read the diff.
 *
 * Keep `title` to a few words and `description` to a single plain-language
 * sentence — this is a product announcement, not a changelog line.
 */
export interface ReleaseHighlight {
  /** Any `lucide-react` icon component. Rendered in a tinted tile. */
  icon: LucideIcon;
  /** Short label, ideally under ~34 characters so it stays on one line. */
  title: string;
  /** One sentence saying what the user can now do. No jargon, no file paths. */
  description: string;
}

/** A single announcement shown in the "What's new" modal. */
export interface Release {
  /**
   * Stable, unique, sortable identifier — `YYYY-MM-DD-slug`. Changing an
   * existing id re-announces that release to everyone, so only ever add new
   * ones.
   */
  id: string;
  /** Badge text shown next to the wordmark, e.g. `v1.2`. */
  version: string;
  /** ISO date (`YYYY-MM-DD`) the release shipped. */
  date: string;
  /** The headline. Sentence case, no trailing period. */
  title: string;
  /** One line under the headline framing why this release matters. */
  tagline: string;
  /** Between one and three highlights. Three is the maximum by design. */
  highlights: ReleaseHighlight[];
}

/**
 * Every MDHD release, **newest first**.
 *
 * New entries go at the top of this array — the first element is what the
 * modal announces. Maintained by the `/pr` command, which appends a release
 * whenever a pull request is opened.
 */
export const RELEASES: Release[] = [
  {
    id: '2026-12-23-quiet-fullscreen',
    version: 'v1.2.1',
    date: '2026-12-23',
    title: 'Fewer distractions',
    tagline: 'A smaller logo, and a fullscreen bar that stays hidden while you read.',
    highlights: [
      {
        icon: Maximize,
        title: 'The bar waits at the top edge',
        description:
          'Rest the mouse on the top edge of the page, or tap near the top on a phone, to show it.',
      },
      {
        icon: BookOpen,
        title: 'A smaller logo',
        description:
          'It now sits beside the name on the home page and above the time left in a book.',
      },
      {
        icon: Clock,
        title: 'Reading time for the whole shelf',
        description: 'On larger screens, a card on the shelf shows how much you have left to read.',
      },
    ],
  },
  {
    id: '2026-12-23-bookshelf',
    version: 'v1.2',
    date: '2026-12-23',
    title: 'Your documents are on a shelf',
    tagline: 'A new look for finding and reading documents, by day and by night.',
    highlights: [
      {
        icon: LibraryBig,
        title: 'A shelf in place of the sidebar',
        description: 'Pick a book to open it, and look under Tools for search, files and settings.',
      },
      {
        icon: Moon,
        title: 'Day and night themes',
        description:
          'Two themes replace the old collection, and night is charcoal with yellow buttons.',
      },
      {
        icon: FileText,
        title: 'More kinds of files',
        description:
          'You can now add OpenDocument, RTF, older Word, CSV, log and plain text files.',
      },
    ],
  },
  {
    id: '2026-08-17-offline',
    version: 'v1.1',
    date: '2026-08-17',
    title: 'MDHD works without a connection',
    tagline: 'Open it on a plane and everything you have read is still there.',
    highlights: [
      {
        icon: WifiOff,
        title: 'Opens with no internet',
        description:
          'Once you have visited MDHD, it loads and runs from your device even with no connection.',
      },
      {
        icon: KeyRound,
        title: 'You stay signed in',
        description:
          'Losing the network no longer signs you out — your documents and settings stay put.',
      },
      {
        icon: CloudUpload,
        title: 'Catches up when you reconnect',
        description:
          'Reading you do offline, including where you stopped, syncs on its own once you are back.',
      },
    ],
  },
  {
    id: '2026-08-11-whats-new',
    version: 'v1.0',
    date: '2026-08-11',
    title: 'Release notes now live in the app',
    tagline: 'A short summary each time MDHD changes.',
    highlights: [
      {
        icon: ScrollText,
        title: 'Notes when something changes',
        description: 'Open MDHD after an update and a note like this one lists what is new.',
      },
      {
        icon: PanelLeft,
        title: 'Kept in the sidebar',
        description: 'Reopen the notes any time from the icon at the bottom of the sidebar.',
      },
    ],
  },
];

/** The release the modal announces. `RELEASES` is ordered newest first. */
export const LATEST_RELEASE: Release = RELEASES[0];
