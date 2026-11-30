import { DeviceInfo, parseDeviceInfo, parseFrames, toHex } from '../protocol/frame';
import { CMD, LightStatus, SMALL_PACKET, Step, TopperMode, info, parseStatus, parseTopper, readSpeed, readTopper, status } from '../protocol/commands';

export const SERVICE = '49535343-fe7d-4ae5-8fa9-9fafd205e455';
export const WRITE_CHAR = '49535343-8841-43f4-a8d4-ecbe34729bb3';
export const NOTIFY_CHAR = '49535343-1e4d-4bd9-ba61-23c647249616';
export const ALT_SERVICE = '5833ff01-9b8b-5191-6142-22a4536ef123';

/**
 * The tested lights don't advertise their name or main service. Each advertises its own UUID,
 * `49535343-<name suffix, bytes swapped>-<product>-5348-9fafd205e455`, which Chrome can only
 * match exactly. Lights not listed here can still be found with "Show all devices".
 */
export const ADVERTISED_SERVICES = [
  '49535343-e228-0752-5348-9fafd205e455', // Hello Fairy-28E2 (curtain)
  '49535343-1a8d-0253-5348-9fafd205e455', // Hello Fairy-8D1A (stars)
];

export type Status = 'disconnected' | 'connecting' | 'connected';

export interface LogEntry {
  at: number;
  dir: 'tx' | 'rx' | 'info' | 'error';
  text: string;
}

