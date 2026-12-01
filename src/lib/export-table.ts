function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Mengonversi header dan baris tabel ke CSV dengan UTF-8 BOM agar terbaca rapi di Excel.
 */
export function toCsv(
  headers: string[],
  rows: (string | number | null | undefined)[][],
): string {
  const headerLine = headers.map(escapeCsvCell).join(",");
  const bodyLines = rows.map((row) => row.map(escapeCsvCell).join(","));
  return `\uFEFF${[headerLine, ...bodyLines].join("\r\n")}`;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function sanitizeSheetName(name: string): string {
  const cleaned = name.replace(/[\[\]:*?/\\]/g, " ").trim() || "Laporan";
  return cleaned.slice(0, 31);
}

/**
 * Menghasilkan file SpreadsheetML 2003 XML (.xls) yang dibuka langsung oleh Microsoft Excel & LibreOffice.
 */
export function toExcelXml(
  sheetName: string,
  headers: string[],
  rows: (string | number | null | undefined)[][],
): string {
  const safeSheet = escapeXml(sanitizeSheetName(sheetName));

  const headerCells = headers
    .map(
      (h) =>
        `<Cell ss:StyleID="header"><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`,
    )
    .join("");

  const bodyRows = rows
    .map((row) => {
      const cells = row
        .map((cell) => {
          if (typeof cell === "number" && Number.isFinite(cell)) {
            return `<Cell><Data ss:Type="Number">${cell}</Data></Cell>`;
          }
          const str = cell === null || cell === undefined ? "" : String(cell);
          return `<Cell><Data ss:Type="String">${escapeXml(str)}</Data></Cell>`;
        })
        .join("");
      return `<Row>${cells}</Row>`;
    })
    .join("\n");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<?mso-application progid="Excel.Sheet"?>',
    '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"',
    ' xmlns:o="urn:schemas-microsoft-com:office:office"',
    ' xmlns:x="urn:schemas-microsoft-com:office:excel"',
    ' xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">',
    "<Styles>",
    '<Style ss:ID="header"><Font ss:Bold="1"/><Interior ss:Color="#ECFDF5" ss:Pattern="Solid"/></Style>',
    "</Styles>",
    `<Worksheet ss:Name="${safeSheet}">`,
    "<Table>",
    `<Row>${headerCells}</Row>`,
    bodyRows,
    "</Table>",
    "</Worksheet>",
    "</Workbook>",
  ].join("\n");
}
