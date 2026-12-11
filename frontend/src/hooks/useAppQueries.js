import { useQuery } from '@tanstack/react-query';

export function useCurrentUserQuery() {
  return useQuery({
    queryKey: ['auth', 'me'],
    queryFn: () => window.redrecAPI.getCurrentUser(),
    retry: false,
    staleTime: 5 * 60_000
  });
}

export function useSnapshotQuery(month, enabled) {
  return useQuery({
    queryKey: ['snapshot', month],
    queryFn: () => window.redrecAPI.getSnapshot(month),
    enabled,
    staleTime: 30_000
  });
}

export function useBrandAssetsQuery(enabled) {
  return useQuery({
    queryKey: ['brand-assets'],
    queryFn: () => window.redrecAPI.getBrandAssets(),
    enabled,
    staleTime: 15 * 60_000
  });
}
