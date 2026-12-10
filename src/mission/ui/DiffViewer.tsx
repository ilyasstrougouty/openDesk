"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, FileCode2, Lock } from "lucide-react";
import { cn } from "@/lib/cn";

export interface DiffViewerProps {
  patch: string;
  fileName: string;
  locked?: boolean;
  className?: string;
}

type DiffLineKind = "meta" | "hunk" | "add" | "remove" | "context";

interface ParsedDiffLine {
  index: number;
  kind: DiffLineKind;
  oldLine: number | null;
  newLine: number | null;
  text: string;
}

const HUNK_HEADER_REGEX = /^@@\s+-(\d+)(?:,\d+)?\s+\+(\d+)(?:,\d+)?\s+@@/;

function parseUnifiedPatch(patch: string): {
  lines: ParsedDiffLine[];
  additions: number;
  deletions: number;
} {
  const rawLines = patch.replace(/\r\n/g, "\n").split("\n");
  // Trim a single trailing empty line produced by trailing newline
  if (rawLines.length > 0 && rawLines[rawLines.length - 1] === "") {
    rawLines.pop();
  }

  let oldLine = 0;
  let newLine = 0;
  let additions = 0;
  let deletions = 0;

  const lines: ParsedDiffLine[] = rawLines.map((text, index) => {
    if (
      text.startsWith("diff --git") ||
      text.startsWith("index ") ||
      text.startsWith("--- ") ||
      text.startsWith("+++ ")
    ) {
      return {
        index,
        kind: "meta",
        oldLine: null,
        newLine: null,
        text,
      };
    }

    if (text.startsWith("@@")) {
      const match = HUNK_HEADER_REGEX.exec(text);
      if (match) {
        oldLine = Number.parseInt(match[1], 10);
        newLine = Number.parseInt(match[2], 10);
      }
      return {
        index,
        kind: "hunk",
        oldLine: null,
        newLine: null,
        text,
      };
    }

    if (text.startsWith("+")) {
      additions += 1;
      const lineNum = newLine > 0 ? newLine : null;
      if (newLine > 0) newLine += 1;
      return {
        index,
        kind: "add",
        oldLine: null,
        newLine: lineNum,
        text,
      };
    }

    if (text.startsWith("-")) {
      deletions += 1;
      const lineNum = oldLine > 0 ? oldLine : null;
      if (oldLine > 0) oldLine += 1;
      return {
        index,
        kind: "remove",
        oldLine: lineNum,
        newLine: null,
        text,
      };
    }

    const currOld = oldLine > 0 ? oldLine : null;
    const currNew = newLine > 0 ? newLine : null;
    if (oldLine > 0) oldLine += 1;
    if (newLine > 0) newLine += 1;
    return {
      index,
      kind: "context",
      oldLine: currOld,
      newLine: currNew,
      text,
    };
  });

  return { lines, additions, deletions };
}

export function DiffViewer({
  patch,
  fileName,
  locked = false,
  className,
}: DiffViewerProps) {
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const { lines, additions, deletions } = useMemo(
    () => parseUnifiedPatch(patch),
    [patch],
  );

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(patch);
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts.
    }
  }, [patch]);

  return (
    <div
      data-glass="opaque"
      className={cn(
        "overflow-hidden rounded-xl bg-background/95 ring-1 ring-inset ring-white/[0.1] shadow-[inset_0_1px_0_var(--glass-rim),0_10px_28px_-14px_var(--glass-shade)]",
        className,
      )}
    >
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-white/[0.03] px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <FileCode2
            className="size-3.5 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <code
            title={fileName}
            className="truncate font-mono text-xs font-medium text-foreground"
          >
            {fileName}
          </code>
          {locked ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-amber-500/12 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-amber-300 uppercase ring-1 ring-inset ring-amber-400/30">
              <Lock className="size-2.5" aria-hidden="true" />
              LOCKED RED TEST
            </span>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <div
            className="flex items-center gap-1.5 font-mono text-[11px] font-medium tabular-nums"
            aria-label={`${additions} additions, ${deletions} deletions`}
          >
            <span className="text-emerald-300">+{additions}</span>
            <span className="text-rose-300">-{deletions}</span>
          </div>

          <button
            type="button"
            onClick={() => void handleCopy()}
            aria-label={`Copy diff for ${fileName}`}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-mono text-[11px] text-muted-foreground transition-colors hover:bg-white/[0.08] hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            {copied ? (
              <>
                <Check className="size-3 text-success" aria-hidden="true" />
                <span className="text-success">Copied</span>
              </>
            ) : (
              <>
                <Copy className="size-3" aria-hidden="true" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Unified diff lines */}
      <div className="overflow-x-auto">
        {lines.length === 0 ? (
          <div className="px-4 py-6 text-center font-mono text-xs text-muted-foreground">
            No diff lines available.
          </div>
        ) : (
          <div
            role="region"
            aria-label={`Unified diff for ${fileName}`}
            className="min-w-max py-1.5 font-mono text-xs leading-relaxed"
          >
            {lines.map((line) => (
              <div
                key={line.index}
                className={cn(
                  "flex items-stretch px-2",
                  line.kind === "add" && "bg-emerald-500/10 text-emerald-300",
                  line.kind === "remove" && "bg-rose-500/10 text-rose-300",
                  line.kind === "hunk" &&
                    "bg-cyan-500/[0.07] text-cyan-300/80 border-y border-white/[0.05]",
                  line.kind === "meta" && "text-muted-foreground/75",
                  line.kind === "context" && "text-foreground/80",
                )}
              >
                <span
                  aria-hidden="true"
                  className="w-9 shrink-0 select-none pr-2 text-right text-[11px] text-muted-foreground/45 tabular-nums"
                >
                  {line.oldLine ?? ""}
                </span>
                <span
                  aria-hidden="true"
                  className="w-9 shrink-0 select-none border-r border-white/[0.06] pr-2.5 text-right text-[11px] text-muted-foreground/45 tabular-nums"
                >
                  {line.newLine ?? ""}
                </span>
                <span className="whitespace-pre pl-3 pr-4">{line.text}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
