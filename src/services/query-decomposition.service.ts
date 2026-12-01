export interface QueryDecompositionService {
  decompose(query: string): Promise<string[]>;
}
