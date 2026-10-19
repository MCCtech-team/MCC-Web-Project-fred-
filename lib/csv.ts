/**
 * CSV formatting for the admin exports.
 *
 * Its own module so the quoting rule can be tested directly. The register is
 * full of names typed by hand in two scripts, and a single unescaped quote or
 * embedded newline shifts every column after it in a file the church will open
 * in Excel and trust. Free text is also neutralised against formula injection.
 */

/**
 * A cell that a spreadsheet will treat as text, not as a formula.
 *
 * Quoting alone does not stop formula injection: Excel evaluates a quoted cell
 * beginning with `=`, `+`, `-` or `@`, and an exported free-text field (a prayer
 * request, a follow-up note, a member's typed address) can carry
 * `=HYPERLINK("http://...","click")` or a DDE payload. Such a cell is prefixed
 * with an apostrophe, which Excel and LibreOffice both read as "this is text".
 *
 * Numbers are left alone -- a negative number is data, not an attack.
 */
function neutraliseFormula(value: unknown): string {
  const text = String(value ?? "");
  if (typeof value === "number" && Number.isFinite(value)) return text;
  return /^\s*[=+\-@\t\r]/.test(text) ? `'${text}` : text;
}

/**
 * One field, RFC 4180 quoted.
 *
 * Every field is quoted, not only the ones containing a delimiter. It costs two
 * bytes and removes the class of bug where a field becomes dangerous later
 * because somebody's name gained a comma.
 */
export function csvCell(value: unknown): string {
  return '"' + neutraliseFormula(value).replace(/"/g, '""') + '"';
}

/** One row. */
export function csvRow(values: unknown[]): string {
  return values.map(csvCell).join(",");
}

/**
 * A whole file, CRLF-terminated and BOM-prefixed.
 *
 * The BOM is not decoration: without it Excel on Windows reads a UTF-8 CSV as
 * the system codepage, and every Chinese name in the register arrives as
 * mojibake.
 */
export function csvFile(header: unknown[], rows: unknown[][]): string {
  return "\ufeff" + [csvRow(header), ...rows.map(csvRow)].join("\r\n") + "\r\n";
}
