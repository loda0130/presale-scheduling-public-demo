import { orders, products } from "./demo-data.js";
import { catalogBulkActions, catalogCells, catalogHeaders } from "./catalog-view.js";
import { byId, element, tableHeader, tableRow, thumbnail } from "./demo-dom.js";
import { DAY, DEMO_NOW, dayStart, formatUtc, matchesProduct } from "./demo-model.js";
import { confirmChange, settingNames, setupSettings } from "./demo-settings.js";

const pageSize = 6;
const views = {
  products: { section: "products", title: "商品列表" },
  presale: { section: "timing", title: "预售时间管理" },
  schedule: { section: "timing", title: "商品定时上下架管理" },
  shipping: { section: "orders", title: "待发货订单" },
  orders: { section: "orders", title: "订单列表" }
};
const sections = { products: "商品管理", timing: "预售和定时上下架", orders: "订单管理" };
const rangeLabels = {
  presaleFirst: "预售起始时间",
  presaleLast: "预售结束时间",
  off: "自动下架时间",
  on: "自动上架时间"
};
const statusLabels = { on: "已上架", off: "已下架" };
const productsById = new Map(products.map((product) => [product.id, product]));
const selectedIds = new Set();
const filters = byId("filters");
const rows = byId("record-rows");
const listActions = byId("list-actions");
const previous = byId("previous-page");
const next = byId("next-page");
const feedback = byId("feedback");
const settings = setupSettings(productsById, refreshAfterChange);
const price = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" });
const selectPage = document.createElement("input");
selectPage.type = "checkbox";
selectPage.setAttribute("aria-label", "全选本页商品");
selectPage.title = "全选本页商品";

let view;
let page = 1;
let applied = {};

byId("demo-clock").textContent = `演示时点 ${formatUtc(DEMO_NOW)} UTC`;

function isOrderView() {
  return views[view].section === "orders";
}

function fieldLabel(text, input) {
  const label = element("label", "field", text);
  label.append(input);
  return label;
}

function dateInput(name, label) {
  const input = document.createElement("input");
  input.type = "date";
  input.name = name;
  if (label) input.setAttribute("aria-label", label);
  return input;
}

function selectField(name, label, options, placeholder = "全部") {
  const input = document.createElement("select");
  input.name = name;
  input.add(new Option(placeholder, ""));
  for (const [value, text] of options) input.add(new Option(text, value));
  return fieldLabel(label, input);
}

function dateRange(name) {
  const title = rangeLabels[name];
  const field = element("fieldset", "date-range");
  const inputs = element("div", "date-range-inputs");
  inputs.append(
    fieldLabel("", dateInput(`${name}From`, `${title}开始日期`)),
    element("span", "muted", "至"),
    fieldLabel("", dateInput(`${name}To`, `${title}结束日期`))
  );
  field.append(element("legend", "", title), inputs);
  return field;
}

function catalogFilters() {
  const ids = document.createElement("textarea");
  ids.name = "productIds";
  ids.rows = 2;
  ids.placeholder = "多个商品ID换行分隔";
  const categories = [...new Set(products.map(({ category }) => category))];
  const more = element("details", "more-filters catalog-more");
  const moreFields = element("div", "catalog-more-fields");
  const reset = element("button", "button button-secondary", "重置");
  reset.type = "reset";
  moreFields.append(reset);
  more.append(element("summary", "", "更多条件"), moreFields);
  return [
    fieldLabel("商品ID", ids),
    selectField("productStatus", "选择状态", [["on", "上架"], ["off", "下架"]], "选择状态"),
    selectField("category", "类目", categories.map((category) => [category, category]), "选择类目"),
    selectField("presaleStatus", "预售状态", [["participating", "参加"], ["not-participating", "未参加"]]),
    selectField("scheduleStatus", "定时上下架", [["configured", "已设置"], ["unconfigured", "未设置"]]),
    more
  ];
}

