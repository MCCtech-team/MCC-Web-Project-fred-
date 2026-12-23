/**
 * A chronological reading plan for the whole Bible, one year.
 *
 * The church asked for a plan that follows the story rather than the printed
 * order: Job sits with the patriarchs, the Psalms follow David, the wisdom
 * books sit with Solomon, and the prophets sit next to the history they address.
 * It is a book-and-era arrangement, not a verse-by-verse interleaving, because
 * a plan at that resolution is a different, much larger dataset and is not what
 * "about three chapters a day" needs.
 *
 * Nothing here is editable or stored. It is the same every year, so a day in
 * the calendar resolves to a reading without a database round trip, and the
 * one unit test can prove the whole Bible appears exactly once.
 */

export type PlanReading = { book: string; start: number; end: number };

export type BiblePlanDay = {
  day: number;
  chapters: number;
  readings: PlanReading[];
  reference: string;
};

/** Every chapter of every book, in the order the story unfolds. */
export const CHRONOLOGICAL_SEGMENTS: ReadonlyArray<{ book: string; from: number; to: number }> = [
  { book: "Genesis", from: 1, to: 50 },
  { book: "Job", from: 1, to: 42 },
  { book: "Exodus", from: 1, to: 40 },
  { book: "Leviticus", from: 1, to: 27 },
  { book: "Numbers", from: 1, to: 36 },
  { book: "Deuteronomy", from: 1, to: 34 },
  { book: "Joshua", from: 1, to: 24 },
  { book: "Judges", from: 1, to: 21 },
  { book: "Ruth", from: 1, to: 4 },
  { book: "1 Samuel", from: 1, to: 31 },
  { book: "2 Samuel", from: 1, to: 24 },
  { book: "Psalms", from: 1, to: 150 },
  { book: "1 Kings", from: 1, to: 11 },
  { book: "Proverbs", from: 1, to: 31 },
  { book: "Ecclesiastes", from: 1, to: 12 },
  { book: "Song of Songs", from: 1, to: 8 },
  { book: "1 Kings", from: 12, to: 22 },
  { book: "2 Kings", from: 1, to: 25 },
  { book: "Obadiah", from: 1, to: 1 },
  { book: "Joel", from: 1, to: 3 },
  { book: "Jonah", from: 1, to: 4 },
  { book: "Amos", from: 1, to: 9 },
  { book: "Hosea", from: 1, to: 14 },
  { book: "Isaiah", from: 1, to: 66 },
  { book: "Micah", from: 1, to: 7 },
  { book: "Nahum", from: 1, to: 3 },
  { book: "Zephaniah", from: 1, to: 3 },
  { book: "Habakkuk", from: 1, to: 3 },
  { book: "Jeremiah", from: 1, to: 52 },
  { book: "Lamentations", from: 1, to: 5 },
  { book: "Ezekiel", from: 1, to: 48 },
  { book: "Daniel", from: 1, to: 12 },
  { book: "Esther", from: 1, to: 10 },
  { book: "Ezra", from: 1, to: 10 },
  { book: "Nehemiah", from: 1, to: 13 },
  { book: "Haggai", from: 1, to: 2 },
  { book: "Zechariah", from: 1, to: 14 },
  { book: "Malachi", from: 1, to: 4 },
  { book: "1 Chronicles", from: 1, to: 29 },
  { book: "2 Chronicles", from: 1, to: 36 },
  { book: "Matthew", from: 1, to: 28 },
  { book: "Mark", from: 1, to: 16 },
  { book: "Luke", from: 1, to: 24 },
  { book: "John", from: 1, to: 21 },
  { book: "Acts", from: 1, to: 28 },
  { book: "James", from: 1, to: 5 },
  { book: "Galatians", from: 1, to: 6 },
  { book: "1 Thessalonians", from: 1, to: 5 },
  { book: "2 Thessalonians", from: 1, to: 3 },
  { book: "1 Corinthians", from: 1, to: 16 },
  { book: "2 Corinthians", from: 1, to: 13 },
  { book: "Romans", from: 1, to: 16 },
  { book: "Ephesians", from: 1, to: 6 },
  { book: "Philippians", from: 1, to: 4 },
  { book: "Colossians", from: 1, to: 4 },
  { book: "Philemon", from: 1, to: 1 },
  { book: "Hebrews", from: 1, to: 13 },
  { book: "1 Timothy", from: 1, to: 6 },
  { book: "2 Timothy", from: 1, to: 4 },
  { book: "Titus", from: 1, to: 3 },
  { book: "1 Peter", from: 1, to: 5 },
  { book: "2 Peter", from: 1, to: 3 },
  { book: "Jude", from: 1, to: 1 },
  { book: "1 John", from: 1, to: 5 },
  { book: "2 John", from: 1, to: 1 },
  { book: "3 John", from: 1, to: 1 },
  { book: "Revelation", from: 1, to: 22 }
];

