/**
 * Minimal, dependency-free CSV utilities.
 * Handles quoted fields, embedded commas, quotes, and newlines.
 */

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let field = "";
  let row: string[] = [];
  let inQuotes = false;

  // Strip BOM if present.
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch === "\r") {
      // ignore; \n handles the row break
    } else {
      field += ch;
    }
  }

  // flush last field/row if any content remains
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

function escapeField(value: string | number): string {
  const s = String(value ?? "");
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function toCsv(rows: (string | number)[][]): string {
  const body = rows.map((r) => r.map(escapeField).join(",")).join("\r\n");
  // Prepend BOM so Excel opens UTF-8 (Korean) correctly.
  return "﻿" + body;
}

/**
 * Parse evaluator rows. Accepts a header row with name/email/role columns in
 * Korean or English, or positional [name, email, role] when no header.
 */
export function parseEvaluatorCsv(text: string): { name: string; email: string; role: string }[] {
  const rows = parseCsv(text);
  if (rows.length === 0) return [];

  const { headerIndex, hasHeader } = detectColumns(rows[0], ["name", "email", "role"]);
  const dataRows = hasHeader ? rows.slice(1) : rows;

  return dataRows
    .map((r) => ({
      name: (r[headerIndex.name] ?? "").trim(),
      email: (r[headerIndex.email] ?? "").trim(),
      role: (r[headerIndex.role] ?? "").trim(),
    }))
    .filter((r) => r.name && r.email && r.role);
}

/**
 * Parse resident rows. Accepts a header row with a name column, or a single
 * positional column of names.
 */
export function parseResidentCsv(text: string): { name: string }[] {
  const rows = parseCsv(text);
  if (rows.length === 0) return [];

  const { headerIndex, hasHeader } = detectColumns(rows[0], ["name"]);
  const dataRows = hasHeader ? rows.slice(1) : rows;

  return dataRows
    .map((r) => ({ name: (r[headerIndex.name] ?? r[0] ?? "").trim() }))
    .filter((r) => r.name);
}

const HEADER_ALIASES: Record<string, string[]> = {
  name: ["name", "이름", "성명"],
  email: ["email", "e-mail", "이메일", "메일"],
  role: ["role", "역할", "구분", "직역"],
};

function detectColumns(
  firstRow: string[],
  fields: string[],
): { headerIndex: Record<string, number>; hasHeader: boolean } {
  const lower = firstRow.map((c) => c.trim().toLowerCase());
  const headerIndex: Record<string, number> = {};
  let matched = 0;

  for (const field of fields) {
    const aliases = HEADER_ALIASES[field] ?? [field];
    const idx = lower.findIndex((c) => aliases.includes(c));
    if (idx >= 0) {
      headerIndex[field] = idx;
      matched++;
    }
  }

  const hasHeader = matched > 0;
  if (!hasHeader) {
    // Positional fallback: name=0, email=1, role=2
    fields.forEach((f, i) => (headerIndex[f] = i));
  } else {
    // Fill any unmatched fields positionally.
    fields.forEach((f, i) => {
      if (headerIndex[f] === undefined) headerIndex[f] = i;
    });
  }

  return { headerIndex, hasHeader };
}
