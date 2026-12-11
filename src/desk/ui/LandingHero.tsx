"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowRight, ArrowUpRight, BookOpen, Code2, Github, Layers, SquareCheck, X,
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
    ["Work through a mission", "Open the workspace in your editor, make your changes, and run the verification gate."],
  ],
  "Verification Gate": [
    ["Prepare a workspace", "OpenDesk sets up a local branch and installs a locked acceptance test."],
    ["Verify the change", "Review the real diff and run the available checks for the repository."],
    ["Review and push", "Answer the review questions to unlock a push of the verified revision."],
  ],
  Docs: [
    ["Desk", "Your role in one repository. Each desk keeps its project orientation, contribution rules, and matched issues together."],
    ["Mission", "An issue with a dedicated workspace for your changes."],
    ["Verification gate", "The checks and review questions that must pass before OpenDesk approves a push."],
  ],
};

const examples = ["vercel/next.js", "supabase/supabase", "tailwindlabs/tailwindcss"];
const features = [
  { title: "Plan & create", description: "Find a role and choose an issue or a feature to work on.", icon: Code2, guide: "How It Works" },
  { title: "Automate checks", description: "Run tests and review your diff before you push.", icon: SquareCheck, guide: "Verification Gate" },
  { title: "Work smarter", description: "Keep project rules and scoped issues together in your desk.", icon: Layers, guide: "Docs" },
] as const;

function BrandMark() {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className="od-mark">
      <path d="m4 2 6 3 2 4h8l2-4 6-3 2 4-5 6v8l5 6-2 4-6-3-2-4h-8l-2 4-6 3-2-4 5-6v-8L2 6Z" stroke="currentColor" strokeWidth="3.4" strokeLinejoin="round"/>
      <circle cx="16" cy="16" r="3.5" fill="currentColor"/>
    </svg>
  );
}

