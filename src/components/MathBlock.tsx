import { useMemo } from 'react';
import katex from 'katex';

interface MathBlockProps {
  tex: string;
  display?: boolean;
  className?: string;
}

export function MathBlock({ tex, display = false, className = '' }: MathBlockProps) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(tex, {
        displayMode: display,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return tex;
    }
  }, [tex, display]);

  return (
    <span
      className={className}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
