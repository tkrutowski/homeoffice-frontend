import { useMutation, useQueryClient } from '@tanstack/vue-query';
import {
  createComputer,
  deleteComputer,
  updateComputer,
  updateComputerStatus,
} from '@/features/device/computers/api/computersApi';
import { deviceKeys } from '@/features/device/_shared/queryKeys';
import type { Computer } from '@/features/device/computers/types';
import type { ActiveStatus } from '@/types/ActiveStatus';

export function useCreateComputerMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (computer: Computer) => createComputer(computer),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: deviceKeys.computers.all() });
    },
  });
}

export function useUpdateComputerMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (computer: Computer) => updateComputer(computer),
    onSuccess: computer => {
      // Zapis idzie od razu po każdej zmianie - następna musi bazować na świeżym stanie, jeszcze przed refetch.
      queryClient.setQueryData<Computer[]>(deviceKeys.computers.list(), list =>
        list?.map(c => (c.id === computer.id && c.computerType === computer.computerType ? computer : c))
      );
      void queryClient.invalidateQueries({ queryKey: deviceKeys.computers.all() });
      if (computer.id) {
        void queryClient.invalidateQueries({ queryKey: deviceKeys.computers.detail(computer.id) });
      }
    },
  });
}

export function useDeleteComputerMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ computerId, type }: { computerId: number; type: 'DESKTOP' | 'LAPTOP' }) =>
      deleteComputer(computerId, type),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: deviceKeys.computers.all() });
    },
  });
}

export function useUpdateComputerStatusMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      computerId,
      status,
      type,
    }: {
      computerId: number;
      status: ActiveStatus;
      type: 'DESKTOP' | 'LAPTOP';
    }) => updateComputerStatus(computerId, status, type),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: deviceKeys.computers.all() });
    },
  });
}
