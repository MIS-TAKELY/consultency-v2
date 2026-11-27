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
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@church-khata/ui";
import {
  Music,
  Plus,
  Search,
  Printer,
  Share2,
  FileText,
  Sliders,
  Check,
  ChevronRight,
  Disc,
  X,
} from "lucide-react";
import { mockSongs, mockSetlists, ChurchSong, ServiceSetlist, getBranchSetlists } from "../../lib/mock-ministry-data";
import { useBranchContext } from "../../lib/branch-context";
import { isMockOrTest } from "../../lib/api-client";

export default function WorshipPage(props: any) {
  const initialTab: "library" | "setlists" =
    props?.initialTab || "library";
  const { currentRole, activeBranchId } = useBranchContext();
  const [activeTab, setActiveTab] = useState<"library" | "setlists">(initialTab);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLanguage, setSelectedLanguage] = useState<string>("ALL");
  const [selectedSong, setSelectedSong] = useState<ChurchSong | null>(null);
  const [viewChords, setViewChords] = useState(false);
  const [transposedSemis, setTransposedSemis] = useState(0);

  const branchSetlists = getBranchSetlists(activeBranchId, currentRole);
  const [songs, setSongs] = useState<ChurchSong[]>(() => (isMockOrTest() ? mockSongs : []));
  const [setlists, setSetlists] = useState<ServiceSetlist[]>(() =>
    isMockOrTest() ? (branchSetlists.length > 0 ? branchSetlists : mockSetlists) : []
  );

  const filteredSongs = songs.filter((song) => {
    const matchesSearch =
      song.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (song.artist && song.artist.toLowerCase().includes(searchQuery.toLowerCase())) ||
      song.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesLang =
      selectedLanguage === "ALL" || song.language === selectedLanguage;

    return matchesSearch && matchesLang;
  });

  const activeSetlist: ServiceSetlist | null =
    setlists[0] || (isMockOrTest() ? branchSetlists[0] || mockSetlists[0] : null);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Worship Ministry &amp; Songs
            </h1>
            <Badge variant="outline" className="border-[#4F46E5]/30 text-[#4F46E5] text-xs font-semibold">
              Liturgical Worship
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Hymn and contemporary song library, chords, key transpositions, and Sunday service setlists.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => setActiveTab("setlists")}
          >
            <Disc className="h-4 w-4 text-[#4F46E5]" />
            <span>Create Setlist</span>
          </Button>
          <Button
            size="sm"
            className="gap-1.5 bg-[#4F46E5] hover:bg-[#4338CA] text-white"
            onClick={() => setSelectedSong(mockSongs[0])}
          >
            <Plus className="h-4 w-4" />
            <span>Add Song</span>
          </Button>
        </div>
      </div>

      {/* Tabs Switcher */}
      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as any)}
        className="w-full"
      >
        <div className="border-b border-border/60 pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <TabsList className="bg-muted/60 p-1">
            <TabsTrigger value="library" className="gap-2 text-xs">
              <Music className="h-3.5 w-3.5" />
              <span>Song Library ({songs.length})</span>
            </TabsTrigger>
            <TabsTrigger value="setlists" className="gap-2 text-xs">
              <Disc className="h-3.5 w-3.5" />
              <span>Sunday Service Setlists ({setlists.length})</span>
            </TabsTrigger>
          </TabsList>

          {activeTab === "library" && (
            <div className="flex items-center gap-2 w-full sm:w-auto">
              {/* Search input */}
              <div className="relative flex-1 sm:w-64">
                <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Search title, artist, tags..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-border bg-card text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-[#4F46E5]"
                />
              </div>

              {/* Language filter */}
              <select
                value={selectedLanguage}
                onChange={(e) => setSelectedLanguage(e.target.value)}
                className="py-1.5 px-2.5 rounded-lg border border-border bg-card text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-[#4F46E5]"
              >
                <option value="ALL">All Languages</option>
                <option value="NEPALI">Nepali</option>
                <option value="ENGLISH">English</option>
                <option value="BILINGUAL">Bilingual</option>
              </select>
            </div>
          )}
        </div>

        {/* Tab 1: Song Library */}
        <TabsContent value="library" className="pt-4">
          {filteredSongs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center border rounded-xl border-dashed bg-card/50">
              <Music className="h-10 w-10 text-muted-foreground/60 mb-3" />
              <h3 className="text-base font-semibold text-foreground">No Worship Songs in Library Yet</h3>
              <p className="text-sm text-muted-foreground max-w-sm mt-1">
                Start building your hymn and praise catalog by clicking "Add Song" above.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredSongs.map((song) => (
                <Card
                  key={song.id}
                  className="border border-border bg-card hover:border-[#4F46E5]/40 transition-all cursor-pointer shadow-sm group"
                  onClick={() => {
                    setSelectedSong(song);
                    setViewChords(false);
                    setTransposedSemis(0);
                  }}
                >
                  <CardHeader className="p-4 pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="font-semibold text-sm text-foreground truncate group-hover:text-[#4F46E5] transition-colors">
                          {song.title}
                        </h4>
                        <p className="text-xs text-muted-foreground truncate mt-0.5">
                          {song.artist || "Traditional"}
                        </p>
                      </div>
                      <Badge variant="outline" className="text-[10px] shrink-0 font-mono">
                        {`Key: ${song.defaultKey}`}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="p-4 pt-2 space-y-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        variant="secondary"
                        className="text-[9px] py-0 px-1.5 uppercase font-semibold"
                      >
                        {song.language}
                      </Badge>
                      {song.tempo && (
                        <span className="text-[10px] text-muted-foreground font-mono">
                          {song.tempo} BPM
                        </span>
                      )}
                      {song.tags.map((tag) => (
                        <span
                          key={tag}
                          className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>

                    <p className="text-xs text-muted-foreground line-clamp-2 font-mono whitespace-pre-line leading-relaxed bg-muted/20 p-2 rounded">
                      {song.lyrics.split("\n\n")[0]}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Tab 2: Sunday Service Setlists */}
        <TabsContent value="setlists" className="pt-4 space-y-6">
          {!activeSetlist ? (
            <div className="flex flex-col items-center justify-center py-16 text-center border rounded-xl border-dashed bg-card/50">
              <Disc className="h-10 w-10 text-muted-foreground/60 mb-3" />
              <h3 className="text-base font-semibold text-foreground">No Sunday Setlists Created Yet</h3>
              <p className="text-sm text-muted-foreground max-w-sm mt-1">
                Plan song orders and liturgical themes by clicking "Create Setlist" above.
              </p>
            </div>
          ) : (
          <Card className="border border-border bg-card shadow-sm">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-border/40 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle className="text-base font-semibold text-foreground">
                    {activeSetlist.serviceName}
                  </CardTitle>
                  <Badge variant="outline" className="text-[10px] border-emerald-500/30 text-emerald-600">
                    Active Sunday Service
                  </Badge>
                </div>
                <CardDescription className="text-xs mt-1">
                  Date: {activeSetlist.serviceDate} ({activeSetlist.serviceDateBs} BS) &bull; Worship Leader: {activeSetlist.leaderName} &bull; Theme: {activeSetlist.theme}
                </CardDescription>
              </div>

              <div className="flex items-center gap-2 mt-3 sm:mt-0">
                <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print Stage Sheet</span>
                </Button>
                <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                  <Share2 className="h-3.5 w-3.5" />
                  <span>Share with Team</span>
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y divide-border/60">
                {activeSetlist.songs.map((item, idx) => (
                  <div
                    key={item.songId}
                    className="flex flex-col sm:flex-row sm:items-center justify-between p-4 hover:bg-muted/20 transition-colors gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-zinc-100 dark:bg-zinc-800 font-mono text-xs font-bold text-muted-foreground">
                        {idx + 1}
                      </span>
                      <div>
                        <h5 className="font-semibold text-sm text-foreground">
                          {item.title}
                        </h5>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {item.notes}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <Badge variant="outline" className="text-xs font-mono">
                        Key: {item.key}
                      </Badge>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-xs gap-1 text-[#4F46E5]"
                        onClick={() => {
                          const found = mockSongs.find((s) => s.id === item.songId);
                          if (found) {
                            setSelectedSong(found);
                            setViewChords(true);
                          }
                        }}
                      >
                        <FileText className="h-3.5 w-3.5" />
                        <span>View Chords</span>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
          )}
        </TabsContent>
      </Tabs>

      {/* Song Lyrics & Chords Viewer Modal / Sheet */}
      {selectedSong && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-150">
          <div className="relative w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-xl space-y-5">
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-border/40 pb-4">
              <div>
                <h3 className="text-xl font-bold tracking-tight text-foreground">
                  {selectedSong.title}
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Artist / Author: {selectedSong.artist || "Traditional"} &bull; Original Key: {selectedSong.defaultKey} &bull; Tempo: {selectedSong.tempo || 70} BPM
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedSong(null)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground text-sm"
                aria-label="Close song preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* View Mode Controls: Lyrics vs Chords & Transpose */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-muted/40 p-2.5 rounded-xl text-xs">
              <div className="flex items-center rounded-lg border border-border bg-card p-0.5">
                <button
                  type="button"
                  onClick={() => setViewChords(false)}
                  className={`px-3 py-1 rounded-md font-medium transition-colors ${
                    !viewChords ? "bg-[#4F46E5] text-white" : "text-muted-foreground"
                  }`}
                >
                  Plain Lyrics
                </button>
                <button
                  type="button"
                  onClick={() => setViewChords(true)}
                  className={`px-3 py-1 rounded-md font-medium transition-colors ${
                    viewChords ? "bg-[#4F46E5] text-white" : "text-muted-foreground"
                  }`}
                >
                  With Chords
                </button>
              </div>

              {viewChords && (
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">Transpose:</span>
                  <button
                    type="button"
                    onClick={() => setTransposedSemis((s) => s - 1)}
                    className="px-2 py-0.5 rounded border border-border bg-card hover:bg-muted font-bold"
                  >
                    -1
                  </button>
                  <span className="font-mono font-semibold px-1">
                    {transposedSemis >= 0 ? `+${transposedSemis}` : transposedSemis}
                  </span>
                  <button
                    type="button"
                    onClick={() => setTransposedSemis((s) => s + 1)}
                    className="px-2 py-0.5 rounded border border-border bg-card hover:bg-muted font-bold"
                  >
                    +1
                  </button>
                </div>
              )}
            </div>

            {/* Lyrics / Chords Content */}
            <div className="rounded-xl border border-border/80 bg-zinc-50/60 dark:bg-zinc-900/40 p-5 font-mono text-sm leading-relaxed whitespace-pre-wrap select-text text-foreground overflow-x-auto">
              {viewChords && selectedSong.chords ? selectedSong.chords : selectedSong.lyrics}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedSong(null)}
              >
                Close
              </Button>
              <Button
                size="sm"
                className="bg-[#4F46E5] text-white gap-1.5"
                onClick={() => setSelectedSong(null)}
              >
                <Check className="h-4 w-4" />
                <span>Add to Sunday Setlist</span>
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
