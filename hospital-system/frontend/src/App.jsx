import React, { useState, useEffect, useCallback } from "react";

// ─── API HELPER ──────────────────────────────────────────────────────────────
const BASE = "http://localhost:8080/api";

async function api(path, opts = {}) {
  const token = localStorage.getItem("token");
  const res = await fetch(`${BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...opts,
  });

  // Always try to parse JSON — if body is empty/malformed show clear message
  let json;
  const text = await res.text();
  if (!text || text.trim() === "") {
    if (!res.ok) throw new Error(`Server error ${res.status} — empty response`);
    return null;
  }
  try {
    json = JSON.parse(text);
  } catch(e) {
    throw new Error(`Server returned invalid response (status ${res.status})`);
  }
  if (!res.ok) throw new Error(json.message || json.error || `Request failed (${res.status})`);
  return json.data;
}

// ─── SMALL SHARED COMPONENTS ─────────────────────────────────────────────────
function SeverityBadge({ level }) {
  const map = {
    CRITICAL: { bg: "#fde8e8", color: "#9b1c1c", border: "#fca5a5" },
    HIGH:     { bg: "#fff3e0", color: "#92400e", border: "#fb923c" },
    MEDIUM:   { bg: "#fffde7", color: "#78350f", border: "#fbbf24" },
    LOW:      { bg: "#ecfdf5", color: "#065f46", border: "#6ee7b7" },
  };
  const s = map[level] || map.LOW;
  return (
    <span style={{ background: s.bg, color: s.color,
      border: `1px solid ${s.border}`, padding: "2px 8px",
      borderRadius: 12, fontSize: 11, fontWeight: 700, letterSpacing: 0.4 }}>
      {level}
    </span>
  );
}

function StatusBadge({ status }) {
  const map = {
    ADMITTED:    { bg: "#dbeafe", color: "#1e40af" },
    IN_QUEUE:    { bg: "#fef9c3", color: "#713f12" },
    DISCHARGED:  { bg: "#dcfce7", color: "#14532d" },
    AVAILABLE:   { bg: "#dcfce7", color: "#14532d" },
    OCCUPIED:    { bg: "#fee2e2", color: "#7f1d1d" },
    RESERVED:    { bg: "#fef3c7", color: "#78350f" },
    MAINTENANCE: { bg: "#f3f4f6", color: "#374151" },
    PENDING:     { bg: "#fef9c3", color: "#713f12" },
    BED_RESERVED:{ bg: "#dbeafe", color: "#1e40af" },
  };
  const s = map[status] || { bg: "#f3f4f6", color: "#374151" };
  return (
    <span style={{ background: s.bg, color: s.color,
      padding: "2px 8px", borderRadius: 12,
      fontSize: 11, fontWeight: 600 }}>
      {(status || "").replace(/_/g, " ")}
    </span>
  );
}

function StatCard({ label, value, icon, color = "#2563eb", sub }) {
  return (
    <div style={{ background: "#fff", border: "1px solid #e5e7eb",
      borderRadius: 12, padding: "16px 20px",
      display: "flex", alignItems: "center", gap: 14,
      boxShadow: "0 1px 3px rgba(0,0,0,0.06)" }}>
      <div style={{ width: 44, height: 44, borderRadius: 10,
        background: color + "18", display: "flex",
        alignItems: "center", justifyContent: "center", fontSize: 22 }}>
        {icon}
      </div>
      <div>
        <div style={{ fontSize: 26, fontWeight: 700, color: "#111827", lineHeight: 1.1 }}>
          {value}
        </div>
        <div style={{ fontSize: 12, color: "#6b7280", marginTop: 2 }}>{label}</div>
        {sub && <div style={{ fontSize: 11, color, marginTop: 1 }}>{sub}</div>}
      </div>
    </div>
  );
}

// ─── FIELD / SELECT helpers used in forms ────────────────────────────────────
function Field({ label, value, onChange, type = "text", step, required, placeholder }) {
  return (
    <div>
      <label style={{ fontSize: 12, color: "#6b7280",
        display: "block", marginBottom: 4, fontWeight: 500 }}>{label}</label>
      <input type={type} step={step} value={value ?? ""}
        required={required} placeholder={placeholder}
        onChange={e => onChange(e.target.value)}
        style={{ width: "100%", padding: "9px 11px",
          border: "1.5px solid #e5e7eb", borderRadius: 8,
          fontSize: 13, boxSizing: "border-box", outline: "none" }}
        onFocus={e => e.target.style.borderColor = "#3b82f6"}
        onBlur={e => e.target.style.borderColor = "#e5e7eb"} />
    </div>
  );
}

function Sel({ label, value, onChange, options }) {
  return (
    <div>
      <label style={{ fontSize: 12, color: "#6b7280",
        display: "block", marginBottom: 4, fontWeight: 500 }}>{label}</label>
      <select value={value ?? ""} onChange={e => onChange(e.target.value)}
        style={{ width: "100%", padding: "9px 11px",
          border: "1.5px solid #e5e7eb", borderRadius: 8,
          fontSize: 13, background: "#fff", outline: "none" }}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </div>
  );
}

function Row2({ children }) {
  const count = React.Children.count(children);
  return (
    <div style={{ display: "grid",
      gridTemplateColumns: `repeat(${count}, 1fr)`,
      gap: 10, marginBottom: 10 }}>
      {children}
    </div>
  );
}

// ─── LOGIN ────────────────────────────────────────────────────────────────────
function LoginPage({ onLogin }) {
  const [form, setForm] = useState({ username: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const set = k => v => setForm(f => ({ ...f, [k]: v }));

  async function submit(e) {
    e.preventDefault();
    setLoading(true); setError("");
    try {
      const data = await api("/auth/login", {
        method: "POST", body: JSON.stringify(form) });
      localStorage.setItem("token", data.token);
      onLogin(data);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }

  const demos = [
    { u: "admin",     p: "Admin@123", role: "Admin",            icon: "🛡️" },
    { u: "dr_kumar",  p: "Admin@123", role: "Doctor",           icon: "👨‍⚕️" },
    { u: "nurse_sita",p: "Admin@123", role: "Nurse",            icon: "👩‍⚕️" },
    { u: "amb_vijay", p: "Admin@123", role: "Ambulance Driver", icon: "🚑" },
  ];

  return (
    <div style={{ minHeight: "100vh", display: "flex",
      alignItems: "center", justifyContent: "center",
      background: "linear-gradient(135deg,#1e3a5f,#0f4c81)" }}>
      <div style={{ width: 420, background: "#fff",
        borderRadius: 20, overflow: "hidden",
        boxShadow: "0 24px 60px rgba(0,0,0,0.3)" }}>
        <div style={{ background: "linear-gradient(135deg,#1e40af,#0369a1)",
          padding: "28px 32px", color: "#fff" }}>
          <div style={{ fontSize: 40, marginBottom: 6 }}>🏥</div>
          <div style={{ fontSize: 22, fontWeight: 700 }}>MediFlow AI</div>
          <div style={{ fontSize: 13, opacity: 0.8, marginTop: 4 }}>
            AI-Powered Hospital Management System
          </div>
        </div>
        <form onSubmit={submit} style={{ padding: "28px 32px" }}>
          {error && (
            <div style={{ background: "#fef2f2", border: "1px solid #fca5a5",
              color: "#dc2626", padding: "10px 14px", borderRadius: 8,
              marginBottom: 16, fontSize: 13 }}>{error}</div>
          )}
          <div style={{ marginBottom: 14 }}>
            <Field label="Username" value={form.username}
              onChange={set("username")} required />
          </div>
          <div style={{ marginBottom: 20 }}>
            <Field label="Password" type="password" value={form.password}
              onChange={set("password")} required />
          </div>
          <button type="submit" disabled={loading}
            style={{ width: "100%", padding: 12,
              background: loading ? "#93c5fd" : "#2563eb",
              color: "#fff", border: "none", borderRadius: 8,
              fontSize: 15, fontWeight: 600,
              cursor: loading ? "not-allowed" : "pointer" }}>
            {loading ? "Signing in…" : "Sign In"}
          </button>
          <div style={{ marginTop: 20, background: "#f8fafc",
            borderRadius: 10, padding: 14 }}>
            <div style={{ fontSize: 12, color: "#9ca3af",
              marginBottom: 10, fontWeight: 500 }}>
              Demo Accounts (click to fill)
            </div>
            <div style={{ display: "grid",
              gridTemplateColumns: "1fr 1fr", gap: 6 }}>
              {demos.map(d => (
                <button key={d.u} type="button"
                  onClick={() => setForm({ username: d.u, password: d.p })}
                  style={{ padding: "7px 10px", background: "#fff",
                    border: "1px solid #e5e7eb", borderRadius: 7,
                    fontSize: 11, cursor: "pointer",
                    textAlign: "left", display: "flex",
                    alignItems: "center", gap: 6 }}>
                  <span style={{ fontSize: 16 }}>{d.icon}</span>
                  <div>
                    <div style={{ fontWeight: 600, color: "#111827" }}>
                      {d.role}
                    </div>
                    <div style={{ color: "#9ca3af" }}>{d.u}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── ADD PATIENT MODAL ────────────────────────────────────────────────────────
function AddPatientModal({ onAdded, onClose }) {
  const depts = ["Emergency","Cardiology","Orthopedics","General",
                 "ICU","Pediatrics","Neurology","Surgery"];
  const bgs   = ["A+","A-","B+","B-","O+","O-","AB+","AB-"];

  const [form, setForm] = useState({
    fullName:"", age:"", gender:"MALE", phone:"", address:"",
    bloodGroup:"A+", emergencyContact:"", department:"Emergency",
    heartRate:"", bloodPressureSys:"", bloodPressureDia:"",
    temperature:"", oxygenSaturation:"", respiratoryRate:"", notes:""
  });
  const [loading,    setLoading]   = useState(false);
  const [result,     setResult]    = useState(null);
  const [bookings,   setBookings]  = useState([]);
  const [usedBooking,setUsedBooking] = useState(null);
  const [formError,  setFormError]  = useState(null);

  const set = k => v => setForm(f => ({ ...f, [k]: v }));

  // Load pending ambulance bookings on mount
  useEffect(() => {
    api("/ambulance/pending").then(data => {
      setBookings(Array.isArray(data) ? data : []);
    }).catch(() => setBookings([]));
  }, []);

  // Pre-fill form from ambulance booking
  function prefillFromBooking(b) {
    const bp = (b.bloodPressure || "120/80").split("/");
    const sys = bp[0]?.trim() || "";
    const dia = bp.length > 1 ? bp[1]?.trim() : "";
    setForm({
      fullName:        b.patientName  || "",
      age:             String(b.patientAge || ""),
      gender:          b.gender       || "MALE",
      phone:           "",
      address:         b.pickupLocation || "",
      bloodGroup:      "A+",
      emergencyContact:"",
      department:      b.department   || "Emergency",
      heartRate:       String(b.heartRate   || ""),
      bloodPressureSys: sys,
      bloodPressureDia: dia,
      temperature:     String(b.temperature || ""),
      oxygenSaturation:String(b.oxygenSat   || ""),
      respiratoryRate: "",
      notes: `Ambulance Booking #${b.id}. Symptoms: ${b.symptoms || "N/A"}. Driver: ${b.driverName || ""}`,
    });
    setUsedBooking(b);
  }

  async function submit(e) {
    e.preventDefault(); setLoading(true);
    try {
      const payload = {
        ...form,
        age:              Number(form.age)              || null,
        heartRate:        Number(form.heartRate)        || null,
        bloodPressureSys: Number(form.bloodPressureSys) || null,
        bloodPressureDia: Number(form.bloodPressureDia) || null,
        temperature:      Number(form.temperature)      || null,
        oxygenSaturation: Number(form.oxygenSaturation) || null,
        respiratoryRate:  Number(form.respiratoryRate)  || null,
      };
      const p = await api("/patients", { method: "POST", body: JSON.stringify(payload) });
      if (usedBooking) {
        api(`/ambulance/bookings/${usedBooking.id}/arrived`, { method:"PUT" }).catch(() => {});
      }
      setResult(p); onAdded();
    } catch (err) {
      setLoading(false);
      // Show error inside modal, not alert popup
      setFormError(err.message || "Failed to register patient. Please check vitals.");
      return;
    }
    finally { setLoading(false); }
  }

  const sevColor = { CRITICAL:"#dc2626", HIGH:"#ea580c", MEDIUM:"#d97706", LOW:"#16a34a" };

  if (result) return (
    <div style={{ padding: 24 }}>
      <div style={{ background: "#f0fdf4", border: "1.5px solid #86efac",
        borderRadius: 12, padding: 20, marginBottom: 20 }}>
        <div style={{ fontSize: 17, fontWeight: 700,
          color: "#14532d", marginBottom: 14 }}>
          ✅ Patient Registered — AI Analysis Complete
        </div>
        <div style={{ display: "grid",
          gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          {[
            ["Patient ID", result.patientId],
            ["Name", result.fullName],
            ["Severity", <SeverityBadge level={result.severityLevel} />],
            ["Score", `${result.severityScore?.toFixed(1)} / 100`],
            ["Predicted Stay", `${result.predictedStayDays} day(s)`],
            ["Bed Assigned", result.bedNumber || "In Queue"],
            ["Doctor", result.doctorName || "Pending"],
            ["Status", <StatusBadge status={result.status} />],
          ].map(([k, v]) => (
            <div key={k} style={{ background: "#fff",
              borderRadius: 8, padding: "10px 14px" }}>
              <div style={{ fontSize: 11, color: "#6b7280" }}>{k}</div>
              <div style={{ fontWeight: 600, marginTop: 3 }}>{v}</div>
            </div>
          ))}
        </div>
      </div>
      <div style={{ display: "flex", gap: 10 }}>
        <button onClick={onClose}
          style={{ flex: 1, padding: 11, background: "#2563eb",
            color: "#fff", border: "none", borderRadius: 8,
            cursor: "pointer", fontWeight: 600 }}>
          Done
        </button>
        <button onClick={() => setResult(null)}
          style={{ flex: 1, padding: 11, background: "#f3f4f6",
            border: "1px solid #d1d5db", borderRadius: 8, cursor: "pointer" }}>
          Add Another
        </button>
      </div>
    </div>
  );

  return (
    <form onSubmit={submit}
      style={{ padding: 24, maxHeight: "78vh", overflowY: "auto" }}>
      <div style={{ fontWeight: 700, fontSize: 15,
        marginBottom: 16, color: "#111827" }}>
        🏥 New Patient — AI will auto-compute severity, stay &amp; bed
      </div>

      {/* Pending Ambulance Bookings Banner */}
      {bookings.length > 0 && (
        <div style={{ background:"#fff7ed", border:"1.5px solid #fb923c",
          borderRadius:10, padding:14, marginBottom:16 }}>
          <div style={{ fontWeight:700, fontSize:13, color:"#9a3412",
            marginBottom:10, display:"flex", alignItems:"center", gap:6 }}>
            🚑 Pending Ambulance Bookings — Click to auto-fill form
          </div>
          <div style={{ display:"flex", flexDirection:"column", gap:7 }}>
            {bookings.map(b => (
              <div key={b.id}
                onClick={() => prefillFromBooking(b)}
                style={{ background: usedBooking?.id===b.id ? "#fff7ed":"#fff",
                  border: usedBooking?.id===b.id
                    ? "2px solid #f97316":"1px solid #fed7aa",
                  borderRadius:8, padding:"9px 12px", cursor:"pointer",
                  display:"flex", alignItems:"center", gap:10,
                  transition:"all 0.15s" }}
                onMouseEnter={e => e.currentTarget.style.background="#fff7ed"}
                onMouseLeave={e => e.currentTarget.style.background=
                  usedBooking?.id===b.id ? "#fff7ed":"#fff"}>
                <div style={{ fontSize:20 }}>🚑</div>
                <div style={{ flex:1 }}>
                  <div style={{ fontWeight:600, fontSize:13 }}>
                    {b.patientName}
                    {b.severityLevel && (
                      <span style={{ marginLeft:8, background:sevColor[b.severityLevel]+"20",
                        color:sevColor[b.severityLevel], padding:"1px 7px",
                        borderRadius:8, fontSize:11, fontWeight:700 }}>
                        {b.severityLevel}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize:11, color:"#9ca3af", marginTop:2 }}>
                    {b.department} · Age {b.patientAge||"?"} ·
                    BP: {b.bloodPressure||"?"} · SpO₂: {b.oxygenSat||"?"}% ·
                    Temp: {b.temperature||"?"}°C
                  </div>
                  {b.symptoms && (
                    <div style={{ fontSize:11, color:"#6b7280", marginTop:2 }}>
                      Symptoms: {b.symptoms}
                    </div>
                  )}
                </div>
                <div style={{ fontSize:11, fontWeight:600,
                  color: usedBooking?.id===b.id ? "#ea580c":"#9ca3af",
                  flexShrink:0 }}>
                  {usedBooking?.id===b.id ? "✅ Selected":"Click to fill"}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {usedBooking && (
        <div style={{ background:"#f0fdf4", border:"1px solid #86efac",
          borderRadius:8, padding:"8px 12px", marginBottom:12,
          fontSize:12, color:"#14532d", display:"flex",
          justifyContent:"space-between", alignItems:"center" }}>
          ✅ Form pre-filled from Ambulance Booking #{usedBooking.id}
          — review and complete missing fields below
          <button onClick={() => { setUsedBooking(null);
            setForm({ fullName:"", age:"", gender:"MALE", phone:"",
              address:"", bloodGroup:"A+", emergencyContact:"",
              department:"Emergency", heartRate:"", bloodPressureSys:"",
              bloodPressureDia:"", temperature:"", oxygenSaturation:"",
              respiratoryRate:"", notes:"" }); }}
            style={{ background:"none", border:"none",
              cursor:"pointer", color:"#16a34a", fontSize:13 }}>
            ✕ Clear
          </button>
        </div>
      )}

      <div style={{ fontSize: 11, fontWeight: 600, color: "#6b7280",
        marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.5 }}>
        Patient Details
      </div>
      <Row2>
        <Field label="Full Name *" value={form.fullName}
          onChange={set("fullName")} required />
        <Field label="Age *" type="number" value={form.age}
          onChange={set("age")} required />
      </Row2>
      <Row2>
        <Sel label="Gender" value={form.gender} onChange={set("gender")}
          options={[["MALE","Male"],["FEMALE","Female"],["OTHER","Other"]]} />
        <Sel label="Blood Group" value={form.bloodGroup}
          onChange={set("bloodGroup")}
          options={bgs.map(g => [g, g])} />
        <Sel label="Department *" value={form.department}
          onChange={set("department")}
          options={depts.map(d => [d, d])} />
      </Row2>
      <Row2>
        <Field label="Phone" value={form.phone} onChange={set("phone")} />
        <Field label="Emergency Contact" value={form.emergencyContact}
          onChange={set("emergencyContact")} />
      </Row2>

      <div style={{ fontSize: 11, fontWeight: 600, color: "#6b7280",
        margin: "12px 0 8px", textTransform: "uppercase", letterSpacing: 0.5 }}>
        🩺 Vitals (used for AI severity classification)
      </div>
      <Row2>
        <Field label="Heart Rate (bpm) *" type="number"
          value={form.heartRate} onChange={set("heartRate")} required />
        <Field label="BP Systolic *" type="number"
          value={form.bloodPressureSys} onChange={set("bloodPressureSys")} required />
        <Field label="BP Diastolic *" type="number"
          value={form.bloodPressureDia} onChange={set("bloodPressureDia")} required />
      </Row2>
      <Row2>
        <Field label="Temperature °C *" type="number" step="0.1"
          value={form.temperature} onChange={set("temperature")} required />
        <Field label="SpO₂ % *" type="number"
          value={form.oxygenSaturation} onChange={set("oxygenSaturation")} required />
        <Field label="Respiratory Rate *" type="number"
          value={form.respiratoryRate} onChange={set("respiratoryRate")} required />
      </Row2>

      <div style={{ marginBottom: 14 }}>
        <label style={{ fontSize: 12, color: "#6b7280",
          display: "block", marginBottom: 4, fontWeight: 500 }}>Notes</label>
        <textarea value={form.notes} onChange={e => set("notes")(e.target.value)}
          rows={2} style={{ width: "100%", padding: "8px 11px",
            border: "1.5px solid #e5e7eb", borderRadius: 8,
            fontSize: 13, boxSizing: "border-box", resize: "vertical" }} />
      </div>

      {formError && (
        <div style={{ background:"#fef2f2", border:"1px solid #fca5a5",
          borderRadius:8, padding:"10px 14px", marginBottom:12,
          fontSize:13, color:"#dc2626",
          display:"flex", justifyContent:"space-between", alignItems:"center" }}>
          <span>⚠️ {formError}</span>
          <button onClick={() => setFormError(null)}
            style={{ background:"none", border:"none", cursor:"pointer",
              color:"#dc2626", fontSize:16, padding:"0 4px" }}>✕</button>
        </div>
      )}

      <div style={{ background: "#eff6ff", borderRadius: 8,
        padding: "10px 14px", marginBottom: 16,
        fontSize: 12, color: "#1e40af" }}>
        🤖 AI Pipeline: KNN Triage → Random Forest Stay Prediction
        → Genetic Algorithm Bed Allocation → RL Doctor Assignment
      </div>

      <div style={{ display: "flex", gap: 10 }}>
        <button type="submit" disabled={loading}
          style={{ flex: 1, padding: 11, background: "#2563eb",
            color: "#fff", border: "none", borderRadius: 8,
            cursor: loading ? "not-allowed" : "pointer",
            fontWeight: 600, opacity: loading ? 0.7 : 1 }}>
          {loading ? "Running AI…" : "Register Patient"}
        </button>
        <button type="button" onClick={onClose}
          style={{ padding: "11px 20px", background: "#f3f4f6",
            border: "1px solid #d1d5db", borderRadius: 8, cursor: "pointer" }}>
          Cancel
        </button>
      </div>
    </form>
  );
}

// ─── PATIENT TABLE ────────────────────────────────────────────────────────────
function PatientTable({ patients, onDischarge, canDischarge }) {
  const [q, setQ] = useState("");
  const filtered = patients.filter(p =>
    [p.fullName, p.patientId, p.department, p.status]
      .some(v => v?.toLowerCase().includes(q.toLowerCase()))
  );

  return (
    <div>
      <input value={q} onChange={e => setQ(e.target.value)}
        placeholder="🔍  Search by name, ID, department…"
        style={{ width: "100%", padding: "9px 14px",
          border: "1.5px solid #e5e7eb", borderRadius: 8,
          fontSize: 13, marginBottom: 14, boxSizing: "border-box" }} />
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead>
            <tr style={{ background: "#f8fafc", borderBottom: "2px solid #e5e7eb" }}>
              {["ID","Name","Age","Dept","Severity","Score","Stay","Bed",
                "Doctor","Status","HR","BP","SpO₂", canDischarge && "Action"]
                .filter(Boolean)
                .map(h => (
                  <th key={h} style={{ padding: "9px 11px", textAlign: "left",
                    fontSize: 11, fontWeight: 600, color: "#6b7280",
                    whiteSpace: "nowrap" }}>{h}</th>
                ))}
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr><td colSpan={14}
                style={{ padding: 32, textAlign: "center", color: "#9ca3af" }}>
                No patients found
              </td></tr>
            ) : filtered.map(p => (
              <tr key={p.id}
                style={{ borderBottom: "1px solid #f3f4f6", cursor: "default" }}
                onMouseEnter={e => e.currentTarget.style.background = "#f9fafb"}
                onMouseLeave={e => e.currentTarget.style.background = ""}>
                <td style={{ padding: "9px 11px", fontFamily: "monospace",
                  fontSize: 12, color: "#4b5563" }}>{p.patientId}</td>
                <td style={{ padding: "9px 11px", fontWeight: 500 }}>{p.fullName}</td>
                <td style={{ padding: "9px 11px", color: "#6b7280" }}>{p.age}</td>
                <td style={{ padding: "9px 11px" }}>
                  <span style={{ background: "#eff6ff", color: "#1e40af",
                    padding: "2px 7px", borderRadius: 6, fontSize: 11 }}>
                    {p.department}
                  </span>
                </td>
                <td style={{ padding: "9px 11px" }}>
                  <SeverityBadge level={p.severityLevel} />
                </td>
                <td style={{ padding: "9px 11px", color: "#6b7280" }}>
                  {p.severityScore?.toFixed(0)}
                </td>
                <td style={{ padding: "9px 11px", color: "#6b7280" }}>
                  {p.predictedStayDays}d
                </td>
                <td style={{ padding: "9px 11px",
                  color: p.bedNumber ? "#059669" : "#9ca3af" }}>
                  {p.bedNumber || "—"}
                </td>
                <td style={{ padding: "9px 11px", fontSize: 12, color: "#6b7280" }}>
                  {p.doctorName?.replace("Dr. ","Dr.") || "—"}
                </td>
                <td style={{ padding: "9px 11px" }}>
                  <StatusBadge status={p.status} />
                </td>
                <td style={{ padding: "9px 11px", color: "#6b7280", fontSize: 12 }}>
                  {p.heartRate}
                </td>
                <td style={{ padding: "9px 11px", color: "#6b7280", fontSize: 12 }}>
                  {p.bloodPressureSys}/{p.bloodPressureDia}
                </td>
                <td style={{ padding: "9px 11px", color: "#6b7280", fontSize: 12 }}>
                  {p.oxygenSaturation}%
                </td>
                {canDischarge && (
                  <td style={{ padding: "9px 11px" }}>
                    {p.status === "ADMITTED" && (
                      <button onClick={() => onDischarge(p.id)}
                        style={{ padding: "4px 10px", background: "#fef2f2",
                          border: "1px solid #fca5a5", borderRadius: 6,
                          fontSize: 11, cursor: "pointer", color: "#dc2626",
                          fontWeight: 500 }}>
                        🏥 Discharge
                      </button>
                    )}
                    {p.status === "DISCHARGED" && (
                      <span style={{ fontSize: 11, color: "#16a34a",
                        fontWeight: 500 }}>✅ Discharged</span>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── BED MAP ──────────────────────────────────────────────────────────────────
function BedMap({ beds }) {
  const colors = {
    AVAILABLE:   "#22c55e",
    OCCUPIED:    "#ef4444",
    RESERVED:    "#f59e0b",
    MAINTENANCE: "#94a3b8",
  };
  const groups = beds.reduce((acc, b) => {
    (acc[b.department] = acc[b.department] || []).push(b);
    return acc;
  }, {});

  return (
    <div>
      <div style={{ display: "flex", gap: 16,
        marginBottom: 20, flexWrap: "wrap" }}>
        {Object.entries(colors).map(([s, c]) => (
          <span key={s} style={{ display: "flex",
            alignItems: "center", gap: 6, fontSize: 12 }}>
            <span style={{ width: 12, height: 12, borderRadius: 3,
              background: c, display: "inline-block" }} />
            {s}
          </span>
        ))}
      </div>
      {Object.entries(groups).map(([dept, dBeds]) => {
        const avail = dBeds.filter(b => b.status === "AVAILABLE").length;
        return (
          <div key={dept} style={{ marginBottom: 24 }}>
            <div style={{ fontWeight: 600, fontSize: 13,
              color: "#374151", marginBottom: 10 }}>
              {dept}
              <span style={{ fontWeight: 400, color: "#9ca3af",
                fontSize: 12, marginLeft: 8 }}>
                {avail}/{dBeds.length} available
              </span>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {dBeds.map(b => (
                <div key={b.id}
                  title={`${b.bedNumber} — ${b.status} (${b.bedType})`}
                  style={{ width: 62, padding: "6px 4px",
                    background: colors[b.status] + "18",
                    border: `2px solid ${colors[b.status]}`,
                    borderRadius: 8, textAlign: "center" }}>
                  <div style={{ color: colors[b.status],
                    fontSize: 11, fontWeight: 700 }}>{b.bedNumber}</div>
                  <div style={{ fontSize: 10, color: "#9ca3af", marginTop: 2 }}>
                    {b.bedType?.slice(0,3)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── DEPT BED STATS ──────────────────────────────────────────────────────────
function DeptBedStats() {
  const [stats, setStats] = useState(null);
  useEffect(() => { api("/beds/stats").then(setStats).catch(console.error); }, []);
  if (!stats) return <div style={{ color: "#9ca3af", fontSize: 13 }}>Loading…</div>;
  const colors = { available: "#22c55e", occupied: "#ef4444", reserved: "#f59e0b", maintenance: "#94a3b8" };
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(200px,1fr))", gap: 10 }}>
      {stats.map(d => (
        <div key={d.department} style={{ background: "#f8fafc", borderRadius: 8,
          padding: "12px 14px", border: "1px solid #e5e7eb" }}>
          <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 8 }}>{d.department}</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
            {[["available","✅"],["occupied","🔴"],["reserved","🟡"],["maintenance","⚙️"]].map(([k,icon]) =>
              d[k] > 0 && (
                <span key={k} style={{ fontSize: 11, color: colors[k], fontWeight: 600 }}>
                  {icon} {d[k]} {k}
                </span>
              )
            )}
          </div>
          <div style={{ height: 6, background: "#e5e7eb", borderRadius: 3, overflow: "hidden" }}>
            <div style={{ display: "flex", height: "100%" }}>
              {[["available","#22c55e"],["occupied","#ef4444"],["reserved","#f59e0b"],["maintenance","#94a3b8"]]
                .map(([k,c]) => d[k] > 0 && (
                  <div key={k} style={{ width: `${(d[k]/d.total)*100}%`, background: c }} />
                ))}
            </div>
          </div>
          <div style={{ fontSize: 11, color: "#9ca3af", marginTop: 4 }}>
            {d.total} total beds
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── DASHBOARD ────────────────────────────────────────────────────────────────
function DashboardView({ onRefresh }) {
  const [dash, setDash] = useState(null);

  const loadDash = useCallback(() => {
    api("/dashboard").then(setDash).catch(console.error);
  }, []);

  useEffect(() => {
    loadDash();
    // Auto-refresh every 30 seconds
    const interval = setInterval(loadDash, 30000);
    return () => clearInterval(interval);
  }, [loadDash]);

  if (!dash) return (
    <div style={{ padding: 40, textAlign: "center", color: "#9ca3af" }}>
      Loading dashboard…
    </div>
  );

  return (
    <div>
      <div style={{ display:"flex", justifyContent:"space-between",
        alignItems:"center", marginBottom:14 }}>
        <div style={{ fontWeight:700, fontSize:16 }}>📊 Dashboard</div>
        <button onClick={loadDash}
          style={{ padding:"6px 14px", background:"#f3f4f6",
            border:"1px solid #d1d5db", borderRadius:7,
            fontSize:12, cursor:"pointer" }}>
          🔄 Refresh
        </button>
      </div>
      <div style={{ display: "grid",
        gridTemplateColumns: "repeat(4,1fr)", gap: 14, marginBottom: 20 }}>
        <StatCard label="Total Beds"     value={dash.totalBeds}     icon="🛏️" color="#3b82f6" />
        <StatCard label="Available"      value={dash.availableBeds} icon="✅" color="#22c55e"
          sub={`${((dash.availableBeds/dash.totalBeds)*100).toFixed(0)}% free`} />
        <StatCard label="Occupied"       value={dash.occupiedBeds}  icon="🔴" color="#ef4444" />
        <StatCard label="Admitted Today" value={dash.totalAdmitted} icon="👥" color="#8b5cf6" />
      </div>
      <div style={{ display: "grid",
        gridTemplateColumns: "repeat(4,1fr)", gap: 14, marginBottom: 20 }}>
        <StatCard label="In Queue"       value={dash.inQueue}              icon="⏳" color="#f59e0b" />
        <StatCard label="Critical"       value={dash.criticalPatients}     icon="🚨" color="#dc2626" />
        <StatCard label="High Severity"  value={dash.highSeverityPatients} icon="⚠️" color="#ea580c" />
        <StatCard label="Discharged" value={dash.totalDischarged||0} icon="✅" color="#16a34a" />
      </div>

      {/* Tomorrow Inflow */}
      <div style={{ background: "#fff", border: "1px solid #e5e7eb",
        borderRadius: 12, padding: 20, marginBottom: 18 }}>
        <div style={{ fontWeight: 700, fontSize: 14,
          marginBottom: 14, display: "flex",
          alignItems: "center", gap: 10 }}>
          🔮 Tomorrow's Predicted Inflow
          <span style={{ background: "#eff6ff", color: "#1d4ed8",
            padding: "2px 8px", borderRadius: 6, fontSize: 11, fontWeight: 500 }}>
            AI — Flow Prediction
          </span>
        </div>
        <div style={{ display: "grid",
          gridTemplateColumns: "repeat(auto-fill,minmax(130px,1fr))", gap: 10 }}>
          {Object.entries(dash.tomorrowInflow || {}).map(([dept, count]) => (
            <div key={dept} style={{ background: "#f8fafc",
              borderRadius: 8, padding: "10px 14px",
              border: "1px solid #e5e7eb" }}>
              <div style={{ fontSize: 11, color: "#6b7280" }}>{dept}</div>
              <div style={{ fontSize: 26, fontWeight: 700,
                color: "#1e40af" }}>{count}</div>
              <div style={{ fontSize: 11, color: "#9ca3af" }}>expected</div>
            </div>
          ))}
        </div>
      </div>

      {/* Bed Status by Department */}
      <div style={{ background: "#fff", border: "1px solid #e5e7eb",
        borderRadius: 12, padding: 20, marginBottom: 18 }}>
        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 14,
          display: "flex", alignItems: "center", gap: 10 }}>
          🛏️ Bed Status by Department
          <span style={{ background: "#f0fdf4", color: "#14532d",
            padding: "2px 8px", borderRadius: 6, fontSize: 11, fontWeight: 500 }}>
            {dash.availableBeds} available · {dash.occupiedBeds} occupied · {dash.totalBeds} total
          </span>
        </div>
        <DeptBedStats />
      </div>

      {/* Priority Queue */}
      {(dash.priorityQueue?.length > 0) && (
        <div style={{ background: "#fffbeb",
          border: "1px solid #fde68a", borderRadius: 12,
          padding: 20, marginBottom: 18 }}>
          <div style={{ fontWeight: 700, fontSize: 14,
            color: "#92400e", marginBottom: 12 }}>
            ⏳ Priority Queue — RL Sorted ({dash.inQueue} waiting)
          </div>
          {dash.priorityQueue.slice(0,6).map((p, i) => (
            <div key={p.id} style={{ background: "#fff",
              borderRadius: 8, padding: "10px 14px", marginBottom: 8,
              display: "flex", alignItems: "center", gap: 12,
              border: "1px solid #fde68a" }}>
              <div style={{ width: 24, height: 24, borderRadius: "50%",
                background: "#f59e0b", color: "#fff",
                display: "flex", alignItems: "center",
                justifyContent: "center", fontSize: 12,
                fontWeight: 700, flexShrink: 0 }}>{i + 1}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: 13 }}>{p.fullName}</div>
                <div style={{ fontSize: 11, color: "#9ca3af" }}>
                  {p.department} · {p.patientId}
                </div>
              </div>
              <SeverityBadge level={p.severityLevel} />
              <div style={{ fontSize: 11, color: "#6b7280" }}>
                Score: {p.severityScore?.toFixed(0)}
              </div>
            </div>
          ))}
        </div>
      )}

      {(dash.recentDischarged?.length > 0) && (
        <div style={{ background:"#f0fdf4", border:"1px solid #86efac",
          borderRadius:12, padding:20, marginBottom:18 }}>
          <div style={{ fontWeight:700, fontSize:14, color:"#14532d", marginBottom:12 }}>
            ✅ Recently Discharged ({dash.totalDischarged||0} total)
          </div>
          <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
            {(dash.recentDischarged||[]).map(p => (
              <div key={p.id} style={{ background:"#fff", borderRadius:8,
                padding:"10px 14px", display:"flex", alignItems:"center",
                gap:12, border:"1px solid #86efac" }}>
                <div style={{ flex:1 }}>
                  <div style={{ fontWeight:600, fontSize:13 }}>{p.fullName}</div>
                  <div style={{ fontSize:11, color:"#9ca3af", marginTop:2 }}>
                    {p.patientId} · {p.department} · {p.predictedStayDays} day(s) stay
                  </div>
                </div>
                <SeverityBadge level={p.severityLevel} />
                <span style={{ fontSize:11, color:"#16a34a", fontWeight:600 }}>Discharged</span>
              </div>
            ))}
          </div>
        </div>
      )}
      <div style={{ background: "#fff", border: "1px solid #e5e7eb",
        borderRadius: 12, padding: 20 }}>
        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 14 }}>
          Recent Patient Activity
        </div>
        <PatientTable patients={dash.recentAdmissions || []}
          canDischarge={false} onDischarge={() => {}} />
      </div>
    </div>
  );
}

// ─── AMBULANCE VIEW ───────────────────────────────────────────────────────────
function AmbulanceView() {
  const depts = ["Emergency","Cardiology","Orthopedics","General",
                 "ICU","Pediatrics","Neurology","Surgery"];

  const [bedData, setBedData] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [booking, setBooking]   = useState(null);
  const [loading, setLoading]   = useState(false);
  const [form, setForm]         = useState({
    patientName:"", patientAge:"", gender:"MALE",
    pickupLocation:"", department:"Emergency",
    heartRate:"", bloodPressure:"", temperature:"",
    oxygenSat:"", symptoms:""
  });

  const load = useCallback(() =>
    api("/ambulance/beds").then(setBedData).catch(console.error), []);

  useEffect(() => { load(); }, [load]);

  const set = k => v => setForm(f => ({ ...f, [k]: v }));

  async function book(e) {
    e.preventDefault(); setLoading(true);
    try {
      const data = await api("/ambulance/book", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          patientAge: Number(form.patientAge),
          heartRate:  Number(form.heartRate),
          temperature:Number(form.temperature),
          oxygenSat:  Number(form.oxygenSat),
        }),
      });
      setBooking(data); setShowForm(false); load();
    } catch (err) { alert(err.message); }
    finally { setLoading(false); }
  }

  return (
    <div>
      <div style={{ display: "grid",
        gridTemplateColumns: "1fr 1fr 1fr", gap: 14, marginBottom: 20 }}>
        <StatCard label="Available Beds" value={bedData?.availableBeds ?? "…"}
          icon="🛏️" color="#22c55e" />
        <StatCard label="Occupied Beds"  value={bedData?.occupiedBeds ?? "…"}
          icon="🔴" color="#ef4444" />
        <StatCard label="Total Beds"     value={bedData?.totalBeds ?? "…"}
          icon="🏥" color="#3b82f6" />
      </div>

      {booking && (
        <div style={{ background: "#f0fdf4",
          border: "1.5px solid #86efac", borderRadius: 12,
          padding: 20, marginBottom: 20 }}>
          <div style={{ fontWeight: 700, fontSize: 15,
            color: "#14532d", marginBottom: 12 }}>
            🚑 Booking Confirmed
          </div>
          <div style={{ display: "grid",
            gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            {[
              ["Patient",      booking.patientName],
              ["Severity",     <SeverityBadge level={booking.severityLevel} />],
              ["Score",        `${booking.severityScore?.toFixed(1)} / 100`],
              ["Reserved Bed", booking.reservedBed],
              ["Department",   booking.department],
              ["Est. Wait",    booking.estimatedWait],
            ].map(([k, v]) => (
              <div key={k} style={{ background: "#fff",
                borderRadius: 8, padding: "9px 13px" }}>
                <div style={{ fontSize: 11, color: "#6b7280" }}>{k}</div>
                <div style={{ fontWeight: 600, marginTop: 2 }}>{v}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {bedData?.departments && (
        <div style={{ background: "#fff", border: "1px solid #e5e7eb",
          borderRadius: 12, padding: 20, marginBottom: 20 }}>
          <div style={{ fontWeight: 600, marginBottom: 14, fontSize: 14 }}>
            Bed Availability by Department
          </div>
          <div style={{ display: "grid",
            gridTemplateColumns: "repeat(auto-fill,minmax(170px,1fr))",
            gap: 10 }}>
            {bedData.departments.map(d => (
              <div key={d.dept} style={{ background: "#f8fafc",
                borderRadius: 8, padding: "10px 14px",
                border: "1px solid #e5e7eb" }}>
                <div style={{ fontWeight: 600, fontSize: 13 }}>{d.dept}</div>
                <div style={{ fontSize: 13, marginTop: 4 }}>
                  <span style={{ color: "#22c55e", fontWeight: 700 }}>
                    {d.available}
                  </span>
                  <span style={{ color: "#6b7280" }}> / {d.total} free</span>
                </div>
                <div style={{ marginTop: 8, height: 4,
                  background: "#e5e7eb", borderRadius: 2 }}>
                  <div style={{ height: "100%", borderRadius: 2,
                    background: "#22c55e",
                    width: `${d.total > 0 ? (d.available/d.total)*100 : 0}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <button onClick={() => setShowForm(s => !s)}
        style={{ padding: "11px 22px", background: "#dc2626",
          color: "#fff", border: "none", borderRadius: 8,
          cursor: "pointer", fontWeight: 600, fontSize: 14 }}>
        🚑 {showForm ? "Cancel" : "Book Bed for Patient"}
      </button>

      {showForm && (
        <form onSubmit={book} style={{ background: "#fff",
          border: "1px solid #e5e7eb", borderRadius: 12,
          padding: 20, marginTop: 16 }}>
          <div style={{ fontWeight: 700, marginBottom: 14, fontSize: 14 }}>
            Patient Vitals — AI Severity Assessment
          </div>
          <Row2>
            <Field label="Patient Name *" value={form.patientName}
              onChange={set("patientName")} required />
            <Field label="Age" type="number" value={form.patientAge}
              onChange={set("patientAge")} />
          </Row2>
          <Row2>
            <Sel label="Gender" value={form.gender} onChange={set("gender")}
              options={[["MALE","Male"],["FEMALE","Female"],["OTHER","Other"]]} />
            <Sel label="Department" value={form.department}
              onChange={set("department")}
              options={depts.map(d => [d, d])} />
            <Field label="Pickup Location" value={form.pickupLocation}
              onChange={set("pickupLocation")} />
          </Row2>
          <Row2>
            <Field label="Heart Rate (bpm)" type="number"
              value={form.heartRate} onChange={set("heartRate")} />
            <Field label="Blood Pressure (e.g. 120/80)"
              value={form.bloodPressure} onChange={set("bloodPressure")}
              placeholder="120/80" />
            <Field label="Temperature °C" type="number" step="0.1"
              value={form.temperature} onChange={set("temperature")} />
            <Field label="SpO₂ %" type="number"
              value={form.oxygenSat} onChange={set("oxygenSat")} />
          </Row2>
          <div style={{ marginBottom: 14 }}>
            <label style={{ fontSize: 12, color: "#6b7280",
              display: "block", marginBottom: 4, fontWeight: 500 }}>
              Symptoms
            </label>
            <textarea value={form.symptoms}
              onChange={e => set("symptoms")(e.target.value)}
              rows={2} style={{ width: "100%", padding: "8px 11px",
                border: "1.5px solid #e5e7eb", borderRadius: 8,
                fontSize: 13, boxSizing: "border-box" }} />
          </div>
          <div style={{ background: "#eff6ff", borderRadius: 8,
            padding: "10px 14px", marginBottom: 14,
            fontSize: 12, color: "#1e40af" }}>
            🤖 AI will assess severity from vitals and reserve the best
            available bed immediately
          </div>
          <button type="submit" disabled={loading}
            style={{ padding: "11px 24px", background: "#dc2626",
              color: "#fff", border: "none", borderRadius: 8,
              cursor: loading ? "not-allowed" : "pointer",
              fontWeight: 600 }}>
            {loading ? "Processing…" : "🚑 Confirm Booking"}
          </button>
        </form>
      )}
    </div>
  );
}

// ─── MAIN APP ─────────────────────────────────────────────────────────────────
export default function App() {
  const [user, setUser]   = useState(null);
  const [tab, setTab]     = useState("dashboard");
  const [patients, setPatients] = useState([]);
  const [beds, setBeds]   = useState([]);
  const [showAdd, setShowAdd] = useState(false);
  const [dashKey, setDashKey] = useState(0); // increment to force dashboard refresh

  // Restore session
  useEffect(() => {
    const t = localStorage.getItem("token");
    const u = localStorage.getItem("user");
    if (t && u) {
      const parsed = JSON.parse(u);
      setUser(parsed);
      setTab(parsed.role === "AMBULANCE_DRIVER" ? "ambulance" : "dashboard");
    }
  }, []);

  // Load data when tab changes
  useEffect(() => {
    if (!user || user.role === "AMBULANCE_DRIVER") return;
    if (tab === "patients") {
      api("/patients").then(data => {
        const order = { IN_QUEUE:0, ADMITTED:1, TRANSFERRED:2, DISCHARGED:3 };
        const sorted = (Array.isArray(data) ? data : []).sort((a, b) => {
          const so = (order[a.status] || 9) - (order[b.status] || 9);
          if (so !== 0) return so;
          return new Date(b.updatedAt || b.admissionTime || 0)
               - new Date(a.updatedAt || a.admissionTime || 0);
        });
        setPatients(sorted);
      }).catch(console.error);
    }
    if (tab === "queue")    api("/patients/queue").then(setPatients).catch(console.error);
    if (tab === "beds")     api("/beds").then(setBeds).catch(console.error);
  }, [tab, user]);

  function handleLogin(data) {
    setUser(data);
    localStorage.setItem("user", JSON.stringify(data));
    setTab(data.role === "AMBULANCE_DRIVER" ? "ambulance" : "dashboard");
  }

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
  }

  async function discharge(id) {
    if (!window.confirm("Discharge this patient?")) return;
    try {
      // Call discharge API
      await api(`/patients/${id}/discharge`, { method: "PUT" });

      // Reload ALL patients so discharged one appears immediately in Patients tab
      const data = await api("/patients");
      const order = { IN_QUEUE:0, ADMITTED:1, TRANSFERRED:2, DISCHARGED:3 };
      const sorted = (Array.isArray(data) ? data : []).sort((a, b) => {
        const so = (order[a.status] || 9) - (order[b.status] || 9);
        if (so !== 0) return so;
        return new Date(b.updatedAt || b.admissionTime || 0)
             - new Date(a.updatedAt || a.admissionTime || 0);
      });
      setPatients(sorted);

      // Increment dashKey to remount DashboardView → re-fetches fresh counts
      setDashKey(k => k + 1);
    } catch(err) {
      alert("Discharge failed: " + err.message);
    }
  }

  if (!user) return <LoginPage onLogin={handleLogin} />;

  const isAmb = user.role === "AMBULANCE_DRIVER";
  const tabs = isAmb
    ? [{ id: "ambulance", label: "🚑 Ambulance Portal" }]
    : [
        { id: "dashboard", label: "📊 Dashboard" },
        { id: "patients",  label: "🛏️ Patients" },
        { id: "queue",     label: "⏳ Queue" },
        { id: "beds",      label: "🗺️ Bed Map" },
        ...(user.role === "ADMIN"
          ? [{ id: "admin", label: "⚙️ Admin" }] : []),
      ];

  const canDischarge = user.role === "ADMIN" || user.role === "DOCTOR" || user.role === "NURSE";

  return (
    <div style={{ minHeight: "100vh", background: "#f1f5f9",
      fontFamily: "'Segoe UI',system-ui,sans-serif" }}>

      {/* HEADER */}
      <div style={{ background: "#1e3a5f", color: "#fff",
        height: 56, padding: "0 24px",
        display: "flex", alignItems: "center",
        boxShadow: "0 2px 8px rgba(0,0,0,0.2)" }}>
        <span style={{ fontSize: 22, marginRight: 8 }}>🏥</span>
        <span style={{ fontWeight: 700, fontSize: 16,
          marginRight: "auto" }}>MediFlow AI</span>
        <span style={{ fontSize: 12, opacity: 0.75, marginRight: 16 }}>
          {user.fullName} ·{" "}
          <span style={{ background: "rgba(255,255,255,0.15)",
            padding: "2px 8px", borderRadius: 10, fontSize: 11 }}>
            {user.role}
          </span>
        </span>
        <button onClick={logout}
          style={{ background: "rgba(255,255,255,0.1)",
            border: "1px solid rgba(255,255,255,0.2)", color: "#fff",
            padding: "5px 13px", borderRadius: 6,
            cursor: "pointer", fontSize: 12 }}>
          Logout
        </button>
      </div>

      <div style={{ display: "flex", height: "calc(100vh - 56px)" }}>

        {/* SIDEBAR */}
        <div style={{ width: 200, background: "#fff",
          borderRight: "1px solid #e5e7eb",
          display: "flex", flexDirection: "column", gap: 2, padding: "12px 0" }}>
          {tabs.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              style={{ padding: "10px 20px", textAlign: "left",
                border: "none", background: tab === t.id ? "#eff6ff" : "transparent",
                color: tab === t.id ? "#1d4ed8" : "#6b7280",
                borderLeft: tab === t.id
                  ? "3px solid #1d4ed8" : "3px solid transparent",
                fontWeight: tab === t.id ? 600 : 400,
                fontSize: 13, cursor: "pointer" }}>
              {t.label}
            </button>
          ))}
          {!isAmb && (
            <button onClick={() => setShowAdd(true)}
              style={{ margin: "16px 12px 0", padding: "10px",
                background: "#2563eb", color: "#fff",
                border: "none", borderRadius: 8,
                cursor: "pointer", fontSize: 13, fontWeight: 600 }}>
              + Add Patient
            </button>
          )}
        </div>

        {/* CONTENT */}
        <div style={{ flex: 1, overflowY: "auto", padding: 24 }}>

          {tab === "dashboard" && <DashboardView key={dashKey} onRefresh={() => setDashKey(k => k + 1)} />}

          {tab === "patients" && (
            <AllPatientsView
              patients={patients}
              canDischarge={canDischarge}
              onDischarge={discharge}
              onRefresh={() => api("/patients").then(setPatients).catch(console.error)} />
          )}

          {tab === "queue" && (
            <QueueView patients={patients} onRefresh={() =>
              api("/patients/queue").then(setPatients).catch(console.error)} />
          )}

          {tab === "beds" && (
            <BedMapView beds={beds} userRole={user.role}
              onRefresh={() => api("/beds").then(setBeds).catch(console.error)} />
          )}

          {tab === "ambulance" && <AmbulanceView />}

          {tab === "admin" && user.role === "ADMIN" && <AdminPanel />}
        </div>
      </div>

      {/* ADD PATIENT MODAL */}
      {showAdd && (
        <div style={{ position: "fixed", inset: 0,
          background: "rgba(0,0,0,0.5)", zIndex: 1000,
          display: "flex", alignItems: "center",
          justifyContent: "center" }}>
          <div style={{ background: "#fff", borderRadius: 16,
            width: 640, maxHeight: "92vh", overflowY: "auto",
            boxShadow: "0 24px 60px rgba(0,0,0,0.3)" }}>
            <div style={{ padding: "16px 24px",
              borderBottom: "1px solid #e5e7eb",
              display: "flex", justifyContent: "space-between",
              alignItems: "center", position: "sticky",
              top: 0, background: "#fff", zIndex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: 15 }}>
                Add New Patient
              </div>
              <button onClick={() => setShowAdd(false)}
                style={{ background: "none", border: "none",
                  fontSize: 20, cursor: "pointer", color: "#9ca3af" }}>
                ✕
              </button>
            </div>
            <AddPatientModal
              onAdded={() => {
                api("/patients")
                  .then(setPatients).catch(console.error);
                setDashKey(k => k + 1);
              }}
              onClose={() => setShowAdd(false)} />
          </div>
        </div>
      )}
    </div>
  );
}

// ─── ADMIN PANEL ─────────────────────────────────────────────────────────────
function AdminPanel() {
  const [section, setSection] = useState("users");
  const nav = [
    { id: "users",  label: "👥 Users",   sub: "Doctors · Nurses · Drivers" },
    { id: "beds",   label: "🛏️ Beds",    sub: "Add · Edit · Status" },
    { id: "system", label: "⚙️ System",  sub: "AI Info" },
  ];
  return (
    <div style={{ display: "flex", gap: 20 }}>
      <div style={{ width: 190, flexShrink: 0 }}>
        {nav.map(n => (
          <button key={n.id} onClick={() => setSection(n.id)}
            style={{ width: "100%", padding: "11px 14px", marginBottom: 7,
              background: section === n.id ? "#eff6ff" : "#fff",
              border: section === n.id ? "1.5px solid #3b82f6" : "1px solid #e5e7eb",
              borderRadius: 9, cursor: "pointer", textAlign: "left" }}>
            <div style={{ fontWeight: 600, fontSize: 13,
              color: section === n.id ? "#1d4ed8" : "#374151" }}>{n.label}</div>
            <div style={{ fontSize: 11, color: "#9ca3af", marginTop: 2 }}>{n.sub}</div>
          </button>
        ))}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        {section === "users"  && <UserManager />}
        {section === "beds"   && <BedManager />}
        {section === "system" && <SystemInfo />}
      </div>
    </div>
  );
}

// ─── USER MANAGER ─────────────────────────────────────────────────────────────
function UserManager() {
  const ROLES   = ["ADMIN","DOCTOR","NURSE","AMBULANCE_DRIVER"];
  const DEPTS   = ["Administration","Emergency","Cardiology","Orthopedics",
                   "General Ward","ICU","Pediatrics","Neurology","Surgery"];
  const ROLE_COLOR = { ADMIN:"#8b5cf6", DOCTOR:"#2563eb",
                       NURSE:"#0891b2", AMBULANCE_DRIVER:"#dc2626" };
  const ROLE_ICON  = { ADMIN:"🛡️", DOCTOR:"👨‍⚕️", NURSE:"👩‍⚕️", AMBULANCE_DRIVER:"🚑" };

  const [users,      setUsers]      = useState([]);
  const [filter,     setFilter]     = useState("ALL");
  const [showForm,   setShowForm]   = useState(false);
  const [editing,    setEditing]    = useState(null);
  const [msg,        setMsg]        = useState(null);
  const [saving,     setSaving]     = useState(false);
  const emptyForm = () => ({ username:"", password:"", fullName:"",
    email:"", phone:"", role:"DOCTOR", department:"Emergency", isActive:true });
  const [form, setForm] = useState(emptyForm());
  const set = k => v => setForm(f => ({ ...f, [k]: v }));

  const load = useCallback(() =>
    api("/admin/users").then(setUsers).catch(console.error), []);
  useEffect(() => { load(); }, [load]);

  function openAdd()  { setEditing(null); setForm(emptyForm()); setShowForm(true); }
  function openEdit(u) {
    setEditing(u);
    setForm({ username: u.username, password: "",
      fullName: u.fullName, email: u.email || "",
      phone: u.phone || "", role: u.role,
      department: u.department || "Emergency",
      isActive: u.isActive !== false });
    setShowForm(true);
  }

  async function save(e) {
    e.preventDefault(); setSaving(true); setMsg(null);
    try {
      const body = { ...form };
      if (editing && !body.password) delete body.password;
      if (editing) {
        await api(`/admin/users/${editing.id}`, { method:"PUT", body:JSON.stringify(body) });
        setMsg({ ok:true, text:"User updated successfully" });
      } else {
        await api("/admin/users", { method:"POST", body:JSON.stringify(body) });
        setMsg({ ok:true, text:"User created successfully" });
      }
      setShowForm(false); load();
    } catch(err) { setMsg({ ok:false, text:err.message }); }
    finally { setSaving(false); }
  }

  async function toggleActive(u) {
    try {
      await api(`/admin/users/${u.id}/toggle`, { method:"PUT" });
      load();
    } catch(err) { setMsg({ ok:false, text:err.message }); }
  }

  async function deleteUser(u) {
    if (!window.confirm(`Delete user "${u.username}"? This cannot be undone.`)) return;
    try {
      await api(`/admin/users/${u.id}`, { method:"DELETE" });
      setMsg({ ok:true, text:`User "${u.username}" deleted` });
      load();
    } catch(err) { setMsg({ ok:false, text:err.message }); }
  }

  const filtered = filter === "ALL" ? users : users.filter(u => u.role === filter);

  return (
    <div>
      {/* Header */}
      <div style={{ display:"flex", justifyContent:"space-between",
        alignItems:"center", marginBottom:14 }}>
        <div style={{ fontWeight:700, fontSize:15 }}>
          User Management
          <span style={{ fontWeight:400, color:"#9ca3af", fontSize:13, marginLeft:8 }}>
            {filtered.length} users
          </span>
        </div>
        <button onClick={openAdd}
          style={{ padding:"8px 18px", background:"#2563eb", color:"#fff",
            border:"none", borderRadius:8, cursor:"pointer",
            fontWeight:600, fontSize:13 }}>
          + Add User
        </button>
      </div>

      {/* Message */}
      {msg && (
        <div style={{ background: msg.ok ? "#f0fdf4":"#fef2f2",
          border:`1px solid ${msg.ok?"#86efac":"#fca5a5"}`,
          color: msg.ok ? "#14532d":"#dc2626",
          padding:"10px 14px", borderRadius:8, marginBottom:12,
          fontSize:13, display:"flex", justifyContent:"space-between" }}>
          {msg.text}
          <span onClick={() => setMsg(null)}
            style={{ cursor:"pointer", opacity:0.6 }}>✕</span>
        </div>
      )}

      {/* Role Filter Tabs */}
      <div style={{ display:"flex", gap:7, marginBottom:14, flexWrap:"wrap" }}>
        {["ALL",...ROLES].map(r => (
          <button key={r} onClick={() => setFilter(r)}
            style={{ padding:"5px 13px",
              background: filter===r ? (ROLE_COLOR[r]||"#374151")+"18":"#fff",
              border:`1.5px solid ${filter===r?(ROLE_COLOR[r]||"#374151"):"#e5e7eb"}`,
              color: filter===r ? (ROLE_COLOR[r]||"#374151"):"#6b7280",
              borderRadius:20, fontSize:12, cursor:"pointer", fontWeight:500 }}>
            {r.replace(/_/g," ")}
          </button>
        ))}
      </div>

      {/* User Cards */}
      <div style={{ display:"flex", flexDirection:"column", gap:9 }}>
        {filtered.length === 0 && (
          <div style={{ padding:32, textAlign:"center", color:"#9ca3af" }}>
            No users found
          </div>
        )}
        {filtered.map(u => (
          <div key={u.id}
            style={{ background:"#fff", border:"1px solid #e5e7eb",
              borderRadius:10, padding:"12px 16px",
              display:"flex", alignItems:"center", gap:12,
              opacity: u.isActive !== false ? 1 : 0.5 }}>
            {/* Avatar */}
            <div style={{ width:42, height:42, borderRadius:"50%",
              background:(ROLE_COLOR[u.role]||"#6b7280")+"15",
              display:"flex", alignItems:"center",
              justifyContent:"center", fontSize:20, flexShrink:0 }}>
              {ROLE_ICON[u.role]||"👤"}
            </div>
            {/* Info */}
            <div style={{ flex:1, minWidth:0 }}>
              <div style={{ fontWeight:600, fontSize:13 }}>{u.fullName}</div>
              <div style={{ fontSize:12, color:"#9ca3af",
                overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                @{u.username} · {u.email}
              </div>
              <div style={{ display:"flex", gap:6, marginTop:5,
                flexWrap:"wrap", alignItems:"center" }}>
                <span style={{ background:(ROLE_COLOR[u.role]||"#6b7280")+"15",
                  color:(ROLE_COLOR[u.role]||"#6b7280"),
                  padding:"2px 8px", borderRadius:10,
                  fontSize:11, fontWeight:600 }}>
                  {u.role?.replace(/_/g," ")}
                </span>
                {u.department && (
                  <span style={{ background:"#f3f4f6", color:"#6b7280",
                    padding:"2px 8px", borderRadius:10, fontSize:11 }}>
                    {u.department}
                  </span>
                )}
                {u.phone && (
                  <span style={{ color:"#9ca3af", fontSize:11 }}>📞 {u.phone}</span>
                )}
                <span style={{
                  background: u.isActive!==false ? "#dcfce7":"#fee2e2",
                  color: u.isActive!==false ? "#14532d":"#7f1d1d",
                  padding:"2px 8px", borderRadius:10,
                  fontSize:11, fontWeight:600 }}>
                  {u.isActive!==false ? "Active":"Inactive"}
                </span>
              </div>
            </div>
            {/* Actions */}
            <div style={{ display:"flex", gap:6, flexShrink:0 }}>
              <button onClick={() => openEdit(u)}
                style={{ padding:"5px 12px", background:"#eff6ff",
                  border:"1px solid #bfdbfe", borderRadius:6,
                  fontSize:12, cursor:"pointer", color:"#1d4ed8", fontWeight:500 }}>
                ✏️ Edit
              </button>
              <button onClick={() => toggleActive(u)}
                style={{ padding:"5px 12px",
                  background: u.isActive!==false ? "#fefce8":"#f0fdf4",
                  border:`1px solid ${u.isActive!==false?"#fde68a":"#86efac"}`,
                  borderRadius:6, fontSize:12, cursor:"pointer",
                  color: u.isActive!==false ? "#92400e":"#14532d", fontWeight:500 }}>
                {u.isActive!==false ? "Deactivate":"Activate"}
              </button>
              <button onClick={() => deleteUser(u)}
                style={{ padding:"5px 12px", background:"#fef2f2",
                  border:"1px solid #fca5a5", borderRadius:6,
                  fontSize:12, cursor:"pointer", color:"#dc2626", fontWeight:500 }}>
                🗑️
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Add/Edit Modal */}
      {showForm && (
        <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.5)",
          zIndex:2000, display:"flex", alignItems:"center", justifyContent:"center" }}>
          <div style={{ background:"#fff", borderRadius:14, width:520,
            maxHeight:"90vh", overflowY:"auto",
            boxShadow:"0 24px 60px rgba(0,0,0,0.3)" }}>
            <div style={{ padding:"16px 22px", borderBottom:"1px solid #e5e7eb",
              display:"flex", justifyContent:"space-between", alignItems:"center",
              position:"sticky", top:0, background:"#fff", zIndex:1 }}>
              <div style={{ fontWeight:700, fontSize:15 }}>
                {editing ? "Edit User" : "Add New User"}
              </div>
              <button onClick={() => setShowForm(false)}
                style={{ background:"none", border:"none",
                  fontSize:20, cursor:"pointer", color:"#9ca3af" }}>✕</button>
            </div>
            <form onSubmit={save} style={{ padding:22 }}>
              <Row2>
                <Field label="Full Name *" value={form.fullName}
                  onChange={set("fullName")} required />
                <Field label="Username *" value={form.username}
                  onChange={set("username")} required />
              </Row2>
              <Row2>
                <Field label={editing ? "New Password (blank = keep)" : "Password *"}
                  type="password" value={form.password}
                  onChange={set("password")} required={!editing} />
                <Field label="Email *" value={form.email}
                  onChange={set("email")} required />
              </Row2>
              <Row2>
                <Field label="Phone" value={form.phone} onChange={set("phone")} />
                <Sel label="Role *" value={form.role} onChange={set("role")}
                  options={ROLES.map(r => [r, r.replace(/_/g," ")])} />
              </Row2>
              <Row2>
                <Sel label="Department" value={form.department||""}
                  onChange={set("department")}
                  options={[["","— None —"],...DEPTS.map(d=>[d,d])]} />
                <Sel label="Status" value={form.isActive?"true":"false"}
                  onChange={v => set("isActive")(v==="true")}
                  options={[["true","Active"],["false","Inactive"]]} />
              </Row2>
              <div style={{ display:"flex", gap:10, marginTop:10 }}>
                <button type="submit" disabled={saving}
                  style={{ flex:1, padding:11, background:"#2563eb", color:"#fff",
                    border:"none", borderRadius:8, cursor:"pointer",
                    fontWeight:600, opacity:saving?0.7:1 }}>
                  {saving ? "Saving…" : editing ? "Update User" : "Create User"}
                </button>
                <button type="button" onClick={() => setShowForm(false)}
                  style={{ padding:"11px 20px", background:"#f3f4f6",
                    border:"1px solid #d1d5db", borderRadius:8, cursor:"pointer" }}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── BED MANAGER ──────────────────────────────────────────────────────────────
function BedManager() {
  const DEPTS   = ["Emergency","Cardiology","Orthopedics","General",
                   "ICU","Pediatrics","Neurology","Surgery"];
  const TYPES   = ["GENERAL","ICU","EMERGENCY","PRIVATE","SEMI_PRIVATE"];
  const STATUSES= ["AVAILABLE","OCCUPIED","RESERVED","MAINTENANCE"];
  const STATUS_COLOR = { AVAILABLE:"#22c55e", OCCUPIED:"#ef4444",
                         RESERVED:"#f59e0b", MAINTENANCE:"#94a3b8" };

  const [beds,     setBeds]     = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editing,  setEditing]  = useState(null);
  const [msg,      setMsg]      = useState(null);
  const [saving,   setSaving]   = useState(false);
  const [deptFilter, setDeptFilter] = useState("ALL");

  const emptyForm = () => ({ bedNumber:"", ward:"", department:"Emergency",
                              bedType:"GENERAL", status:"AVAILABLE", floor:"1" });
  const [form, setForm] = useState(emptyForm());
  const set = k => v => setForm(f => ({ ...f, [k]: v }));

  const load = useCallback(() =>
    api("/admin/beds").then(setBeds).catch(console.error), []);
  useEffect(() => { load(); }, [load]);

  function openAdd()  { setEditing(null); setForm(emptyForm()); setShowForm(true); }
  function openEdit(b) {
    setEditing(b);
    setForm({ bedNumber:b.bedNumber, ward:b.ward||"",
      department:b.department, bedType:b.bedType||"GENERAL",
      status:b.status||"AVAILABLE", floor:String(b.floor||1) });
    setShowForm(true);
  }

  async function save(e) {
    e.preventDefault(); setSaving(true); setMsg(null);
    try {
      const body = { ...form, floor: Number(form.floor)||1 };
      if (editing) {
        await api(`/admin/beds/${editing.id}`, { method:"PUT", body:JSON.stringify(body) });
        setMsg({ ok:true, text:`Bed ${form.bedNumber} updated` });
      } else {
        await api("/admin/beds", { method:"POST", body:JSON.stringify(body) });
        setMsg({ ok:true, text:`Bed ${form.bedNumber} created` });
      }
      setShowForm(false); load();
    } catch(err) { setMsg({ ok:false, text:err.message }); }
    finally { setSaving(false); }
  }

  async function deleteBed(b) {
    if (!window.confirm(`Delete bed "${b.bedNumber}"?`)) return;
    try {
      await api(`/admin/beds/${b.id}`, { method:"DELETE" });
      setMsg({ ok:true, text:`Bed ${b.bedNumber} deleted` });
      load();
    } catch(err) { setMsg({ ok:false, text:err.message }); }
  }

  // Summary counts
  const summary = STATUSES.reduce((acc,s) => {
    acc[s] = beds.filter(b => b.status===s).length; return acc; }, {});

  const filtered = deptFilter==="ALL" ? beds
    : beds.filter(b => b.department===deptFilter);

  return (
    <div>
      {/* Header */}
      <div style={{ display:"flex", justifyContent:"space-between",
        alignItems:"center", marginBottom:14 }}>
        <div style={{ fontWeight:700, fontSize:15 }}>
          Bed Management
          <span style={{ fontWeight:400, color:"#9ca3af", fontSize:13, marginLeft:8 }}>
            {beds.length} total
          </span>
        </div>
        <button onClick={openAdd}
          style={{ padding:"8px 18px", background:"#2563eb", color:"#fff",
            border:"none", borderRadius:8, cursor:"pointer",
            fontWeight:600, fontSize:13 }}>
          + Add Bed
        </button>
      </div>

      {/* Summary bar */}
      <div style={{ display:"flex", gap:10, marginBottom:14, flexWrap:"wrap" }}>
        {STATUSES.map(s => (
          <div key={s} style={{ background:STATUS_COLOR[s]+"15",
            border:`1px solid ${STATUS_COLOR[s]}`,
            borderRadius:8, padding:"6px 12px",
            display:"flex", alignItems:"center", gap:6 }}>
            <span style={{ width:8, height:8, borderRadius:"50%",
              background:STATUS_COLOR[s], display:"inline-block" }} />
            <span style={{ fontSize:12, fontWeight:600,
              color:STATUS_COLOR[s] }}>{summary[s]||0}</span>
            <span style={{ fontSize:11, color:"#6b7280" }}>
              {s.toLowerCase()}
            </span>
          </div>
        ))}
      </div>

      {/* Message */}
      {msg && (
        <div style={{ background: msg.ok?"#f0fdf4":"#fef2f2",
          border:`1px solid ${msg.ok?"#86efac":"#fca5a5"}`,
          color: msg.ok?"#14532d":"#dc2626",
          padding:"10px 14px", borderRadius:8, marginBottom:12,
          fontSize:13, display:"flex", justifyContent:"space-between" }}>
          {msg.text}
          <span onClick={() => setMsg(null)} style={{ cursor:"pointer", opacity:0.6 }}>✕</span>
        </div>
      )}

      {/* Dept filter */}
      <div style={{ display:"flex", gap:6, marginBottom:14,
        flexWrap:"wrap", overflowX:"auto" }}>
        {["ALL",...DEPTS].map(d => (
          <button key={d} onClick={() => setDeptFilter(d)}
            style={{ padding:"4px 11px", whiteSpace:"nowrap",
              background: deptFilter===d ? "#eff6ff":"#fff",
              border:`1px solid ${deptFilter===d?"#3b82f6":"#e5e7eb"}`,
              color: deptFilter===d ? "#1d4ed8":"#6b7280",
              borderRadius:16, fontSize:11, cursor:"pointer" }}>
            {d}
          </button>
        ))}
      </div>

      {/* Bed Grid */}
      <div style={{ display:"grid",
        gridTemplateColumns:"repeat(auto-fill,minmax(300px,1fr))", gap:10 }}>
        {filtered.map(b => (
          <div key={b.id} style={{ background:"#fff",
            border:`1.5px solid ${STATUS_COLOR[b.status]||"#e5e7eb"}22`,
            borderLeft:`4px solid ${STATUS_COLOR[b.status]||"#e5e7eb"}`,
            borderRadius:9, padding:"11px 14px",
            display:"flex", alignItems:"center", gap:10 }}>
            <div style={{ flex:1 }}>
              <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                <span style={{ fontWeight:700, fontSize:14,
                  fontFamily:"monospace" }}>{b.bedNumber}</span>
                <span style={{ background:STATUS_COLOR[b.status]+"20",
                  color:STATUS_COLOR[b.status],
                  padding:"1px 7px", borderRadius:8,
                  fontSize:11, fontWeight:600 }}>
                  {b.status}
                </span>
              </div>
              <div style={{ fontSize:12, color:"#6b7280", marginTop:3 }}>
                {b.department} · {b.ward||"—"} · Floor {b.floor}
              </div>
              <div style={{ fontSize:11, color:"#9ca3af", marginTop:2 }}>
                Type: {b.bedType?.replace("_"," ")}
              </div>
            </div>
            <div style={{ display:"flex", gap:5 }}>
              <button onClick={() => openEdit(b)}
                style={{ padding:"4px 10px", background:"#eff6ff",
                  border:"1px solid #bfdbfe", borderRadius:6,
                  fontSize:11, cursor:"pointer", color:"#1d4ed8" }}>
                ✏️ Edit
              </button>
              <button onClick={() => deleteBed(b)}
                style={{ padding:"4px 10px", background:"#fef2f2",
                  border:"1px solid #fca5a5", borderRadius:6,
                  fontSize:11, cursor:"pointer", color:"#dc2626" }}>
                🗑️
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Add/Edit Modal */}
      {showForm && (
        <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.5)",
          zIndex:2000, display:"flex", alignItems:"center", justifyContent:"center" }}>
          <div style={{ background:"#fff", borderRadius:14, width:480,
            maxHeight:"90vh", overflowY:"auto",
            boxShadow:"0 24px 60px rgba(0,0,0,0.3)" }}>
            <div style={{ padding:"16px 22px", borderBottom:"1px solid #e5e7eb",
              display:"flex", justifyContent:"space-between", alignItems:"center",
              position:"sticky", top:0, background:"#fff", zIndex:1 }}>
              <div style={{ fontWeight:700, fontSize:15 }}>
                {editing ? `Edit Bed — ${editing.bedNumber}` : "Add New Bed"}
              </div>
              <button onClick={() => setShowForm(false)}
                style={{ background:"none", border:"none",
                  fontSize:20, cursor:"pointer", color:"#9ca3af" }}>✕</button>
            </div>
            <form onSubmit={save} style={{ padding:22 }}>
              <Row2>
                <Field label="Bed Number *" value={form.bedNumber}
                  onChange={set("bedNumber")} required
                  placeholder="e.g. E-004" />
                <Field label="Ward" value={form.ward}
                  onChange={set("ward")} placeholder="e.g. Emergency Ward" />
              </Row2>
              <Row2>
                <Sel label="Department *" value={form.department}
                  onChange={set("department")}
                  options={DEPTS.map(d=>[d,d])} />
                <Sel label="Bed Type" value={form.bedType}
                  onChange={set("bedType")}
                  options={TYPES.map(t=>[t,t.replace("_"," ")])} />
              </Row2>
              <Row2>
                <Sel label="Status" value={form.status}
                  onChange={set("status")}
                  options={STATUSES.map(s=>[s,s])} />
                <Field label="Floor" type="number" value={form.floor}
                  onChange={set("floor")} />
              </Row2>
              <div style={{ display:"flex", gap:10, marginTop:10 }}>
                <button type="submit" disabled={saving}
                  style={{ flex:1, padding:11, background:"#2563eb",
                    color:"#fff", border:"none", borderRadius:8,
                    cursor:"pointer", fontWeight:600,
                    opacity:saving?0.7:1 }}>
                  {saving ? "Saving…" : editing ? "Update Bed" : "Create Bed"}
                </button>
                <button type="button" onClick={() => setShowForm(false)}
                  style={{ padding:"11px 20px", background:"#f3f4f6",
                    border:"1px solid #d1d5db", borderRadius:8, cursor:"pointer" }}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── SYSTEM INFO ──────────────────────────────────────────────────────────────
function SystemInfo() {
  return (
    <div>
      <div style={{ fontWeight:700, fontSize:15, marginBottom:16 }}>
        ⚙️ System Information
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14 }}>
        {[
          ["🤖 KNN Triage",
           "K-Nearest Neighbours (K=5) classifies incoming patient severity as LOW / MEDIUM / HIGH / CRITICAL using Euclidean distance over 6 vital signs."],
          ["🌲 Random Forest",
           "5 independent decision trees (age, dept, vitals, comorbidity, special) are averaged to predict hospital stay duration in days."],
          ["🎯 Reinforcement Learning",
           "Q-table with Bellman equation updates re-prioritises the patient queue every 5 minutes based on severity score + wait time."],
          ["🧬 Genetic Algorithm",
           "Population of 20 chromosomes evolves over 50 generations (crossover + mutation) to find the optimal bed-to-patient assignment."],
          ["🔮 Flow Prediction",
           "LSTM-inspired heuristic uses day-of-week multipliers and ±10% variation to predict tomorrow's patient inflow per department."],
          ["🔒 Role Access",
           "Admin: full access · Doctor & Nurse: patients + discharge · Ambulance Driver: bed availability + booking only."],
        ].map(([t,d]) => (
          <div key={t} style={{ background:"#f8fafc", borderRadius:10,
            padding:16, border:"1px solid #e5e7eb" }}>
            <div style={{ fontWeight:700, marginBottom:7, fontSize:13 }}>{t}</div>
            <div style={{ fontSize:12, color:"#6b7280", lineHeight:1.6 }}>{d}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── QUEUE VIEW ───────────────────────────────────────────────────────────────
function QueueView({ patients, onRefresh }) {
  const [selected,    setSelected]    = useState(null);
  const [availBeds,   setAvailBeds]   = useState([]);
  const [chosenBed,   setChosenBed]   = useState("");
  const [admitting,   setAdmitting]   = useState(false);
  const [msg,         setMsg]         = useState(null);

  function openAssign(p) {
    setSelected(p); setChosenBed(""); setMsg(null);
    api("/beds/available-all").then(setAvailBeds).catch(console.error);
  }

  async function admit() {
    if (!chosenBed) { setMsg({ ok:false, text:"Please select a bed" }); return; }
    setAdmitting(true);
    try {
      await api(`/patients/${selected.id}/admit`, {
        method: "PUT",
        body: JSON.stringify({ bedId: Number(chosenBed) })
      });
      setMsg({ ok:true, text:`${selected.fullName} admitted successfully` });
      setSelected(null);
      onRefresh();
    } catch(err) { setMsg({ ok:false, text:err.message }); }
    finally { setAdmitting(false); }
  }

  const sevColor = { CRITICAL:"#dc2626", HIGH:"#ea580c", MEDIUM:"#d97706", LOW:"#16a34a" };

  return (
    <div>
      <div style={{ background:"#fff", border:"1px solid #e5e7eb",
        borderRadius:12, padding:20 }}>

        {/* Header */}
        <div style={{ display:"flex", justifyContent:"space-between",
          alignItems:"center", marginBottom:14 }}>
          <div style={{ fontWeight:700, fontSize:15 }}>
            ⏳ Priority Queue
            <span style={{ fontWeight:400, color:"#9ca3af",
              fontSize:13, marginLeft:8 }}>
              {patients.length} waiting
            </span>
          </div>
          <button onClick={onRefresh}
            style={{ padding:"6px 14px", background:"#f3f4f6",
              border:"1px solid #d1d5db", borderRadius:7,
              fontSize:12, cursor:"pointer" }}>
            🔄 Refresh
          </button>
        </div>

        {/* RL info banner */}
        <div style={{ background:"#fffbeb", border:"1px solid #fde68a",
          borderRadius:8, padding:"9px 14px", marginBottom:14,
          fontSize:12, color:"#92400e" }}>
          🤖 Sorted by Reinforcement Learning — severity score + wait time.
          Click <strong>Assign Bed</strong> to manually admit a patient from queue.
        </div>

        {msg && (
          <div style={{ background: msg.ok?"#f0fdf4":"#fef2f2",
            border:`1px solid ${msg.ok?"#86efac":"#fca5a5"}`,
            color: msg.ok?"#14532d":"#dc2626",
            padding:"9px 14px", borderRadius:8, marginBottom:12, fontSize:13,
            display:"flex", justifyContent:"space-between" }}>
            {msg.text}
            <span onClick={() => setMsg(null)} style={{ cursor:"pointer" }}>✕</span>
          </div>
        )}

        {/* Queue cards */}
        {patients.length === 0 ? (
          <div style={{ padding:40, textAlign:"center", color:"#9ca3af" }}>
            No patients in queue
          </div>
        ) : (
          <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
            {patients.map((p, i) => (
              <div key={p.id} style={{ background:"#f9fafb",
                border:"1px solid #e5e7eb", borderRadius:10,
                padding:"12px 16px", display:"flex",
                alignItems:"center", gap:12 }}>
                {/* Rank */}
                <div style={{ width:32, height:32, borderRadius:"50%",
                  background: i===0?"#dc2626":i===1?"#ea580c":i===2?"#f59e0b":"#e5e7eb",
                  color: i<3?"#fff":"#6b7280",
                  display:"flex", alignItems:"center",
                  justifyContent:"center", fontSize:13,
                  fontWeight:700, flexShrink:0 }}>
                  {i+1}
                </div>
                {/* Info */}
                <div style={{ flex:1 }}>
                  <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                    <span style={{ fontWeight:600, fontSize:14 }}>{p.fullName}</span>
                    <SeverityBadge level={p.severityLevel} />
                  </div>
                  <div style={{ fontSize:12, color:"#9ca3af", marginTop:3 }}>
                    {p.patientId} · {p.department} · Age {p.age}
                  </div>
                  <div style={{ fontSize:12, marginTop:3, display:"flex", gap:12 }}>
                    <span style={{ color:"#6b7280" }}>
                      HR: {p.heartRate} · BP: {p.bloodPressureSys}/{p.bloodPressureDia}
                    </span>
                    <span style={{ color:"#6b7280" }}>
                      SpO₂: {p.oxygenSaturation}% · Temp: {p.temperature}°C
                    </span>
                  </div>
                  {/* Severity score bar */}
                  <div style={{ marginTop:6, display:"flex",
                    alignItems:"center", gap:8 }}>
                    <div style={{ flex:1, height:4, background:"#e5e7eb",
                      borderRadius:2, overflow:"hidden" }}>
                      <div style={{ height:"100%", borderRadius:2,
                        background: sevColor[p.severityLevel]||"#6b7280",
                        width:`${p.severityScore||0}%` }} />
                    </div>
                    <span style={{ fontSize:11, color:"#6b7280",
                      whiteSpace:"nowrap" }}>
                      Score: {p.severityScore?.toFixed(0)}/100
                    </span>
                  </div>
                </div>
                {/* Assign Bed button */}
                <button onClick={() => openAssign(p)}
                  style={{ padding:"8px 16px", background:"#2563eb",
                    color:"#fff", border:"none", borderRadius:8,
                    cursor:"pointer", fontWeight:600, fontSize:13,
                    flexShrink:0 }}>
                  🛏️ Assign Bed
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Assign Bed Modal */}
      {selected && (
        <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.5)",
          zIndex:2000, display:"flex", alignItems:"center", justifyContent:"center" }}>
          <div style={{ background:"#fff", borderRadius:14, width:480,
            boxShadow:"0 24px 60px rgba(0,0,0,0.3)" }}>
            <div style={{ padding:"16px 22px", borderBottom:"1px solid #e5e7eb",
              display:"flex", justifyContent:"space-between", alignItems:"center" }}>
              <div style={{ fontWeight:700, fontSize:15 }}>
                Assign Bed — {selected.fullName}
              </div>
              <button onClick={() => setSelected(null)}
                style={{ background:"none", border:"none",
                  fontSize:20, cursor:"pointer", color:"#9ca3af" }}>✕</button>
            </div>
            <div style={{ padding:22 }}>
              {/* Patient summary */}
              <div style={{ background:"#f8fafc", borderRadius:8,
                padding:"10px 14px", marginBottom:16,
                border:"1px solid #e5e7eb" }}>
                <div style={{ display:"flex", gap:8, alignItems:"center",
                  marginBottom:4 }}>
                  <span style={{ fontWeight:600 }}>{selected.fullName}</span>
                  <SeverityBadge level={selected.severityLevel} />
                </div>
                <div style={{ fontSize:12, color:"#6b7280" }}>
                  {selected.department} · Score: {selected.severityScore?.toFixed(0)}
                  · Stay: {selected.predictedStayDays} day(s)
                </div>
              </div>

              {msg && (
                <div style={{ background:"#fef2f2", border:"1px solid #fca5a5",
                  color:"#dc2626", padding:"9px 14px", borderRadius:8,
                  marginBottom:12, fontSize:13 }}>{msg.text}</div>
              )}

              <div style={{ marginBottom:16 }}>
                <label style={{ fontSize:13, fontWeight:600, color:"#374151",
                  display:"block", marginBottom:8 }}>
                  Select Available Bed
                </label>
                <select value={chosenBed}
                  onChange={e => setChosenBed(e.target.value)}
                  style={{ width:"100%", padding:"10px 12px",
                    border:"1.5px solid #e5e7eb", borderRadius:8,
                    fontSize:13, background:"#fff" }}>
                  <option value="">— Choose a bed —</option>
                  {availBeds.map(b => (
                    <option key={b.id} value={b.id}>
                      {b.bedNumber} — {b.department} ({b.bedType})
                      {b.status === "RESERVED" ? " [RESERVED]" : ""}
                    </option>
                  ))}
                </select>
                {availBeds.length === 0 && (
                  <div style={{ color:"#dc2626", fontSize:12, marginTop:6 }}>
                    No beds available. Release a reserved bed or add a new bed.
                  </div>
                )}
              </div>

              <div style={{ display:"flex", gap:10 }}>
                <button onClick={admit} disabled={admitting || !chosenBed}
                  style={{ flex:1, padding:11, background:"#2563eb",
                    color:"#fff", border:"none", borderRadius:8,
                    cursor: admitting||!chosenBed ? "not-allowed":"pointer",
                    fontWeight:600, opacity: admitting||!chosenBed ? 0.6:1 }}>
                  {admitting ? "Admitting…" : "✅ Confirm Admission"}
                </button>
                <button onClick={() => setSelected(null)}
                  style={{ padding:"11px 18px", background:"#f3f4f6",
                    border:"1px solid #d1d5db", borderRadius:8, cursor:"pointer" }}>
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── BED MAP VIEW (with Reserve / Release) ────────────────────────────────────
function BedMapView({ beds, userRole, onRefresh }) {
  const [msg,       setMsg]       = useState(null);
  const [acting,    setActing]    = useState(null);

  const colors = {
    AVAILABLE:   "#22c55e",
    OCCUPIED:    "#ef4444",
    RESERVED:    "#f59e0b",
    MAINTENANCE: "#94a3b8",
  };

  const canManage = userRole === "ADMIN" || userRole === "DOCTOR" || userRole === "NURSE";

  async function reserveBed(bed) {
    if (!window.confirm(`Reserve bed ${bed.bedNumber} for emergency?`)) return;
    setActing(bed.id);
    try {
      await api(`/beds/${bed.id}/reserve`, {
        method:"PUT", body:JSON.stringify({ reason:"Emergency reservation" })
      });
      setMsg({ ok:true, text:`Bed ${bed.bedNumber} reserved for emergency` });
      onRefresh();
    } catch(err) { setMsg({ ok:false, text:err.message }); }
    finally { setActing(null); }
  }

  async function releaseBed(bed) {
    if (!window.confirm(`Release bed ${bed.bedNumber} back to available?`)) return;
    setActing(bed.id);
    try {
      await api(`/beds/${bed.id}/release`, { method:"PUT" });
      setMsg({ ok:true, text:`Bed ${bed.bedNumber} is now available` });
      onRefresh();
    } catch(err) { setMsg({ ok:false, text:err.message }); }
    finally { setActing(null); }
  }

  const groups = beds.reduce((acc, b) => {
    (acc[b.department] = acc[b.department] || []).push(b);
    return acc;
  }, {});

  // Summary counts
  const summary = ["AVAILABLE","OCCUPIED","RESERVED","MAINTENANCE"].reduce((acc,s) => {
    acc[s] = beds.filter(b => b.status===s).length; return acc;
  }, {});

  return (
    <div style={{ background:"#fff", border:"1px solid #e5e7eb",
      borderRadius:12, padding:20 }}>
      <div style={{ display:"flex", justifyContent:"space-between",
        alignItems:"center", marginBottom:16 }}>
        <div style={{ fontWeight:700, fontSize:15 }}>🗺️ Hospital Bed Map</div>
        <button onClick={onRefresh}
          style={{ padding:"6px 14px", background:"#f3f4f6",
            border:"1px solid #d1d5db", borderRadius:7,
            fontSize:12, cursor:"pointer" }}>
          🔄 Refresh
        </button>
      </div>

      {/* Summary */}
      <div style={{ display:"flex", gap:10, marginBottom:18, flexWrap:"wrap" }}>
        {Object.entries(colors).map(([s,c]) => (
          <div key={s} style={{ background:c+"15", border:`1px solid ${c}`,
            borderRadius:8, padding:"6px 12px",
            display:"flex", alignItems:"center", gap:6 }}>
            <span style={{ width:8, height:8, borderRadius:"50%",
              background:c, display:"inline-block" }} />
            <span style={{ fontSize:13, fontWeight:700, color:c }}>
              {summary[s]||0}
            </span>
            <span style={{ fontSize:11, color:"#6b7280" }}>
              {s.toLowerCase()}
            </span>
          </div>
        ))}
        <div style={{ background:"#f3f4f6", border:"1px solid #d1d5db",
          borderRadius:8, padding:"6px 12px",
          display:"flex", alignItems:"center", gap:6 }}>
          <span style={{ fontSize:13, fontWeight:700, color:"#374151" }}>
            {beds.length}
          </span>
          <span style={{ fontSize:11, color:"#6b7280" }}>total</span>
        </div>
      </div>

      {msg && (
        <div style={{ background: msg.ok?"#f0fdf4":"#fef2f2",
          border:`1px solid ${msg.ok?"#86efac":"#fca5a5"}`,
          color: msg.ok?"#14532d":"#dc2626",
          padding:"9px 14px", borderRadius:8, marginBottom:14, fontSize:13,
          display:"flex", justifyContent:"space-between" }}>
          {msg.text}
          <span onClick={() => setMsg(null)} style={{ cursor:"pointer" }}>✕</span>
        </div>
      )}

      {/* Emergency Reserve Info */}
      {canManage && (
        <div style={{ background:"#fff7ed", border:"1px solid #fed7aa",
          borderRadius:8, padding:"9px 14px", marginBottom:16,
          fontSize:12, color:"#9a3412" }}>
          🚨 <strong>Emergency Reserve:</strong> Click any AVAILABLE bed →
          click <strong>Reserve</strong> to hold it for an incoming patient.
          Click <strong>Release</strong> on a RESERVED bed to free it.
        </div>
      )}

      {/* Bed groups by department */}
      {Object.entries(groups).map(([dept, dBeds]) => {
        const avail = dBeds.filter(b => b.status==="AVAILABLE").length;
        const occ   = dBeds.filter(b => b.status==="OCCUPIED").length;
        const res   = dBeds.filter(b => b.status==="RESERVED").length;
        return (
          <div key={dept} style={{ marginBottom:24 }}>
            <div style={{ fontWeight:600, fontSize:13, color:"#374151",
              marginBottom:10, display:"flex", alignItems:"center", gap:10 }}>
              {dept}
              <span style={{ fontWeight:400, fontSize:12 }}>
                <span style={{ color:"#22c55e" }}>✅ {avail}</span>
                {occ>0 && <span style={{ color:"#ef4444", marginLeft:8 }}>🔴 {occ}</span>}
                {res>0 && <span style={{ color:"#f59e0b", marginLeft:8 }}>🟡 {res} reserved</span>}
              </span>
            </div>
            <div style={{ display:"flex", flexWrap:"wrap", gap:8 }}>
              {dBeds.map(b => (
                <div key={b.id}
                  style={{ width:90, padding:"8px 6px",
                    background:colors[b.status]+"12",
                    border:`2px solid ${colors[b.status]}`,
                    borderRadius:9, textAlign:"center",
                    transition:"transform 0.1s" }}
                  onMouseEnter={e => e.currentTarget.style.transform="scale(1.04)"}
                  onMouseLeave={e => e.currentTarget.style.transform="scale(1)"}>
                  <div style={{ color:colors[b.status],
                    fontSize:12, fontWeight:700 }}>{b.bedNumber}</div>
                  <div style={{ fontSize:10, color:"#9ca3af", marginTop:1 }}>
                    {b.bedType?.replace("_"," ")}
                  </div>
                  <div style={{ fontSize:10, color:colors[b.status],
                    marginTop:2, fontWeight:500 }}>
                    {b.status}
                  </div>
                  {/* Action buttons */}
                  {canManage && b.status === "AVAILABLE" && (
                    <button
                      onClick={() => reserveBed(b)}
                      disabled={acting === b.id}
                      style={{ marginTop:5, width:"100%", padding:"3px 0",
                        background:"#f59e0b", color:"#fff", border:"none",
                        borderRadius:5, fontSize:10, cursor:"pointer",
                        fontWeight:600 }}>
                      {acting===b.id ? "…" : "🔒 Reserve"}
                    </button>
                  )}
                  {canManage && b.status === "RESERVED" && (
                    <button
                      onClick={() => releaseBed(b)}
                      disabled={acting === b.id}
                      style={{ marginTop:5, width:"100%", padding:"3px 0",
                        background:"#22c55e", color:"#fff", border:"none",
                        borderRadius:5, fontSize:10, cursor:"pointer",
                        fontWeight:600 }}>
                      {acting===b.id ? "…" : "🔓 Release"}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── ALL PATIENTS VIEW ────────────────────────────────────────────────────────
function AllPatientsView({ patients, canDischarge, onDischarge, onRefresh }) {
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search,       setSearch]       = useState("");
  const [selected,     setSelected]     = useState(null);

  const STATUS_OPTS = ["ALL","ADMITTED","IN_QUEUE","DISCHARGED","TRANSFERRED"];
  const STATUS_COLOR = {
    ADMITTED:    { bg:"#dbeafe", color:"#1e40af" },
    IN_QUEUE:    { bg:"#fef9c3", color:"#713f12" },
    DISCHARGED:  { bg:"#dcfce7", color:"#14532d" },
    TRANSFERRED: { bg:"#f3e8ff", color:"#581c87" },
  };
  const SEV_COLOR = {
    CRITICAL:"#dc2626", HIGH:"#ea580c", MEDIUM:"#d97706", LOW:"#16a34a"
  };

  // Sort: queue → admitted → discharged, then by date
  const sortOrder = { IN_QUEUE:0, ADMITTED:1, TRANSFERRED:2, DISCHARGED:3 };
  const sorted = [...patients].sort((a,b) => {
    const so = (sortOrder[a.status]||9) - (sortOrder[b.status]||9);
    if (so !== 0) return so;
    return new Date(b.admissionTime||0) - new Date(a.admissionTime||0);
  });

  // Filter by status then search
  const filtered = sorted
    .filter(p => statusFilter === "ALL" || p.status === statusFilter)
    .filter(p => {
      if (!search) return true;
      const q = search.toLowerCase();
      return [p.fullName, p.patientId, p.department,
              p.doctorName, p.bedNumber, p.phone,
              p.bloodGroup, p.notes, p.address]
        .some(v => v?.toLowerCase().includes(q));
    });

  // Counts per status
  const counts = STATUS_OPTS.reduce((acc, s) => {
    acc[s] = s === "ALL"
      ? patients.length
      : patients.filter(p => p.status === s).length;
    return acc;
  }, {});

  return (
    <div>
      {/* Header */}
      <div style={{ display:"flex", justifyContent:"space-between",
        alignItems:"center", marginBottom:14 }}>
        <div style={{ fontWeight:700, fontSize:15 }}>
          All Patients
          <span style={{ fontWeight:400, color:"#9ca3af",
            fontSize:13, marginLeft:8 }}>
            {filtered.length} shown / {patients.length} total
          </span>
        </div>
        <button onClick={onRefresh}
          style={{ padding:"6px 14px", background:"#f3f4f6",
            border:"1px solid #d1d5db", borderRadius:7,
            fontSize:12, cursor:"pointer" }}>
          🔄 Refresh
        </button>
      </div>

      {/* Status filter tabs */}
      <div style={{ display:"flex", gap:8, marginBottom:14, flexWrap:"wrap" }}>
        {STATUS_OPTS.map(s => {
          const sc = STATUS_COLOR[s] || { bg:"#f3f4f6", color:"#374151" };
          const active = statusFilter === s;
          return (
            <button key={s} onClick={() => setStatusFilter(s)}
              style={{ padding:"6px 14px",
                background: active ? sc.bg : "#fff",
                border: `1.5px solid ${active ? sc.color : "#e5e7eb"}`,
                color: active ? sc.color : "#6b7280",
                borderRadius:20, fontSize:12,
                cursor:"pointer", fontWeight: active ? 600 : 400,
                display:"flex", alignItems:"center", gap:6 }}>
              {s === "ALL" ? "🗂️" : s === "ADMITTED" ? "🛏️"
                : s === "IN_QUEUE" ? "⏳" : s === "DISCHARGED" ? "✅" : "🚌"}
              {s.replace(/_/g," ")}
              <span style={{ background: active ? sc.color+"20" : "#f3f4f6",
                color: active ? sc.color : "#9ca3af",
                borderRadius:10, padding:"0 6px",
                fontSize:11, fontWeight:600 }}>
                {counts[s]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search */}
      <input value={search} onChange={e => setSearch(e.target.value)}
        placeholder="🔍  Search by name, ID, department, doctor, bed, phone…"
        style={{ width:"100%", padding:"9px 14px",
          border:"1.5px solid #e5e7eb", borderRadius:8,
          fontSize:13, marginBottom:14,
          boxSizing:"border-box", outline:"none" }}
        onFocus={e => e.target.style.borderColor="#3b82f6"}
        onBlur={e => e.target.style.borderColor="#e5e7eb"} />

      {/* Patient Cards */}
      {filtered.length === 0 ? (
        <div style={{ padding:40, textAlign:"center", color:"#9ca3af" }}>
          No patients found
        </div>
      ) : (
        <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
          {filtered.map(p => {
            const sc = STATUS_COLOR[p.status] || { bg:"#f3f4f6", color:"#374151" };
            const isDischarge = p.status === "DISCHARGED";
            return (
              <div key={p.id}
                style={{ background:"#fff",
                  border:`1px solid ${isDischarge ? "#86efac" : "#e5e7eb"}`,
                  borderLeft:`4px solid ${SEV_COLOR[p.severityLevel]||"#e5e7eb"}`,
                  borderRadius:10, padding:"12px 16px",
                  opacity: isDischarge ? 0.85 : 1 }}>
                <div style={{ display:"flex", alignItems:"flex-start", gap:12 }}>

                  {/* Main Info */}
                  <div style={{ flex:1 }}>
                    <div style={{ display:"flex", alignItems:"center",
                      gap:8, flexWrap:"wrap" }}>
                      <span style={{ fontWeight:700, fontSize:14 }}>
                        {p.fullName}
                      </span>
                      <SeverityBadge level={p.severityLevel} />
                      <span style={{ background:sc.bg, color:sc.color,
                        padding:"2px 8px", borderRadius:10,
                        fontSize:11, fontWeight:600 }}>
                        {p.status?.replace(/_/g," ")}
                      </span>
                    </div>

                    <div style={{ display:"flex", gap:16, marginTop:5,
                      flexWrap:"wrap", fontSize:12, color:"#6b7280" }}>
                      <span>🪪 {p.patientId}</span>
                      <span>🏥 {p.department}</span>
                      <span>👤 Age {p.age} · {p.gender}</span>
                      {p.bedNumber && <span>🛏️ Bed {p.bedNumber}</span>}
                      {p.doctorName && <span>👨‍⚕️ {p.doctorName}</span>}
                    </div>

                    {/* Vitals strip */}
                    <div style={{ display:"flex", gap:14, marginTop:6,
                      flexWrap:"wrap", fontSize:12 }}>
                      {p.heartRate && (
                        <span style={{ color:"#6b7280" }}>
                          ❤️ HR: <b>{p.heartRate}</b>
                        </span>)}
                      {p.bloodPressureSys && (
                        <span style={{ color:"#6b7280" }}>
                          🩸 BP: <b>{p.bloodPressureSys}/{p.bloodPressureDia}</b>
                        </span>)}
                      {p.temperature && (
                        <span style={{ color:"#6b7280" }}>
                          🌡️ Temp: <b>{p.temperature}°C</b>
                        </span>)}
                      {p.oxygenSaturation && (
                        <span style={{ color:"#6b7280" }}>
                          💨 SpO₂: <b>{p.oxygenSaturation}%</b>
                        </span>)}
                      {p.respiratoryRate && (
                        <span style={{ color:"#6b7280" }}>
                          🫁 RR: <b>{p.respiratoryRate}</b>
                        </span>)}
                    </div>

                    {/* Dates */}
                    <div style={{ display:"flex", gap:16, marginTop:5,
                      fontSize:11, color:"#9ca3af", flexWrap:"wrap" }}>
                      {p.admissionTime && (
                        <span>
                          Admitted: {new Date(p.admissionTime).toLocaleString()}
                        </span>)}
                      {p.dischargeTime && (
                        <span style={{ color:"#16a34a", fontWeight:500 }}>
                          ✅ Discharged: {new Date(p.dischargeTime).toLocaleString()}
                        </span>)}
                      <span>Stay: {p.predictedStayDays} day(s)</span>
                      {p.phone && <span>📞 {p.phone}</span>}
                    </div>

                    {p.notes && (
                      <div style={{ marginTop:6, fontSize:12,
                        color:"#6b7280", fontStyle:"italic",
                        background:"#f8fafc", borderRadius:6,
                        padding:"4px 8px" }}>
                        📝 {p.notes}
                      </div>
                    )}
                  </div>

                  {/* Action buttons */}
                  <div style={{ display:"flex", flexDirection:"column",
                    gap:6, flexShrink:0, alignItems:"flex-end" }}>
                    <button onClick={() => setSelected(p)}
                      style={{ padding:"5px 12px", background:"#eff6ff",
                        border:"1px solid #bfdbfe", borderRadius:6,
                        fontSize:11, cursor:"pointer",
                        color:"#1d4ed8", fontWeight:500 }}>
                      📋 Details
                    </button>
                    {canDischarge && p.status === "ADMITTED" && (
                      <button onClick={() => onDischarge(p.id)}
                        style={{ padding:"5px 12px", background:"#fef2f2",
                          border:"1px solid #fca5a5", borderRadius:6,
                          fontSize:11, cursor:"pointer",
                          color:"#dc2626", fontWeight:500 }}>
                        🏥 Discharge
                      </button>
                    )}
                    {p.status === "DISCHARGED" && (
                      <span style={{ fontSize:11, color:"#16a34a",
                        fontWeight:600 }}>✅ Discharged</span>
                    )}
                    {p.status === "IN_QUEUE" && (
                      <span style={{ fontSize:11, color:"#f59e0b",
                        fontWeight:600 }}>⏳ In Queue</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Patient Detail Modal */}
      {selected && (
        <PatientDetailModal
          patient={selected}
          onClose={() => setSelected(null)}
          canDischarge={canDischarge}
          onDischarge={async (id) => {
            await onDischarge(id);
            setSelected(null);
          }} />
      )}
    </div>
  );
}

// ─── PATIENT DETAIL MODAL ─────────────────────────────────────────────────────
function PatientDetailModal({ patient: p, onClose, canDischarge, onDischarge }) {
  const SEV_COLOR = {
    CRITICAL:"#dc2626", HIGH:"#ea580c", MEDIUM:"#d97706", LOW:"#16a34a"
  };

  const Section = ({ title, children }) => (
    <div style={{ marginBottom:18 }}>
      <div style={{ fontSize:11, fontWeight:600, color:"#6b7280",
        textTransform:"uppercase", letterSpacing:0.6,
        marginBottom:10, paddingBottom:6,
        borderBottom:"1px solid #f3f4f6" }}>
        {title}
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
        {children}
      </div>
    </div>
  );

  const Field = ({ label, value, highlight }) => (
    <div style={{ background:"#f8fafc", borderRadius:8, padding:"9px 12px" }}>
      <div style={{ fontSize:11, color:"#9ca3af", marginBottom:3 }}>{label}</div>
      <div style={{ fontWeight:600, fontSize:13,
        color: highlight || "#111827" }}>
        {value || "—"}
      </div>
    </div>
  );

  return (
    <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.55)",
      zIndex:2000, display:"flex", alignItems:"center", justifyContent:"center" }}>
      <div style={{ background:"#fff", borderRadius:16, width:580,
        maxHeight:"90vh", overflowY:"auto",
        boxShadow:"0 24px 60px rgba(0,0,0,0.3)" }}>

        {/* Header */}
        <div style={{ padding:"16px 22px",
          borderBottom:"1px solid #e5e7eb",
          display:"flex", justifyContent:"space-between",
          alignItems:"center", position:"sticky",
          top:0, background:"#fff", zIndex:1 }}>
          <div>
            <div style={{ fontWeight:700, fontSize:16 }}>{p.fullName}</div>
            <div style={{ fontSize:12, color:"#9ca3af", marginTop:2 }}>
              {p.patientId} · {p.department}
            </div>
          </div>
          <div style={{ display:"flex", gap:8, alignItems:"center" }}>
            <SeverityBadge level={p.severityLevel} />
            <StatusBadge status={p.status} />
            <button onClick={onClose}
              style={{ background:"none", border:"none",
                fontSize:20, cursor:"pointer", color:"#9ca3af",
                marginLeft:8 }}>✕</button>
          </div>
        </div>

        <div style={{ padding:22 }}>

          {/* Severity Score Bar */}
          <div style={{ background:"#f8fafc", borderRadius:10,
            padding:"12px 16px", marginBottom:20,
            border:`1.5px solid ${SEV_COLOR[p.severityLevel]||"#e5e7eb"}30` }}>
            <div style={{ display:"flex", justifyContent:"space-between",
              alignItems:"center", marginBottom:8 }}>
              <span style={{ fontSize:13, fontWeight:600 }}>
                AI Severity Score
              </span>
              <span style={{ fontSize:18, fontWeight:700,
                color:SEV_COLOR[p.severityLevel]||"#374151" }}>
                {p.severityScore?.toFixed(1)}/100
              </span>
            </div>
            <div style={{ height:8, background:"#e5e7eb",
              borderRadius:4, overflow:"hidden" }}>
              <div style={{ height:"100%", borderRadius:4,
                background:SEV_COLOR[p.severityLevel]||"#6b7280",
                width:`${p.severityScore||0}%`,
                transition:"width 0.5s ease" }} />
            </div>
            <div style={{ fontSize:11, color:"#9ca3af", marginTop:6 }}>
              Predicted stay: {p.predictedStayDays} day(s) &nbsp;·&nbsp;
              Algorithm: Random Forest (5 trees)
            </div>
          </div>

          <Section title="👤 Patient Information">
            <Field label="Patient ID"     value={p.patientId} />
            <Field label="Age / Gender"   value={`${p.age} yrs · ${p.gender}`} />
            <Field label="Blood Group"    value={p.bloodGroup} />
            <Field label="Phone"          value={p.phone} />
            <Field label="Address"        value={p.address} />
            <Field label="Emergency Contact" value={p.emergencyContact} />
          </Section>

          <Section title="🏥 Hospital Details">
            <Field label="Department"     value={p.department} />
            <Field label="Assigned Bed"   value={p.bedNumber}
              highlight={p.bedNumber ? "#059669" : undefined} />
            <Field label="Assigned Doctor" value={p.doctorName} />
            <Field label="Status"
              value={p.status?.replace(/_/g," ")}
              highlight={p.status==="DISCHARGED"?"#16a34a":
                p.status==="ADMITTED"?"#1e40af":"#d97706"} />
          </Section>

          <Section title="🩺 Vitals at Admission">
            <Field label="Heart Rate"
              value={p.heartRate ? `${p.heartRate} bpm` : null}
              highlight={p.heartRate>100||p.heartRate<60?"#dc2626":undefined} />
            <Field label="Blood Pressure"
              value={p.bloodPressureSys
                ? `${p.bloodPressureSys}/${p.bloodPressureDia} mmHg` : null}
              highlight={p.bloodPressureSys>140?"#dc2626":undefined} />
            <Field label="Temperature"
              value={p.temperature ? `${p.temperature}°C` : null}
              highlight={p.temperature>37.9?"#dc2626":undefined} />
            <Field label="SpO₂"
              value={p.oxygenSaturation ? `${p.oxygenSaturation}%` : null}
              highlight={p.oxygenSaturation<95?"#dc2626":undefined} />
            <Field label="Respiratory Rate"
              value={p.respiratoryRate ? `${p.respiratoryRate}/min` : null}
              highlight={p.respiratoryRate>20||p.respiratoryRate<12
                ?"#dc2626":undefined} />
          </Section>

          <Section title="📅 Timeline">
            <Field label="Admission Time"
              value={p.admissionTime
                ? new Date(p.admissionTime).toLocaleString() : null} />
            <Field label="Discharge Time"
              value={p.dischargeTime
                ? new Date(p.dischargeTime).toLocaleString() : "Not discharged"}
              highlight={p.dischargeTime?"#16a34a":undefined} />
            <Field label="Last Updated"
              value={p.updatedAt
                ? new Date(p.updatedAt).toLocaleString() : null} />
            <Field label="Record Created"
              value={p.createdAt
                ? new Date(p.createdAt).toLocaleString() : null} />
          </Section>

          {p.notes && (
            <div style={{ background:"#fffde7", border:"1px solid #fde68a",
              borderRadius:8, padding:"10px 14px", marginBottom:16 }}>
              <div style={{ fontSize:11, color:"#92400e",
                fontWeight:600, marginBottom:4 }}>📝 Notes</div>
              <div style={{ fontSize:13, color:"#78350f" }}>{p.notes}</div>
            </div>
          )}

          {/* Actions */}
          <div style={{ display:"flex", gap:10, marginTop:8 }}>
            {canDischarge && p.status === "ADMITTED" && (
              <button onClick={() => onDischarge(p.id)}
                style={{ flex:1, padding:11, background:"#dc2626",
                  color:"#fff", border:"none", borderRadius:8,
                  cursor:"pointer", fontWeight:600, fontSize:14 }}>
                🏥 Discharge Patient
              </button>
            )}
            <button onClick={onClose}
              style={{ flex:1, padding:11, background:"#f3f4f6",
                border:"1px solid #d1d5db", borderRadius:8,
                cursor:"pointer", fontWeight:500 }}>
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
