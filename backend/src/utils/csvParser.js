/**
 * Lightweight RFC-4180 compliant CSV parser (handles quoted fields, escaped quotes, CRLF/LF).
 */
function parseCsvText(csvText) {
  const text = String(csvText || "").replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\r" && next === "\n") {
      row.push(field.trim());
      rows.push(row);
      row = [];
      field = "";
      i++;
    } else if (ch === "\n" || ch === "\r") {
      row.push(field.trim());
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    rows.push(row);
  }

  const nonEmpty = rows.filter((r) => r.some((cell) => cell !== ""));
  if (nonEmpty.length === 0) {
    return { headers: [], records: [] };
  }

  const headers = nonEmpty[0].map((h) =>
    h.toLowerCase().replace(/[^a-z0-9_]/g, "_")
  );
  const records = nonEmpty.slice(1).map((cells, idx) => {
    const obj = { __rowNumber: idx + 2 };
    headers.forEach((header, colIdx) => {
      obj[header] = cells[colIdx] !== undefined ? cells[colIdx] : "";
    });
    return obj;
  });

  return { headers, records };
}

module.exports = { parseCsvText };
