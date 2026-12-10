"use client";

import { useMemo } from "react";
import { Folder, FolderOpen, Layers } from "lucide-react";
import type { CodebaseNode } from "@/harness/types";
import { cn } from "@/lib/cn";

export interface CodebaseMiniMapProps {
  nodes: readonly CodebaseNode[];
  highlightedPaths: readonly string[];
  className?: string;
}

function normalizePath(raw: string): string {
  return raw
    .trim()
    .replace(/\\/g, "/")
    .replace(/^\.\//, "")
    .replace(/^\/+|\/+$/g, "")
    .toLowerCase();
}

function isNodeHighlighted(
  nodePath: string,
  normalizedHighlights: readonly string[],
): boolean {
  if (normalizedHighlights.length === 0) return false;
  const normNode = normalizePath(nodePath);
  if (!normNode) return false;

  return normalizedHighlights.some((hp) => {
    if (!hp) return false;
    return (
      normNode === hp ||
      hp.startsWith(`${normNode}/`) ||
      normNode.startsWith(`${hp}/`)
    );
  });
}

export function CodebaseMiniMap({
  nodes,
  highlightedPaths,
  className,
}: CodebaseMiniMapProps) {
  const normalizedHighlights = useMemo(
    () => highlightedPaths.map(normalizePath).filter(Boolean),
    [highlightedPaths],
  );

  const stats = useMemo(() => {
    let scopeCount = 0;
    let territoryCount = 0;
    for (const node of nodes) {
      if (isNodeHighlighted(node.path, normalizedHighlights)) {
        scopeCount += 1;
      }
      if (node.inRoleTerritory) {
        territoryCount += 1;
      }
    }
    return { scopeCount, territoryCount };
  }, [nodes, normalizedHighlights]);

  if (nodes.length === 0) {
    return (
      <div
        className={cn(
          "rounded-xl border border-dashed border-white/12 bg-white/[0.02] px-4 py-6 text-center text-xs text-muted-foreground",
          className,
        )}
      >
        No directory map available for this repository yet.
      </div>
    );
  }

  return (
    <div className={cn("space-y-3", className)}>
      {/* Mini-map header & legend */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Layers
            className="size-3.5 text-muted-foreground"
            aria-hidden="true"
          />
          <span className="font-mono text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
            Spotlight Codebase Mini-Map
          </span>
          <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground tabular-nums">
            {nodes.length} {nodes.length === 1 ? "folder" : "folders"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="size-2 rounded-full bg-teal-400 ring-2 ring-teal-400/25"
              aria-hidden="true"
            />
            <span>Issue Scope</span>
            {stats.scopeCount > 0 ? (
              <span className="font-mono text-teal-300 tabular-nums">
                ({stats.scopeCount})
              </span>
            ) : null}
          </span>

          <span className="inline-flex items-center gap-1.5">
            <span
              className="size-2 rounded-full bg-sky-400/90"
              aria-hidden="true"
            />
            <span>Your Territory</span>
            <span className="font-mono text-foreground/80 tabular-nums">
              ({stats.territoryCount})
            </span>
          </span>
        </div>
      </div>

      {/* Responsive folder grid */}
      <div
        role="list"
        aria-label="Codebase directory spotlight"
        className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3"
      >
        {nodes.map((node) => {
          const highlighted = isNodeHighlighted(
            node.path,
            normalizedHighlights,
          );
          const inTerritory = node.inRoleTerritory;
          const isUnrelated = !highlighted && !inTerritory;

          return (
            <div
              key={node.id}
              role="listitem"
              data-highlighted={highlighted ? "true" : "false"}
              data-territory={inTerritory ? "true" : "false"}
              className={cn(
                "flex flex-col justify-between gap-2.5 rounded-xl p-3.5 transition-[opacity,background-color,box-shadow] duration-150 ease-out motion-reduce:transition-none",
                highlighted &&
                  "bg-teal-500/[0.09] opacity-100 ring-1 ring-inset ring-teal-400/75 shadow-[inset_0_1px_0_rgba(45,212,191,0.28),0_0_0_1px_rgba(45,212,191,0.18)]",
                !highlighted &&
                  inTerritory &&
                  "bg-white/[0.05] opacity-100 ring-1 ring-inset ring-white/[0.15]",
                isUnrelated &&
                  "bg-white/[0.02] opacity-60 ring-1 ring-inset ring-white/[0.06]",
              )}
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1.5">
                    {highlighted ? (
                      <FolderOpen
                        className="size-3.5 shrink-0 text-teal-300"
                        aria-hidden="true"
                      />
                    ) : (
                      <Folder
                        className={cn(
                          "size-3.5 shrink-0",
                          inTerritory
                            ? "text-sky-300"
                            : "text-muted-foreground/80",
                        )}
                        aria-hidden="true"
                      />
                    )}
                    <span
                      title={node.path}
                      className={cn(
                        "truncate font-mono text-xs font-medium",
                        highlighted
                          ? "text-teal-200"
                          : inTerritory
                            ? "text-foreground"
                            : "text-foreground/80",
                      )}
                    >
                      {node.path}
                    </span>
                  </div>

                  {highlighted ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-teal-400/18 px-1.5 py-0.5 font-mono text-[10px] font-medium text-teal-200 ring-1 ring-inset ring-teal-400/35">
                      <span
                        className="size-1.5 rounded-full bg-teal-300"
                        aria-hidden="true"
                      />
                      Issue Scope
                    </span>
                  ) : inTerritory ? (
                    <span className="inline-flex shrink-0 items-center rounded-md bg-sky-400/12 px-1.5 py-0.5 font-mono text-[10px] font-medium text-sky-200 ring-1 ring-inset ring-sky-400/25">
                      Your Territory
                    </span>
                  ) : null}
                </div>

                <div className="text-xs font-medium text-foreground/95">
                  {node.label}
                </div>
                <p className="line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
                  {node.summary}
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2">
                <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                  ~{node.fileCountEstimate}{" "}
                  {node.fileCountEstimate === 1 ? "file" : "files"}
                </span>
                {highlighted && inTerritory ? (
                  <span className="font-mono text-[10px] text-sky-300/85">
                    Your Territory
                  </span>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
