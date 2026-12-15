import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';

/** Mutacija, kuri po sėkmės atnaujina nurodytus duomenis. */
export function useAction<TVars, TRes = unknown>(fn: (v: TVars) => Promise<TRes>, invalidate: QueryKey[]) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => Promise.all(invalidate.map((queryKey) => qc.invalidateQueries({ queryKey }))),
  });
}
