import { $, $$ } from '@/shared/dom';

type Outcome = 'ok' | 'fail';
const CHUNKS = 3;

/** The bulk-download counters demo: three chunk rows, two atomic counters, and a redelivery that is a no-op. */
export const mountCounters = (root: HTMLElement): void => {
  const log = $('#ctr-log', root);
  const total = $('#ctr-t', root);
  const succeeded = $('#ctr-s', root);
  if (!log || !total || !succeeded) return;
  const chunks = $$('.ctr-ch li', root);
  let t = 0;
  let s = 0;
  let rows: Record<string, Outcome> = {};
  let last = '';
  let done = false;

  const show = () => {
    total.textContent = String(t);
    succeeded.textContent = String(s);
    chunks.forEach((li) => {
      li.className = rows[li.dataset.c ?? ''] ?? '';
    });
  };

  const deliver = (c: string, fail = false) => {
    if (done && !rows[c]) {
      log.textContent = 'The job is already collapsed.';
      return;
    }
    if (rows[c]) {
      log.textContent = `Chunk ${c} again: its row already exists, so the conditional write fails and the whole transaction is rejected. Counters stay at ${t} and ${s}.`;
      return;
    }
    rows[c] = fail ? 'fail' : 'ok';
    t++;
    if (!fail) s++;
    last = c;
    show();
    const next =
      t === CHUNKS
        ? ` That equals the chunk count, so this worker collapses the job (${s} of 3 succeeded).`
        : ' Not 3 yet, so this worker just stops.';
    log.textContent = `Chunk ${c}${fail ? ' failed' : ' succeeded'}: chunk row written, terminal +1${fail ? '' : ', succeeded +1'}. The ADD returned ${t}.${next}`;
    if (t === CHUNKS) done = true;
  };

  const reset = () => {
    t = 0;
    s = 0;
    rows = {};
    last = '';
    done = false;
    show();
    log.textContent = 'Reset. Three chunks, nothing written yet.';
  };

  $$<HTMLButtonElement>('[data-ctr]', root).forEach((b) => {
    b.addEventListener('click', () => {
      const k = b.dataset.ctr ?? '';
      if (k === 'reset') return reset();
      if (k !== 're') return deliver(k, Boolean(b.dataset.fail));
      if (!last) {
        log.textContent = 'Nothing has been delivered yet, so there is nothing to redeliver.';
        return;
      }
      deliver(last);
    });
  });
};
