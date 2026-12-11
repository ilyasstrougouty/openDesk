"use client";

import { useRef, useState, type FormEvent } from "react";
import {
  ArrowRight, ArrowUpRight, Bell, BookOpen, Bug, ChartNoAxesColumnIncreasing,
  Check, CheckCheck, ChevronDown, Code2, FileCode2, FlaskConical, GitBranch,
  Github, House, Target, UserRound, X,
} from "lucide-react";
import "./landing.css";

interface LandingHeroProps {
  onEnterStudio: () => void;
  onExploreRepos: () => void;
  onScanRepo: (repoUrl: string) => void;
}

const guides = {
  "How It Works": [
    ["Scan a repository", "Paste a public GitHub repository to discover contributor roles and the parts of the project they cover."],
    ["Choose your desk", "Enroll in a role, read the project orientation, and pick a scoped issue."],
    ["Work through a mission", "Review the affected files, test your change, and complete the verification gate."],
  ],
  "Verification Gate": [
    ["Reproduce the issue", "Start with a failing test that captures the behavior you want to fix."],
    ["Verify the change", "Review the patch and inspect the simulated checks for your mission."],
    ["Unlock the draft", "Complete the checklist and explain your change to prepare a draft pull request."],
  ],
  Docs: [
    ["Desk", "Your role in one repository. Each desk keeps its project orientation, contribution rules, and matched issues together."],
    ["Mission", "A single issue with a focused set of files to investigate and a workbench for your change."],
    ["Verification receipt", "A record of the checks completed for a mission before exporting its draft pull request."],
  ],
};

const examples = ["vercel/next.js", "supabase/supabase", "tailwindlabs/tailwindcss"];
const issues = [
  { role: "AI Engineer", repo: "openDesk", number: 42, title: "Fix eval runner", files: 2, tests: 12 },
  { role: "Frontend", repo: "next.js", number: 6184, title: "Fix focus ring", files: 3, tests: 8 },
];
const heat = ["0001120011221", "0010011102134", "0101221022234", "0000112021232", "1102210133244"];

function BrandMark() {
  return <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className="od-mark">
    <path d="m4 2 6 3 2 4h8l2-4 6-3 2 4-5 6v8l5 6-2 4-6-3-2-4h-8l-2 4-6 3-2-4 5-6v-8L2 6Z" stroke="currentColor" strokeWidth="3.4" strokeLinejoin="round"/>
    <circle cx="16" cy="16" r="3.5" fill="currentColor"/>
  </svg>;
}

function StudioPreview() {
  const [selected, setSelected] = useState(0);
  const issue = issues[selected];
  return <section className="od-preview" aria-label="Interactive studio preview with sample issues">
    <aside className="od-rail" aria-hidden="true">
      <div className="od-mini-brand"><BrandMark/>OpenDesk</div>
      <div className="od-rail-items">
        <span><House/>Dashboard</span><span><Target/>Issues</span><span><Code2/>Workbench</span><span><ChartNoAxesColumnIncreasing/>Portfolio</span>
      </div>
    </aside>
    <div className="od-preview-main">
      <div className="od-preview-bar"><span className="od-live"><i/>Example workspace</span><Bell/><span className="od-avatar" aria-hidden="true"><UserRound size={13}/></span></div>
      <div className="od-preview-body">
        <div className="od-role"><UserRound/>Role: {issue.role}<b>·</b>{issue.repo}</div>
        <div className="od-pipeline od-panel">
          <h2>Issue #{issue.number} <em>·</em> {issue.title}</h2>
          <div className="od-steps">
            <div><Bug/><span><strong>1. Bug reproduced</strong><small>Test added</small></span></div><ArrowRight/>
            <div><Code2/><span><strong>2. Fix &amp; CI passed</strong><small>{issue.tests} / {issue.tests} green</small></span></div><ArrowRight/>
            <div><GitBranch/><span><strong>3. PR unlocked</strong><small>Ready to push</small></span></div>
          </div>
        </div>
        <div className="od-overview">
          <div className="od-panel"><h3>Activity heatmap</h3><div className="od-heat" aria-label="Sample contribution activity across thirteen weeks">
            <div className="od-days"><span>Mon</span><span>Wed</span><span>Fri</span></div>
            <div className="od-cells">{heat.join("").split("").map((level, i) => <i key={i} data-level={level}/>)}</div>
          </div></div>
          <div className="od-panel od-summary"><h3>This issue</h3><span><FileCode2/>{issue.files} files changed</span><span><FlaskConical/>{issue.tests} tests passed</span><span><CheckCheck/>All checks passing</span></div>
        </div>
        <h3 className="od-matched">Matched issues <small>02</small></h3>
        <div className="od-issue-list">{issues.map((item, i) =>
          <button key={item.number} type="button" onClick={() => setSelected(i)} aria-pressed={selected === i}>
            {i === 0 ? <BrandMark/> : <span className="od-next">N</span>}
            <span className="od-issue-title"><strong>{item.role} @ {item.repo}</strong><small>#{item.number} · {item.title}</small></span>
            <span className="od-status">{i === 0 ? <>Verified <Check/></> : "Easy"}</span>
            <ChevronDown className="od-chevron"/>
          </button>)}</div>
      </div>
    </div>
  </section>;
}

