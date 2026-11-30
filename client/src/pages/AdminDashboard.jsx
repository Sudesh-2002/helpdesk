import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { api, errMsg } from "../lib/api";
import { fmtDuration, fmtPercent } from "../lib/format";

function Kpi({ label, value, tone }) {
  return (
    <div className={`kpi ${tone || ""}`}>
      <div className="kpi-value">{value}</div>
      <div className="muted">{label}</div>
    </div>
  );
}

export default function AdminDashboard() {
  const [days, setDays] = useState(30);

  const { data, isLoading, error, isPlaceholderData } = useQuery({
    queryKey: ["admin", "stats", days],
    queryFn: () => api.get("/admin/stats", { params: { days } }).then((r) => r.data),
    placeholderData: keepPreviousData,
  });

  if (isLoading) return <p>Loading…</p>;
  if (error) return <p className="error">{errMsg(error)}</p>;

  const { current, kpis, volume, byPriority, agents } = data;
  const sla = kpis.slaCompliance;
  const slaTone = sla == null ? "" : sla >= 0.9 ? "good" : sla >= 0.7 ? "warn" : "bad";

  return (
    <div style={{ opacity: isPlaceholderData ? 0.6 : 1 }}>
      <div className="row between" style={{ marginBottom: "1rem" }}>
        <h2 style={{ margin: 0 }}>Dashboard</h2>
        <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
        </select>
      </div>

      <div className="kpis">
        <Kpi label="Active tickets" value={current.open + current.pending} />
        <Kpi label="Unassigned" value={current.unassigned} tone={current.unassigned ? "warn" : ""} />
        <Kpi label="Tickets in range" value={kpis.total} />
        <Kpi label="Avg first response" value={fmtDuration(kpis.avgFirstResponseMs)} />
        <Kpi label="SLA compliance" value={fmtPercent(sla)} tone={slaTone} />
        <Kpi label="Avg resolution" value={fmtDuration(kpis.avgResolutionMs)} />
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Tickets created per day</h3>
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={volume}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="date" tickFormatter={(d) => d.slice(5)} minTickGap={24} />
            <YAxis allowDecimals={false} />
            <Tooltip />
            <Line type="monotone" dataKey="count" name="Tickets" stroke="#2563eb" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="grid2">
        <div className="card">
          <h3 style={{ marginTop: 0 }}>By priority</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={byPriority}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="priority" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="count" name="Tickets" fill="#2563eb" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0 }}>Current status</h3>
          <table>
            <tbody>
              {["open", "pending", "resolved", "closed"].map((s) => (
                <tr key={s}>
                  <td style={{ textTransform: "capitalize" }}>{s}</td>
                  <td><strong>{current[s]}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Agents</h3>
        {agents.length === 0 ? (
          <p className="muted">No assigned tickets in this range.</p>
        ) : (
          <table>
            <thead>
              <tr><th>Agent</th><th>Assigned</th><th>Resolved / closed</th><th>Avg first response</th></tr>
            </thead>
            <tbody>
              {agents.map((a) => (
                <tr key={a.id}>
                  <td>{a.name}</td>
                  <td>{a.assigned}</td>
                  <td>{a.resolved}</td>
                  <td>{fmtDuration(a.avgFirstResponseMs)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}