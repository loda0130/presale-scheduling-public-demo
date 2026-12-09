export const DAY = 86_400_000;

export function parseUtc(value) {
  const match = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})(?::(\d{2}))?(?:\s*UTC|Z)?$/i.exec(value.trim());
  if (!match) return null;
  const timestamp = `${match[1]}T${match[2]}:${match[3] ?? "00"}`;
  const time = Date.parse(timestamp + "Z");
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 19) === timestamp ? time : null;
}

export function formatUtc(time) {
  return time === null ? "—" : new Date(time).toISOString().slice(0, 19).replace("T", " ");
}

export function dayStart(date) {
  return date ? parseUtc(date + "T00:00:00") : null;
}

export const PRESALE_MIN = parseUtc("2027-01-28T00:00:00");
export const PRESALE_MAX = parseUtc("2027-02-26T23:59:59");
export const DEMO_NOW = parseUtc("2027-02-05T12:00:00");

function sameUtcDay(first, last) {
  return Math.floor(first / DAY) === Math.floor(last / DAY);
}

export function validateTimes(kind, first, last) {
  if (kind === "presale") {
    if (first === null || last === null) return "请输入有效的预售起始和结束时间。";
    if (first < PRESALE_MIN || first > PRESALE_MAX || last < PRESALE_MIN || last > PRESALE_MAX) {
      return "预售起止时间须在允许预售时段内。";
    }
    if (sameUtcDay(first, last)) {
      return "预售起始和结束不能在同一天（UTC）";
    }
    if (first >= last) return "预售结束时间须晚于起始时间。";
  } else {
    if (last === null) return "请输入有效的恢复上架时间。";
    if (first === null) return "";
    if (sameUtcDay(first, last)) return "自动下架和恢复上架不能在同一天（UTC）";
    if (first >= last) return "恢复上架时间须晚于自动下架时间。";
  }
  return "";
}

export const presaleLabels = {
  active: "预售中",
  pending: "预售待开始",
  inactive: "预售未开启",
  automatic: "自动开启预售"
};

export function presaleStatus(product) {
  if (product.automatic) return "automatic";
  if (!product.presale || product.presale.last < DEMO_NOW) return "inactive";
  return product.presale.first > DEMO_NOW ? "pending" : "active";
}

export function hasStatusOnDay(product, date, requestedStatus) {
  const start = dayStart(date);
  const end = start + DAY;
  const events = [...product.history];
  const plan = product.schedule;
  if (plan?.first > DEMO_NOW) events.push({ at: plan.first, status: "off" });
  if (plan?.last > DEMO_NOW) events.push({ at: plan.last, status: "on" });

  let status = product.initialStatus;
  for (const event of events) {
    if (event.at <= start) {
      status = event.status;
    } else if (event.at < end) {
      if (status === requestedStatus) return true;
      status = event.status;
    } else {
      break;
    }
  }
  return status === requestedStatus;
}

function matchesRange(time, from, to) {
  if (!from && !to) return true;
  return time != null && (!from || time >= dayStart(from)) && (!to || time < dayStart(to) + DAY);
}

export function matchesProduct(product, view, filters) {
  if (view === "products") {
    const participation = presaleStatus(product) === "inactive" ? "not-participating" : "participating";
    const scheduleStatus = product.schedule ? "configured" : "unconfigured";
    return (!filters.productIds || filters.productIds.has(product.id)) &&
      (!filters.productStatus || filters.productStatus === product.currentStatus) &&
      (!filters.category || filters.category === product.category) &&
      (!filters.presaleStatus || filters.presaleStatus === participation) &&
      (!filters.scheduleStatus || filters.scheduleStatus === scheduleStatus);
  }

  const presale = product.presale;
  if (!matchesRange(presale?.first, filters.presaleFirstFrom, filters.presaleFirstTo) ||
      !matchesRange(presale?.last, filters.presaleLastFrom, filters.presaleLastTo)) return false;

  if (view === "presale") {
    if (!presale) return false;
    if (!filters.presaleDate) return true;
    const start = dayStart(filters.presaleDate);
    return presale.first < start + DAY && presale.last >= start;
  }

  const plan = product.schedule;
  return Boolean(plan) &&
    matchesRange(plan.first, filters.offFrom, filters.offTo) &&
    matchesRange(plan.last, filters.onFrom, filters.onTo) &&
    (!filters.dayStatus || hasStatusOnDay(product, filters.statusDate, filters.dayStatus));
}

export function calculateFulfillment(first, last, paid, offsets) {
  if (first >= last) return { error: "最晚预售日期须晚于最早预售日期。" };
  const outsidePresale = paid < first || paid > last;
  const baseDate = outsidePresale ? paid : last;
  return {
    warning: outsidePresale ? "支付日期不在预售期内。" : "",
    ship: baseDate + offsets.shipDays * DAY,
    online: baseDate + offsets.onlineDays * DAY
  };
}
