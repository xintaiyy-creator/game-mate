interface RetrievalResult {
  id: string;
  score: number;
}

interface RRFResult {
  id: string;
  rrfScore: number;
}

function deduplicateResults(results: RetrievalResult[]): RetrievalResult[] {
  const seen = new Set<string>();
  return results.filter((rec) => {
    if (seen.has(rec.id)) {
      return false;
    }
    seen.add(rec.id);
    return true;
  });
}

export function rrfFusion(
  vecotrResult: RetrievalResult[],
  keywordResult: RetrievalResult[],
): RRFResult[] {
  const rrfMap = new Map<string, number>();
  const rrfC = 60;
  const eqVecotrResult = deduplicateResults(vecotrResult);
  if (eqVecotrResult.length > 0) {
    eqVecotrResult.forEach((rec, index) => {
      const oldScore = rrfMap.get(rec.id) ?? 0;
      const rrfScore = 1 / (rrfC + index + 1) + oldScore;
      rrfMap.set(rec.id, rrfScore);
    });
  }
  const eqKeywordResult = deduplicateResults(keywordResult);
  if (eqKeywordResult.length > 0) {
    eqKeywordResult.forEach((rec, index) => {
      const oldScore = rrfMap.get(rec.id) ?? 0;
      const rrfScore = 1 / (rrfC + index + 1) + oldScore;
      rrfMap.set(rec.id, rrfScore);
    });
  }
  const rrfArray: RRFResult[] = Array.from(
    rrfMap.entries(),
    ([id, rrfScore]) => ({ id, rrfScore }),
  );
  return rrfArray.sort((a, b) => b.rrfScore - a.rrfScore);
}

// function deduplicateResults(results: RetrievalResult[]): RetrievalResult[] {
//   const equiMap = new Map<string, number>();
//   results.forEach((rec) => {
//     if (!equiMap.has(rec.id)) {
//       equiMap.set(rec.id, rec.score);
//     }
//   });
//   const rrfArray = Array.from(equiMap.entries(), ([id, score]) => ({
//     id,
//     score,
//   }));
//   return rrfArray;
// }