export class Cancelled extends Error {
  constructor() {
    super('Cancelled');
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** One Hello Fairy controller reached through Web Bluetooth. */
export class FairyDevice extends EventTarget {
  status: Status = 'disconnected';
  info?: DeviceInfo;
  /** Last state the light reported. */
  state?: LightStatus & { speed?: number; topper?: TopperMode };
  /**
   * Largest write to use. Tested controllers (PBESL14, PBESL18) negotiate the minimum BLE MTU,
   * so every write must fit in 20 bytes. Settings can raise this for controllers that accept more.
   */
  maxPacket = SMALL_PACKET;
  log: LogEntry[] = [];
  private write?: BluetoothRemoteGATTCharacteristic;
  private chain: Promise<unknown> = Promise.resolve();
  private generation = 0;
  private wantConnected = false;

  constructor(readonly device: BluetoothDevice) {
    super();
    device.addEventListener('gattserverdisconnected', () => this.onDisconnect());
  }

  get id() {
    return this.device.id;
  }
  get name() {
    return (this.device.name ?? 'Hello Fairy').trim();
  }

  static supported() {
    return typeof navigator !== 'undefined' && !!navigator.bluetooth;
  }

  static async request(showAll = false): Promise<FairyDevice> {
    const options: RequestDeviceOptions = showAll
      ? { acceptAllDevices: true, optionalServices: [SERVICE, ALT_SERVICE] }
      : {
          filters: [{ namePrefix: 'Hello Fairy' }, { services: [SERVICE] }, ...ADVERTISED_SERVICES.map((u) => ({ services: [u] }))],
          optionalServices: [SERVICE, ALT_SERVICE],
        };
    return new FairyDevice(await navigator.bluetooth.requestDevice(options));
  }

  /** Devices this site was given permission for earlier (Chrome only, may be empty). */
  static async remembered(): Promise<FairyDevice[]> {
    const nav = navigator.bluetooth as Bluetooth & { getDevices?: () => Promise<BluetoothDevice[]> };
    if (!nav.getDevices) return [];
    return (await nav.getDevices()).map((d) => new FairyDevice(d));
  }

  private emit() {
    this.dispatchEvent(new Event('change'));
  }

  addLog(dir: LogEntry['dir'], text: string) {
    this.log.push({ at: Date.now(), dir, text });
    if (this.log.length > 300) this.log.splice(0, this.log.length - 300);
    this.dispatchEvent(new Event('log'));
  }

  async connect() {
    this.wantConnected = true;
    this.status = 'connecting';
    this.emit();
    try {
      const gatt = await this.device.gatt!.connect();
      const svc = await gatt.getPrimaryService(SERVICE);
      this.write = await svc.getCharacteristic(WRITE_CHAR);
      const notify = await svc.getCharacteristic(NOTIFY_CHAR);
      notify.addEventListener('characteristicvaluechanged', (e) => {
        const v = (e.target as BluetoothRemoteGATTCharacteristic).value!;
        this.onNotify(new Uint8Array(v.buffer, v.byteOffset, v.byteLength));
      });
      await notify.startNotifications();
      this.status = 'connected';
      this.addLog('info', `Connected to ${this.name}`);
      this.emit();
      this.requestInfo()
        .catch(() => undefined)
        .then(() => this.requestStatus())
        .catch(() => undefined);
    } catch (e) {
      this.status = 'disconnected';
      this.addLog('error', `Connect failed: ${(e as Error).message}`);
      this.emit();
      throw e;
    }
  }

  disconnect() {
    this.wantConnected = false;
    this.cancel();
    this.device.gatt?.disconnect();
  }

  private async onDisconnect() {
    this.status = 'disconnected';
    this.write = undefined;
    this.addLog('info', 'Disconnected');
    this.emit();
    if (!this.wantConnected) return;
    for (let attempt = 1; attempt <= 3 && this.wantConnected && this.status === 'disconnected'; attempt++) {
      await sleep(1000 * attempt);
      try {
        await this.connect();
      } catch {
        /* retried below */
      }
    }
  }

  private onNotify(bytes: Uint8Array) {
    this.addLog('rx', toHex(bytes));
    for (const f of parseFrames(bytes)) {
      if (f.type === CMD.INFO) {
        this.info = parseDeviceInfo(f.payload);
        this.emit();
      } else if (f.type === CMD.STATUS) {
        const st = parseStatus(f.payload);
        if (st) {
          this.state = { ...this.state, ...st };
          this.emit();
        }
      } else if (f.type === CMD.TOPPER && f.payload.length === 1) {
        this.state = { ...(this.state ?? { on: true, mode: 0, scene: 0, brightness: 0 }), topper: parseTopper(f.payload) };
        this.emit();
      } else if (f.type === CMD.SPEED && f.payload.length === 1) {
        this.state = { ...(this.state ?? { on: true, mode: 0, scene: 0, brightness: 0 }), speed: f.payload[0] };
        this.emit();
      }
      this.dispatchEvent(new CustomEvent('frame', { detail: f }));
    }
  }

  async requestInfo(timeoutMs = 3000): Promise<DeviceInfo> {
    const got = new Promise<DeviceInfo>((resolve, reject) => {
      const onFrame = (e: Event) => {
        const f = (e as CustomEvent).detail;
        if (f.type !== CMD.INFO) return;
        clearTimeout(t);
        this.removeEventListener('frame', onFrame);
        resolve(parseDeviceInfo(f.payload));
      };
      const t = setTimeout(() => {
        this.removeEventListener('frame', onFrame);
        reject(new Error('No reply'));
      }, timeoutMs);
      this.addEventListener('frame', onFrame);
    });
    await this.send([{ data: info(), delayMs: 50 }]);
    return got;
  }

  /** Asks the light for its power, pattern, brightness and speed; replies update `state`. */
  async requestStatus() {
    await this.send([
      { data: status(), delayMs: 150 },
      { data: readSpeed(), delayMs: 150 },
      { data: readTopper(), delayMs: 150 },
    ]);
  }

  /** Stops whatever sequence is being sent. */
  cancel() {
    this.generation++;
  }

  /**
   * Sends steps in order, one at a time. Starting a new send with `replace` cancels any earlier one,
   * so dragging a slider never builds up a backlog.
   */
  send(steps: Step[], opts: { replace?: boolean; onProgress?: (done: number, total: number) => void } = {}) {
    if (opts.replace) this.cancel();
    const gen = this.generation;
    const run = async () => {
      for (let i = 0; i < steps.length; i++) {
        if (gen !== this.generation) throw new Cancelled();
        await this.writeRaw(steps[i].data);
        opts.onProgress?.(i + 1, steps.length);
        if (steps[i].delayMs) await sleep(steps[i].delayMs);
      }
    };
    const p = this.chain.then(run, run);
    this.chain = p.catch(() => undefined);
    return p;
  }

  private async writeRaw(data: Uint8Array) {
    if (!this.write || this.status !== 'connected') throw new Error(`${this.name} is not connected`);
    this.addLog('tx', toHex(data));
    try {
      await this.write.writeValueWithoutResponse(data as BufferSource);
    } catch (e) {
      if (data.length > SMALL_PACKET && this.maxPacket > SMALL_PACKET) {
        this.maxPacket = SMALL_PACKET;
        this.addLog('info', 'Large write rejected; switching to 20-byte packets');
        this.emit();
      }
      throw e;
    }
  }
}
