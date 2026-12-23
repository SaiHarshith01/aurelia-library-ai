import type { Book, CoverPaletteKey } from '@/types';
import { cn } from '@/utils/cn';

interface PaletteStyle {
  bg: string;
  rule: string;
  text: string;
  muted: string;
  accentBar: string;
}

const PALETTES: Record<CoverPaletteKey, PaletteStyle> = {
  teal: {
    bg: 'bg-[#1A4047]',
    rule: 'border-[#C8B085]/35',
    text: 'text-[#F5F1E8]',
    muted: 'text-[#C8D6D8]',
    accentBar: 'bg-[#C8B085]',
  },
  indigo: {
    bg: 'bg-[#1E2B44]',
    rule: 'border-[#D1C4A5]/30',
    text: 'text-[#F4F2EC]',
    muted: 'text-[#BFC8DA]',
    accentBar: 'bg-[#C7A874]',
  },
  ochre: {
    bg: 'bg-[#EDE6D4]',
    rule: 'border-[#5C492B]/25',
    text: 'text-[#1E1C18]',
    muted: 'text-[#5A5243]',
    accentBar: 'bg-[#7A5623]',
  },
  oxblood: {
    bg: 'bg-[#542224]',
    rule: 'border-[#DEC79F]/30',
    text: 'text-[#F7F1E7]',
    muted: 'text-[#D7BDB8]',
    accentBar: 'bg-[#D6BA8A]',
  },
  sage: {
    bg: 'bg-[#31423A]',
    rule: 'border-[#D7C9A6]/30',
    text: 'text-[#F3F2EB]',
    muted: 'text-[#C3CFC8]',
    accentBar: 'bg-[#C4B082]',
  },
  charcoal: {
    bg: 'bg-[#1C212A]',
    rule: 'border-[#B9C1CE]/28',
    text: 'text-[#F3F4F6]',
    muted: 'text-[#B2B9C5]',
    accentBar: 'bg-[#94A3B8]',
  },
  botanical: {
    bg: 'bg-[#224438]',
    rule: 'border-[#D2C29B]/30',
    text: 'text-[#F4F3EC]',
    muted: 'text-[#B9CFC6]',
    accentBar: 'bg-[#CBB381]',
  },
  umber: {
    bg: 'bg-[#3E2F26]',
    rule: 'border-[#DEC9A6]/30',
    text: 'text-[#F5F0E6]',
    muted: 'text-[#D0C1B2]',
    accentBar: 'bg-[#C9A675]',
  },
};

/**
 * Cloth-bound typographic academic edition cover.
 * Ensures zero broken stock URLs and cohesive museum-grade shelf presence.
 */
export function BookCover({
  book,
  size = 'md',
  className,
}: {
  book: Pick<Book, 'title' | 'authors' | 'departmentCode' | 'publicationYear' | 'coverPalette' | 'imprintLabel' | 'edition'>;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const palette = PALETTES[book.coverPalette] ?? PALETTES.teal;
  const primaryAuthor = book.authors[0] ?? 'Unknown Author';

  const paddingClass = {
    xs: 'p-1.5 pl-3',
    sm: 'p-2.5 pl-4',
    md: 'p-5 pl-6',
    lg: 'p-7 pl-9',
  }[size];

  const titleClass = {
    xs: 'text-[7px] leading-[1.15]',
    sm: 'text-[10.5px] leading-[1.2]',
    md: 'text-[17px] leading-[1.18]',
    lg: 'text-[26px] leading-[1.12]',
  }[size];

  return (
    <div
      className={cn(
        'book-cover-cloth aspect-[3/4] w-full select-none rounded-[3px] rounded-l-[2px] flex flex-col justify-between transition-transform duration-300',
        size === 'xs' && 'book-cover-compact',
        size === 'sm' && 'book-cover-compact',
        palette.bg,
        paddingClass,
        className
      )}
      aria-hidden="true"
    >
      {/* Top index hairline */}
      <div className={cn('relative z-10 border-b pb-1 flex items-center justify-between gap-1 min-w-0', palette.rule)}>
        <span
          className={cn(
            'font-mono uppercase truncate',
            palette.muted,
            size === 'xs'
              ? 'text-[6px] tracking-[0.04em]'
              : size === 'sm'
                ? 'text-[7.5px] tracking-[0.08em]'
                : 'text-[9.5px] tracking-[0.12em]'
          )}
        >
          {book.departmentCode}
        </span>
        {size !== 'xs' && size !== 'sm' && (
          <span className={cn('font-mono tabular-nums tracking-[0.06em] shrink-0', palette.muted, 'text-[9.5px]')}>
            {book.publicationYear}
          </span>
        )}
      </div>

      {/* Editorial serif title block */}
      <div className="relative z-10 my-auto py-1 min-w-0">
        {size !== 'xs' && <div className={cn('h-[2px] w-5 mb-2', palette.accentBar)} />}
        <p
          className={cn(
            'font-serif font-medium tracking-[-0.01em] break-words hyphens-auto',
            size === 'xs' ? 'line-clamp-3' : 'line-clamp-4',
            palette.text,
            titleClass
          )}
        >
          {book.title}
        </p>
        {size !== 'xs' && (
          <p
            className={cn(
              'mt-1.5 font-sans line-clamp-1',
              palette.muted,
              size === 'lg' ? 'text-xs tracking-[0.02em]' : size === 'sm' ? 'text-[8.5px]' : 'text-[10.5px]'
            )}
          >
            {primaryAuthor}
            {book.authors.length > 1 ? ' et al.' : ''}
          </p>
        )}
      </div>

      {/* Imprint footer */}
      <div className={cn('relative z-10 border-t pt-1 flex items-center justify-between gap-1 min-w-0', palette.rule)}>
        <span
          className={cn(
            'truncate font-sans tracking-[0.03em] uppercase',
            palette.muted,
            size === 'xs' ? 'text-[5.5px]' : size === 'sm' ? 'text-[6.5px]' : 'text-[8.5px]'
          )}
        >
          {size === 'xs' ? book.publicationYear : book.imprintLabel}
        </span>
        {size === 'lg' && (
          <span className={cn('font-mono text-[8.5px] shrink-0', palette.muted)}>
            {book.edition}
          </span>
        )}
      </div>
    </div>
  );
}
