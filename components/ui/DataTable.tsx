"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * The shared table.
 *
 * Before this, the admin had no table component at all: two hand-rolled
 * <table>s that shared no code, and everything else was div-cards standing in
 * for tables -- several of them hard-sliced to .slice(0,20) or .slice(0,30)
 * with nothing on screen saying rows had been dropped.
 *
 * The sorting, filtering, sticky header and aria-sort here are generalized from
 * MembersSpreadsheet, which had already solved them correctly for one case.
 * What is new is pagination, real empty/loading/error states, and the
 * "showing X of Y" line -- so a truncated view can never again look complete.
 */

export type Column<T> = {
  key: string;
  label: string;
  /** Sorts with numeric collation. Use for dates, counts, phone numbers. */
  numeric?: boolean;
  /** Defaults to true. Set false for action columns. */
  sortable?: boolean;
  /** Tailwind width class, e.g. "w-40". */
  width?: string;
  /** Custom cell rendering. Falls back to the plain string value. */
  render?: (row: T) => ReactNode;
  /** Value used for sorting and searching. Defaults to String(row[key]). */
  value?: (row: T) => string;
};

type DataTableProps<T> = {
  columns: Array<Column<T>>;
  rows: T[];
  getRowId: (row: T) => string;
  onRowClick?: (row: T) => void;
  /** Accessible description of the table. Rendered as a visually hidden caption. */
  caption: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  /** Rows per page. Omit or pass 0 to render every row. */
  pageSize?: number;
  /** Noun for the count line, e.g. "members". */
  noun?: string;
  emptyState?: ReactNode;
  loading?: boolean;
  /** Non-null renders instead of rows, so a failure never looks like an empty table. */
  error?: string | null;
  toolbar?: ReactNode;
  className?: string;
};

