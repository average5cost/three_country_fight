import type { ClientMessage, ServerMessage } from '@sgs/shared';

export type ConnectionState = 'connecting' | 'connected' | 'disconnected';

export class GameWsClient {
  private ws: WebSocket | null = null;
  private closedByUser = false;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly onMessage: (msg: ServerMessage) => void,
    private readonly onStatusChange: (status: ConnectionState) => void,
  ) {}

  connect(): void {
    this.closedByUser = false;
    this.onStatusChange('connecting');
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      this.onStatusChange('connected');
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(String(event.data)) as ServerMessage;
        this.onMessage(msg);
      } catch {
        // ignore malformed packet
      }
    };

    ws.onclose = () => {
      this.onStatusChange('disconnected');
      if (!this.closedByUser) {
        this.reconnectTimer = setTimeout(() => this.connect(), 1800);
      }
    };

    ws.onerror = () => {
      ws.close();
    };
  }

  send(msg: ClientMessage): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify(msg));
    return true;
  }

  close(): void {
    this.closedByUser = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.ws?.close();
    this.ws = null;
  }
}
