export interface ChurchSong {
  id: string;
  title: string;
  artist?: string;
  language: "NEPALI" | "ENGLISH" | "BILINGUAL";
  defaultKey: string;
  tempo?: number;
  lyrics: string;
  chords?: string;
  tags: string[];
}

export interface SetlistSongItem {
  songId: string;
  title: string;
  order: number;
  key: string;
  notes?: string;
}

export interface ServiceSetlist {
  id: string;
  serviceDate: string;
  serviceDateBs: string;
  serviceName: string;
  leaderName: string;
  theme: string;
  branchId?: string;
  songs: SetlistSongItem[];
}

export interface ChurchSermon {
  id: string;
  date: string;
  dateBs: string;
  title: string;
  series: string;
  speakerName: string;
  scriptureReference: string;
  branchId?: string;
  outline: string[];
  recordingUrl?: string;
}

export interface BibleStudyGroup {
  id: string;
  name: string;
  leaderName: string;
  schedule: string;
  location: string;
  membersCount: number;
  currentCurriculum: string;
  curriculumPassage: string;
  description: string;
  branchId?: string;
}

export interface MinistryEvent {
  id: string;
  title: string;
  date: string;
  dateBs: string;
  time: string;
  category: "SERVICE" | "REHEARSAL" | "PRAYER" | "FELLOWSHIP" | "OUTREACH";
  location: string;
  leader: string;
  branchId?: string;
}

export const mockSongs: ChurchSong[] = [
  {
    id: "song-01",
    title: "येशूको नाउँ",
    artist: "Nepali Christian Hymnal",
    language: "NEPALI",
    defaultKey: "G",
    tempo: 72,
    tags: ["Praise", "Worship", "Adoration"],
    lyrics: `[Verse 1]
येशूको नाउँ अति मीठो छ
मुक्तिदाता मेरो प्रभुको
पाप र श्रापबाट छुटाउने
येशूको नाउँ मात्र हो

[Chorus]
येशू येशू प्यारो येशू
स्वर्ग पृथ्वीमा उच्च नाउँ
येशू येशू जिउँदो येशू
महिमित तिम्रो नाउँ`,
    chords: `[Verse 1]
G              C
येशूको नाउँ अति मीठो छ
D              G
मुक्तिदाता मेरो प्रभुको
Em             C
पाप र श्रापबाट छुटाउने
D              G
येशूको नाउँ मात्र हो`,
  },
  {
    id: "song-02",
    title: "१०,००० कारणहरू (10,000 Reasons)",
    artist: "Matt Redman / Nepali Translation",
    language: "BILINGUAL",
    defaultKey: "D",
    tempo: 74,
    tags: ["Worship", "Thanksgiving"],
    lyrics: `[Chorus]
आत्माले गाओस् प्रभुको स्तुति
पवित्र उहाँको नाउँ
पहिले कहिल्यै नगाएको झैँ
हे मेरो प्राण, आराधना गर

[Verse 1]
नयाँ दिन आयो नयाँ प्रभातमा
तिम्रो स्तुति गाउने समय हो
जे पनि हुन सक्छ आजको दिनमा
साँझ परेपछि पनि म गाउनेछु`,
    chords: `[Chorus]
G      D      A      Bm
आत्माले गाओस् प्रभुको स्तुति
G      D      A
पवित्र उहाँको नाउँ`,
  },
  {
    id: "song-03",
    title: "म आउँदछु प्रभु",
    artist: "Classic Nepali Worship",
    language: "NEPALI",
    defaultKey: "C",
    tempo: 68,
    tags: ["Dedication", "Prayer"],
    lyrics: `[Verse 1]
म आउँदछु प्रभु तिम्रो पाउमा
मेरो जीवन सुम्पिएर
तिम्रै इच्छा पूरा होस् ममा
तिम्रै महिमा चम्कियोस्

[Chorus]
मलाई बनाऊ तिम्रो पात्र
तिम्रै प्रेमले मलाई भर्नुहोस्`,
    chords: `[Verse 1]
C             Am
म आउँदछु प्रभु तिम्रो पाउमा
F             G
मेरो जीवन सुम्पिएर`,
  },
  {
    id: "song-04",
    title: "Way Maker",
    artist: "Sinach",
    language: "ENGLISH",
    defaultKey: "E",
    tempo: 66,
    tags: ["Praise", "Faith"],
    lyrics: `[Chorus]
You are Way maker, miracle worker, promise keeper
Light in the darkness, my God, that is who You are!`,
    chords: `[Chorus]
E             B
You are Way maker, miracle worker
C#m           A
Promise keeper, light in the darkness`,
  },
  {
    id: "song-05",
    title: "महिमा होस् थुमालाई",
    artist: "Communion Hymn",
    language: "NEPALI",
    defaultKey: "A",
    tempo: 64,
    tags: ["Communion", "Worship"],
    lyrics: `[Chorus]
महिमा होस् थुमालाई
जो सिंहासनमा बस्नुभएको छ
उहाँको रगतले हामीलाई धोयो
सदा सदा उहाँकै जय होस्`,
    chords: `[Chorus]
A             D
महिमा होस् थुमालाई
E             A
जो सिंहासनमा बस्नुभएको छ`,
  },
];

