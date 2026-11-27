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
  BookOpen,
  Plus,
  Calendar,
  User,
  Bookmark,
  Radio,
  FileText,
  Search,
  ExternalLink,
  X,
} from "lucide-react";
import { mockSermons, ChurchSermon, getBranchSermons } from "../../lib/mock-ministry-data";
import { useBranchContext } from "../../lib/branch-context";
import { isMockOrTest } from "../../lib/api-client";

export default function SermonsPage() {
  const { currentRole, activeBranchId } = useBranchContext();
  const [selectedSeries, setSelectedSeries] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSermon, setSelectedSermon] = useState<ChurchSermon | null>(null);

  const sermons = isMockOrTest() ? getBranchSermons(activeBranchId, currentRole) : [];
  const seriesList = Array.from(new Set(sermons.map((s) => s.series)));

  const filteredSermons = sermons.filter((sermon) => {
    const matchesSeries = selectedSeries === "ALL" || sermon.series === selectedSeries;
    const matchesSearch =
      sermon.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      sermon.speakerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      sermon.scriptureReference.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSeries && matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Sermons &amp; Preaching Archive
            </h1>
            <Badge variant="outline" className="border-[#4F46E5]/30 text-[#4F46E5] text-xs font-semibold">
              Pulpit Ministry
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Expository preaching calendar, sermon series, scripture references, and teaching outlines.
          </p>
        </div>

        <Button
          size="sm"
          className="gap-1.5 bg-[#4F46E5] hover:bg-[#4338CA] text-white"
          onClick={() => setSelectedSermon(mockSermons[0])}
        >
          <Plus className="h-4 w-4" />
          <span>Add Sermon Note</span>
        </Button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/60 pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedSeries("ALL")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              selectedSeries === "ALL"
                ? "bg-[#4F46E5] text-white shadow-sm"
                : "border border-border bg-card text-muted-foreground hover:text-foreground"
            }`}
          >
            All Series
          </button>
          {seriesList.map((series) => (
            <button
              key={series}
              type="button"
              onClick={() => setSelectedSeries(series)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                selectedSeries === series
                  ? "bg-[#4F46E5] text-white shadow-sm"
                  : "border border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              {series}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search passage, preacher..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-border bg-card text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-[#4F46E5]"
          />
        </div>
      </div>

      {/* Sermons List */}
      {filteredSermons.length === 0 ? (
        <Card className="border border-dashed p-12 text-center flex flex-col items-center justify-center bg-card/50">
          <BookOpen className="h-10 w-10 text-muted-foreground/60 mb-3" />
          <h3 className="text-base font-semibold text-foreground">No Sermons Recorded Yet</h3>
          <p className="text-sm text-muted-foreground max-w-sm mt-1">
            Archived expository messages and sermon outlines will appear here.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {filteredSermons.map((sermon) => (
            <Card
              key={sermon.id}
              className="border border-border bg-card hover:border-[#4F46E5]/40 transition-all shadow-sm"
            >
              <CardHeader className="p-5 pb-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <Badge variant="secondary" className="text-[10px] font-semibold text-[#4F46E5]">
                      {sermon.series}
                    </Badge>
                    <CardTitle className="text-base font-bold text-foreground leading-snug">
                      {sermon.title}
                    </CardTitle>
                  </div>
                  <Badge variant="outline" className="text-xs font-mono font-semibold shrink-0">
                    {sermon.scriptureReference}
                  </Badge>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground pt-1.5">
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-zinc-400" />
                    <span>{sermon.date} ({sermon.dateBs} BS)</span>
                  </span>
                  <span>&bull;</span>
                  <span className="flex items-center gap-1 font-medium text-foreground">
                    <User className="h-3.5 w-3.5 text-zinc-400" />
                    <span>{sermon.speakerName}</span>
                  </span>
                </div>
              </CardHeader>

              <CardContent className="p-5 pt-1 space-y-4">
                {/* Preaching Outline */}
                <div className="rounded-xl border border-border/60 bg-muted/20 p-3.5 space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Preaching Outline
                  </div>
                  <ul className="space-y-1 text-xs text-foreground font-medium">
                    {sermon.outline.map((pt, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-[#4F46E5] font-bold">&bull;</span>
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center justify-between pt-1">
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5 text-xs"
                    onClick={() => setSelectedSermon(sermon)}
                  >
                    <FileText className="h-3.5 w-3.5 text-[#4F46E5]" />
                    <span>View Notes &amp; Slides</span>
                  </Button>

                  {sermon.recordingUrl && (
                    <Button variant="ghost" size="sm" className="gap-1 text-xs text-emerald-600">
                      <Radio className="h-3.5 w-3.5" />
                      <span>Audio Available</span>
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Sermon Outline Modal */}
      {selectedSermon && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-150">
          <div className="relative w-full max-w-xl max-h-[85vh] overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-xl space-y-5">
            <div className="flex items-start justify-between border-b border-border/40 pb-4">
              <div>
                <Badge variant="secondary" className="text-[10px] font-semibold text-[#4F46E5]">
                  {selectedSermon.series}
                </Badge>
                <h3 className="text-xl font-bold tracking-tight text-foreground mt-1">
                  {selectedSermon.title}
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {selectedSermon.speakerName} &bull; {selectedSermon.scriptureReference} &bull; {selectedSermon.date}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedSermon(null)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground text-sm"
                aria-label="Close sermon outline"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs leading-relaxed">
              <div className="p-4 rounded-xl border border-border/80 bg-zinc-50/60 dark:bg-zinc-900/40 space-y-3">
                <h5 className="font-bold text-sm text-foreground">Expository Outline &amp; Application</h5>
                <ol className="space-y-2 list-decimal list-inside text-muted-foreground">
                  {selectedSermon.outline.map((pt, i) => (
                    <li key={i} className="text-foreground font-medium">
                      {pt}
                    </li>
                  ))}
                </ol>
              </div>

              <div className="p-3 rounded-lg border border-border/60 bg-muted/20 text-muted-foreground">
                <span className="font-semibold text-foreground">Pastoral Note: </span>
                Print copies of this outline for elders and translation team. Slides uploaded to sanctuary projection PC.
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedSermon(null)}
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
