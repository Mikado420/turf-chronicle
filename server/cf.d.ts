// Cloudflare の部品のうち、server/index.ts が使う所だけの型
declare namespace Cf {
  interface Socket extends WebSocket { serializeAttachment(v: unknown): void; deserializeAttachment(): unknown }
  interface Sql { exec(query: string, ...args: unknown[]): Iterable<Record<string, unknown>> }
  interface Ctx {
    id: { equals(other: unknown): boolean };
    storage: { sql: Sql; transactionSync<T>(f: () => T): T; setAlarm(at: number): Promise<void>; deleteAlarm(): Promise<void> };
    acceptWebSocket(ws: Socket): void;
    getWebSockets(): Socket[];
    setWebSocketAutoResponse(pair: unknown): void;
    getWebSocketAutoResponseTimestamp(ws: Socket): Date | null;
    waitUntil(p: Promise<unknown>): void;
  }
  interface Fetcher { fetch(req: Request | string, init?: RequestInit): Promise<Response> }
  interface Rooms { idFromName(name: string): unknown; get(id: unknown): Fetcher }
  interface KvBox {
    get(key: string, type: "arrayBuffer"): Promise<ArrayBuffer | null>;
    put(key: string, value: ArrayBuffer): Promise<void>;
    delete(key: string): Promise<void>;
    list(o: { prefix: string; cursor?: string }): Promise<{ keys: { name: string }[]; list_complete: boolean; cursor?: string }>;
  }
}
declare const WebSocketPair: new () => { 0: Cf.Socket; 1: Cf.Socket };
declare const WebSocketRequestResponsePair: new (ask: string, answer: string) => object;
declare module "cloudflare:workers" {
  export abstract class DurableObject<E> { protected ctx: Cf.Ctx; protected env: E; constructor(ctx: Cf.Ctx, env: E) }
}
