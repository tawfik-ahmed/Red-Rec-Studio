import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAppStore } from '../store/appStore';

export const queryKeys = {
  currentUser: ['auth', 'me'],
  accountUsers: ['auth', 'users'],
  snapshot: (month) => month ? ['snapshot', month] : ['snapshot'],
  brandAssets: ['brand-assets'],
  targetClients: ['target-clients']
};

export function useSnapshotMutation(mutationFn, { shouldInvalidate = () => true } = {}) {
  const queryClient = useQueryClient();
  const month = useAppStore((state) => state.month);

  return useMutation({
    mutationFn,
    onSuccess: (result, variables) =>
      shouldInvalidate(result, variables)
        ? queryClient.invalidateQueries({ queryKey: queryKeys.snapshot(month) })
        : undefined
  });
}

export function useCurrentUserQuery() {
  return useQuery({
    queryKey: queryKeys.currentUser,
    queryFn: () => window.redrecAPI.getCurrentUser(),
    retry: false,
    staleTime: 5 * 60_000
  });
}

export function useSnapshotQuery(month, enabled) {
  return useQuery({
    queryKey: queryKeys.snapshot(month),
    queryFn: () => window.redrecAPI.getSnapshot(month),
    enabled,
    staleTime: 30_000
  });
}

export function useBrandAssetsQuery(enabled) {
  return useQuery({
    queryKey: queryKeys.brandAssets,
    queryFn: () => window.redrecAPI.getBrandAssets(),
    enabled,
    staleTime: 15 * 60_000
  });
}

export function useAccountUsersQuery(enabled) {
  return useQuery({
    queryKey: queryKeys.accountUsers,
    queryFn: () => window.redrecAPI.listUsers(),
    enabled,
    staleTime: 30_000
  });
}

export function useTargetClientsQuery() {
  return useQuery({
    queryKey: queryKeys.targetClients,
    queryFn: () => window.redrecAPI.listTargetClients(),
    staleTime: 30_000
  });
}
