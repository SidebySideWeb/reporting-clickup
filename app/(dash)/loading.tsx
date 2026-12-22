export default function Loading() {
  return (
    <div className="skel" aria-busy="true" aria-live="polite">
      <div className="skel-line" style={{ width: "40%" }} />
      <div className="skel-line" style={{ width: "70%" }} />
      <div className="grid kpis">
        <div className="card kpi"><div className="skel-line" /></div>
        <div className="card kpi"><div className="skel-line" /></div>
        <div className="card kpi"><div className="skel-line" /></div>
        <div className="card kpi"><div className="skel-line" /></div>
      </div>
      <div className="card"><div className="skel-line" /><div className="skel-line" /><div className="skel-line" /></div>
    </div>
  );
}
