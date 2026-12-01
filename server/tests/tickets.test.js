import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { startDb, stopDb, clearDb, makeUser, loginAs } from "./helpers.js";
import "../src/app.js";

beforeAll(startDb);
afterAll(stopDb);
beforeEach(clearDb);

const openTicket = async (customer) => {
  const res = await customer.post("/api/tickets").send({ subject: "Cannot log in", body: "Please help", priority: "high" });
  expect(res.status).toBe(201);
  return res.body.ticket;
};

describe("ticket access", () => {
  it("customers only see their own tickets, and others' ids return 404", async () => {
    const a = await loginAs(await makeUser());
    const b = await loginAs(await makeUser());
    const ticket = await openTicket(a);

    expect((await b.get("/api/tickets")).body.total).toBe(0);
    expect((await b.get(`/api/tickets/${ticket._id}`)).status).toBe(404);
    expect((await b.post(`/api/tickets/${ticket._id}/messages`).send({ body: "hi" })).status).toBe(404);
  });

  it("only customers can create tickets", async () => {
    const agent = await loginAs(await makeUser("agent"));
    const res = await agent.post("/api/tickets").send({ subject: "Nope nope", body: "x" });
    expect(res.status).toBe(403);
  });

  it("customers cannot claim tickets", async () => {
    const customer = await loginAs(await makeUser());
    const ticket = await openTicket(customer);
    expect((await customer.patch(`/api/tickets/${ticket._id}/assign`)).status).toBe(403);
  });
});

describe("internal notes", () => {
  it("are hidden from customers", async () => {
    const customer = await loginAs(await makeUser());
    const agent = await loginAs(await makeUser("agent"));
    const ticket = await openTicket(customer);

    await agent.post(`/api/tickets/${ticket._id}/messages`).send({ body: "secret", isInternal: true }).expect(201);

    const forCustomer = await customer.get(`/api/tickets/${ticket._id}`);
    const forAgent = await agent.get(`/api/tickets/${ticket._id}`);
    expect(forCustomer.body.messages).toHaveLength(1); // only the original message
    expect(forAgent.body.messages).toHaveLength(2);
  });

  it("cannot be created by customers", async () => {
    const customer = await loginAs(await makeUser());
    const agent = await loginAs(await makeUser("agent"));
    const ticket = await openTicket(customer);

    await customer.post(`/api/tickets/${ticket._id}/messages`).send({ body: "sneaky", isInternal: true }).expect(201);

    const msgs = (await agent.get(`/api/tickets/${ticket._id}`)).body.messages;
    expect(msgs.at(-1).isInternal).toBe(false);
  });
});

describe("status flow", () => {
  it("agent reply moves open to pending and records first response; customer reply reopens", async () => {
    const customer = await loginAs(await makeUser());
    const agent = await loginAs(await makeUser("agent"));
    const ticket = await openTicket(customer);

    await agent.post(`/api/tickets/${ticket._id}/messages`).send({ body: "On it" }).expect(201);
    let t = (await customer.get(`/api/tickets/${ticket._id}`)).body.ticket;
    expect(t.status).toBe("pending");
    expect(t.firstRespondedAt).toBeTruthy();

    await customer.post(`/api/tickets/${ticket._id}/messages`).send({ body: "Thanks" }).expect(201);
    t = (await customer.get(`/api/tickets/${ticket._id}`)).body.ticket;
    expect(t.status).toBe("open");
  });

  it("rejects messages on a closed ticket", async () => {
    const customer = await loginAs(await makeUser());
    const ticket = await openTicket(customer);
    await customer.patch(`/api/tickets/${ticket._id}/status`).send({ status: "closed" }).expect(200);
    const res = await customer.post(`/api/tickets/${ticket._id}/messages`).send({ body: "hello?" });
    expect(res.status).toBe(409);
  });
});

describe("claiming", () => {
  it("is atomic: two agents claiming at once, exactly one wins", async () => {
    const customer = await loginAs(await makeUser());
    const a1 = await loginAs(await makeUser("agent"));
    const a2 = await loginAs(await makeUser("agent"));
    const ticket = await openTicket(customer);

    const results = await Promise.all([
      a1.patch(`/api/tickets/${ticket._id}/assign`),
      a2.patch(`/api/tickets/${ticket._id}/assign`),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  });
});