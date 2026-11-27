"use client";

import React, { useState } from "react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Badge,
} from "@church-khata/ui";
import {
  Library,
  Plus,
  Users,
  Clock,
  MapPin,
  BookMarked,
  FileText,
  CheckCircle,
  ExternalLink,
  X,
} from "lucide-react";
import { mockBibleStudies, BibleStudyGroup, getBranchStudies } from "../../lib/mock-ministry-data";
import { useBranchContext } from "../../lib/branch-context";
import { isMockOrTest } from "../../lib/api-client";

export default function BibleStudiesPage() {
  const { currentRole, activeBranchId } = useBranchContext();
  const [selectedGroup, setSelectedGroup] = useState<BibleStudyGroup | null>(null);
  const studies = isMockOrTest() ? getBranchStudies(activeBranchId, currentRole) : [];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Bible Studies &amp; Small Groups
            </h1>
            <Badge variant="outline" className="border-[#4F46E5]/30 text-[#4F46E5] text-xs font-semibold">
              Discipleship &amp; Care
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Neighborhood fellowship circles, small group study guides, curriculums, and leaders.
          </p>
        </div>

        <Button
          size="sm"
          className="gap-1.5 bg-[#4F46E5] hover:bg-[#4338CA] text-white"
          onClick={() => setSelectedGroup(studies[0] || null)}
        >
          <Plus className="h-4 w-4" />
          <span>New Small Group</span>
        </Button>
      </div>

      {/* Overview Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-4 border border-border bg-card shadow-sm">
          <div className="text-xs text-muted-foreground font-medium">Active Discipleship Groups</div>
          <div className="text-2xl font-bold text-foreground mt-1">{studies.length} Circles</div>
          <p className="text-[11px] text-muted-foreground mt-0.5">Meeting weekly across Kathmandu Valley</p>
        </Card>

        <Card className="p-4 border border-border bg-card shadow-sm">
          <div className="text-xs text-muted-foreground font-medium">Total Group Participants</div>
          <div className="text-2xl font-bold text-foreground mt-1">
            {studies.reduce((sum, g) => sum + g.membersCount, 0)} Members
          </div>
          <p className="text-[11px] text-muted-foreground mt-0.5">Active small group spiritual fellowship</p>
        </Card>

        <Card className="p-4 border border-border bg-card shadow-sm">
          <div className="text-xs text-muted-foreground font-medium">Active Curriculum</div>
          <div className="text-2xl font-bold text-[#4F46E5] mt-1">Ephesians &amp; Romans</div>
          <p className="text-[11px] text-muted-foreground mt-0.5">Expository small group study guides</p>
        </Card>
      </div>

      {/* Bible Study Groups Grid */}
      {studies.length === 0 ? (
        <Card className="border border-dashed p-12 text-center flex flex-col items-center justify-center bg-card/50">
          <Library className="h-10 w-10 text-muted-foreground/60 mb-3" />
          <h3 className="text-base font-semibold text-foreground">No Small Groups Created Yet</h3>
          <p className="text-sm text-muted-foreground max-w-sm mt-1">
            Neighborhood fellowship circles and discipleship groups will appear here. Click "New Small Group" above to start one.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {studies.map((group) => (
            <Card
              key={group.id}
              className="border border-border bg-card hover:border-[#4F46E5]/40 transition-all shadow-sm flex flex-col justify-between"
            >
              <CardHeader className="p-5 pb-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-base font-bold text-foreground">
                    {group.name}
                  </CardTitle>
                  <Badge variant="outline" className="text-xs shrink-0">
                    {group.membersCount} Members
                  </Badge>
                </div>

                <div className="space-y-1.5 text-xs text-muted-foreground pt-1">
                  <div className="flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5 text-zinc-400" />
                    <span>{group.schedule}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 text-zinc-400" />
                    <span>{group.location}</span>
                  </div>
                  <div className="flex items-center gap-2 font-medium text-foreground">
                    <Users className="h-3.5 w-3.5 text-zinc-400" />
                    <span>Leader: {group.leaderName}</span>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="p-5 pt-2 space-y-4">
                {/* Current Curriculum Pill */}
                <div className="p-3 rounded-xl border border-indigo-100 bg-indigo-50/50 dark:border-indigo-950/60 dark:bg-indigo-950/20 space-y-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
                    <BookMarked className="h-3.5 w-3.5" />
                    <span>Current Study</span>
                  </div>
                  <p className="text-xs font-semibold text-foreground">
                    {group.currentCurriculum}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Passage: {group.curriculumPassage}
                  </p>
                </div>

                <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
                  {group.description}
                </p>

                {/* Action Buttons */}
                <div className="flex items-center justify-between pt-1 border-t border-border/40">
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5 text-xs w-full justify-center"
                    onClick={() => setSelectedGroup(group)}
                  >
                    <FileText className="h-3.5 w-3.5 text-[#4F46E5]" />
                    <span>Discussion Guide</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Discussion Guide Modal */}
      {selectedGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-150">
          <div className="relative w-full max-w-xl max-h-[85vh] overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-xl space-y-5">
            <div className="flex items-start justify-between border-b border-border/40 pb-4">
              <div>
                <h3 className="text-xl font-bold tracking-tight text-foreground">
                  {selectedGroup.name}
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Leader: {selectedGroup.leaderName} &bull; {selectedGroup.schedule} &bull; {selectedGroup.location}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedGroup(null)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground text-sm"
                aria-label="Close group details"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs leading-relaxed">
              <div className="p-4 rounded-xl border border-border/80 bg-zinc-50/60 dark:bg-zinc-900/40 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#4F46E5]">
                  Curriculum Focus
                </div>
                <h5 className="font-bold text-sm text-foreground">{selectedGroup.currentCurriculum}</h5>
                <p className="font-mono text-muted-foreground">Reading: {selectedGroup.curriculumPassage}</p>
              </div>

              <div className="p-4 rounded-xl border border-border/60 bg-muted/20 space-y-3">
                <h5 className="font-bold text-sm text-foreground">Weekly Discussion Prompts</h5>
                <ul className="space-y-2 list-disc list-inside text-muted-foreground">
                  <li>What does this passage reveal about God's sovereign grace toward us?</li>
                  <li>How do we practically walk in spiritual unity within our local church branch?</li>
                  <li>Share one personal prayer request for family, health, or workplace witness.</li>
                </ul>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedGroup(null)}
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
