export interface TerminalConnectOptions {
  sessionId: string;
  type: 'local' | 'ssh';
  shell?: string;
  hostId?: string;
  cols?: number;
  rows?: number;
}

export class TerminalSocket {
  private ws: WebSocket | null = null;
  private isClosed = false;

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

    this.ws.onopen = () => {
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
            if (json.title && this.onTitle) {
              this.onTitle(json.title);
            }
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

  public close(): void {
    this.isClosed = true;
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
    if (!this.isClosed) {
      this.isClosed = true;
      if (this.onClose) {
        this.onClose();
      }
    }
  }
}
