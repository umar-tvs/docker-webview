import { Play, Square, Pause, PlayCircle, FileText } from 'lucide-react';
import type { Container, ContainerState } from '../types/container';
import {
  useStartContainer,
  useStopContainer,
  usePauseContainer,
  useUnpauseContainer,
} from '../hooks/useContainers';

interface ContainerRowProps {
  container: Container;
  serialNumber: number;
  onViewLogs: (id: string) => void;
  isSelected: boolean;
}

const stateColors: Record<ContainerState, { bg: string; text: string; dot: string }> = {
  running: { bg: 'bg-green-100', text: 'text-green-800', dot: 'bg-green-500' },
  paused: { bg: 'bg-yellow-100', text: 'text-yellow-800', dot: 'bg-yellow-500' },
  exited: { bg: 'bg-gray-100', text: 'text-gray-800', dot: 'bg-gray-500' },
  created: { bg: 'bg-blue-100', text: 'text-blue-800', dot: 'bg-blue-500' },
  restarting: { bg: 'bg-orange-100', text: 'text-orange-800', dot: 'bg-orange-500' },
  removing: { bg: 'bg-red-100', text: 'text-red-800', dot: 'bg-red-500' },
  dead: { bg: 'bg-red-100', text: 'text-red-800', dot: 'bg-red-500' },
};

export function ContainerRow({ container, serialNumber, onViewLogs, isSelected }: ContainerRowProps) {
  const startMutation = useStartContainer();
  const stopMutation = useStopContainer();
  const pauseMutation = usePauseContainer();
  const unpauseMutation = useUnpauseContainer();

  const state = container.state as ContainerState;
  const colors = stateColors[state] || stateColors.exited;
  const isRunning = state === 'running';
  const isPaused = state === 'paused';
  const isStopped = state === 'exited' || state === 'created' || state === 'dead';
  const isLoading =
    startMutation.isPending ||
    stopMutation.isPending ||
    pauseMutation.isPending ||
    unpauseMutation.isPending;

  const shortId = container.id.substring(0, 12);
  const ports = container.ports
    .filter((p) => p.publicPort)
    .map((p) => `${p.publicPort}:${p.privatePort}`)
    .join(', ');

  return (
    <tr className={`hover:bg-gray-50 ${isSelected ? 'bg-blue-50' : ''}`}>
      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500 text-center">
        {serialNumber}
      </td>
      <td className="px-4 py-3 whitespace-nowrap">
        <button
          onClick={() => onViewLogs(container.id)}
          className="text-sm font-medium text-blue-600 hover:text-blue-800 hover:underline cursor-pointer"
        >
          {container.name}
        </button>
        <div className="text-xs text-gray-500 font-mono">{shortId}</div>
      </td>
      <td className="px-4 py-3 whitespace-nowrap">
        <div className="relative group">
          <div className="text-sm text-gray-900 truncate max-w-[200px] cursor-default">
            {container.image}
          </div>
          {/* Tooltip */}
          <div className="absolute left-0 top-full mt-1 z-50 hidden group-hover:block">
            <div className="bg-gray-900 text-white text-xs rounded px-2 py-1.5 shadow-lg max-w-md break-all">
              {container.image}
            </div>
          </div>
        </div>
      </td>
      <td className="px-4 py-3 whitespace-nowrap">
        <span
          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium ${colors.bg} ${colors.text}`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${colors.dot}`}></span>
          {state}
        </span>
      </td>
      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
        {container.status}
      </td>
      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500 font-mono">
        {ports || '-'}
      </td>
      <td className="px-4 py-3 whitespace-nowrap text-right text-sm font-medium">
        <div className="flex items-center justify-end gap-1">
          {/* View Logs Button */}
          <button
            onClick={() => onViewLogs(container.id)}
            className="p-1 text-gray-400 hover:text-gray-600 rounded hover:bg-gray-100"
            title="View Logs"
          >
            <FileText size={16} />
          </button>

          {/* Start Button */}
          {isStopped && (
            <button
              onClick={() => startMutation.mutate(container.id)}
              disabled={isLoading}
              className="p-1 text-green-500 hover:text-green-700 rounded hover:bg-green-50 disabled:opacity-50"
              title="Start"
            >
              <Play size={16} />
            </button>
          )}

          {/* Stop Button */}
          {(isRunning || isPaused) && (
            <button
              onClick={() => stopMutation.mutate(container.id)}
              disabled={isLoading}
              className="p-1 text-red-500 hover:text-red-700 rounded hover:bg-red-50 disabled:opacity-50"
              title="Stop"
            >
              <Square size={16} />
            </button>
          )}

          {/* Pause Button */}
          {isRunning && (
            <button
              onClick={() => pauseMutation.mutate(container.id)}
              disabled={isLoading}
              className="p-1 text-yellow-500 hover:text-yellow-700 rounded hover:bg-yellow-50 disabled:opacity-50"
              title="Pause"
            >
              <Pause size={16} />
            </button>
          )}

          {/* Unpause Button */}
          {isPaused && (
            <button
              onClick={() => unpauseMutation.mutate(container.id)}
              disabled={isLoading}
              className="p-1 text-green-500 hover:text-green-700 rounded hover:bg-green-50 disabled:opacity-50"
              title="Unpause"
            >
              <PlayCircle size={16} />
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}
