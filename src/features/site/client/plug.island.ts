export const mount = async (el: HTMLElement): Promise<void> => {
  try {
    const { plug } = await import('@lucasmarkes/hairline?plug');
    plug(el, { theme: 'light', label: el.getAttribute('aria-label') ?? undefined });
  } catch {
    el.hidden = true;
  }
};
