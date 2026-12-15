import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';

/**
 * Mutacija, kuri po sėkmės atnaujina nurodytus duomenis.
 * Atnaujinimo nelaukiame – kitaip komponentui persikrovus (pvz. įrašui
 * persikėlus į kitą sąrašą) būtų prarastas kvietėjo onSuccess.
 */
export function useAction<TVars, TRes = unknown>(fn: (v: TVars) => Promise<TRes>, invalidate: QueryKey[]) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      for (const queryKey of invalidate) void qc.invalidateQueries({ queryKey });
    },
  });
}