function PixelWorkspace() {
  const robot = useRef<HTMLButtonElement>(null);
  const eyes = useRef<HTMLSpanElement>(null);
  const [speaking, setSpeaking] = useState(false);
  const [expression, setExpression] = useState<"look-around" | "blink" | "surprised" | "wink" | null>(null);

  useEffect(() => {
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    let timer: number;
    let lookNext = true;
    let trackingPointer = false;

    function resetGaze() {
      trackingPointer = false;
      if (eyes.current) eyes.current.style.transform = "";
    }

    function followPointer(event: PointerEvent) {
      if (event.pointerType === "touch" || reducedMotion.matches) return;
      const bounds = robot.current?.getBoundingClientRect();
      if (!bounds || !eyes.current) return;
      if (!trackingPointer) {
        trackingPointer = true;
        setExpression((current) => current === "look-around" ? null : current);
      }

      const x = (event.clientX - bounds.left) / bounds.width - 0.5;
      const y = (event.clientY - bounds.top) / bounds.height - 0.45;
      const distance = Math.max(1, Math.hypot(x, y));
      const gazeX = Math.round(x / distance * bounds.width * 0.09);
      const gazeY = Math.round(y / distance * bounds.height * 0.07);
      eyes.current.style.transform = `translate(${gazeX}px, ${gazeY}px)`;
    }

    function scheduleExpression() {
      timer = window.setTimeout(() => {
        const bounds = robot.current?.getBoundingClientRect();
        const visible = bounds && bounds.bottom > 0 && bounds.top < window.innerHeight;
        if (document.hidden || !visible) {
          scheduleExpression();
          return;
        }

        const roll = Math.random();
        const canLookAround = lookNext && !trackingPointer;
        const nextExpression = canLookAround ? "look-around" : roll < 0.5 ? "blink" : roll < 0.75 ? "surprised" : "wink";
        const duration = { "look-around": 1500, blink: 150, surprised: 620, wink: 620 }[nextExpression];
        lookNext = !canLookAround;
        setExpression(nextExpression);
        timer = window.setTimeout(() => {
          setExpression(null);
          scheduleExpression();
        }, duration);
      }, 4500 + Math.random() * 5500);
    }

    function syncMotionPreference() {
      window.clearTimeout(timer);
      resetGaze();
      setExpression(null);
      if (!reducedMotion.matches) scheduleExpression();
    }

    syncMotionPreference();
    reducedMotion.addEventListener("change", syncMotionPreference);
    window.addEventListener("pointermove", followPointer, { passive: true });
    document.documentElement.addEventListener("pointerleave", resetGaze);
    window.addEventListener("blur", resetGaze);
    return () => {
      window.clearTimeout(timer);
      reducedMotion.removeEventListener("change", syncMotionPreference);
      window.removeEventListener("pointermove", followPointer);
      document.documentElement.removeEventListener("pointerleave", resetGaze);
      window.removeEventListener("blur", resetGaze);
    };
  }, []);

  return (
    <div className="od-workspace">
      <div className="od-scene">
        <div className="od-art-window">
          <div className="od-art-plane">
            <Image src="/landing/pixel-workspace-crimson.webp" width={2172} height={724}
              alt="" className="od-art" loading="eager" fetchPriority="high" unoptimized draggable={false} />
            <div className="od-desk-motion" aria-hidden="true">
              <span className="od-coffee-steam"><i /><i /></span>
              <span className="od-code-caret" />
              <span className="od-monitor-progress"><i /></span>
            </div>
          </div>
        </div>
        <button
          ref={robot}
          type="button"
          className="od-robot"
          data-expression={expression ?? undefined}
          aria-label="Make the workspace robot speak"
          aria-pressed={speaking}
          onClick={() => setSpeaking((value) => !value)}
          onBlur={() => setSpeaking(false)}
          onKeyDown={(event) => {
            if (event.key === "Escape" && speaking) setSpeaking(false);
          }}
        >
          <span className="od-glint" aria-hidden="true" />
          <span className="od-surprise-rays" aria-hidden="true"><i /><i /><i /></span>
          <span ref={eyes} className="od-eyes" aria-hidden="true"><i /><i /></span>
          <span className="od-cheeks" aria-hidden="true"><i /><i /></span>
          <span className="od-mouth" aria-hidden="true" />
          <span className="od-speech" aria-hidden="true">work!work!</span>
        </button>
        <span className="sr-only" role="status">{speaking ? "work!work!" : ""}</span>
      </div>
    </div>
  );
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

  return (
    <main className="od-landing">
      <header className="od-header">
        <div className="od-wordmark"><BrandMark />OPENDESK</div>
        <nav className="od-nav" aria-label="Landing navigation">
          <button type="button" onClick={() => openGuide("How It Works")}>How It Works</button>
          <button type="button" onClick={() => openGuide("Verification Gate")}>Verification Gate</button>
          <button type="button" onClick={onExploreRepos}>Explore Repos</button>
          <button type="button" onClick={() => openGuide("Docs")}>Docs</button>
        </nav>
        <button type="button" className="od-primary od-open" onClick={onEnterStudio}>Open Studio <ArrowUpRight /></button>
      </header>

      <section className="od-hero" aria-labelledby="landing-heading">
        <div className="od-copy">
          <h1 id="landing-heading">Ship Open Source PRs<br />That <em>Actually Merge.</em></h1>
          <p>Explore a GitHub repo, find issues that match your skills, and verify your changes from your own editor.</p>
        </div>
        <PixelWorkspace />
        <div className="od-scan">
          <form onSubmit={scan} className="od-form">
            <label>
              <Github aria-hidden="true" />
              <input required ref={input} aria-label="GitHub repository" placeholder="github.com/owner/repo"
                autoCapitalize="none" spellCheck={false} value={repo} onChange={(event) => {
                  event.target.setCustomValidity("");
                  setRepo(event.target.value);
                }} />
            </label>
            <button className="od-primary">Scan Repo <ArrowRight /></button>
          </form>
          <div className="od-examples">
            <span>Scan an example</span>
            {examples.map((example) => (
              <button type="button" key={example} onClick={() => onScanRepo(example)}>{example}</button>
            ))}
          </div>
        </div>
      </section>

      <section className="od-features" aria-label="What you can do in OpenDesk">
        <div className="od-feature-grid">
          {features.map(({ title, description, icon: Icon, guide: topic }) => (
            <article key={title} className="od-feature">
              <Icon aria-hidden="true" />
              <div>
                <h2>{title}</h2>
                <p>{description}</p>
                <button type="button" aria-label={`Learn more about ${title.toLowerCase()}`} onClick={() => openGuide(topic)}>Learn more <ArrowRight /></button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <dialog ref={dialog} className="od-guide" aria-labelledby="guide-heading" onClick={(event) => {
        if (event.target === event.currentTarget) dialog.current?.close();
      }}>
        <div>
          <header><BookOpen aria-hidden="true" /><h2 id="guide-heading">{guide}</h2>
            <button type="button" aria-label="Close guide" onClick={() => dialog.current?.close()}><X /></button>
          </header>
          <dl>{guides[guide].map(([title, detail]) => <div key={title}><dt>{title}</dt><dd>{detail}</dd></div>)}</dl>
          <button type="button" className="od-primary" onClick={onEnterStudio}>Open Studio <ArrowUpRight /></button>
        </div>
      </dialog>
    </main>
  );
}