export function LandingHero({ onEnterStudio, onExploreRepos, onScanRepo }: LandingHeroProps) {
  const [repo, setRepo] = useState("");
  const [guide, setGuide] = useState<keyof typeof guides>("How It Works");
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  function openGuide(title: keyof typeof guides) {
    setGuide(title);
    dialog.current?.showModal();
  }
  function scan(event: FormEvent) {
    event.preventDefault();
    const value = repo.trim();
    if (!value) {
      input.current?.setCustomValidity("Enter a GitHub repository URL or owner/repo.");
      input.current?.reportValidity();
      return;
    }
    onScanRepo(/^(?:www\.)?github\.com\//i.test(value) ? "https://" + value : value);
  }
  return <main className="od-landing">
    <header className="od-header">
      <div className="od-wordmark"><BrandMark/>OPENDESK</div>
      <nav className="od-nav" aria-label="Landing navigation">
        <button onClick={() => openGuide("How It Works")}>How It Works</button>
        <button onClick={() => openGuide("Verification Gate")}>Verification Gate</button>
        <button onClick={onExploreRepos}>Explore Repos</button>
        <button onClick={() => openGuide("Docs")}>Docs</button>
      </nav>
      <button className="od-primary od-open" onClick={onEnterStudio}>Open Studio <ArrowUpRight/></button>
    </header>
    <div className="od-hero">
      <section className="od-copy" aria-labelledby="landing-heading">
        <div className="od-eyebrow"><Github/>Verified Open Source Contributions</div>
        <h1 id="landing-heading">Ship Open Source PRs<br/>That <span>Actually Merge.</span></h1>
        <p>Explore a GitHub repo, find issues that match your skills, and practice verifying a fix in a simulated workbench.</p>
        <form onSubmit={scan} className="od-form">
          <label><Github/><input required ref={input} aria-label="GitHub repository" placeholder="github.com/owner/repo" autoCapitalize="none" spellCheck={false} value={repo} onChange={e => { e.target.setCustomValidity(""); setRepo(e.target.value); }}/></label>
          <button className="od-primary">Scan Repo <ArrowRight/></button>
        </form>
        <div className="od-examples"><span>Scan an example</span>{examples.map(example =>
          <button key={example} onClick={() => { onScanRepo(example); }}>{example}</button>)}</div>
      </section>
      <StudioPreview/>
    </div>
    <div className="od-pixels" aria-hidden="true"><i/><i/><i/></div>
    <dialog ref={dialog} className="od-guide" aria-labelledby="guide-heading" onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
      <div><header><BookOpen/><h2 id="guide-heading">{guide}</h2><button aria-label="Close guide" onClick={() => dialog.current?.close()}><X/></button></header>
        <dl>{guides[guide].map(([title, detail]) => <div key={title}><dt>{title}</dt><dd>{detail}</dd></div>)}</dl>
        <button className="od-primary" onClick={onEnterStudio}>Open Studio <ArrowUpRight/></button>
      </div>
    </dialog>
  </main>;
}
