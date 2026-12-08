export interface TerminalConnectOptions {
  sessionId: string;
  type: 'local' | 'ssh';
  shell?: string;
  hostId?: string;
  cols?: number;
  rows?: number;
}

export class TerminalSocket {
  /** Live sockets by terminal session id, so other UI (snippets) can type into a terminal without opening a new socket. */
  private static registry = new Map<string, TerminalSocket>();

  /** Send raw keystrokes / text to an already-open terminal session. Returns false if the session isn't connected. */
  public static sendTo(sessionId: string, data: string): boolean {
    const sock = TerminalSocket.registry.get(sessionId);
    if (!sock || !sock.ws || sock.ws.readyState !== WebSocket.OPEN) return false;
    sock.sendData(data);
    return true;
  }

  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private ws: WebSocket | null = null;
  private isClosed = false;
  /** Fired once the backend has actually spawned the PTY/SSH session. */
  public onConnected?: () => void;

  constructor(
    private options: TerminalConnectOptions,
    private onData: (data: Uint8Array | string) => void,
    private onTitle?: (title: string) => void,
    private onClose?: () => void,
    private onError?: (err: string) => void
  ) {}

  public connect(): void {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    const url = `${protocol}//${host}/ws/terminal/${this.options.sessionId}`;

    this.ws = new WebSocket(url);
    this.ws.binaryType = 'arraybuffer';
    TerminalSocket.registry.set(this.options.sessionId, this);

    this.ws.onopen = () => {
      // keep-alive so quiet terminals aren't dropped by idle timeouts
      this.pingTimer = setInterval(() => this.send({ action: 'ping' }), 15000);
      this.send({
        action: 'connect',
        type: this.options.type,
        shell: this.options.shell,
        hostId: this.options.hostId,
        cols: this.options.cols || 80,
        rows: this.options.rows || 24,
      });
    };

    this.ws.onmessage = (event) => {
      if (event.data instanceof ArrayBuffer) {
        this.onData(new Uint8Array(event.data));
      } else if (typeof event.data === 'string') {
        try {
          const json = JSON.parse(event.data);
          if (json.action === 'connected') {
            if (this.onConnected) this.onConnected();
            if (json.title && this.onTitle) {
              this.onTitle(json.title);
            }
          } else if (json.action === 'pong') {
            // keep-alive reply, ignore
          } else if (json.action === 'closed') {
            this.handleClose();
          } else if (json.action === 'error') {
            if (this.onError) this.onError(json.message);
          } else {
            this.onData(event.data);
          }
        } catch {
          this.onData(event.data);
        }
      }
    };

    this.ws.onerror = (e) => {
      if (this.onError) {
        this.onError('WebSocket connection error');
      }
    };

    this.ws.onclose = () => {
      this.handleClose();
    };
  }

  public sendData(data: string): void {
    this.send({
      action: 'data',
      data,
    });
  }

  public resize(cols: number, rows: number): void {
    this.send({
      action: 'resize',
      cols,
      rows,
    });
  }

  private cleanup(): void {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (TerminalSocket.registry.get(this.options.sessionId) === this) {
      TerminalSocket.registry.delete(this.options.sessionId);
    }
  }

  public close(): void {
    this.isClosed = true;
    this.cleanup();
    this.send({ action: 'close' });
    if (this.ws) {
      try {
        this.ws.close();
      } catch (ignored) {}
      this.ws = null;
    }
  }

  private send(obj: any): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(obj));
    }
  }

  private handleClose(): void {
    this.cleanup();
    if (!this.isClosed) {
      this.isClosed = true;
      if (this.onClose) {
        this.onClose();
      }
    }
  }
}
