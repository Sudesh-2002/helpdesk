import mongoose from "mongoose";
import request from "supertest";
import { MongoMemoryServer } from "mongodb-memory-server";
import app from "../src/app.js";
import User from "../src/models/User.js";

let mongod;

export async function startDb() {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await Promise.all(Object.values(mongoose.models).map((m) => m.init())); // build unique indexes
}

export async function stopDb() {
  await mongoose.disconnect();
  await mongod.stop();
}

export async function clearDb() {
  await Promise.all(Object.values(mongoose.connection.collections).map((c) => c.deleteMany({})));
}

let n = 0;
export const makeUser = (role = "customer", over = {}) =>
  User.create({
    name: `${role} ${++n}`,
    email: `${role}${n}@test.com`,
    password: "Password123",
    role,
    ...over,
  });

// supertest "agent" keeps the cookie between requests, like a browser session
export async function loginAs(user) {
  const agent = request.agent(app);
  await agent.post("/api/auth/login").send({ email: user.email, password: "Password123" }).expect(200);
  return agent;
}

export async function cookieFor(user) {
  const res = await request(app).post("/api/auth/login").send({ email: user.email, password: "Password123" });
  return res.headers["set-cookie"][0].split(";")[0];
}

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));