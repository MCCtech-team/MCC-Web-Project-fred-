import { describe, expect, it } from "vitest";
import {
  BIBLE_PLAN,
  CHRONOLOGICAL_SEGMENTS,
  dateLabel,
  dayOfYear,
  daysInMonth,
  firstWeekday,
  formatReadings,
  monthLabel,
  planDay,
  readingForDate
} from "@/lib/biblePlan";

/** The Protestant canon's chapter count, the only thing the plan must respect. */
const CHAPTER_COUNTS: Record<string, number> = {
  Genesis: 50,
  Exodus: 40,
  Leviticus: 27,
  Numbers: 36,
  Deuteronomy: 34,
  Joshua: 24,
  Judges: 21,
  Ruth: 4,
  "1 Samuel": 31,
  "2 Samuel": 24,
  "1 Kings": 22,
  "2 Kings": 25,
  "1 Chronicles": 29,
  "2 Chronicles": 36,
  Ezra: 10,
  Nehemiah: 13,
  Esther: 10,
  Job: 42,
  Psalms: 150,
  Proverbs: 31,
  Ecclesiastes: 12,
  "Song of Songs": 8,
  Isaiah: 66,
  Jeremiah: 52,
  Lamentations: 5,
  Ezekiel: 48,
  Daniel: 12,
  Hosea: 14,
  Joel: 3,
  Amos: 9,
  Obadiah: 1,
  Jonah: 4,
  Micah: 7,
  Nahum: 3,
  Habakkuk: 3,
  Zephaniah: 3,
  Haggai: 2,
  Zechariah: 14,
  Malachi: 4,
  Matthew: 28,
  Mark: 16,
  Luke: 24,
  John: 21,
  Acts: 28,
  Romans: 16,
  "1 Corinthians": 16,
  "2 Corinthians": 13,
  Galatians: 6,
  Ephesians: 6,
  Philippians: 4,
  Colossians: 4,
  "1 Thessalonians": 5,
  "2 Thessalonians": 3,
  "1 Timothy": 6,
  "2 Timothy": 4,
  Titus: 3,
  Philemon: 1,
  Hebrews: 13,
  James: 5,
  "1 Peter": 5,
  "2 Peter": 3,
  "1 John": 5,
  "2 John": 1,
  "3 John": 1,
  Jude: 1,
  Revelation: 22
};

describe("the chronological segments", () => {
  it("covers all 66 books exactly once", () => {
    const books = new Set(CHRONOLOGICAL_SEGMENTS.map((segment) => segment.book));
    expect(books.size).toBe(66);
    expect([...books].sort()).toEqual(Object.keys(CHAPTER_COUNTS).sort());
  });

  it("uses the canon's chapter count for every book", () => {
    const counted = new Map<string, number>();
    for (const { book, from, to } of CHRONOLOGICAL_SEGMENTS) {
      counted.set(book, (counted.get(book) || 0) + (to - from + 1));
    }
    for (const [book, count] of Object.entries(CHAPTER_COUNTS)) {
      expect(counted.get(book), book).toBe(count);
    }
    expect([...counted.values()].reduce((sum, value) => sum + value, 0)).toBe(1189);
  });

  it("starts each segment at chapter 1 or where the previous one stopped", () => {
    // 1 Kings is deliberately split, so the only exception is its second half.
    const seen = new Set<string>();
    for (const { book, from } of CHRONOLOGICAL_SEGMENTS) {
      if (seen.has(book)) {
        expect(book).toBe("1 Kings");
        expect(from).toBe(12);
        continue;
      }
      expect(from, book).toBe(1);
      seen.add(book);
    }
  });
});

describe("the 365-day plan", () => {
  it("has 365 numbered days", () => {
    expect(BIBLE_PLAN).toHaveLength(365);
    expect(BIBLE_PLAN.map((day) => day.day)).toEqual(
      Array.from({ length: 365 }, (_, index) => index + 1)
    );
  });

  it("gives every day three or four chapters", () => {
    const counts = BIBLE_PLAN.reduce<Record<number, number>>((tally, day) => {
      tally[day.chapters] = (tally[day.chapters] || 0) + 1;
      return tally;
    }, {});
    expect(counts).toEqual({ 3: 271, 4: 94 });
  });

  it("includes every chapter exactly once, in order", () => {
    const seen: string[] = [];
    for (const day of BIBLE_PLAN) {
      for (const reading of day.readings) {
        for (let chapter = reading.start; chapter <= reading.end; chapter += 1) {
          seen.push(`${reading.book} ${chapter}`);
        }
      }
    }
    expect(seen).toHaveLength(1189);
    expect(new Set(seen).size).toBe(1189);
    expect(seen[0]).toBe("Genesis 1");
    expect(seen[seen.length - 1]).toBe("Revelation 22");

    // The days must advance through the curated order, never jump backwards.
    const expected = CHRONOLOGICAL_SEGMENTS.flatMap(({ book, from, to }) =>
      Array.from({ length: to - from + 1 }, (_, index) => `${book} ${from + index}`)
    );
    expect(seen).toEqual(expected);
  });

  it("starts in Genesis and ends in Revelation", () => {
    expect(BIBLE_PLAN[0].reference).toBe("Genesis 1-3");
    expect(BIBLE_PLAN[364].readings.at(-1)?.book).toBe("Revelation");
    expect(BIBLE_PLAN[364].readings.at(-1)?.end).toBe(22);
  });

  it("returns null outside the year", () => {
    expect(planDay(0)).toBeNull();
    expect(planDay(366)).toBeNull();
    expect(planDay(1)?.day).toBe(1);
    expect(planDay(365)?.day).toBe(365);
  });
});

describe("formatReadings", () => {
  it("writes a single chapter, a run, and a day that crosses a book", () => {
    expect(formatReadings([{ book: "Jude", start: 1, end: 1 }])).toBe("Jude 1");
    expect(formatReadings([{ book: "Genesis", start: 1, end: 3 }])).toBe("Genesis 1-3");
    expect(
      formatReadings([
        { book: "Genesis", start: 50, end: 50 },
        { book: "Exodus", start: 1, end: 2 }
      ])
    ).toBe("Genesis 50; Exodus 1-2");
  });

  it("produces the same string the plan carries", () => {
    for (const day of BIBLE_PLAN) {
      expect(day.reference).toBe(formatReadings(day.readings));
    }
  });
});

describe("date helpers", () => {
  it("counts days of the year in UTC", () => {
    expect(dayOfYear(2026, 0, 1)).toBe(1);
    expect(dayOfYear(2026, 11, 31)).toBe(365);
    expect(dayOfYear(2028, 1, 29)).toBe(60);
    expect(dayOfYear(2028, 11, 31)).toBe(366);
  });

  it("knows month lengths and the first weekday", () => {
    expect(daysInMonth(2026, 1)).toBe(28);
    expect(daysInMonth(2028, 1)).toBe(29);
    expect(firstWeekday(2026, 0)).toBe(4); // 1 January 2026 is a Thursday
  });

  it("maps a date to its day, and treats 31 December in a leap year as catch-up", () => {
    expect(readingForDate(2026, 0, 1)?.day).toBe(1);
    expect(readingForDate(2026, 11, 31)?.day).toBe(365);
    expect(readingForDate(2028, 11, 30)?.day).toBe(365);
    expect(readingForDate(2028, 11, 31)).toBeNull();
  });

  it("labels months and dates without the browser's locale", () => {
    expect(monthLabel(2026, 0)).toBe("January 2026");
    expect(monthLabel(2026, 11)).toBe("December 2026");
    expect(dateLabel(2026, 11, 31)).toBe("December 31, 2026");
  });
});
