const keywords: Record<string, [number, number]> = {
  center: [50, 50],
  top: [50, 0],
  bottom: [50, 100],
  left: [0, 50],
  right: [100, 50],
  'top left': [0, 0],
  'top right': [100, 0],
  'bottom left': [0, 100],
  'bottom right': [100, 100],
};

/** Parses a focal point: "50% 30%" (x then y, like CSS object-position) or a keyword such as "top". */
export function parseFocus(focus: string): [number, number] | undefined {
  const value = focus.trim().toLowerCase().replace(/\s+/g, ' ');
  if (keywords[value]) return keywords[value];
  const reversed = value.split(' ').reverse().join(' ');
  if (keywords[reversed]) return keywords[reversed];
  const match = value.match(/^(\d{1,3}(?:\.\d+)?)% (\d{1,3}(?:\.\d+)?)%$/);
  if (!match) return undefined;
  const [x, y] = [Number(match[1]), Number(match[2])];
  return x <= 100 && y <= 100 ? [x, y] : undefined;
}

/**
 * Turns a focal point into a Tailwind object-position class. Values snap to a 10% grid, because those
 * classes are generated ahead of time (@source inline in global.css): the CSP forbids inline styles.
 */
export function focusClass(focus?: string) {
  const point = focus ? parseFocus(focus) : undefined;
  if (!point) return 'object-[50%_50%]';
  const [x, y] = point.map((v) => Math.round(v / 10) * 10);
  return `object-[${x}%_${y}%]`;
}
