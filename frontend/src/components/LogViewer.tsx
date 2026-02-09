import { useState, useEffect, useRef, useMemo } from 'react';
import { X, Download, Trash2, Circle, ArrowDown } from 'lucide-react';
import { useLogStream } from '../hooks/useWebSocket';
import { useContainer } from '../hooks/useContainers';
import { SearchBar } from './SearchBar';
import type { LogEntry } from '../types/container';

interface LogViewerProps {
  containerId: string;
  onClose: () => void;
}

function formatTimestamp(timestamp: string): string {
  try {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      fractionalSecondDigits: 3,
    });
  } catch {
    return '';
  }
}

function highlightText(text: string, search: string): React.ReactNode {
  if (!search) return text;

  const parts = text.split(new RegExp(`(${search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'));

  return parts.map((part, i) =>
    part.toLowerCase() === search.toLowerCase() ? (
      <mark key={i} className="bg-yellow-300 text-black px-0.5 rounded">
        {part}
      </mark>
    ) : (
      part
    )
  );
}

export function LogViewer({ containerId, onClose }: LogViewerProps) {
  const { data: container } = useContainer(containerId);
  const { logs, connected, isLive, clearLogs } = useLogStream(containerId);
  const [search, setSearch] = useState('');
  const [autoScroll, setAutoScroll] = useState(true);
  const logsEndRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Filter logs based on search
  const filteredLogs = useMemo(() => {
    if (!search) return logs;
    return logs.filter((log) =>
      log.message.toLowerCase().includes(search.toLowerCase())
    );
  }, [logs, search]);

  // Auto-scroll to bottom when new logs arrive
  useEffect(() => {
    if (autoScroll && logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [filteredLogs, autoScroll]);

  // Detect manual scroll to disable auto-scroll
  const handleScroll = () => {
    if (containerRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = containerRef.current;
      const isAtBottom = scrollHeight - scrollTop - clientHeight < 50;
      setAutoScroll(isAtBottom);
    }
  };

  const scrollToBottom = () => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    setAutoScroll(true);
  };

  const downloadLogs = () => {
    const content = logs
      .map((log) => `[${log.timestamp}] [${log.stream}] ${log.message}`)
      .join('\n');
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${container?.name || containerId}-logs.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-white rounded-lg shadow flex flex-col h-[600px]">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-3">
          <h3 className="font-semibold text-gray-900">
            {container?.name || 'Container'} Logs
          </h3>
          <div className="flex items-center gap-1.5">
            <Circle
              size={8}
              className={isLive ? 'fill-green-500 text-green-500' : 'fill-gray-400 text-gray-400'}
            />
            <span className="text-xs text-gray-500">
              {isLive ? 'Live' : (connected ? 'Loading...' : 'Static')}
            </span>
          </div>
          <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded">
            {filteredLogs.length} lines
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={downloadLogs}
            disabled={logs.length === 0}
            className="p-1.5 text-gray-400 hover:text-gray-600 rounded hover:bg-gray-100 disabled:opacity-50"
            title="Download logs"
          >
            <Download size={18} />
          </button>
          <button
            onClick={clearLogs}
            disabled={logs.length === 0}
            className="p-1.5 text-gray-400 hover:text-gray-600 rounded hover:bg-gray-100 disabled:opacity-50"
            title="Clear logs"
          >
            <Trash2 size={18} />
          </button>
          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-600 rounded hover:bg-gray-100"
            title="Close"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="px-4 py-2 border-b border-gray-200 flex-shrink-0">
        <SearchBar value={search} onChange={setSearch} />
      </div>

      {/* Logs */}
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-auto bg-gray-900 p-4 font-mono text-sm relative"
      >
        {filteredLogs.length === 0 ? (
          <div className="text-gray-500 text-center py-8">
            {logs.length === 0
              ? 'Waiting for logs...'
              : 'No logs match your search'}
          </div>
        ) : (
          <div className="space-y-0.5">
            {filteredLogs.map((log, index) => (
              <LogLine key={index} log={log} search={search} />
            ))}
            <div ref={logsEndRef} />
          </div>
        )}

        {/* Scroll to bottom button */}
        {!autoScroll && (
          <button
            onClick={scrollToBottom}
            className="absolute bottom-4 right-4 bg-blue-600 text-white p-2 rounded-full shadow-lg hover:bg-blue-700 transition-colors"
            title="Scroll to bottom"
          >
            <ArrowDown size={20} />
          </button>
        )}
      </div>
    </div>
  );
}

interface LogLineProps {
  log: LogEntry;
  search: string;
}

function LogLine({ log, search }: LogLineProps) {
  const isError = log.stream === 'stderr';
  
  return (
    <div className={`flex gap-2 ${isError ? 'text-red-400' : 'text-gray-200'}`}>
      <span className="text-gray-500 select-none flex-shrink-0">
        {formatTimestamp(log.timestamp)}
      </span>
      <span className="break-all whitespace-pre-wrap">
        {highlightText(log.message, search)}
      </span>
    </div>
  );
}
