import { Pencil, FileText } from "lucide-react";

export function DocumentView({value, edit}: {value: string; edit: () => void}) {
  const sections = /^(Deliverables|Agreed details|Outside scope|To be confirmed)$/;
  return <div className="document">
    <div className="docHead">
      <h2>Project brief</h2>
      <button onClick={edit}><Pencil /> Edit</button>
    </div>
    {!value.trim() && <p className="empty"><FileText /> Choose Edit to write your brief.</p>}
    {value.replace(/^PROJECT BRIEF\n\n/, "").split("\n").map((line, i) =>
      sections.test(line) ? <h3 key={i}>{line}</h3> :
      <p key={i} className={/^☑/.test(line) ? "doneTask" : undefined}>{line}</p>
    )}
  </div>;
}

// Original line drawing. The arrow connects the two parts of the workflow.
export function RequestDrawing() {
  return <svg className="requestArt" viewBox="0 0 196 70" aria-hidden="true"
    stroke="#77204c" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none">
    <g transform="rotate(-7 39 34)">
      <path fill="#fff9fb" d="M15 11h44q10 0 10 11v18q0 10-10 10H36L20 60l2-10h-7Q5 50 5 40V22Q5 11 15 11Z"/>
      <path stroke="#ac4b77" d="M16 25q14-7 20 4t14 0q5-7-4-8T32 34t-7 1q-4-5-8 4m21 0 19-4"/>
    </g>
    <path d="M82 37q14-13 34-4m-7-9 8 9-10 5"/>
    <g transform="rotate(6 160 35)">
      <rect x="134" y="8" width="48" height="54" rx="8" fill="#ffe0ed"/>
      <rect x="130" y="5" width="48" height="54" rx="8" fill="#fff9fb"/>
      {[18,32,46].map(y=><g key={y} transform={`translate(139 ${y})`}>
        <path stroke="#36725b" d="m0 0 3 3 5-6"/><path d="M14 0h15"/>
      </g>)}
    </g>
    <path stroke="#ac4b77" d="m182 7 4-5m0 11 7-1"/>
  </svg>;
}
