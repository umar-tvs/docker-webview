import { useEffect, useRef, useState, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { LogEntry, ContainerEvent } from '../types/container';

// Use current host for WebSocket connection (works for both dev and production)
const WS_PROTOCOL = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
const WS_BASE = `${WS_PROTOCOL}//${window.location.host}`;

export function useLogStream(containerId: string | null) {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [connected, setConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<number | null>(null);

  const clearLogs = useCallback(() => {
    setLogs([]);
  }, []);

  useEffect(() => {
    // Clear logs when container changes
    setLogs([]);
    setConnected(false);

    if (!containerId) {
      return;
    }

    let retryCount = 0;
    const maxRetries = 5;

    const connect = () => {
      try {
        const ws = new WebSocket(`${WS_BASE}/ws/logs/${containerId}`);
        wsRef.current = ws;

        ws.onopen = () => {
          setConnected(true);
          retryCount = 0; // Reset retry count on successful connection
        };

        ws.onmessage = (event) => {
          try {
            const logEntry: LogEntry = JSON.parse(event.data);
            setLogs((prev) => [...prev, logEntry]);
          } catch (e) {
            console.error('Failed to parse log entry:', e);
          }
        };

        ws.onerror = () => {
          // Error will trigger onclose, handle reconnection there
        };

        ws.onclose = () => {
          setConnected(false);
          wsRef.current = null;

          // Attempt reconnection with exponential backoff
          if (retryCount < maxRetries) {
            const delay = Math.min(1000 * Math.pow(2, retryCount), 10000);
            retryCount++;
            reconnectTimeoutRef.current = window.setTimeout(connect, delay);
          }
        };
      } catch (e) {
        console.error('Failed to create WebSocket:', e);
      }
    };

    connect();

    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [containerId]);

  return { logs, connected, clearLogs };
}

export function useContainerEvents() {
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    let retryCount = 0;
    const maxRetries = 10;

    const connect = () => {
      if (!mountedRef.current) return;

      try {
        const ws = new WebSocket(`${WS_BASE}/ws/events`);
        wsRef.current = ws;

        ws.onopen = () => {
          if (mountedRef.current) {
            setConnected(true);
            retryCount = 0;
          }
        };

        ws.onmessage = (event) => {
          if (!mountedRef.current) return;
          try {
            const containerEvent: ContainerEvent = JSON.parse(event.data);
            console.log('Container event:', containerEvent);
            queryClient.invalidateQueries({ queryKey: ['containers'] });
          } catch (e) {
            console.error('Failed to parse container event:', e);
          }
        };

        ws.onerror = () => {
          // Error will trigger onclose
        };

        ws.onclose = () => {
          if (!mountedRef.current) return;
          setConnected(false);
          wsRef.current = null;

          // Reconnect with exponential backoff
          if (retryCount < maxRetries) {
            const delay = Math.min(1000 * Math.pow(2, retryCount), 30000);
            retryCount++;
            reconnectTimeoutRef.current = window.setTimeout(connect, delay);
          }
        };
      } catch (e) {
        console.error('Failed to create WebSocket:', e);
      }
    };

    connect();

    return () => {
      mountedRef.current = false;
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [queryClient]);

  return { connected };
}
