import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import "../src/app.js";
import Ticket from "../src/models/Ticket.js";
import TicketEvent from "../src/models/TicketEvent.js";
import Notification from "../src/models/Notification.js";
import { checkSlaBreaches } from "../src/jobs/slaJob.js";
import { startDb, stopDb, clearDb, makeUser, loginAs } from "./helpers.js";

beforeAll(startDb);
afterAll(stopDb);
beforeEach(clearDb);

describe("SLA breach job", () => {
  it("flags an overdue unanswered ticket exactly once and notifies admins", async () => {
    const admin = await makeUser("admin");
    const customer = await loginAs(await makeUser());
    const { ticket } = (await customer.post("/api/tickets").send({ subject: "Urgent thing", body: "help" })).body;

    await Ticket.updateOne({ _id: ticket._id }, { firstResponseDueAt: new Date(Date.now() - 60_000) });

    await checkSlaBreaches();
    await checkSlaBreaches(); // a second run must be a no-op

    const t = await Ticket.findById(ticket._id);
    expect(t.slaBreachedAt).toBeTruthy();
    expect(await TicketEvent.countDocuments({ ticket: ticket._id, type: "sla_breached" })).toBe(1);
    expect(await Notification.countDocuments({ user: admin._id, type: "sla_breach" })).toBe(1);
  });

  it("ignores tickets that were answered in time", async () => {
    const customer = await loginAs(await makeUser());
    const agent = await loginAs(await makeUser("agent"));
    const { ticket } = (await customer.post("/api/tickets").send({ subject: "All good", body: "hi" })).body;
    await agent.post(`/api/tickets/${ticket._id}/messages`).send({ body: "Hello" }).expect(201);
    await Ticket.updateOne({ _id: ticket._id }, { firstResponseDueAt: new Date(Date.now() - 60_000) });

    await checkSlaBreaches();
    expect((await Ticket.findById(ticket._id)).slaBreachedAt).toBeNull();
  });
});