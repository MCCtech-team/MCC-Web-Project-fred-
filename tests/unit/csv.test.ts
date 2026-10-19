import { describe, expect, it } from "vitest";
import { csvCell, csvFile, csvRow } from "@/lib/csv";

describe("csvCell", () => {
  it("quotes every field", () => {
    expect(csvCell("Amara")).toBe('"Amara"');
  });

  it("doubles embedded quotes", () => {
    // The classic: one unescaped quote shifts every column after it, and the
    // church opens this file in Excel and believes what it says.
    expect(csvCell('She said "hello"')).toBe('"She said ""hello"""');
  });

  it("survives commas and newlines inside a field", () => {
    expect(csvCell("Chen, Mary")).toBe('"Chen, Mary"');
    expect(csvCell("line one\nline two")).toBe('"line one\nline two"');
  });

  it("renders null and undefined as empty, not as the word", () => {
    expect(csvCell(null)).toBe('""');
    expect(csvCell(undefined)).toBe('""');
  });

  it("keeps a leading zero intact", () => {
    // Phone numbers. Excel will still try to eat it, but the file must not be
    // the thing that dropped it.
    expect(csvCell("0431888877")).toBe('"0431888877"');
  });

  it("neutralises formulas typed into a text field", () => {
    // Excel, LibreOffice and Google Sheets all evaluate a cell beginning with
    // =, +, - or @. A prayer request is free text from a visitor, so it can
    // arrive as a live formula against the admin who exports the register.
    expect(csvCell("=HYPERLINK(\"http://evil\",\"x\")")).toBe(
      '"\'=HYPERLINK(""http://evil"",""x"")"'
    );
    expect(csvCell("+1+1")).toBe('"\'+1+1"');
    expect(csvCell("-2+3")).toBe('"\'-2+3"');
    expect(csvCell("@SUM(A1)")).toBe('"\'@SUM(A1)"');
  });

  it("neutralises a formula after leading whitespace", () => {
    expect(csvCell("  =1+1")).toBe('"\'  =1+1"');
    expect(csvCell("\t=1+1")).toBe('"\'\t=1+1"');
  });

  it("leaves real numbers alone", () => {
    // A negative offering total or a temperature is data, not an attack.
    expect(csvCell(-5)).toBe('"-5"');
    expect(csvCell(3.5)).toBe('"3.5"');
  });
});

describe("csvRow", () => {
  it("joins quoted fields with commas", () => {
    expect(csvRow(["a", "b,c", 3])).toBe('"a","b,c","3"');
  });
});

describe("csvFile", () => {
  it("starts with a BOM so Excel on Windows reads UTF-8", () => {
    // Without it every Chinese name in the register arrives as mojibake.
    expect(csvFile(["Name"], [["张伟"]]).startsWith("﻿")).toBe(true);
  });

  it("uses CRLF line endings and ends with one", () => {
    const file = csvFile(["Name"], [["Amara"], ["Bola"]]);
    expect(file).toBe('﻿"Name"\r\n"Amara"\r\n"Bola"\r\n');
  });

  it("emits a header even with no rows", () => {
    // An empty register is a real answer. A zero-byte file is not.
    expect(csvFile(["Name", "Phone"], [])).toBe('﻿"Name","Phone"\r\n');
  });
});
