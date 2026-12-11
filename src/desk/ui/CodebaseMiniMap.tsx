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
          "rounded-xl border border-dashed border-[#E8DEDD] bg-[#FBF6F5] px-4 py-6 text-center text-xs text-muted-foreground",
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
          <span className="rounded bg-[#F8F1F0] px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground tabular-nums">
            {nodes.length} {nodes.length === 1 ? "folder" : "folders"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="size-2 rounded-full bg-[#D22D44] ring-2 ring-[#F7C7CF]"
              aria-hidden="true"
            />
            <span>Suggested Scope</span>
            {stats.scopeCount > 0 ? (
              <span className="font-mono text-[#B42137] tabular-nums">
                ({stats.scopeCount})
              </span>
            ) : null}
          </span>

          <span className="inline-flex items-center gap-1.5">
            <span
              className="size-2 rounded-full bg-[#2563EB]"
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
                  "bg-[#FCE9EC] opacity-100 ring-1 ring-inset ring-[#D22D44] shadow-[inset_0_1px_0_rgba(45,212,191,0.28),0_0_0_1px_rgba(45,212,191,0.18)]",
                !highlighted &&
                  inTerritory &&
                  "bg-[#F8F1F0] opacity-100 ring-1 ring-inset ring-[#E8DEDD]",
                isUnrelated &&
                  "bg-[#FBF6F5] opacity-60 ring-1 ring-inset ring-[#E8DEDD]",
              )}
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1.5">
                    {highlighted ? (
                      <FolderOpen
                        className="size-3.5 shrink-0 text-[#B42137]"
                        aria-hidden="true"
                      />
                    ) : (
                      <Folder
                        className={cn(
                          "size-3.5 shrink-0",
                          inTerritory
                            ? "text-[#1D4ED8]"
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
                          ? "text-[#B42137]"
                          : inTerritory
                            ? "text-foreground"
                            : "text-foreground/80",
                      )}
                    >
                      {node.path}
                    </span>
                  </div>

                  {highlighted ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#FCE9EC] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#B42137] ring-1 ring-inset ring-[#F7C7CF]">
                      <span
                        className="size-1.5 rounded-full bg-[#E0566E]"
                        aria-hidden="true"
                      />
                      Suggested Scope
                    </span>
                  ) : inTerritory ? (
                    <span className="inline-flex shrink-0 items-center rounded-md bg-[#E3ECFF] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#1D4ED8] ring-1 ring-inset ring-[#BFD4FF]">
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

              {highlighted && inTerritory ? (
                <span className="font-mono text-[10px] text-[#1D4ED8]">Your Territory</span>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
