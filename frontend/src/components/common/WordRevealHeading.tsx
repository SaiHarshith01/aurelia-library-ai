import React from 'react';
import { useWordReveal } from '@/hooks/useMotion';
import { cn } from '@/utils/cn';

/**
 * Editorial word-by-word reveal heading with unsplit screen-reader aria-label.
 * Keeps copy readable instantly when prefers-reduced-motion is enabled.
 */
export function WordRevealHeading({
  text,
  as = 'h1',
  className,
}: {
  text: string;
  as?: 'h1' | 'h2' | 'h3';
  className?: string;
}) {
  const ref = useWordReveal<HTMLHeadingElement>();
  const words = text.split(' ');
  const Tag = as;

  return (
    <Tag ref={ref} aria-label={text} className={cn('word-reveal', className)}>
      {words.map((word, index) => (
        <React.Fragment key={`${word}-${index}`}>
          <span
            aria-hidden="true"
            className="word-reveal__word"
            style={{ '--word-index': index } as React.CSSProperties}
          >
            {word}
          </span>
          {index < words.length - 1 ? ' ' : ''}
        </React.Fragment>
      ))}
    </Tag>
  );
}