const CHAPTERS = CHRONOLOGICAL_SEGMENTS.flatMap(({ book, from, to }) =>
  Array.from({ length: to - from + 1 }, (_, index) => ({ book, chapter: from + index }))
);

function groupReadings(slice: ReadonlyArray<{ book: string; chapter: number }>): PlanReading[] {
  const readings: PlanReading[] = [];
  for (const item of slice) {
    const last = readings[readings.length - 1];
    if (last && last.book === item.book && item.chapter === last.end + 1) {
      last.end = item.chapter;
    } else {
      readings.push({ book: item.book, start: item.chapter, end: item.chapter });
    }
  }
  return readings;
}

export function formatReadings(readings: ReadonlyArray<PlanReading>): string {
  return readings
    .map((reading) =>
      reading.start === reading.end
        ? `${reading.book} ${reading.start}`
        : `${reading.book} ${reading.start}-${reading.end}`
    )
    .join("; ");
}

/**
 * 365 days cut at rounded cumulative boundaries. 1,189 chapters over 365 days
 * is 3.26, so the rounding makes every day three or four chapters and never
 * leaves a remainder. A day can cross a book boundary, which the formatter
 * writes as "Genesis 50; Exodus 1-2".
 */
export const BIBLE_PLAN: ReadonlyArray<BiblePlanDay> = Array.from({ length: 365 }, (_, index) => {
  const start = Math.round((index * CHAPTERS.length) / 365);
  const end = Math.round(((index + 1) * CHAPTERS.length) / 365);
  const readings = groupReadings(CHAPTERS.slice(start, end));
  return {
    day: index + 1,
    chapters: end - start,
    readings,
    reference: formatReadings(readings)
  };
});

export const PLAN_DAYS = BIBLE_PLAN.length;

export function planDay(dayNumber: number): BiblePlanDay | null {
  if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > PLAN_DAYS) return null;
  return BIBLE_PLAN[dayNumber - 1];
}

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December"
] as const;

export const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday"
] as const;

export function daysInMonth(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

/** 0 = Sunday, as the calendar draws it. */
export function firstWeekday(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex, 1)).getUTCDay();
}

export function dayOfYear(year: number, monthIndex: number, day: number): number {
  const start = Date.UTC(year, 0, 1);
  const current = Date.UTC(year, monthIndex, day);
  return Math.floor((current - start) / 86_400_000) + 1;
}

/**
 * A leap year has a 366th day and the plan has 365 readings, so 31 December
 * returns null and the calendar calls it a catch-up day rather than repeating
 * the final reading.
 */
export function readingForDate(year: number, monthIndex: number, day: number): BiblePlanDay | null {
  return planDay(dayOfYear(year, monthIndex, day));
}

export function monthLabel(year: number, monthIndex: number): string {
  return `${MONTH_NAMES[monthIndex]} ${year}`;
}

export function dateLabel(year: number, monthIndex: number, day: number): string {
  return `${MONTH_NAMES[monthIndex]} ${day}, ${year}`;
}
