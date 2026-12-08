/**
 * Gerador pseudoaleatório determinístico (Mulberry32) com estado serializável.
 * Permite testes estatísticos reproduzíveis e simulação passo a passo pura.
 */
export function normalizeSeed(seed?: number): number {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    return (Math.floor(seed) >>> 0) || 0x9e3779b9;
  }
  return ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) || 1;
}

export function nextRandom(state: number): { value: number; nextState: number } {
  const nextState = (state + 0x6d2b79f5) >>> 0;
  let t = nextState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, nextState };
}

export class SeededRng {
  private state: number;

  constructor(initialState: number) {
    this.state = initialState >>> 0;
  }

  getState(): number {
    return this.state;
  }

  /** Retorna número no intervalo [0, 1) */
  next(): number {
    const res = nextRandom(this.state);
    this.state = res.nextState;
    return res.value;
  }

  /** Retorna true com probabilidade `probability` (0..1) */
  chance(probability: number): boolean {
    if (probability <= 0) return false;
    if (probability >= 1) return true;
    return this.next() < probability;
  }

  /** Retorna inteiro no intervalo [min, max] */
  int(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  /** Escolhe um elemento de acordo com pesos positivos */
  weightedPick<T>(items: T[], weights: number[]): T {
    const total = weights.reduce((acc, w) => acc + Math.max(0, w), 0);
    if (total <= 0) {
      return items[Math.floor(this.next() * items.length)];
    }
    let roll = this.next() * total;
    for (let i = 0; i < items.length; i++) {
      roll -= Math.max(0, weights[i]);
      if (roll <= 0) {
        return items[i];
      }
    }
    return items[items.length - 1];
  }
}
