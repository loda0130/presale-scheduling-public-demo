import { byId, element, tableHeader, tableRow, thumbnail } from "./demo-dom.js";
import {
  calculateFulfillment, DAY, dayStart, formatUtc, parseUtc, PRESALE_MAX, PRESALE_MIN, validateTimes
} from "./demo-model.js";
import { DEMO_FULFILLMENT } from "./fulfillment-config.js";
import { downloadTemplate, readImport, simulateImport } from "./spreadsheet-import.js";

const editor = byId("edit-dialog");
const form = byId("edit-form");
const fields = form.elements;
const firstTime = fields.firstTime;
const lastTime = fields.lastTime;
const fileInput = byId("import-file");
const error = byId("form-error");
const confirmation = byId("confirm-dialog");
const confirmButton = byId("confirm-action");

export const settingNames = { presale: "预售", schedule: "定时上下架" };
const planNames = { presale: "预售", schedule: "定时上下架计划" };
const scopeLabels = { selected: "已勾选商品", import: "表格导入", shop: "全店商品", single: "单件商品" };
const inputValue = (time) => time == null ? "" : new Date(time).toISOString().slice(0, 19);
let confirmAction;

export function confirmChange({ title, message, warning = "", action, danger = false, label = "确认保存" }) {
  byId("confirm-heading").textContent = title;
  byId("confirm-message").textContent = message;
  byId("confirm-warning").textContent = warning;
  confirmButton.textContent = label;
  confirmButton.classList.toggle("button-danger", danger);
  confirmButton.classList.toggle("button-primary", !danger);
  confirmAction = action;
  confirmation.showModal();
}

confirmButton.addEventListener("click", () => {
  confirmation.close();
  confirmAction();
});

const slideSettings = [
  ["calculator-first", "最早预售日期", "2027-02-01"],
  ["calculator-last", "最晚预售日期", "2027-02-12"],
  ["calculator-paid", "订单支付日期", "2027-02-05"]
];
const firstSliderDay = PRESALE_MIN / DAY;
const lastSliderDay = Math.floor(PRESALE_MAX / DAY);
const slides = slideSettings.map(([id, label, date]) => {
  const heading = element("span", "slider-heading");
  const description = element("label", "", label);
  description.htmlFor = id;
  const output = document.createElement("output");
  output.htmlFor = id;
  heading.append(description, output);
  const input = document.createElement("input");
  input.id = id;
  input.type = "range";
  input.min = firstSliderDay;
  input.max = lastSliderDay;
  input.value = dayStart(date) / DAY;
  input.defaultValue = input.value;
  input.addEventListener("input", updateCalculator);
  return { heading, input, output };
});

const [earliest, latest, payment] = slides;
const presaleRange = element("div", "slider-field");
presaleRange.setAttribute("role", "group");
presaleRange.setAttribute("aria-label", "预售日期范围");
const rangeHeadings = element("div", "slider-range-headings");
rangeHeadings.append(earliest.heading, latest.heading);
const rangeTrack = element("div", "slider-range-track");
rangeTrack.append(earliest.input, latest.input);
presaleRange.append(rangeHeadings, rangeTrack);
const paymentField = element("div", "slider-field");
paymentField.append(payment.heading, payment.input);
byId("calculator-sliders").append(presaleRange, paymentField);

function updateCalculator() {
  const dates = slides.map(({ input, output }) => {
    const day = Number(input.value) * DAY;
    output.value = formatUtc(day).slice(0, 10);
    input.setAttribute("aria-valuetext", output.value);
    return day;
  });
  const first = earliest.input.valueAsNumber;
  const last = latest.input.valueAsNumber;
  const position = (day) => `${(day - firstSliderDay) / (lastSliderDay - firstSliderDay) * 100}%`;
  rangeTrack.style.setProperty("--range-start", position(first));
  rangeTrack.style.setProperty("--range-end", position(Math.max(first, last)));

  const result = calculateFulfillment(...dates, DEMO_FULFILLMENT);
  byId("calculator-error").textContent = result.error ?? result.warning;
  byId("calculator-dates").hidden = Boolean(result.error);
  if (!result.error) {
    byId("ship-date").textContent = formatUtc(result.ship).slice(0, 10) + " UTC";
    byId("online-date").textContent = formatUtc(result.online).slice(0, 10) + " UTC";
  }
}

byId("calculator-note").textContent =
  `演示参数：${DEMO_FULFILLMENT.shipDays} 天发货、${DEMO_FULFILLMENT.onlineDays} 天上网。`;
