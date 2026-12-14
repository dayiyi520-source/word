export interface QuoteCutRun {
  text: string;
  kept: boolean;
}

/**
 * Computes which characters in `sourceSentence` were extracted into `counterSentence`
 * so share cards can visually strike through cut filler and highlight kept words.
 *
 * Uses a two-pass strategy:
 * 1. Match contiguous multi-char substrings (>= 2 chars) first, longest first,
 *    preserving natural word phrases even when the counter sentence reorders words
 *    (e.g. 反诘倒装).
 * 2. Match any remaining unmatched characters from `counterSentence` onto unused
 *    positions in `sourceSentence`, preferring positions closest to neighboring matches.
 */
export function computeQuoteCutRuns(
  sourceSentence: string,
  counterSentence: string
): QuoteCutRun[] {
  const src = Array.from(sourceSentence || '');
  if (src.length === 0) return [];

  const cnt = Array.from(counterSentence || '');
  const keptFlags = new Array<boolean>(src.length).fill(false);

  if (cnt.length === 0) {
    return [{ text: sourceSentence, kept: false }];
  }

  const cntMatched = new Array<boolean>(cnt.length).fill(false);
  const cntToSrc = new Array<number>(cnt.length).fill(-1);

  // Pass 1: greedy longest contiguous block matches (length >= 2)
  // Iterate descending by window length so phrase chunks stay intact.
  const maxWin = Math.min(src.length, cnt.length);
  for (let len = maxWin; len >= 2; len--) {
    for (let j = 0; j <= cnt.length - len; j++) {
      let alreadyUsed = false;
      for (let k = 0; k < len; k++) {
        if (cntMatched[j + k]) {
          alreadyUsed = true;
          break;
        }
      }
      if (alreadyUsed) continue;

      // Search from right to left or left to right? Left-to-right is natural,
      // and length >= 2 already prevents stealing single stray chars.
      for (let i = 0; i <= src.length - len; i++) {
        let canUseSrc = true;
        for (let k = 0; k < len; k++) {
          if (keptFlags[i + k] || src[i + k] !== cnt[j + k]) {
            canUseSrc = false;
            break;
          }
        }
        if (canUseSrc) {
          for (let k = 0; k < len; k++) {
            keptFlags[i + k] = true;
            cntMatched[j + k] = true;
            cntToSrc[j + k] = i + k;
          }
          break;
        }
      }
    }
  }

  // Pass 2: anchor-aware single-char matches for remaining chars in counterSentence
  for (let j = 0; j < cnt.length; j++) {
    if (cntMatched[j]) continue;
    const ch = cnt[j];

    // Find nearest matched anchor in counterSentence to bias placement naturally
    let anchorSrcIdx = -1;
    let bestAnchorDist = Infinity;
    for (let k = 0; k < cnt.length; k++) {
      if (cntToSrc[k] >= 0) {
        const d = Math.abs(k - j);
        if (d < bestAnchorDist) {
          bestAnchorDist = d;
          anchorSrcIdx = cntToSrc[k] + (j - k);
        }
      }
    }

    let chosenIdx = -1;
    let bestScore = Infinity;
    for (let i = 0; i < src.length; i++) {
      if (keptFlags[i] || src[i] !== ch) continue;
      const distScore = anchorSrcIdx >= 0 ? Math.abs(i - anchorSrcIdx) : i;
      if (distScore < bestScore) {
        bestScore = distScore;
        chosenIdx = i;
      }
    }

    if (chosenIdx >= 0) {
      keptFlags[chosenIdx] = true;
      cntMatched[j] = true;
      cntToSrc[j] = chosenIdx;
    }
  }

  // Merge adjacent runs with the same `kept` status
  const runs: QuoteCutRun[] = [];
  for (let i = 0; i < src.length; i++) {
    const kept = keptFlags[i];
    const last = runs[runs.length - 1];
    if (last && last.kept === kept) {
      last.text += src[i];
    } else {
      runs.push({ text: src[i], kept });
    }
  }
  return runs;
}
