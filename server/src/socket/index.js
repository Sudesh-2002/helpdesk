import { Server } from "socket.io";
import { parse } from "cookie";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../models/User.js";
import Ticket from "../models/Ticket.js";
import { canViewTicket, isStaff } from "../policies/ticket.policy.js";
import { rooms } from "./rooms.js";

let io;
export const getIO = () => io;

export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: { origin: process.env.CLIENT_URL, credentials: true },
    maxHttpBufferSize: 1e5,
    allowRequest: (req, cb) => {
      const origin = req.headers.origin;
      cb(null, !origin || origin === process.env.CLIENT_URL);
    },
  });

  io.use(async (socket, next) => {
    try {
      const { token } = parse(socket.handshake.headers.cookie || "");
      if (!token) return next(new Error("unauthorized"));
      if (!user || !user.active) return next(new Error("unauthorized"));

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id);
      if (!user) return next(new Error("unauthorized"));

      socket.data.user = user;
      next();
    } catch {
      next(new Error("unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    const user = socket.data.user;
    let lastTyping = 0;

    socket.join(rooms.user(user._id));
    if (isStaff(user)) socket.join(rooms.staff);

    socket.on("ticket:join", async (ticketId, ack = () => {}) => {
      const joined = [...socket.rooms].filter((r) => r.startsWith("ticket:")).length;
      if (joined >= 40) return ack({ ok: false, error: "Too many open tickets" });
      try {
        if (!mongoose.isValidObjectId(ticketId))
          return ack({ ok: false, error: "Invalid ticket id" });

        const ticket = await Ticket.findById(ticketId).select("customer");
        if (!ticket || !canViewTicket(user, ticket))
          return ack({ ok: false, error: "Ticket not found" });

        socket.join(rooms.ticket(ticketId));
        if (isStaff(user)) socket.join(rooms.ticketStaff(ticketId));
        ack({ ok: true });
      } catch (err) {
        console.error(err);
        ack({ ok: false, error: "Server error" });
      }
    });

    socket.on("ticket:leave", (ticketId) => {
      socket.leave(rooms.ticket(ticketId));
      socket.leave(rooms.ticketStaff(ticketId));
    });

    socket.on("typing", ({ ticketId, isTyping } = {}) => {
      const now = Date.now();
      if (isTyping && now - lastTyping < 500) return;
      lastTyping = now;
      const room = rooms.ticket(ticketId);
      if (!socket.rooms.has(room)) return;
      socket.to(room).emit("typing", {
        ticketId: String(ticketId),
        user: { id: user._id, name: user.name },
        isTyping: Boolean(isTyping),
      });
    });
  });

  return io;
}