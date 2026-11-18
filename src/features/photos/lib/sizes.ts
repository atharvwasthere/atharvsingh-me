type Width = { w: number } | undefined;

const CAP = 1760;
const DESKTOP_GUTTER = 64;
const PHONE_GUTTER = 16;

const round = (n: number) => Math.round(n * 100) / 100;

/**
 * The `sizes` attribute for a composition slot. A slot is `w`% of the composition width; the
 * composition is the viewport minus gutters, capped at 1760px, or the full viewport for a bleed.
 */
export const slotSizes = (desktop: Width, phone: Width, bleed: boolean): string => {
  const parts: string[] = [];
  if (phone) {
    const share = phone.w / 100;
    parts.push(
      bleed
        ? `(max-width:599px) ${round(phone.w)}vw`
        : `(max-width:599px) calc(${round(phone.w)}vw - ${round(2 * PHONE_GUTTER * share)}px)`,
    );
  } else {
    parts.push('(max-width:599px) 1px');
  }
  if (!desktop) return [...parts, '1px'].join(', ');
  const share = desktop.w / 100;
  if (bleed) return [...parts, `${round(desktop.w)}vw`].join(', ');
  return [
    ...parts,
    `(min-width:${CAP + 2 * DESKTOP_GUTTER}px) ${round(CAP * share)}px`,
    `calc(${round(desktop.w)}vw - ${round(2 * DESKTOP_GUTTER * share)}px)`,
  ].join(', ');
};
