import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import http from "http";
import { io as connectClient } from "socket.io-client";
import app from "../src/app.js";
import { initSocket } from "../src/socket/index.js";
import { startDb, stopDb, clearDb, makeUser, loginAs, cookieFor, wait } from "./helpers.js";

let server, ioServer, url;
const sockets = [];

beforeAll(async () => {
  await startDb();
  server = http.createServer(app);
  ioServer = initSocket(server);
  await new Promise((r) => server.listen(0, r));
  url = `http://localhost:${server.address().port}`;
});

afterAll(async () => {
  sockets.forEach((s) => s.close());
  await new Promise((r) => ioServer.close(r));
  await stopDb();
});

beforeEach(clearDb);

const connect = (cookie) =>
  new Promise((resolve, reject) => {
    const s = connectClient(url, { extraHeaders: { cookie }, transports: ["websocket"], reconnection: false });
    sockets.push(s);
    s.on("connect", () => resolve(s));
    s.on("connect_error", reject);
  });

const join = (s, id) => new Promise((r) => s.emit("ticket:join", id, r));

describe("sockets", () => {
  it("rejects connections without a valid session", async () => {
    await expect(connect("")).rejects.toThrow("unauthorized");
  });

  it("refuses to let a stranger join someone else's ticket room", async () => {
    const owner = await loginAs(await makeUser());
    const strangerUser = await makeUser();
    const { ticket } = (await owner.post("/api/tickets").send({ subject: "Private", body: "mine" })).body;

    const stranger = await connect(await cookieFor(strangerUser));
    expect((await join(stranger, ticket._id)).ok).toBe(false);
  });

  it("delivers internal notes to staff only", async () => {
    const customerUser = await makeUser();
    const agentUser = await makeUser("agent");
    const customerHttp = await loginAs(customerUser);
    const agentHttp = await loginAs(agentUser);
    const { ticket } = (await customerHttp.post("/api/tickets").send({ subject: "Live test", body: "hi" })).body;

    const customerSock = await connect(await cookieFor(customerUser));
    const agentSock = await connect(await cookieFor(agentUser));
    expect((await join(customerSock, ticket._id)).ok).toBe(true);
    expect((await join(agentSock, ticket._id)).ok).toBe(true);

    const seenByCustomer = [];
    const seenByAgent = [];
    customerSock.on("message:new", (m) => seenByCustomer.push(m.body));
    agentSock.on("message:new", (m) => seenByAgent.push(m.body));

    await agentHttp.post(`/api/tickets/${ticket._id}/messages`).send({ body: "public reply" }).expect(201);
    await agentHttp.post(`/api/tickets/${ticket._id}/messages`).send({ body: "internal note", isInternal: true }).expect(201);
    await wait(300);

    expect(seenByCustomer).toEqual(["public reply"]);
    expect(seenByAgent).toEqual(["public reply", "internal note"]);
  });
});