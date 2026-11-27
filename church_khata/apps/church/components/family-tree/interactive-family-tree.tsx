"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Crown,
  Heart,
  Move,
  Plus,
  RotateCcw,
  Sparkles,
  Users,
  ZoomIn,
  ZoomOut,
  MapPin,
  Phone,
  Home,
  ArrowUpRight,
  User,
  ShieldCheck,
} from "lucide-react";
import { Button, Badge, Card } from "@church-khata/ui";
import {
  computeTopDownKinship,
  type KinshipProfile,
  type TreeMemberItem,
  type FamilyRelationship,
} from "../../lib/kinship";

interface InteractiveFamilyTreeProps {
  members: TreeMemberItem[];
  relationships: FamilyRelationship[];
  householdName?: string;
  onAddRelationship?: (member: TreeMemberItem) => void;
  onEditMember?: (member: TreeMemberItem) => void;
  className?: string;
}

export function InteractiveFamilyTree({
  members,
  relationships,
  householdName,
  onAddRelationship,
  onEditMember,
  className,
}: InteractiveFamilyTreeProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [svgPaths, setSvgPaths] = useState<string>("");
  const [zoom, setZoom] = useState<number>(1.0);
  const [showNepali, setShowNepali] = useState<boolean>(true);

  // Mouse pan/drag state
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const dragStartRef = useRef<{ startX: number; startY: number; initialPanX: number; initialPanY: number }>({
    startX: 0,
    startY: 0,
    initialPanX: 0,
    initialPanY: 0,
  });

  // Partition connected tree members vs unplaced members
  const connectedMemberIds = useMemo(() => {
    const ids = new Set<string>();
    for (const r of relationships) {
      ids.add(r.memberId);
      ids.add(r.relatedMemberId);
    }
    const head = members.find((m) => m.familyRole === "HEAD" || m.isHeadOfHousehold);
    if (head) {
      ids.add(head.id);
    }
    // If no relationships and no explicit HEAD, ensure all household members belong on the canvas
    if (ids.size === 0) {
      for (const m of members) {
        ids.add(m.id);
      }
    }
    return ids;
  }, [relationships, members]);

  const treeMembers = useMemo(() => {
    return members.filter((m) => connectedMemberIds.has(m.id));
  }, [members, connectedMemberIds]);

  const unplacedMembers = useMemo(() => {
    return members.filter((m) => !connectedMemberIds.has(m.id));
  }, [members, connectedMemberIds]);

  // Compute Top-Down Generational Hierarchy
  const { tiers, kinshipMap } = useMemo(() => {
    if (treeMembers.length === 0) {
      return { tiers: [], kinshipMap: new Map<string, KinshipProfile>() };
    }
    return computeTopDownKinship(treeMembers, relationships);
  }, [treeMembers, relationships]);

  // Identify spouse pairs
  const spouseOf = useMemo(() => {
    const map = new Map<string, string>();
    for (const rel of relationships) {
      if (rel.type === "SPOUSE") {
        map.set(rel.memberId, rel.relatedMemberId);
        map.set(rel.relatedMemberId, rel.memberId);
      }
    }
    return map;
  }, [relationships]);

  // Adjacency for SVG connectors
  const parentsOf = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const rel of relationships) {
      if (rel.type === "PARENT") {
        const set = map.get(rel.relatedMemberId) ?? new Set<string>();
        set.add(rel.memberId);
        map.set(rel.relatedMemberId, set);
      }
    }
    return map;
  }, [relationships]);

  // Group members in a tier into couple units or single units
  const groupTierUnits = (tierMembers: TreeMemberItem[]) => {
    const visited = new Set<string>();
    const units: { key: string; isCouple: boolean; members: TreeMemberItem[] }[] = [];

    for (const member of tierMembers) {
      if (visited.has(member.id)) continue;
      const spouseId = spouseOf.get(member.id);
      const spouse = spouseId ? tierMembers.find((m) => m.id === spouseId) : null;

      if (spouse && !visited.has(spouse.id)) {
        visited.add(member.id);
        visited.add(spouse.id);
        const couple =
          member.gender === "FEMALE" && spouse.gender === "MALE"
            ? [spouse, member]
            : [member, spouse];
        units.push({
          key: `couple-${couple[0].id}-${couple[1].id}`,
          isCouple: true,
          members: couple,
        });
      } else {
        visited.add(member.id);
        units.push({
          key: `single-${member.id}`,
          isCouple: false,
          members: [member],
        });
      }
    }
    return units;
  };

  // Draw clean orthogonal SVG connector lines from parents down to children
  const drawConnectors = () => {
    const container = containerRef.current;
    if (!container) return;

    const cRect = container.getBoundingClientRect();
    const scale = zoom;

    const getCenter = (elId: string) => {
      const el = document.getElementById(elId);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        x: (r.left - cRect.left + r.width / 2) / scale,
        top: (r.top - cRect.top) / scale,
        bottom: (r.bottom - cRect.top) / scale,
        y: (r.top - cRect.top + r.height / 2) / scale,
      };
    };

    let paths = "";

    // Group children by parent pair
    const childrenByParentPair = new Map<string, string[]>();
    for (const [childId, parentIds] of parentsOf.entries()) {
      const effectiveParentIds = new Set<string>();
      for (const pid of parentIds) {
        effectiveParentIds.add(pid);
        const sp = spouseOf.get(pid);
        if (sp) effectiveParentIds.add(sp);
      }

      const pairKey = [...effectiveParentIds].sort().join(":");
      if (!pairKey) continue;
      const list = childrenByParentPair.get(pairKey) ?? [];
      list.push(childId);
      childrenByParentPair.set(pairKey, list);
    }

    for (const [parentPairKey, childIds] of childrenByParentPair.entries()) {
      const parentIds = parentPairKey.split(":");
      const parentCenters = parentIds.map((pid) => getCenter(`node-${pid}`)).filter(Boolean);
      if (parentCenters.length === 0) continue;

      const childCenters = childIds.map((cid) => getCenter(`node-${cid}`)).filter(Boolean);
      if (childCenters.length === 0) continue;

      const parentMidX =
        parentCenters.reduce((sum, p) => sum + p!.x, 0) / parentCenters.length;
      const parentBottomY = Math.max(...parentCenters.map((p) => p!.bottom));

      const firstChildTopY = Math.min(...childCenters.map((c) => c!.top));
      if (firstChildTopY <= parentBottomY) continue;

      const midY = parentBottomY + (firstChildTopY - parentBottomY) / 2;

      // 1. Trunk from parents down to midY
      paths += `<path d="M ${parentMidX} ${parentBottomY} L ${parentMidX} ${midY}" stroke="currentColor" class="text-border" stroke-width="2" stroke-linecap="round" fill="none" />`;

      // 2. Horizontal bus bar spanning all children
      const childXs = childCenters.map((c) => c!.x);
      const minChildX = Math.min(parentMidX, ...childXs);
      const maxChildX = Math.max(parentMidX, ...childXs);

      if (minChildX < maxChildX) {
        paths += `<path d="M ${minChildX} ${midY} L ${maxChildX} ${midY}" stroke="currentColor" class="text-border" stroke-width="2" stroke-linecap="round" fill="none" />`;
      }

      // 3. Branches from bus bar down to each child node
      for (const c of childCenters) {
        paths += `<path d="M ${c!.x} ${midY} L ${c!.x} ${c!.top}" stroke="currentColor" class="text-border" stroke-width="2" stroke-linecap="round" fill="none" />`;
      }
    }

    setSvgPaths(paths);
  };

  useEffect(() => {
    const timer = setTimeout(drawConnectors, 80);
    window.addEventListener("resize", drawConnectors);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", drawConnectors);
    };
  }, [tiers, zoom, pan]);

  // Pan interaction handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("button, a, input, select")) return;
    setIsDragging(true);
    dragStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      initialPanX: pan.x,
      initialPanY: pan.y,
    };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStartRef.current.startX;
    const dy = e.clientY - dragStartRef.current.startY;
    setPan({
      x: dragStartRef.current.initialPanX + dx,
      y: dragStartRef.current.initialPanY + dy,
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const resetCanvas = () => {
    setZoom(1.0);
    setPan({ x: 0, y: 0 });
  };

  return (
    <div className={`relative flex flex-col rounded-2xl border border-border bg-card shadow-xs overflow-hidden ${className || ""}`}>
      {/* Canvas Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between border-b border-border bg-muted/40 px-4 py-2.5 gap-3 z-20">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Users className="h-4 w-4" />
          </div>
          <div>
            <span className="text-xs font-semibold text-foreground">
              {householdName || "Church Lineage Canvas"}
            </span>
            <span className="text-[11px] text-muted-foreground ml-2">
              {`${treeMembers.length} linked congregants · ${tiers.length} generational tiers`}
            </span>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-1.5">
          {/* Bilingual Nepali / English Kinship Toggle */}
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowNepali(!showNepali)}
            className="h-8 gap-1.5 text-xs font-medium"
          >
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            <span>{showNepali ? "नेपाली नाता (On)" : "English Kinship"}</span>
          </Button>

          <div className="h-4 w-px bg-border mx-1" />

          {/* Zoom In */}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setZoom((z) => Math.min(Number((z + 0.15).toFixed(2)), 1.8))}
            className="h-8 w-8 p-0"
            title="Zoom In"
          >
            <ZoomIn className="h-4 w-4" />
            <span className="sr-only">Zoom In</span>
          </Button>

          {/* Zoom Out */}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setZoom((z) => Math.max(Number((z - 0.15).toFixed(2)), 0.5))}
            className="h-8 w-8 p-0"
            title="Zoom Out"
          >
            <ZoomOut className="h-4 w-4" />
            <span className="sr-only">Zoom Out</span>
          </Button>

          {/* Reset View */}
          <Button
            size="sm"
            variant="ghost"
            onClick={resetCanvas}
            className="h-8 w-8 p-0"
            title="Reset Pan & Zoom"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="sr-only">Reset View</span>
          </Button>

          <span className="text-[11px] font-mono text-muted-foreground pl-1 tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
        </div>
      </div>

      {/* Infinite Pan & Zoom Canvas Area */}
      <div
        ref={containerRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        className={`relative min-h-[560px] w-full overflow-hidden bg-dot-grid cursor-grab select-none ${
          isDragging ? "cursor-grabbing" : ""
        }`}
      >
        {/* Transform Viewport */}
        <div
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: "center top",
            transition: isDragging ? "none" : "transform 0.1s ease-out",
          }}
          className="relative min-w-[900px] p-10 flex flex-col items-center"
        >
          {/* Dynamic SVG Orthogonal Connectors Layer */}
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full overflow-visible z-0"
            dangerouslySetInnerHTML={{ __html: svgPaths }}
          />

          {/* Empty State */}
          {tiers.length === 0 && (
            <div className="my-24 text-center max-w-sm">
              <Users className="h-10 w-10 text-muted-foreground stroke-1 mx-auto mb-3" />
              <h4 className="text-sm font-semibold text-foreground">No Lineage Recorded</h4>
              <p className="text-xs text-muted-foreground mt-1">
                Add members and connect parent/spouse edges to build interactive family trees.
              </p>
            </div>
          )}

          {/* Structured Generational Tiers */}
          <div className="flex flex-col gap-14 items-center z-10 w-full max-w-4xl">
            {tiers.map((gen) => (
              <div key={`tier-${gen.tier}`} className="w-full flex flex-col items-center">
                {/* Generational Tier Pill */}
                <div className="mb-5 inline-flex items-center gap-1.5 rounded-full border border-border bg-card/90 px-3 py-1 text-[11px] font-medium text-muted-foreground shadow-xs backdrop-blur-xs">
                  <span>{gen.label}</span>
                </div>

                {/* Tier Nodes Row */}
                <div className="flex flex-wrap items-start justify-center gap-6 w-full">
                  {groupTierUnits(gen.members).map((unit) => {
                    if (unit.isCouple) {
                      const [spouse1, spouse2] = unit.members;
                      return (
                        <div
                          key={unit.key}
                          className="relative flex items-center gap-2 p-2 rounded-2xl border border-primary/20 bg-muted/20 shadow-xs"
                        >
                          <MemberCardNode
                            member={spouse1}
                            profile={kinshipMap.get(spouse1.id)}
                            showNepali={showNepali}
                            onAddRelationship={onAddRelationship}
                            onEditMember={onEditMember}
                          />

                          {/* Couple Marriage Connector Heart */}
                          <div className="flex flex-col items-center justify-center z-10 shrink-0">
                            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-rose-500/10 text-rose-500 border border-rose-500/20 shadow-xs">
                              <Heart className="h-3 w-3 fill-rose-500" />
                            </div>
                            <span className="text-[9px] font-bold text-muted-foreground uppercase mt-0.5 tracking-tighter">
                              Union
                            </span>
                          </div>

                          <MemberCardNode
                            member={spouse2}
                            profile={kinshipMap.get(spouse2.id)}
                            showNepali={showNepali}
                            onAddRelationship={onAddRelationship}
                            onEditMember={onEditMember}
                          />
                        </div>
                      );
                    }

                    const singleMember = unit.members[0];
                    return (
                      <div key={unit.key} className="flex justify-center">
                        <MemberCardNode
                          member={singleMember}
                          profile={kinshipMap.get(singleMember.id)}
                          showNepali={showNepali}
                          onAddRelationship={onAddRelationship}
                          onEditMember={onEditMember}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Unplaced / Disjoint Members Tray */}
      {unplacedMembers.length > 0 && (
        <div className="border-t border-border bg-muted/30 p-4 z-20">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Unplaced Household Members ({unplacedMembers.length})</span>
            </span>
            <span className="text-[11px] text-muted-foreground">
              These congregants have no recorded parental or marital edges in this tree.
            </span>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {unplacedMembers.map((m) => (
              <div
                key={m.id}
                className="flex items-center gap-2 rounded-xl border border-border bg-card p-2.5 text-xs shadow-xs"
              >
                <div className="h-6 w-6 rounded-lg bg-muted text-foreground flex items-center justify-center font-bold text-[11px]">
                  {m.fullName[0]}
                </div>
                <div>
                  <span className="font-semibold text-foreground block">{m.fullName}</span>
                  <span className="text-[10px] text-muted-foreground">{m.familyRole || "Member"}</span>
                </div>
                {onAddRelationship && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onAddRelationship(m)}
                    className="h-6 px-2 text-[10px] gap-1 ml-1"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Link</span>
                  </Button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Single Member Node Card
// ---------------------------------------------------------------------------

function MemberCardNode({
  member,
  profile,
  showNepali,
  onAddRelationship,
  onEditMember,
}: {
  member: TreeMemberItem;
  profile?: KinshipProfile;
  showNepali: boolean;
  onAddRelationship?: (member: TreeMemberItem) => void;
  onEditMember?: (member: TreeMemberItem) => void;
}) {
  const isHead = member.familyRole === "HEAD" || member.isHeadOfHousehold;
  const isTransferred =
    member.memberStatus === "TRANSFERRED_OUT" || member.membershipStatus === "TRANSFERRED_OUT";

  const displayTitle = profile
    ? showNepali && profile.titleNepali
      ? `${profile.titleNepali} (${profile.title})`
      : profile.title
    : member.familyRole || "Member";

  return (
    <div
      id={`node-${member.id}`}
      className={`relative w-64 rounded-xl border p-3.5 transition-all bg-card shadow-xs ${
        isHead
          ? "border-primary/50 ring-1 ring-primary/20"
          : "border-border hover:border-foreground/20"
      }`}
    >
      {/* Node Top Row: Icon, Name, and Status */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
              isHead
                ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                : member.gender === "FEMALE"
                ? "bg-rose-500/10 text-rose-500"
                : "bg-muted text-muted-foreground"
            }`}
          >
            {isHead ? (
              <Crown className="h-4 w-4 text-amber-500" />
            ) : member.gender === "FEMALE" ? (
              <Heart className="h-3.5 w-3.5 text-rose-500" />
            ) : (
              <User className="h-3.5 w-3.5 text-muted-foreground" />
            )}
          </div>
          <div className="min-w-0">
            <h5 className="font-semibold text-xs text-foreground truncate">{member.fullName}</h5>
            <span className="text-[10px] font-bold text-primary block truncate tracking-tight">
              {displayTitle}
            </span>
          </div>
        </div>

        <Badge
          variant={
            isTransferred
              ? "warning"
              : member.membershipStatus === "PROSPECTIVE"
              ? "secondary"
              : "success"
          }
          className="text-[10px] h-5 px-1.5 shrink-0"
        >
          {isTransferred ? "Transferred" : member.membershipStatus || "Active"}
        </Badge>
      </div>

      {/* Member Details */}
      <div className="mt-2.5 space-y-1 text-[11px] text-muted-foreground">
        {member.branchName && (
          <div className="flex items-center gap-1.5 truncate">
            <Home className="h-3 w-3 shrink-0 text-muted-foreground" />
            <span className="truncate">{member.branchName}</span>
          </div>
        )}
        {member.phone && (
          <div className="flex items-center gap-1.5 font-mono">
            <Phone className="h-3 w-3 shrink-0 text-muted-foreground" />
            <span>{member.phone}</span>
          </div>
        )}
      </div>

      {/* Relocated Member Location Badge (Blueprint Requirement) */}
      {(member.currentLocationBadge || member.locationBadge) && (
        <div className="mt-2.5 rounded-lg border border-amber-500/20 bg-amber-500/10 p-1.5 text-[10px] font-medium text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
          <MapPin className="h-3 w-3 shrink-0 text-amber-600 dark:text-amber-400" />
          <span className="truncate">{member.currentLocationBadge || member.locationBadge}</span>
        </div>
      )}

      {/* Action Footer */}
      <div className="mt-3 pt-2 border-t border-border/80 flex items-center justify-between">
        <Link href={`/members/${member.id}`} className="text-[11px] text-primary hover:underline flex items-center gap-0.5">
          <span>Profile</span>
          <ArrowUpRight className="h-3 w-3" />
        </Link>

        <div className="flex items-center gap-1">
          {onAddRelationship && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onAddRelationship(member)}
              className="h-6 px-1.5 text-[10px] gap-1 text-muted-foreground hover:text-foreground"
              title="Add Kinship Link"
            >
              <Plus className="h-3 w-3" />
              <span>Link</span>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

