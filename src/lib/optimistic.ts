import type { DataTag, QueryClient, QueryKey } from '@tanstack/react-query';

export interface OptimisticRollback {
  rollback: () => void;
}

/**
 * Cancels in-flight refetches for a single query, snapshots its cached value,
 * applies `update`, and returns a `rollback` function for `onError`.
 */
export async function optimisticUpdate<
  TQueryKey extends QueryKey,
  TData = TQueryKey extends DataTag<QueryKey, infer T, unknown> ? T : unknown
>(
  queryClient: QueryClient,
  queryKey: TQueryKey,
  update: (current: TData) => TData
): Promise<OptimisticRollback> {
  await queryClient.cancelQueries({ queryKey });
  const previous = queryClient.getQueryData(queryKey);
  queryClient.setQueryData<TData>(queryKey, (current) =>
    current === undefined ? current : update(current)
  );
  return {
    rollback: () => {
      if (previous !== undefined) {
        queryClient.setQueryData(queryKey, () => previous);
      }
    }
  };
}

/**
 * Same as `optimisticUpdate`, but for every cached query matching a prefix
 * (e.g. paginated lists sharing a common list key).
 */
export async function optimisticUpdateQueries<T>(
  queryClient: QueryClient,
  queryKey: QueryKey,
  update: (current: T) => T
): Promise<OptimisticRollback> {
  await queryClient.cancelQueries({ queryKey });
  const previous = queryClient.getQueriesData<T>({ queryKey });
  queryClient.setQueriesData<T>({ queryKey }, (current) =>
    current === undefined ? current : update(current)
  );
  return {
    rollback: () => {
      for (const [key, data] of previous) {
        queryClient.setQueryData(key, data);
      }
    }
  };
}
