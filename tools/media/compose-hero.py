# The /working-with-me hero: the 1902 Wright glider photo (NASA GPN-2002-000125, public domain), set bottom-right on a
# taller frame whose sky and dune continue the photo's own, so the title has open sky to sit in.
# Usage: python3 tools/media/compose-hero.py handoff/wall/a/wright.webp  (needs pillow + numpy, ffmpeg and cwebp)
# Writes handoff/wall/hero/kittyhawk.png (16:9) and kittyhawk-m.png (1:2, phones); link-local encodes their widths.
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image

GROUND = 0.80  # where the dune starts, as a share of the photo's height


def load(src: str) -> np.ndarray:
    with tempfile.TemporaryDirectory() as tmp:
        png = Path(tmp) / 'src.png'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, str(png)], check=True)
        return np.asarray(Image.open(png).convert('L'), dtype=np.float32) / 255


def compose(p: np.ndarray, w: int, h: int, photo_share: float) -> Image.Image:
    pw = int(w * photo_share)
    ph = int(p.shape[0] * pw / p.shape[1])
    p = np.asarray(Image.fromarray((p * 255).astype(np.uint8)).resize((pw, ph), Image.LANCZOS), dtype=np.float32) / 255
    x0, y0, g0 = w - pw, h - ph, int(ph * GROUND)

    # sky: each photo row's own tone (from its figure-free left edge) carried leftward, the top row's tone carried upward,
    # with grain like the photo's own, so the joins don't show
    edge = np.median(p[:, : max(8, pw // 25)], axis=1)
    rows = np.concatenate([np.full(y0, edge[: ph // 10].mean()), edge]).astype(np.float32)
    rows = np.convolve(np.pad(rows, 40, mode='edge'), np.ones(81) / 81, mode='same')[40:-40]
    grain = float(np.std(p[: ph // 8] - np.median(p[: ph // 8])))
    rng = np.random.default_rng(1902)
    L = (rows[:, None] + rng.normal(0, min(grain, 0.02), (h, w))).astype(np.float32)
    a = (np.clip(np.arange(pw) / (pw * 0.2), 0, 1)[None, :] * np.clip(np.arange(ph) / (ph * 0.3), 0, 1)[:, None]) ** 1.5
    L[y0:, x0:] = L[y0:, x0:] * (1 - a) + p * a
    if x0 > 0:
        # the dune runs on to the left edge: a figure-free stretch of the photo's ground, crossfaded into the photo
        w2, s0 = int(pw * 0.08), int(pw * 0.22)
        band = p[g0:, s0 : s0 + x0 + w2]
        band = np.tile(band, (1, (x0 + w2) // band.shape[1] + 1))[:, : x0 + w2]
        m = np.linspace(0, 1, w2, dtype=np.float32)[None, :]
        ground = np.concatenate([band[:, :x0], band[:, x0:] * (1 - m) + p[g0:, :w2] * m, p[g0:, w2:]], axis=1)
        top = np.clip(np.arange(ph - g0)[:, None] / ((ph - g0) * 0.25), 0, 1)
        L[y0 + g0 :] = L[y0 + g0 :] * (1 - top) + ground * top
    return Image.fromarray((np.clip(L, 0, 1) * 255).astype(np.uint8))


def main() -> None:
    p = load(sys.argv[1])
    out = Path('handoff/wall/hero')
    out.mkdir(parents=True, exist_ok=True)
    compose(p, 2396, 1348, 0.72).save(out / 'kittyhawk.png')
    compose(p, 1080, 2160, 1.0).save(out / 'kittyhawk-m.png')
    print('kittyhawk.png, kittyhawk-m.png')


if __name__ == '__main__':
    main()
