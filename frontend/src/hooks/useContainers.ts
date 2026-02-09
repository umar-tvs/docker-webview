import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getContainers,
  getContainer,
  getLogs,
  startContainer,
  stopContainer,
  pauseContainer,
  unpauseContainer,
} from '../api/client';

export function useContainers() {
  return useQuery({
    queryKey: ['containers'],
    queryFn: getContainers,
    refetchInterval: 5000, // Fallback polling every 5 seconds
  });
}

export function useContainer(id: string) {
  return useQuery({
    queryKey: ['container', id],
    queryFn: () => getContainer(id),
    enabled: !!id,
  });
}

export function useLogs(id: string, tail: number = 100) {
  return useQuery({
    queryKey: ['logs', id, tail],
    queryFn: () => getLogs(id, tail),
    enabled: !!id,
  });
}

export function useStartContainer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: startContainer,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['containers'] });
    },
  });
}

export function useStopContainer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: stopContainer,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['containers'] });
    },
  });
}

export function usePauseContainer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: pauseContainer,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['containers'] });
    },
  });
}

export function useUnpauseContainer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: unpauseContainer,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['containers'] });
    },
  });
}
