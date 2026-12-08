import { DAY, DEMO_NOW, parseUtc } from "./demo-model.js";

const timePair = (first, last) => ({ first: first ? parseUtc(first) : null, last: parseUtc(last) });
const event = (time, status) => ({ at: parseUtc(time), status });

const catalog = [
  ["台灯", "💡", "amber", 29.90, "家居与园艺 / 照明 / 台灯"],
  ["背包", "🎒", "blue", 42.90, "箱包 / 背包"],
  ["水杯", "🥤", "mint", 12.50, "家居与园艺 / 厨房与餐饮 / 杯具"],
  ["耳机", "🎧", "lilac", 35.90, "消费电子 / 音频 / 耳机"],
  ["键盘", "⌨️", "blue", 58.00, "消费电子 / 电脑配件 / 键盘"],
  ["运动鞋", "👟", "amber", 49.90, "鞋靴 / 运动鞋"],
  ["相机", "📷", "lilac", 79.00, "消费电子 / 摄影 / 相机"],
  ["手表", "⌚", "mint", 25.90, "配饰 / 手表"],
  ["雨伞", "🌂", "blue", 19.00, "家居与园艺 / 日用百货 / 雨具"],
  ["礼盒", "🎁", "amber", 21.90, "礼品 / 礼盒"],
  ["马克杯", "☕", "mint", 11.80, "家居与园艺 / 厨房与餐饮 / 杯具"],
  ["帆布包", "👜", "lilac", 23.50, "箱包 / 手提包"]
];

const presales = [
  ["2027-02-01 09:00", "2027-02-12 18:00"],
  ["2027-02-01 09:00", "2027-02-12 18:00"],
  ["2027-01-28 00:00", "2027-02-05 00:00"],
  ["2027-02-05 23:59:59", "2027-02-14 16:00"],
  ["2027-02-10 10:00", "2027-02-26 23:59:59"],
  ["2027-02-03 22:00", "2027-02-04 03:30"],
  ["2027-02-05 07:00", "2027-02-09 16:00"],
  ["2027-02-06 10:00", "2027-02-07 08:00"],
  ["2027-02-02 10:00", "2027-02-13 19:00"],
  ["2027-02-10 10:30", "2027-02-11 17:00"]
];

const schedules = [
  ["2027-02-06 09:00", "2027-02-06 18:00"],
  [null, "2027-02-18 09:00"],
  ["2027-02-05 09:00", "2027-02-08 09:00"],
  ["2027-02-08 01:30", "2027-02-10 02:30"],
  ["2027-02-12 03:30", "2027-02-23 04:30"],
  ["2027-02-03 22:00", "2027-02-04 04:30"],
  ["2027-02-05 18:00", "2027-02-05 22:00"],
  [null, "2027-02-14 00:00"],
  ["2027-02-09 23:59:59", "2027-02-15 00:00"],
  ["2027-02-15 08:00", "2027-02-16 08:00"]
];

const history = {
  1: [event("2027-02-04 15:00", "off")],
  2: [event("2027-02-05 09:00", "off")],
  5: [event("2027-02-03 22:00", "off"), event("2027-02-04 04:30", "on")],
  7: [event("2027-02-05 00:00", "off")]
};

const catalogCreated = parseUtc("2027-01-20 09:00");

export const products = catalog.map(([name, icon, color, price, category], index) => {
  const events = history[index] ?? [];
  return {
    id: `DEMO-${String(index + 1).padStart(3, "0")}`,
    name, icon, color, price, category,
    locked: index === 4,
    promotionPrice: index === 3 ? 29.90 : null,
    countryShipping: index !== 7,
    suggestedReduction: index === 1 ? 2.00 : null,
    salesType: "普通商品",
    supportsStock: index === 3 || index === 6,
    createdAt: catalogCreated - index * DAY,
    initialStatus: "on",
    currentStatus: events.at(-1)?.status ?? "on",
    history: events,
    presale: presales[index] ? timePair(...presales[index]) : null,
    schedule: schedules[index] ? timePair(...schedules[index]) : null,
    automatic: index === 8
  };
});

const until = (days, hours, minutes) => DEMO_NOW + days * DAY + (hours * 60 + minutes) * 60_000;

export const orders = [
  { id: "DEMO-G-001", productId: "DEMO-001", country: "DE", presale: true, deadline: until(3, 23, 59) },
  { id: "DEMO-G-002", productId: "DEMO-005", country: "FR", presale: false, deadline: until(0, 18, 45) },
  { id: "DEMO-G-003", productId: "DEMO-002", country: "NL", presale: true, deadline: until(4, 6, 30) },
  { id: "DEMO-G-004", productId: "DEMO-008", country: "ES", presale: false, deadline: until(1, 5, 15) }
];