function renderFilters() {
  const grid = byId("filter-fields");
  grid.replaceChildren();
  const isCatalog = view === "products";
  byId("records").classList.toggle("catalog-panel", isCatalog);
  for (const id of ["catalog-entry-actions", "catalog-exports", "catalog-reminder"]) byId(id).hidden = !isCatalog;
  byId("filter-submit").textContent = isCatalog ? "搜索" : "查询";
  byId("filter-reset").hidden = isCatalog;
  filters.hidden = view === "orders";
  filters.setAttribute("aria-label", view === "shipping" ? "订单筛选" : "商品筛选");
  if (filters.hidden) return;
  const row = (...items) => {
    const line = element("div", "filter-line");
    line.append(...items);
    grid.append(line);
  };
  if (view === "shipping") {
    row(selectField("presaleOrder", "预售订单", [["yes", "是"], ["no", "否"]]));
  } else if (isCatalog) {
    row(...catalogFilters());
    grid.firstElementChild.classList.add("catalog-search");
  } else {
    const utc = element("p", "muted filter-hint", "所有时间均为 UTC");
    if (view === "presale") {
      row(fieldLabel("预售日期", dateInput("presaleDate")), utc);
    } else {
      row(
        fieldLabel("查询日期", dateInput("statusDate")),
        selectField("dayStatus", "所选日期状态", [["on", "在架"], ["off", "下架"]]),
        utc
      );
      row(dateRange("off"), dateRange("on"));
    }
    row(dateRange("presaleFirst"), dateRange("presaleLast"));
  }
}

function button(label, style, action) {
  const control = element("button", `button button-${style}`, label);
  control.type = "button";
  control.dataset.action = action;
  return control;
}

function renderListActions() {
  listActions.replaceChildren();
  if (isOrderView()) return;
  const kinds = view === "products" ? ["presale", "schedule"] : [view];
  for (const kind of kinds) {
    const label = view === "products" ? `${settingNames[kind]}设置` : `批量设置${settingNames[kind]}`;
    const control = button(label, kind === kinds[0] ? "primary" : "secondary", kind);
    control.addEventListener("click", () => settings.open(kind, null, selectedIds, control));
    listActions.append(control);
  }
  if (view === "products") listActions.append(...catalogBulkActions());
}

function badge(text, style) {
  return element("span", `badge badge-${style}`, text);
}

function productHeaders() {
  const columns = [[selectPage, "selection-cell"]];
  if (view === "products") return [...columns, ...catalogHeaders];
  columns.push(["商品 ID", "id-column"], ["主图", "photo-column"], ["售价", "numeric price-column"]);
  if (view === "presale") columns.push(["预售时间段（UTC）", "period-column"]);
  if (view === "schedule") columns.push(["自动下架时间（UTC）", "plan-column"], ["自动上架时间（UTC）", "plan-column"]);
  columns.push(["当前上下架状态", "status-column"]);
  columns.push(["操作", "action-cell"]);
  return columns;
}

function productRow(product) {
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.dataset.selectRecord = "";
  checkbox.checked = selectedIds.has(product.id);
  checkbox.setAttribute("aria-label", `选择 ${product.id} ${product.name}`);
  const cells = view === "products" ? catalogCells(product) : timingCells(product);
  const row = tableRow([[checkbox, "selection-cell"], [product.id, "record-identifier"], ...cells]);
  row.dataset.recordId = product.id;
  return row;
}

function timingCells(product) {
  const columns = [[thumbnail(product, true)], [price.format(product.price), "numeric"]];
  if (view === "presale") {
    columns.push([`${formatUtc(product.presale.first)} 至 ${formatUtc(product.presale.last)}`, "time-cell"]);
  }
  if (view === "schedule") {
    columns.push([formatUtc(product.schedule.first), product.schedule.first === null ? "muted" : "time-cell"]);
    columns.push([formatUtc(product.schedule.last), "time-cell"]);
  }
  const onShelf = product.currentStatus === "on";
  columns.push([badge(statusLabels[product.currentStatus], onShelf ? "active" : "inactive")]);
  const actions = element("div", "actions");
  const edit = button("修改", "edit", "edit");
  const close = button(view === "presale" ? "关闭预售" : "关闭计划", "delete", "close");
  for (const control of [edit, close]) control.setAttribute("aria-label", `${control.textContent} ${product.id}`);
  actions.append(edit, close);
  columns.push([actions, "action-cell"]);
  return columns;
}

