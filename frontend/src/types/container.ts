export interface Container {
  id: string;
  name: string;
  image: string;
  status: string;
  state: ContainerState;
  created: string;
  ports: Port[];
  labels?: Record<string, string>;
}

export type ContainerState = 'running' | 'paused' | 'exited' | 'created' | 'restarting' | 'removing' | 'dead';

export interface Port {
  privatePort: number;
  publicPort?: number;
  type: string;
  ip?: string;
}

export interface LogEntry {
  timestamp: string;
  stream: 'stdout' | 'stderr';
  message: string;
}

export interface ContainerEvent {
  type: string;
  action: string;
  containerId: string;
  name?: string;
  timestamp: string;
}

export interface APIResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}
