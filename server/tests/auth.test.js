import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { startDb, stopDb, clearDb, makeUser } from "./helpers.js";

beforeAll(startDb);
afterAll(stopDb);
beforeEach(clearDb);

const signup = (over = {}) =>
  request(app).post("/api/auth/register").send({ name: "Sam", email: "sam@test.com", password: "Password123", ...over });

describe("auth", () => {
  it("registers a customer with an httpOnly cookie and never returns the password", async () => {
    const res = await signup();
    expect(res.status).toBe(201);
    expect(res.body.user.password).toBeUndefined();
    expect(res.headers["set-cookie"][0]).toMatch(/HttpOnly/i);
  });

  it("ignores a client-supplied role", async () => {
    const res = await signup({ role: "admin" });
    expect(res.body.user.role).toBe("customer");
  });

  it("rejects a duplicate email with 409", async () => {
    await signup();
    expect((await signup()).status).toBe(409);
  });

  it("returns 401 for a wrong password and for an unknown email", async () => {
    const user = await makeUser();
    const wrong = await request(app).post("/api/auth/login").send({ email: user.email, password: "nope-nope-nope" });
    const unknown = await request(app).post("/api/auth/login").send({ email: "ghost@test.com", password: "Password123" });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(unknown.body.message).toBe(wrong.body.message);
  });

  it("blocks login for a disabled account", async () => {
    const user = await makeUser("agent", { active: false });
    const res = await request(app).post("/api/auth/login").send({ email: user.email, password: "Password123" });
    expect(res.status).toBe(403);
  });

  it("requires a session for /me", async () => {
    expect((await request(app).get("/api/auth/me")).status).toBe(401);
  });
});