function orderHeaders() {
  if (view === "shipping") {
    return [["发货倒计时", "countdown-column"], ["国家", "country-column"], ["子订单号", "id-column"],
      ["SKU 图", "sku-column"], ["商品 ID"], ["操作", "action-cell"]];
  }
  return [["子订单号", "id-column"], ["国家", "country-column"], ["SKU 图", "sku-column"], ["商品 ID"], ["订单状态", "status-column"]];
}

function orderFlag(order, text) {
  const content = element("div", "order-label");
  if (order.presale) content.append(badge("预售订单", "presale-order"));
  content.append(element("span", "", text));
  return content;
}

function countdown(deadline) {
  const remaining = deadline - DEMO_NOW;
  const days = Math.floor(remaining / DAY);
  const hours = Math.floor((remaining % DAY) / 3_600_000);
  const minutes = Math.floor((remaining % 3_600_000) / 60_000);
  return `${days}天${hours}小时${minutes}分`;
}

function orderRow(order) {
  const shipping = view === "shipping";
  const common = [[thumbnail(productsById.get(order.productId))], [order.productId, "record-identifier"]];
  const cells = shipping
    ? [[orderFlag(order, countdown(order.deadline))], [order.country], [order.id, "record-identifier"], ...common,
      [button("标记发货", "text", "ship"), "action-cell"]]
    : [[orderFlag(order, order.id)], [order.country], ...common, [badge(order.shipped ? "已发货" : "待发货", order.shipped ? "active" : "pending")]];
  const row = tableRow(cells);
  row.dataset.recordId = order.id;
  row.querySelector("button")?.setAttribute("aria-label", `标记发货 ${order.id}`);
  return row;
}

function updateSelection() {
  const checkboxes = [...rows.querySelectorAll("[data-select-record]")];
  const checked = checkboxes.filter((checkbox) => checkbox.checked).length;
  selectPage.disabled = !checkboxes.length;
  selectPage.checked = checked > 0 && checked === checkboxes.length;
  selectPage.indeterminate = checked > 0 && !selectPage.checked;
  byId("selection-count").textContent = isOrderView() ? "" : `已选 ${selectedIds.size} 件 · 全选仅选本页`;
}

function renderList() {
  const orderView = isOrderView();
  const headers = orderView ? orderHeaders() : productHeaders();
  const available = orderView
    ? orders.filter((order) => view !== "shipping" || !order.shipped)
    : products.filter((product) => matchesProduct(product, view, {}));
  const presaleOrder = view === "shipping" && applied.presaleOrder;
  const matches = orderView
    ? available.filter((order) => !presaleOrder || Boolean(order.presale) === (presaleOrder === "yes"))
    : available.filter((product) => matchesProduct(product, view, applied));
  const matchingIds = new Set(matches.map(({ id }) => id));
  for (const id of selectedIds) {
    if (!matchingIds.has(id)) selectedIds.delete(id);
  }
  const pageCount = Math.ceil(matches.length / pageSize);
  page = Math.min(page, Math.max(pageCount, 1));
  const start = (page - 1) * pageSize;
  const pageRows = matches.slice(start, start + pageSize).map(orderView ? orderRow : productRow);
  if (!pageRows.length) {
    const message = available.length ? `没有符合条件的${orderView ? "订单" : "商品"}` : "暂无记录";
    const row = tableRow([[message, "empty-state"]]);
    row.cells[0].colSpan = headers.length;
    pageRows.push(row);
  }
  byId("record-table").dataset.view = view;
  byId("record-head").replaceChildren(tableHeader(headers));
  rows.replaceChildren(...pageRows);
  byId("record-count").textContent = `共 ${matches.length} ${orderView ? "笔" : "件"}`;
  byId("page-position").textContent = `第 ${pageCount ? page : 0} / ${pageCount} 页`;
  previous.disabled = page <= 1;
  next.disabled = page >= pageCount;
  updateSelection();
}

