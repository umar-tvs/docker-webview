import { useEffect, useRef, useState, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { LogEntry, ContainerEvent } from '../types/container';

// Use current host for WebSocket connection (works for both dev and production)
const WS_PROTOCOL = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
const WS_BASE = `${WS_PROTOCOL}//${window.location.host}`;

export function useLogStream(containerId: string | null) {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [connected, setConnected] = useState(false);
  const [isLive, setIsLive] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<number | null>(null);
  const shouldReconnectRef = useRef(true);

  const clearLogs = useCallback(() => {
    setLogs([]);
  }, []);

  useEffect(() => {
    // Clear logs when container changes
    setLogs([]);
    setConnected(false);
    setIsLive(false);
    shouldReconnectRef.current = true;

    if (!containerId) {
      return;
    }

    let retryCount = 0;
    const maxRetries = 5;

    const connect = () => {
      if (!shouldReconnectRef.current) return;

      try {
        const ws = new WebSocket(`${WS_BASE}/ws/logs/${containerId}`);
        wsRef.current = ws;

        ws.onopen = () => {
          setConnected(true);
          retryCount = 0; // Reset retry count on successful connection
        };

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            
            // Handle status messages
            if (data.type === 'status') {
              setIsLive(data.isRunning);
              // Don't reconnect for stopped containers
              if (!data.isRunning) {
                shouldReconnectRef.current = false;
              }
              return;
            }
            
            // Handle end message (stream completed for stopped container)
            if (data.type === 'end') {
              shouldReconnectRef.current = false;
              return;
            }
            
            // Handle log entries
            const logEntry: LogEntry = data;
            if (logEntry.message !== undefined) {
              setLogs((prev) => [...prev, logEntry]);
            }
          } catch (e) {
            console.error('Failed to parse message:', e);
          }
        };

        ws.onerror = () => {
          // Error will trigger onclose, handle reconnection there
        };

        ws.onclose = () => {
          setConnected(false);
          wsRef.current = null;

          // Only reconnect if we should (running container or connection error)
          if (shouldReconnectRef.current && retryCount < maxRetries) {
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
      shouldReconnectRef.current = false;
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [containerId]);

  return { logs, connected, isLive, clearLogs };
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
