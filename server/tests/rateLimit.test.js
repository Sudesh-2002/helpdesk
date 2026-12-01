import { describe, it, expect } from "vitest";
import express from "express";
import request from "supertest";
import { makeLimiter } from "../src/middleware/rateLimit.js";

describe("rate limiter", () => {
  it("returns 429 with a JSON message after the limit", async () => {
    const app = express();
    app.use(makeLimiter({ windowMs: 60_000, max: 3, message: "slow down", skip: () => false }));
    app.get("/", (req, res) => res.json({ ok: true }));

    for (let i = 0; i < 3; i++) await request(app).get("/").expect(200);
    const res = await request(app).get("/");
    expect(res.status).toBe(429);
    expect(res.body.message).toBe("slow down");
  });
});