import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, errMsg } from "../lib/api";
import { useAuth } from "../context/AuthContext";

const EMPTY = { name: "", email: "", password: "", role: "agent" };

export default function AdminStaff() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [form, setForm] = useState(EMPTY);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "staff"],
    queryFn: () => api.get("/admin/staff").then((r) => r.data.staff),
  });

  const refresh = () => qc.invalidateQueries({ queryKey: ["admin"] });

  const create = useMutation({
    mutationFn: () => api.post("/admin/staff", form),
    onSuccess: () => { setForm(EMPTY); refresh(); },
  });

  const update = useMutation({
    mutationFn: ({ id, patch }) => api.patch(`/admin/staff/${id}`, patch),
    onSuccess: refresh,
  });

  return (
    <>
      <h2>Staff</h2>

      <form
        className="card stack"
        onSubmit={(e) => { e.preventDefault(); create.mutate(); }}
      >
        <strong>Add a team member</strong>
        <div className="row">
          <input placeholder="Name" value={form.name} onChange={set("name")} required />
          <input type="email" placeholder="Email" value={form.email} onChange={set("email")} required />
          <input
            type="password"
            placeholder="Temporary password (min 8)"
            value={form.password}
            onChange={set("password")}
            minLength={8}
            required
          />
          <select value={form.role} onChange={set("role")}>
            <option value="agent">Agent</option>
            <option value="admin">Admin</option>
          </select>
          <button className="btn" disabled={create.isPending}>Create</button>
        </div>
        {create.isError && <div className="error">{errMsg(create.error)}</div>}
      </form>

      <div className="card">
        {isLoading && <p>Loading…</p>}
        {error && <p className="error">{errMsg(error)}</p>}
        {update.isError && <p className="error">{errMsg(update.error)}</p>}
        {data && (
          <table>
            <thead>
              <tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th></th></tr>
            </thead>
            <tbody>
              {data.map((s) => {
                const self = s._id === user.id;
                return (
                  <tr key={s._id} style={{ opacity: s.active ? 1 : 0.55 }}>
                    <td>{s.name}{self && <span className="muted"> (you)</span>}</td>
                    <td>{s.email}</td>
                    <td>
                      <select
                        value={s.role}
                        disabled={self || update.isPending}
                        onChange={(e) => update.mutate({ id: s._id, patch: { role: e.target.value } })}
                      >
                        <option value="agent">agent</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                    <td><span className={`badge ${s.active ? "resolved" : "closed"}`}>{s.active ? "active" : "disabled"}</span></td>
                    <td>
                      {!self && (
                        <button
                          className="btn ghost"
                          style={{ color: "#111" }}
                          disabled={update.isPending}
                          onClick={() => update.mutate({ id: s._id, patch: { active: !s.active } })}
                        >
                          {s.active ? "Deactivate" : "Reactivate"}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}