function showView() {
  const requested = location.hash.slice(1);
  const destination = Object.hasOwn(views, requested) ? requested : "presale";
  if (destination === view) return;
  for (const dialog of document.querySelectorAll("dialog[open]")) dialog.close();
  view = destination;
  const current = views[view];
  byId("page-heading").textContent = current.title;
  byId("breadcrumb-section").textContent = sections[current.section];
  for (const link of document.querySelectorAll(".top-nav [data-section], #view-nav [data-section]")) {
    const primary = link.closest(".top-nav");
    const inSection = link.dataset.section === current.section;
    const active = primary ? inSection : link.hash === `#${view}`;
    if (!primary) link.hidden = !inSection;
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  byId("view-nav").hidden = current.section === "products";
  byId("record-table").parentElement.scrollLeft = 0;
  renderFilters();
  renderListActions();
  applyFilters({});
}

function applyFilters(values) {
  applied = values;
  page = 1;
  selectedIds.clear();
  byId("filter-error").textContent = "";
  feedback.textContent = "";
  renderList();
}

filters.addEventListener("submit", (event) => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(filters));
  byId("filter-error").textContent = "";
  for (const [name, value] of Object.entries(values)) {
    const input = filters.elements[name];
    if (input.type === "date" && (input.validity.badInput || (value && dayStart(value) === null))) {
      byId("filter-error").textContent = "请输入有效的 UTC 日期。";
      input.focus();
      return;
    }
  }
  for (const [name, label] of Object.entries(rangeLabels)) {
    const from = values[`${name}From`];
    const to = values[`${name}To`];
    if (from && to && from > to) {
      byId("filter-error").textContent = `${label}的结束日期须等于或晚于开始日期。`;
      filters.elements[`${name}To`].focus();
      return;
    }
  }
  if (values.dayStatus && !values.statusDate) {
    byId("filter-error").textContent = "请选择要查询状态的日期。";
    filters.elements.statusDate.focus();
    return;
  }
  if (view === "products") {
    const ids = values.productIds.trim().split(/\s+/).filter(Boolean);
    values.productIds = ids.length ? new Set(ids) : undefined;
  }
  applyFilters(values);
});

filters.addEventListener("reset", () => applyFilters({}));

for (const [control, delta, other] of [[previous, -1, next], [next, 1, previous]]) {
  control.addEventListener("click", () => {
    page += delta;
    renderList();
    if (control.disabled) other.focus();
  });
}

function selectProduct(checkbox, checked) {
  const id = checkbox.closest("tr").dataset.recordId;
  checkbox.checked = checked;
  if (checked) selectedIds.add(id);
  else selectedIds.delete(id);
}

selectPage.addEventListener("change", () => {
  for (const checkbox of rows.querySelectorAll("[data-select-record]")) selectProduct(checkbox, selectPage.checked);
  updateSelection();
});

rows.addEventListener("change", (event) => {
  if (!event.target.matches("[data-select-record]")) return;
  selectProduct(event.target, event.target.checked);
  updateSelection();
});

function refreshAfterChange(trigger, message) {
  const id = trigger.closest("tr")?.dataset.recordId;
  const { action, setting } = trigger.dataset;
  const target = setting ? `[data-setting="${setting}"]` : "";
  renderList();
  const replacement = id && rows.querySelector(`[data-record-id="${id}"] [data-action="${action}"]${target}:enabled`);
  const fallback = listActions.querySelector("button") ?? document.querySelector("#view-nav [aria-current]");
  (trigger.isConnected ? trigger : replacement || fallback).focus();
  feedback.textContent = message;
}

rows.addEventListener("click", (event) => {
  const control = event.target.closest("button[data-action]");
  if (!control) return;
  const { action } = control.dataset;
  const { recordId } = control.closest("tr").dataset;
  if (action === "ship") {
    const order = orders.find(({ id }) => id === recordId);
    confirmChange({
      title: "标记发货",
      message: `确认将子订单 ${recordId} 标记为已发货？`,
      label: "确认发货",
      action: () => {
        order.shipped = true;
        refreshAfterChange(control, `子订单 ${recordId} 已标记发货。`);
      }
    });
  } else {
    const product = productsById.get(recordId);
    const setting = control.dataset.setting ?? view;
    if (action === "edit") settings.open(setting, product, selectedIds, control);
    else settings.close(setting, product, control);
  }
});

window.addEventListener("hashchange", showView);
showView();
