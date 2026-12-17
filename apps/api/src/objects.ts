import { DurableObject } from "cloudflare:workers";
import {
  openDatabase,
  withDatabase,
  type Database,
} from "../../../packages/database/repository";
import { app } from "./app";

/** Runs the API. One is enough for a restaurant: it waits on I/O, not CPU. */
export class Api extends DurableObject<Cloudflare.Env> {
  #database?: Database;
  fetch(request: Request) {
    this.#database ??= openDatabase(this.env.HYPERDRIVE.connectionString);
    return withDatabase(this.#database, () => app.fetch(request));
  }
}

/** Guests' sessions are checked again whenever their page reconnects. */
const recheck = 60 * 60 * 1000;

/**
 * One per customer: tells that customer's open pages to fetch their orders
 * again. It carries no order details. Sockets hibernate, so waiting is free.
 */
export class OrderFeed extends DurableObject<Cloudflare.Env> {
  constructor(ctx: DurableObjectState, env: Cloudflare.Env) {
    super(ctx, env);
    // Answers the page's keep-alive without waking the object.
    ctx.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair("ping", "pong"),
    );
  }
  fetch() {
    const { 0: page, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment(Date.now());
    server.send("refresh");
    return new Response(null, { status: 101, webSocket: page });
  }
  refresh() {
    for (const socket of this.ctx.getWebSockets())
      if (Date.now() - socket.deserializeAttachment() > recheck)
        // The page reconnects at once, and refreshes when it does.
        socket.close(1000, "Reconnect");
      else socket.send("refresh");
  }
  webSocketClose(socket: WebSocket) {
    socket.close();
  }
}

/** One per limited action and visitor: a sliding window of recent attempts. */
export class Limiter extends DurableObject<Cloudflare.Env> {
  async take(max: number, window: number) {
    const { storage } = this.ctx;
    const now = Date.now();
    const recent = ((await storage.get<number[]>("attempts")) ?? []).filter(
      (t) => now - t < window,
    );
    if (recent.length >= max) return false;
    await storage.put("attempts", [...recent, now]);
    await storage.setAlarm(now + window);
    return true;
  }
  async clear() {
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }
  alarm() {
    return this.ctx.storage.deleteAll();
  }
}
