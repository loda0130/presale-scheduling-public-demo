import { DAY, parseUtc, validateTimes } from "./demo-model.js";

const FILE_LIMIT = 10 * 1024 * 1024;
const ID_HEADER = "商品 ID";

function headersFor(kind, operation) {
  if (operation === "close") return [ID_HEADER];
  return kind === "presale"
    ? [ID_HEADER, "预售起始时间", "预售结束时间"]
    : [ID_HEADER, "自动下架时间", "恢复上架时间"];
}

export function downloadTemplate(kind, operation) {
  const { utils, writeFile } = window.XLSX;
  const workbook = utils.book_new();
  const sheet = utils.aoa_to_sheet([headersFor(kind, operation)]);
  sheet["!cols"] = [{ wch: 18 }, { wch: 25 }, { wch: 25 }];
  utils.book_append_sheet(workbook, sheet, "导入模板");
  const setting = kind === "schedule" ? "定时上下架" : "预售";
  const name = operation === "close" ? `关闭${setting}` : kind === "presale" ? "预售设置" : setting;
  writeFile(workbook, `${name}导入模板.xlsx`);
}

export function simulateImport(kind, operation, productsById) {
  const times = kind === "presale"
    ? ["2027-02-08 09:00", "2027-02-20 18:00"]
    : ["2027-02-16 09:00", "2027-02-19 18:00"];
  const values = operation === "close" ? [] : times;
  const rows = Array.from(productsById.keys()).slice(0, 10).map((id) => [id, ...values]);
  const sheet = window.XLSX.utils.aoa_to_sheet([headersFor(kind, operation), ...rows]);
  return validateSheet(sheet, kind, operation, productsById);
}

const isBlank = (value) => value == null || (typeof value === "string" && !value.trim());
const normalizeHeader = (value) => String(value ?? "").replace(/\s+/g, "").toLowerCase();

function parseExcelTime(value, date1904) {
  if (typeof value === "string") return parseUtc(value);
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return null;
  if (!date1904 && Math.floor(value) === 60) return null; // Excel's fictitious 1900-02-29.
  const epoch = date1904 ? 24_107 : value < 60 ? 25_568 : 25_569;
  const time = Math.round((value - epoch) * DAY / 1000) * 1000;
  return time <= Date.UTC(9999, 11, 31, 23, 59, 59) ? time : null;
}

function matchesFileFormat(bytes, extension) {
  if (extension === "xlsx") return bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 3 && bytes[3] === 4;
  return [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1].every((byte, index) => bytes[index] === byte) ||
    (bytes[0] === 9 && [0, 2, 4, 8].includes(bytes[1]));
}

function extractRows(sheet, utils) {
  const rows = new Map();
  for (const [address, cell] of Object.entries(sheet)) {
    if (address.startsWith("!") || isBlank(cell.v)) continue;
    const { r, c } = utils.decode_cell(address);
    if (!rows.has(r)) rows.set(r, new Map());
    rows.get(r).set(c, cell.t === "e" ? NaN : cell.v);
  }
  return [...rows].sort(([a], [b]) => a - b);
}

export async function readImport(file, kind, operation, productsById) {
  const extension = file.name.split(".").at(-1).toLowerCase();
  if (!["xls", "xlsx"].includes(extension)) throw new Error("请选择 .xls 或 .xlsx 文件。");
  if (file.size > FILE_LIMIT) throw new Error("文件超过 10 MB，请拆分后重试。");

  let workbook;
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!matchesFileFormat(bytes, extension)) throw new Error("Invalid workbook signature");
    workbook = window.XLSX.read(bytes, { cellDates: false, cellFormula: false });
  } catch {
    throw new Error("无法读取表格，请确认文件完整、格式正确且未加密。");
  }

  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  return validateSheet(sheet, kind, operation, productsById, workbook.Workbook?.WBProps?.date1904);
}

function validateSheet(sheet, kind, operation, productsById, date1904 = false) {
  const [headerRow, ...dataRows] = sheet ? extractRows(sheet, window.XLSX.utils) : [];
  if (!headerRow) throw new Error("首个工作表为空，请按模板填写商品数据。");

  const headers = [...headerRow[1]];
  const columns = headersFor(kind, operation).map((name) => {
    const matches = headers.filter(([, value]) => normalizeHeader(value) === normalizeHeader(name));
    if (matches.length !== 1) throw new Error(`请确保首个工作表表头中有且仅有一列「${name}」。`);
    return matches[0][0];
  });

  const idCounts = new Map();
  const entries = [];
  for (const [index, cells] of dataRows) {
    const values = columns.map((col) => cells.get(col));
    if (values.every(isBlank)) continue;
    const [rawId, rawFirst, rawLast] = values;
    const id = String(rawId ?? "").trim();
    if (id) idCounts.set(id, (idCounts.get(id) ?? 0) + 1);

    const first = parseExcelTime(rawFirst, date1904);
    const last = parseExcelTime(rawLast, date1904);
    const problems = [];
    if (!productsById.has(id)) problems.push(id ? "无效商品 ID" : "缺少商品 ID");
    if (operation !== "close") {
      const timesError = validateTimes(kind, first, last);
      if (first === null && !isBlank(rawFirst)) problems.push("无法解析起始／下架时间");
      if (last === null && !isBlank(rawLast)) problems.push("无法解析结束／上架时间");
      if (timesError && !problems.some((problem) => problem.startsWith("无法解析"))) problems.push(timesError);
    }
    entries.push({ row: index + 1, id, first, last, problems });
  }

  if (!entries.length) throw new Error("首个工作表没有商品数据，请填写后重试。");
  for (const entry of entries) {
    if (idCounts.get(entry.id) > 1) entry.problems.push("商品 ID 重复");
  }
  const issues = entries.filter((entry) => entry.problems.length);
  return { entries, issues, validCount: entries.length - issues.length };
}