export function DataTable<T>({
  columns,
  rows,
  getRowId,
  onRowClick,
  caption,
  searchable = true,
  searchPlaceholder = "Filter...",
  pageSize = 25,
  noun = "rows",
  emptyState,
  loading = false,
  error = null,
  toolbar,
  className
}: DataTableProps<T>) {
  const firstSortable = columns.find((column) => column.sortable !== false);
  const [sortKey, setSortKey] = useState<string>(firstSortable?.key || columns[0]?.key || "");
  const [sortAsc, setSortAsc] = useState(true);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);

  const columnByKey = useMemo(() => new Map(columns.map((column) => [column.key, column])), [columns]);

  const cellValue = useMemo(
    () => (row: T, key: string) => {
      const column = columnByKey.get(key);
      if (column?.value) return column.value(row);
      const raw = (row as Record<string, unknown>)[key];
      return raw === null || raw === undefined ? "" : String(raw);
    },
    [columnByKey]
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((row) => columns.some((column) => cellValue(row, column.key).toLowerCase().includes(needle)));
  }, [rows, query, columns, cellValue]);

  const sorted = useMemo(() => {
    if (!sortKey) return filtered;
    return [...filtered].sort((a, b) => {
      // Numeric collation unconditionally, matching what MembersSpreadsheet
      // did: it keeps "item 2" before "item 10" without breaking plain text.
      const compared = cellValue(a, sortKey).localeCompare(cellValue(b, sortKey), undefined, {
        numeric: true,
        sensitivity: "base"
      });
      return sortAsc ? compared : -compared;
    });
  }, [filtered, sortKey, sortAsc, cellValue]);

  const paginate = pageSize > 0;
  const pageCount = paginate ? Math.max(1, Math.ceil(sorted.length / pageSize)) : 1;

  // A filter that shrinks the result set below the current page would otherwise
  // leave the user staring at an empty page with rows that do exist.
  useEffect(() => {
    setPage(0);
  }, [query, sortKey, sortAsc]);

  useEffect(() => {
    if (page > pageCount - 1) setPage(Math.max(0, pageCount - 1));
  }, [page, pageCount]);

  const visible = paginate ? sorted.slice(page * pageSize, page * pageSize + pageSize) : sorted;

  function toggleSort(key: string) {
    if (columnByKey.get(key)?.sortable === false) return;
    if (key === sortKey) {
      setSortAsc((current) => !current);
      return;
    }
    setSortKey(key);
    setSortAsc(true);
  }

  const showingFrom = sorted.length === 0 ? 0 : page * pageSize + 1;
  const showingTo = paginate ? Math.min(sorted.length, (page + 1) * pageSize) : sorted.length;

  return (
    <div className={cn("grid gap-4", className)}>
      {(searchable || toolbar) && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {searchable && (
            <label className="relative flex min-w-60 flex-1 items-center">
              <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-4 text-ink/40" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="focus-ring font-sans-ui min-h-11 w-full rounded-2xl border border-moss/15 bg-white/80 py-3 pl-11 pr-4 text-sm text-ink backdrop-blur transition-[border-color,box-shadow,background-color] duration-200 ease-house placeholder:text-ink/35 hover:border-moss/30 focus:border-brass/60 focus:bg-white focus:shadow-[0_0_0_4px_rgba(198,161,91,0.14)]"
              />
            </label>
          )}
          {toolbar && <div className="flex shrink-0 flex-wrap items-center gap-2">{toolbar}</div>}
        </div>
      )}

      {/* The count line. Never render a sliced view without saying so. */}
      {!loading && !error && (
        <p className="font-sans-ui text-sm text-ink/60">
          Showing <span className="font-bold tabular-nums text-ink">{showingFrom}</span>
          {showingTo !== showingFrom && (
            <>
              –<span className="font-bold tabular-nums text-ink">{showingTo}</span>
            </>
          )}{" "}
          of <span className="font-bold tabular-nums text-ink">{sorted.length}</span>
          {query && rows.length !== sorted.length && <> (filtered from {rows.length})</>} {noun}
          {onRowClick && sorted.length > 0 && <>. Click any row to open it.</>}
        </p>
      )}

      <div className="scrollbar-thin glass-panel overflow-x-auto rounded-3xl p-4">
        {error ? (
          // Distinct from the empty state on purpose: "failed to load" and
          // "there is nothing here" must never look the same.
          <div role="alert" className="grid min-h-40 place-items-center px-4 py-10 text-center">
            <div>
              <p className="font-sans-ui text-sm font-black uppercase tracking-[0.14em] text-wine">Could not load</p>
              <p className="font-sans-ui mt-2 text-sm leading-6 text-ink/70">{error}</p>
              <p className="font-sans-ui mt-1 text-xs text-ink/50">This table is not empty — it failed to load.</p>
            </div>
          </div>
        ) : loading ? (
          <div className="grid gap-2 py-2" aria-busy="true" aria-live="polite">
            <span className="sr-only">Loading {noun}…</span>
            {Array.from({ length: 6 }, (_, index) => (
              <div
                key={index}
                className="h-10 animate-pulse rounded-xl bg-ink/[0.055]"
                style={{ animationDelay: `${index * 70}ms` }}
              />
            ))}
          </div>
        ) : sorted.length === 0 ? (
          <div className="grid min-h-40 place-items-center px-4 py-10 text-center">
            {emptyState || (
              <p className="font-sans-ui text-sm text-ink/55">
                {query ? `No ${noun} match "${query}".` : `No ${noun} yet.`}
              </p>
            )}
          </div>
        ) : (
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">{caption}</caption>
            <thead>
              <tr>
                {columns.map((column) => {
                  const active = sortKey === column.key;
                  const canSort = column.sortable !== false;
                  return (
                    <th
                      key={column.key}
                      scope="col"
                      aria-sort={active ? (sortAsc ? "ascending" : "descending") : "none"}
                      className={cn(
                        "sticky top-0 z-10 border-b border-moss/12 bg-white/85 p-0 text-left backdrop-blur-glass first:rounded-tl-2xl last:rounded-tr-2xl",
                        column.width
                      )}
                    >
                      {canSort ? (
                        <button
                          type="button"
                          onClick={() => toggleSort(column.key)}
                          className="focus-ring font-sans-ui flex w-full items-center gap-1.5 px-3 py-3 text-left text-xs font-black uppercase tracking-[0.12em] text-ink/60 transition-colors duration-200 hover:text-ink"
                        >
                          {column.label}
                          {active &&
                            (sortAsc ? (
                              <ArrowUp size={13} aria-hidden="true" className="text-brass" />
                            ) : (
                              <ArrowDown size={13} aria-hidden="true" className="text-brass" />
                            ))}
                        </button>
                      ) : (
                        <span className="font-sans-ui block px-3 py-3 text-xs font-black uppercase tracking-[0.12em] text-ink/60">
                          {column.label}
                        </span>
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => {
                const id = getRowId(row);
                return (
                  <tr
                    key={id}
                    tabIndex={onRowClick ? 0 : undefined}
                    role={onRowClick ? "button" : undefined}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    onKeyDown={
                      onRowClick
                        ? (event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              onRowClick(row);
                            }
                          }
                        : undefined
                    }
                    className={cn(
                      "border-b border-moss/8 transition-colors duration-150 last:border-b-0",
                      onRowClick && "focus-ring cursor-pointer hover:bg-brass/[0.09]"
                    )}
                  >
                    {columns.map((column) => (
                      <td
                        key={column.key}
                        className="max-w-80 truncate px-3 py-2.5 align-middle text-ink/80"
                        title={column.render ? undefined : cellValue(row, column.key)}
                      >
                        {column.render ? column.render(row) : cellValue(row, column.key)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {paginate && !loading && !error && pageCount > 1 && (
        <nav className="flex items-center justify-between gap-3" aria-label={`${noun} pagination`}>
          <button
            type="button"
            onClick={() => setPage((current) => Math.max(0, current - 1))}
            disabled={page === 0}
            className="focus-ring font-sans-ui inline-flex min-h-10 items-center gap-1.5 rounded-2xl border border-moss/20 bg-white/70 px-4 text-sm font-bold text-ink backdrop-blur transition-[background-color,transform,box-shadow,border-color] duration-200 ease-house hover:-translate-y-0.5 hover:border-brass/45 hover:bg-white disabled:pointer-events-none disabled:opacity-40"
          >
            <ChevronLeft size={16} aria-hidden="true" /> Previous
          </button>
          <span className="font-sans-ui text-sm text-ink/60">
            Page <span className="font-bold tabular-nums text-ink">{page + 1}</span> of{" "}
            <span className="font-bold tabular-nums text-ink">{pageCount}</span>
          </span>
          <button
            type="button"
            onClick={() => setPage((current) => Math.min(pageCount - 1, current + 1))}
            disabled={page >= pageCount - 1}
            className="focus-ring font-sans-ui inline-flex min-h-10 items-center gap-1.5 rounded-2xl border border-moss/20 bg-white/70 px-4 text-sm font-bold text-ink backdrop-blur transition-[background-color,transform,box-shadow,border-color] duration-200 ease-house hover:-translate-y-0.5 hover:border-brass/45 hover:bg-white disabled:pointer-events-none disabled:opacity-40"
          >
            Next <ChevronRight size={16} aria-hidden="true" />
          </button>
        </nav>
      )}
    </div>
  );
}
