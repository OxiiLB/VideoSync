import express from "express";
import { createServer as createHttpServer } from "node:http";
import { Server } from "socket.io";
import { PROTOCOL_VERSION, type HealthResponse } from "@videosync/protocol";
import pkg from "../package.json" with { type: "json" };

/**
 * Builds the HTTP + Socket.IO server without starting it, so tests can
 * listen on a random port and the entry point can pick the real one.
 */
export function createServer() {
  const app = express();
  const httpServer = createHttpServer(app);
  const io = new Server(httpServer, {
    connectionStateRecovery: {},
  });

  app.get("/health", (_req, res) => {
    const body: HealthResponse = {
      status: "ok",
      version: pkg.version,
      protocolVersion: PROTOCOL_VERSION,
    };
    res.json(body);
  });

  // Rooms (F2) and sync (F3) handlers will be registered here.
  io.on("connection", () => {});

  return { app, httpServer, io };
}
