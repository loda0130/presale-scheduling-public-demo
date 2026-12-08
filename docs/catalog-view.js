import { element, thumbnail } from "./demo-dom.js";
import { formatUtc, presaleLabels, presaleStatus } from "./demo-model.js";

export const catalogHeaders = [
  ["商品ID", "catalog-id-column"],
  ["图片", "catalog-image-column"],
  ["商品名称", "catalog-name-column"],
  ["类目", "catalog-category-column"],
  ["状态", "catalog-short-column"],
  ["预售", "catalog-plan-column"],
  ["定时上下架", "catalog-plan-column"],
  ["是否锁定", "catalog-short-column"],
  ["销售价格(€)", "catalog-price-column"],
  ["当前活动价(€)", "catalog-promotion-column"],
  ["国家运费", "catalog-short-column"],
  ["建议降价", "catalog-short-column"],
  ["销售类型", "catalog-sales-column"],
  ["支持备货", "catalog-short-column"],
  ["创建时间", "catalog-created-column"],
  ["销售类型", "catalog-sales-column"],
  ["操作", "action-cell catalog-actions-column"]
];

const catalogPrice = new Intl.NumberFormat("en-IE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function referenceButton(label, style = "text") {
  const control = element("button", `button button-${style}`, label);
  control.type = "button";
  control.disabled = true;
  return control;
}

export function catalogBulkActions() {
  const primaryLabels = [
    "批量上架", "批量下架", "批量删除", "批量去审核", "批量编辑商品属性",
    "批量修改可售区域", "批量绑定制造商", "批量申请优质商品视频审核"
  ];
  return [...primaryLabels.map((label) => referenceButton(label, "primary")), referenceButton("更多操作 ﹀")];
}

function cellStack(...items) {
  const stack = element("div", "catalog-cell-stack");
  stack.append(...items);
  return stack;
}

function planButton(product, setting, action, label) {
  const button = element("button", "button button-text", label);
  button.type = "button";
  button.dataset.action = action;
  button.dataset.setting = setting;
  const name = setting === "presale" ? "预售" : "定时上下架";
  button.setAttribute("aria-label", `${label}${name} ${product.id}`);
  return button;
}

function catalogPlanCell(product, setting) {
  const isPresale = setting === "presale";
  const plan = product[setting];
  const status = isPresale ? presaleStatus(product) : plan ? "automatic" : "inactive";
  const name = isPresale ? presaleLabels[status] : plan ? "已设置" : "未设置";
  const badge = element("span", `badge badge-${status}`, name);
  const dates = element("div", "catalog-plan-dates");
  if (plan) {
    dates.append(
      element("div", "", `${isPresale ? "起" : "下架"}：${formatUtc(plan.first)}`),
      element("div", "", `${isPresale ? "止" : "上架"}：${formatUtc(plan.last)}`)
    );
  } else {
    dates.append("—");
  }
  const actions = element("div", "actions");
  actions.append(planButton(product, setting, "edit", "修改"));
  if (isPresale) {
    const close = planButton(product, setting, "close", "关闭");
    close.disabled = !plan;
    actions.append(close);
  }
  const cell = element("div", "catalog-plan");
  cell.append(badge, dates, actions);
  return [cell, isPresale ? "catalog-presale-cell" : "catalog-schedule-cell"];
}

export function catalogCells(product) {
  const isOnShelf = product.currentStatus === "on";
  const salePrice = catalogPrice.format(product.price);
  const details = cellStack(referenceButton("查看"));
  if (!isOnShelf) details.append(referenceButton("删除"));
  details.classList.add("catalog-inline-actions");

  return [
    [thumbnail(product)],
    [cellStack(product.name, referenceButton("预览")), "catalog-wrap"],
    [product.category, "catalog-wrap"],
    [element("span", `badge badge-${isOnShelf ? "active" : "inactive"}`, isOnShelf ? "已上架" : "已下架")],
    catalogPlanCell(product, "presale"),
    catalogPlanCell(product, "schedule"),
    [product.locked ? "是" : "否"],
    [cellStack(`${salePrice} ~ ${salePrice}`, referenceButton("调整价格重量库存"), referenceButton("调整历史查看"))],
    [product.promotionPrice == null ? "—" : catalogPrice.format(product.promotionPrice)],
    [cellStack(product.countryShipping ? "有" : "无", ...(product.countryShipping ? [referenceButton("查看")] : []))],
    [product.suggestedReduction == null ? "无" : catalogPrice.format(product.suggestedReduction)],
    [product.salesType],
    [product.supportsStock ? "支持" : "不支持"],
    [formatUtc(product.createdAt), "catalog-wrap"],
    [product.salesType],
    [cellStack(
      referenceButton("编辑商详"), referenceButton("调整历史查看"), referenceButton(isOnShelf ? "下架" : "上架"),
      details, referenceButton("编辑商品属性"), referenceButton("复制")
    ), "action-cell catalog-actions-column"]
  ];
}
