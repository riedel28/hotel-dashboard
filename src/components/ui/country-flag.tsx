import { cn } from '@/lib/utils';

// Load only the URLs of the 3x2 SVGs instead of bundling all ~265 React SVG
// components into JS (~200+ kB). Each rendered flag fetches a single tiny
// immutable SVG asset on demand.
const flagModules = import.meta.glob<string>(
  '/node_modules/country-flag-icons/3x2/*.svg',
  { query: '?url', import: 'default', eager: true }
);

const flagUrls: Record<string, string> = {};
for (const [path, url] of Object.entries(flagModules)) {
  const code = path.slice(path.lastIndexOf('/') + 1, -4);
  flagUrls[code] = url;
}

// Callers size the flag as a square (`size-4`), but the artwork is 3:2: the
// width is kept and the height follows it, so the corner radius lands on the
// flag itself and not on an empty square around it.
const flagBox = { height: 'auto', aspectRatio: '3 / 2' };

// A hairline on the flag's own edge: without it a mostly white flag (Japan)
// loses its shape on a light background. Drawn inside and faint, it only
// shades the edge of a coloured flag instead of framing it in grey.
const flagEdge =
  'outline outline-black/10 -outline-offset-1 dark:outline-white/10';

interface CountryFlagProps extends React.HTMLAttributes<HTMLElement> {
  code: string;
  className?: string;
}

export function CountryFlag({
  code,
  className,
  'aria-label': ariaLabel,
  'aria-hidden': ariaHidden,
  ...props
}: CountryFlagProps) {
  const upperCode = code.toUpperCase();
  const src = flagUrls[upperCode];

  if (!src) {
    return (
      <span
        className={cn(
          'inline-block shrink-0 rounded-xs bg-muted',
          flagEdge,
          className
        )}
        style={flagBox}
        aria-hidden={ariaHidden}
        aria-label={ariaHidden ? undefined : (ariaLabel ?? upperCode)}
        title={props.title ?? upperCode}
      />
    );
  }

  return (
    <img
      src={src}
      alt={ariaHidden ? '' : (ariaLabel ?? '')}
      aria-hidden={ariaHidden}
      loading="lazy"
      decoding="async"
      draggable={false}
      className={cn('inline-block shrink-0 rounded-xs', flagEdge, className)}
      style={flagBox}
      {...props}
    />
  );
}
