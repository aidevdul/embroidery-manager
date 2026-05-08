export type CsvValue = Date | null | number | string | undefined;

export function buildCsv(rows: CsvValue[][]) {
  return rows.map((row) => row.map(csvField).join(",")).join("\n");
}

function csvField(value: CsvValue) {
  const stringValue = value instanceof Date ? value.toISOString() : String(value ?? "");

  if (!/[",\n\r]/.test(stringValue)) {
    return stringValue;
  }

  return `"${stringValue.replaceAll('"', '""')}"`;
}
