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
  CalendarDays,
  Plus,
  Clock,
  MapPin,
  User,
  Tag,
  Search,
  CalendarCheck,
} from "lucide-react";
import { mockMinistryEvents, MinistryEvent, getBranchEvents } from "../../lib/mock-ministry-data";
import { useBranchContext } from "../../lib/branch-context";
import { isMockOrTest } from "../../lib/api-client";

export default function MinistryCalendarPage() {
  const { currentRole, activeBranchId } = useBranchContext();
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const events = isMockOrTest() ? getBranchEvents(activeBranchId, currentRole) : [];

  const filteredEvents = events.filter((evt) => {
    const matchesCat = selectedCategory === "ALL" || evt.category === selectedCategory;
    const matchesSearch =
      evt.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      evt.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
      evt.leader.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Ministry &amp; Service Calendar
            </h1>
            <Badge variant="outline" className="border-[#4F46E5]/30 text-[#4F46E5] text-xs font-semibold">
              Congregation Schedule
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Weekly Sunday services, prayer meetings, rehearsals, and fellowship gatherings.
          </p>
        </div>

        <Button size="sm" className="gap-1.5 bg-[#4F46E5] hover:bg-[#4338CA] text-white">
          <Plus className="h-4 w-4" />
          <span>Schedule Ministry Event</span>
        </Button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/60 pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {["ALL", "SERVICE", "REHEARSAL", "PRAYER", "FELLOWSHIP"].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                selectedCategory === cat
                  ? "bg-[#4F46E5] text-white shadow-sm"
                  : "border border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              {cat === "ALL" ? "All Events" : cat}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search events, locations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-border bg-card text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-[#4F46E5]"
          />
        </div>
      </div>

      {/* Events Timeline / Grid */}
      {filteredEvents.length === 0 ? (
        <Card className="border border-dashed p-12 text-center flex flex-col items-center justify-center bg-card/50">
          <CalendarDays className="h-10 w-10 text-muted-foreground/60 mb-3" />
          <h3 className="text-base font-semibold text-foreground">No Calendar Events Scheduled</h3>
          <p className="text-sm text-muted-foreground max-w-sm mt-1">
            Upcoming church services, prayer meetings, and ministry gatherings will appear here.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {filteredEvents.map((evt) => (
            <Card
              key={evt.id}
              className="border border-border bg-card hover:border-[#4F46E5]/40 transition-all shadow-sm"
            >
              <CardHeader className="p-5 pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Badge variant="secondary" className="text-[10px] font-semibold text-[#4F46E5]">
                      {evt.category}
                    </Badge>
                    <CardTitle className="text-base font-bold text-foreground mt-1">
                      {evt.title}
                    </CardTitle>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-xs font-bold text-foreground">{evt.date}</div>
                    <div className="text-[10px] text-muted-foreground font-mono">{evt.dateBs} BS</div>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-5 pt-1 space-y-3">
                <div className="flex flex-col gap-2 text-xs text-muted-foreground pt-1">
                  <div className="flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5 text-zinc-400" />
                    <span>{evt.time}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 text-zinc-400" />
                    <span>{evt.location}</span>
                  </div>
                  <div className="flex items-center gap-2 font-medium text-foreground">
                    <User className="h-3.5 w-3.5 text-zinc-400" />
                    <span>Minister / Leader: {evt.leader}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

