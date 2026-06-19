import ExcelJS from "exceljs";
import { toCsv } from "./csv";
import { QUESTION_KEYS } from "./questions";
import type { RoundResults } from "./results";

const STAT_HEADER = [
  "전공의",
  "응답수(n)",
  "Q1평균", "Q2평균", "Q3평균", "Q4평균",
  "Q5평균", "Q6평균", "Q7평균", "Q8평균",
  "전체평균",
];

const RAW_HEADER = ["전공의", "익명코드", "Q1", "Q2", "Q3", "Q4", "Q5", "Q6", "Q7", "Q8"];

function statRows(results: RoundResults): (string | number)[][] {
  return results.residents.map((r) => [
    r.residentName,
    r.n,
    ...QUESTION_KEYS.map((k) => r.questionStats[k].mean),
    r.overallAverage,
  ]);
}

function rawRows(results: RoundResults): (string | number)[][] {
  const out: (string | number)[][] = [];
  for (const r of results.residents) {
    for (const row of r.rawRows) {
      out.push([
        r.residentName,
        row.raterCode,
        ...QUESTION_KEYS.map((k) => row.scores[k]),
      ]);
    }
  }
  return out;
}

export function statsCsv(results: RoundResults): string {
  return toCsv([STAT_HEADER, ...statRows(results)]);
}

export function rawCsv(results: RoundResults): string {
  return toCsv([RAW_HEADER, ...rawRows(results)]);
}

export async function resultsXlsx(results: RoundResults): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Peer Evaluation System";
  wb.created = new Date();

  const statsSheet = wb.addWorksheet("통계");
  statsSheet.addRow(STAT_HEADER);
  for (const row of statRows(results)) statsSheet.addRow(row);
  statsSheet.getRow(1).font = { bold: true };
  statsSheet.columns.forEach((c) => (c.width = 12));
  statsSheet.getColumn(1).width = 16;

  const rawSheet = wb.addWorksheet("익명 원자료");
  rawSheet.addRow(RAW_HEADER);
  for (const row of rawRows(results)) rawSheet.addRow(row);
  rawSheet.getRow(1).font = { bold: true };
  rawSheet.columns.forEach((c) => (c.width = 10));
  rawSheet.getColumn(1).width = 16;
  rawSheet.getColumn(2).width = 14;

  const buffer = await wb.xlsx.writeBuffer();
  // Normalize to a plain ArrayBuffer for a Web Blob/Response body.
  const bytes = new Uint8Array(buffer as ArrayBuffer);
  const out = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(out).set(bytes);
  return out;
}
