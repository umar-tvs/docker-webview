import type { APIResponse, Container, LogEntry } from '../types/container';

const API_BASE = '/api';

async function fetchAPI<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });

  const data: APIResponse<T> = await response.json();

  if (!data.success) {
    throw new Error(data.error || 'An error occurred');
  }

  return data.data as T;
}

export async function getContainers(): Promise<Container[]> {
  return fetchAPI<Container[]>('/containers');
}

export async function getContainer(id: string): Promise<Container> {
  return fetchAPI<Container>(`/containers/${id}`);
}

export async function getLogs(id: string, tail: number = 100): Promise<LogEntry[]> {
  return fetchAPI<LogEntry[]>(`/containers/${id}/logs?tail=${tail}`);
}

export async function startContainer(id: string): Promise<void> {
  await fetchAPI(`/containers/${id}/start`, { method: 'POST' });
}

export async function stopContainer(id: string): Promise<void> {
  await fetchAPI(`/containers/${id}/stop`, { method: 'POST' });
}

export async function pauseContainer(id: string): Promise<void> {
  await fetchAPI(`/containers/${id}/pause`, { method: 'POST' });
}

export async function unpauseContainer(id: string): Promise<void> {
  await fetchAPI(`/containers/${id}/unpause`, { method: 'POST' });
}
