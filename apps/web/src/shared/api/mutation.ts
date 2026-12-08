import { useMutation } from '@tanstack/react-query';

/** A mutation that runs `onSuccess` (usually cache invalidation) after the call succeeds. */
export function useApiMutation<A, R>(fn: (a: A) => Promise<R>, onSuccess: (data: R) => unknown) {
  return useMutation({ mutationFn: fn, onSuccess });
}