export const mockSetlists: ServiceSetlist[] = [
  {
    id: "set-01",
    serviceDate: "2026-11-29",
    serviceDateBs: "2083-08-14",
    serviceName: "Sunday Morning Main Service Setlist",
    leaderName: "Daniel Tamang",
    theme: "Walking in Faith",
    songs: [
      {
        songId: "song-01",
        title: "येशूको नाउँ",
        order: 1,
        key: "G",
        notes: "Opening praise anthem, high energy acoustic start",
      },
      {
        songId: "song-02",
        title: "१०,००० कारणहरू (10,000 Reasons)",
        order: 2,
        key: "D",
        notes: "Transition to prayerful thanksgiving",
      },
      {
        songId: "song-03",
        title: "म आउँदछु प्रभु",
        order: 3,
        key: "C",
        notes: "Consecration & communion reflection",
      },
      {
        songId: "song-04",
        title: "Way Maker",
        order: 4,
        key: "E",
        notes: "Closing faith declaration before the sermon",
      },
    ],
  },
];

export const mockSermons: ChurchSermon[] = [
  {
    id: "sermon-01",
    date: "2026-11-29",
    dateBs: "2083-08-14",
    title: "The Good Shepherd Who Knows His Sheep",
    series: "The Gospel of John",
    speakerName: "Ps. Barnabas Gurung",
    scriptureReference: "John 10:1-18",
    outline: [
      "1. The Shepherd enters by the gate (vv. 1-6)",
      "2. The Shepherd is the door of salvation (vv. 7-10)",
      "3. The Shepherd lays down His life voluntarily (vv. 11-18)",
    ],
    recordingUrl: "https://church-khata.org/media/sermons/2083-08-14-john-10.mp3",
  },
  {
    id: "sermon-02",
    date: "2026-11-22",
    dateBs: "2083-08-07",
    title: "Unshakable Faith in the Fire",
    series: "Kingdom Foundations",
    speakerName: "Ps. Silas Shrestha",
    scriptureReference: "Daniel 3:16-28",
    outline: [
      "1. Even if He does not deliver, we will not bow (v. 17)",
      "2. The fourth figure in the fire (v. 25)",
      "3. God's glory revealed in trials (v. 28)",
    ],
  },
];

export const mockBibleStudies: BibleStudyGroup[] = [
  {
    id: "study-01",
    name: "Central Kathmandu Midweek Fellowship",
    leaderName: "Elder Silas Shrestha",
    schedule: "Wednesdays 6:30 PM",
    location: "Fellowship Hall / Bagbazar",
    membersCount: 18,
    currentCurriculum: "Epistle to the Ephesians: Riches in Christ",
    curriculumPassage: "Ephesians 2:1-10",
    description: "In-depth verse-by-verse study and prayer group for working adults and families.",
    branchId: "br-ktm-central",
  },
  {
    id: "study-02",
    name: "Lalitpur Youth & College Discipleship",
    leaderName: "Brother Daniel Tamang",
    schedule: "Saturdays 2:00 PM",
    location: "Lalitpur Branch Annex",
    membersCount: 24,
    currentCurriculum: "Romans 8: Life in the Spirit",
    curriculumPassage: "Romans 8:14-28",
    description: "Interactive discipleship group exploring spiritual gifts, prayer, and Christian worldview.",
    branchId: "br-lalitpur",
  },
  {
    id: "study-03",
    name: "Sisters in Faith Morning Fellowship",
    leaderName: "Sister Priscilla Gurung",
    schedule: "Thursdays 10:00 AM",
    location: "Grace Fellowship Center",
    membersCount: 14,
    currentCurriculum: "Women of the Bible: Faith & Courage",
    curriculumPassage: "Ruth 1:16-18",
    description: "Encouragement, intercessory prayer, and devotional study for mothers and sisters.",
    branchId: "br-ktm-central",
  },
];

