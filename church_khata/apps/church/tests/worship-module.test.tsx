import { describe, expect, test } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import WorshipPage from "../app/worship/page";
import { mockSongs, mockSetlists } from "../lib/mock-ministry-data";

describe("Task 4: Worship & Songs Module", () => {
  test("mock-ministry-data contains authentic Nepali and English songs with keys and chords", () => {
    expect(mockSongs.length).toBeGreaterThanOrEqual(4);
    const nepaliSong = mockSongs.find((s) => s.language === "NEPALI");
    expect(nepaliSong).toBeDefined();
    expect(nepaliSong?.defaultKey).toBeDefined();
    expect(nepaliSong?.lyrics.length).toBeGreaterThan(10);

    expect(mockSetlists.length).toBeGreaterThanOrEqual(1);
    expect(mockSetlists[0].songs.length).toBeGreaterThanOrEqual(2);
  });

  test("renders Worship & Songs page with Song Library and Sunday Setlist tabs", () => {
    const libraryHtml = renderToString(<WorshipPage initialTab="library" />);

    // Header & Navigation tabs
    expect(libraryHtml).toContain("Worship Ministry &amp; Songs");
    expect(libraryHtml).toContain("Song Library");
    expect(libraryHtml).toContain("Sunday Service Setlists");

    // Songs catalog cards / list
    expect(libraryHtml).toContain("येशूको नाउँ");
    expect(libraryHtml).toContain("10,000 Reasons");

    // Key badges & Language badges
    expect(libraryHtml).toContain("Key: G");
    expect(libraryHtml).toContain("NEPALI");

    // Test Setlists tab
    const setlistHtml = renderToString(<WorshipPage initialTab="setlists" />);
    expect(setlistHtml).toContain("Sunday Morning Main Service Setlist");
    expect(setlistHtml).toContain("Daniel Tamang");
  });
});