byId("presale-window").textContent =
  `允许预售时段：${formatUtc(PRESALE_MIN)} 至 ${formatUtc(PRESALE_MAX)} UTC`;

export function setupSettings(productsById, afterSave) {
  let kind;
  let single;
  let selected;
  let opener;
  let importRevision = 0;
  let importResult;
  let importing = false;

  const isPresale = () => kind === "presale";
  const operation = () => fields.operation.value;
  const scope = () => single ? "single" : fields.scope.value;
  const firstLabel = () => isPresale() ? "预售起始时间" : "自动下架时间";
  const lastLabel = () => isPresale() ? "预售结束时间" : "恢复上架时间";

  function scopedProducts() {
    switch (scope()) {
      case "single": return [single];
      case "selected": return selected;
      case "shop": return [...productsById.values()];
      default: return [];
    }
  }

  function updateScope() {
    const isImport = scope() === "import";
    const closing = operation() === "close";
    byId("manual-times").hidden = isImport || closing;
    byId("import-fields").hidden = !isImport;
    byId("presale-window").hidden = !isPresale() || closing;
    byId("schedule-notice").hidden = isPresale() || closing;
    const reviewButton = byId("review-settings");
    reviewButton.disabled = isImport && (!importResult || importResult.issues.length > 0 || importing);
    reviewButton.textContent = closing ? "核对关闭" : "核对设置";
    const products = isImport
      ? (importResult?.entries ?? []).filter(({ problems }) => !problems.length).map(({ id }) => productsById.get(id))
      : scopedProducts();
    const count = closing ? products.filter((product) => product[kind]).length : products.length;
    const label = single ? single.id : scopeLabels[scope()];
    byId("settings-count").textContent = `操作范围：${label} · ${count} 件商品`;
  }

  function clearImport() {
    importRevision += 1;
    importResult = undefined;
    importing = false;
    fileInput.value = "";
    byId("import-fields").removeAttribute("aria-busy");
    byId("import-status").textContent = "";
    byId("import-preview").hidden = true;
    byId("import-errors").hidden = true;
    byId("import-errors").replaceChildren();
  }

  function renderImport(result, name) {
    importResult = result;
    byId("import-status").textContent =
      `${name} · 共 ${result.entries.length} 条 · 校验通过 ${result.validCount} 条 · 问题 ${result.issues.length} 行`;
    const headers = [["主图", "preview-photo"], ["商品 ID"]];
    if (operation() === "set") headers.push([`${firstLabel()}（UTC）`], [`${lastLabel()}（UTC）`]);
    byId("import-head").replaceChildren(tableHeader(headers));
    const preview = result.entries.slice(0, 5).map((entry) => {
      const product = productsById.get(entry.id);
      const cells = [[product ? thumbnail(product) : "—"], [entry.id || "—"]];
      if (operation() === "set") cells.push([formatUtc(entry.first), "time-cell"], [formatUtc(entry.last), "time-cell"]);
      return tableRow(cells);
    });
    byId("import-rows").replaceChildren(...preview);
    byId("import-preview").hidden = false;
    const issues = document.createDocumentFragment();
    for (const entry of result.issues) {
      issues.append(element("li", "", `第 ${entry.row} 行${entry.id ? `（${entry.id}）` : ""}：${entry.problems.join("、")}`));
    }
    byId("import-errors").replaceChildren(issues);
    byId("import-errors").hidden = !result.issues.length;
    if (result.issues.length) error.textContent = "请修正问题行并重新上传，整批校验通过后可确认。";
  }

  fileInput.addEventListener("click", () => { fileInput.value = ""; });
  fileInput.addEventListener("change", async () => {
    const revision = ++importRevision;
    const file = fileInput.files[0];
    importResult = undefined;
    importing = Boolean(file);
    if (importing) byId("import-fields").setAttribute("aria-busy", "true");
    else byId("import-fields").removeAttribute("aria-busy");
    byId("import-preview").hidden = true;
    byId("import-errors").hidden = true;
    byId("import-status").textContent = file ? "正在读取表格…" : "";
    error.textContent = "";
    updateScope();
    if (!file) return;

    try {
      const result = await readImport(file, kind, operation(), productsById);
      if (revision === importRevision && editor.open) {
        renderImport(result, file.name);
      }
    } catch (problem) {
      if (revision === importRevision && editor.open) {
        byId("import-status").textContent = "";
        error.textContent = problem.message;
      }
    } finally {
      if (revision === importRevision && editor.open) {
        importing = false;
        byId("import-fields").removeAttribute("aria-busy");
        updateScope();
      }
    }
  });

  byId("download-template").addEventListener("click", () => downloadTemplate(kind, operation()));
  byId("simulate-import").addEventListener("click", () => {
    clearImport();
    error.textContent = "";
    try {
      renderImport(simulateImport(kind, operation(), productsById), "模拟导入");
    } catch (problem) {
      error.textContent = problem.message;
    }
    updateScope();
  });
  byId("cancel-edit").addEventListener("click", () => editor.close());
  form.addEventListener("change", (event) => {
    if (event.target.name === "scope" || event.target.name === "operation") {
      clearImport();
      error.textContent = "";
      updateScope();
    }
  });
  byId("manual-times").addEventListener("input", () => { error.textContent = ""; });

  function saveChanges(changes, closing) {
    for (const { product, plan } of changes) product[kind] = closing ? null : plan;
    if (editor.open) editor.close();
    afterSave(opener, `已${closing ? "关闭" : "保存"} ${changes.length} 件商品的${planNames[kind]}。`);
  }

  function review(changes, closing) {
    const name = planNames[kind];
    const label = single ? `单件商品 ${single.id}` : scopeLabels[scope()];
    const count = changes.length;
    const existing = changes.filter(({ product }) => product[kind]).length;
    confirmChange({
      title: closing ? `关闭${name}` : `确认${settingNames[kind]}设置`,
      message: `${label}，将${closing ? "关闭" : "设置"} ${count} 件商品的${name}。`,
      warning: closing
        ? "已发生的上下架状态变化和订单履约记录将保留。"
        : `范围内有 ${existing} 件商品的已有${name}将被覆盖。`,
      action: () => saveChanges(changes, closing),
      danger: closing,
      label: closing ? "确认关闭" : "确认设置"
    });
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    error.textContent = "";
    const closing = operation() === "close";
    let changes;
    if (scope() === "import") {
      if (importing || !importResult || importResult.issues.length) return;
      changes = importResult.entries.map(({ id, first, last }) => ({ product: productsById.get(id), plan: { first, last } }));
    } else if (closing) {
      changes = scopedProducts().map((product) => ({ product }));
    } else {
      const first = parseUtc(firstTime.value);
      const last = parseUtc(lastTime.value);
      const problem = validateTimes(kind, first, last);
      const invalidFirst = firstTime.validity.badInput || (firstTime.value && first === null);
      if (problem || invalidFirst) {
        error.textContent = problem || "请输入有效的自动下架时间，或清空该字段。";
        return;
      }
      changes = scopedProducts().map((product) => ({ product, plan: { first, last } }));
    }
    if (closing) changes = changes.filter(({ product }) => product[kind]);
    if (!changes.length) {
      error.textContent = closing ? `当前范围内没有可关闭的${planNames[kind]}。` : "请勾选商品，或选择其他设置范围。";
      return;
    }
    review(changes, closing);
  });

  return {
    open(nextKind, product, ids, trigger) {
      kind = nextKind;
      single = product;
      selected = Array.from(ids, (id) => productsById.get(id));
      opener = trigger;
      form.reset();
      clearImport();
      error.textContent = "";
      byId("edit-heading").textContent = `${settingNames[kind]}设置`;
      byId("presale-action").hidden = Boolean(single);
      byId("operation-set-label").textContent = `设置或修改${settingNames[kind]}`;
      byId("operation-close-label").textContent = `关闭${settingNames[kind]}`;
      byId("settings-scope").hidden = Boolean(single);
      byId("calculator").hidden = !isPresale();
      byId("settings-layout").classList.toggle("with-calculator", isPresale());
      editor.classList.toggle("wide-settings", isPresale());
      byId("settings-first-label").textContent =
        `${firstLabel()}（UTC）${isPresale() ? "" : " (选填)"}`;
      byId("settings-last-label").textContent = `${lastLabel()}（UTC）`;
      firstTime.required = isPresale();
      byId("settings-first-required").hidden = !firstTime.required;
      firstTime.value = inputValue(single?.[kind]?.first);
      lastTime.value = inputValue(single?.[kind]?.last);
      updateScope();
      updateCalculator();
      editor.showModal();
    },
    close(nextKind, product, trigger) {
      kind = nextKind;
      single = product;
      opener = trigger;
      review([{ product }], true);
    }
  };
}
