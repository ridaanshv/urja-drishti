"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { Telemetry, DispatchTicket } from "@urja-drishti/shared-types";

interface WebSocketData {
  telemetry: Telemetry[];
  tickets: DispatchTicket[];
  connected: boolean;
}

export function useLiveTelemetry(url: string): WebSocketData {
  const [telemetry, setTelemetry] = useState<Telemetry[]>([]);
  const [tickets, setTickets] = useState<DispatchTicket[]>([]);
  const [connected, setConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      console.log("[WS] Connected to backend");
    };

    ws.onmessage = (event) => {
      try {
        const { channel, data } = JSON.parse(event.data);
        if (channel === "live_telemetry") {
          setTelemetry((prev) => [data, ...prev].slice(0, 200));
        } else if (channel === "live_tickets") {
          setTickets((prev) => [data, ...prev].slice(0, 50));
        }
      } catch (err) {
        console.warn("[WS] Telemetry payload parse warning:", err);
      }
    };

    ws.onclose = () => {
      setConnected(false);
      reconnectTimeoutRef.current = setTimeout(connect, 4000);
    };

    ws.onerror = () => {
      // Backend may be offline or starting up; close socket to trigger reconnect timeout
      try {
        ws.close();
      } catch {}
    };
  }, [url]);

  useEffect(() => {
    connect();
    return () => {
      wsRef.current?.close();
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
    };
  }, [connect]);

  return { telemetry, tickets, connected };
}
