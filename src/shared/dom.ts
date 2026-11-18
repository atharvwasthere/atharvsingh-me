export const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document): T | null =>
  root.querySelector<T>(sel);

export const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document): T[] =>
  Array.from(root.querySelectorAll<T>(sel));

export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

export const saveData = (): boolean =>
  Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);

/** Reads the JSON props a server component left for its island. */
export const props = <T>(el: HTMLElement): T => {
  const node = el.querySelector<HTMLScriptElement>(':scope > script[type="application/json"]');
  if (!node?.textContent) throw new Error(`Island "${el.dataset.island}" has no props`);
  return JSON.parse(node.textContent) as T;
};