export const mockMinistryEvents: MinistryEvent[] = [
  {
    id: "evt-01",
    title: "Sunday Morning Main Worship Service",
    date: "2026-11-29",
    dateBs: "2083-08-14",
    time: "09:30 AM - 11:30 AM",
    category: "SERVICE",
    location: "Main Sanctuary",
    leader: "Ps. Barnabas Gurung",
    branchId: "br-ktm-central",
  },
  {
    id: "evt-02",
    title: "Worship Team & AV Rehearsal",
    date: "2026-11-28",
    dateBs: "2083-08-13",
    time: "04:00 PM - 06:00 PM",
    category: "REHEARSAL",
    location: "Stage / AV Booth",
    leader: "Daniel Tamang",
    branchId: "br-ktm-central",
  },
  {
    id: "evt-03",
    title: "Wednesday Church-Wide Fasting & Prayer",
    date: "2026-11-25",
    dateBs: "2083-08-10",
    time: "06:30 PM - 08:00 PM",
    category: "PRAYER",
    location: "Prayer Chapel",
    leader: "Elder Silas Shrestha",
    branchId: "ALL",
  },
  {
    id: "evt-04",
    title: "Youth Saturday Outreach & Sports Fellowship",
    date: "2026-11-28",
    dateBs: "2083-08-13",
    time: "01:00 PM - 04:00 PM",
    category: "FELLOWSHIP",
    location: "Community Ground",
    leader: "Brother Daniel Tamang",
    branchId: "br-lalitpur",
  },
];

export function getBranchStudies(
  branchId: string = "br-ktm-central",
  role: string = "BRANCH_HEAD"
): BibleStudyGroup[] {
  if (role === "CHURCH_HEAD" && branchId === "ALL") {
    return mockBibleStudies;
  }
  const effectiveBranch =
    role === "BRANCH_HEAD" && branchId === "ALL" ? "br-ktm-central" : branchId;
  return mockBibleStudies.filter((s) => s.branchId === effectiveBranch);
}

export function getBranchEvents(
  branchId: string = "br-ktm-central",
  role: string = "BRANCH_HEAD"
): MinistryEvent[] {
  if (role === "CHURCH_HEAD" && branchId === "ALL") {
    return mockMinistryEvents;
  }
  const effectiveBranch =
    role === "BRANCH_HEAD" && branchId === "ALL" ? "br-ktm-central" : branchId;
  return mockMinistryEvents.filter(
    (e) => e.branchId === effectiveBranch || e.branchId === "ALL"
  );
}

export function getBranchSetlists(
  branchId: string = "br-ktm-central",
  role: string = "BRANCH_HEAD"
): ServiceSetlist[] {
  if (role === "CHURCH_HEAD" && branchId === "ALL") {
    return mockSetlists;
  }
  const effectiveBranch =
    role === "BRANCH_HEAD" && branchId === "ALL" ? "br-ktm-central" : branchId;
  return mockSetlists.filter(
    (s) => !s.branchId || s.branchId === effectiveBranch
  );
}

export function getBranchSermons(
  branchId: string = "br-ktm-central",
  role: string = "BRANCH_HEAD"
): ChurchSermon[] {
  if (role === "CHURCH_HEAD" && branchId === "ALL") {
    return mockSermons;
  }
  const effectiveBranch =
    role === "BRANCH_HEAD" && branchId === "ALL" ? "br-ktm-central" : branchId;
  return mockSermons.filter(
    (s) => !s.branchId || s.branchId === effectiveBranch
  );
}


