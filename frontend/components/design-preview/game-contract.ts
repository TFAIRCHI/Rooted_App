export type SimulationProps = { editor?: boolean };
export const normalizedScore = (earned: number, total: number) => total > 0 ? Math.max(0, Math.min(1000, Math.floor(1000 * earned / total + 0.5))) : 0;
