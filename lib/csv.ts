// RFC 4180 CSV: quote fields containing comma, quote, or newline.
// Leading =, +, -, @ get a ' prefix so spreadsheets don't run them as formulas.
export function toCsv(
  rows: (string | number | boolean | null | undefined)[][],
) {
  return rows
    .map((row) =>
      row
        .map((value) => {
          let s = value == null ? "" : String(value);
          if (typeof value === "string" && /^[=+\-@]/.test(s)) s = `'${s}`;
          return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
        })
        .join(","),
    )
    .join("\r\n");
}
