import { byId, element } from "./demo-dom.js";
import { calculateFulfillment, DAY, dayStart, formatUtc, PRESALE_MAX, PRESALE_MIN } from "./demo-model.js";
import { DEMO_FULFILLMENT } from "./fulfillment-config.js";

const dialog = byId("calculator-dialog");
const form = byId("calculator-form");

const slideSettings = [
  ["calculator-first", "最早预售日期", "2027-02-01"],
  ["calculator-last", "最晚预售日期", "2027-02-12"],
  ["calculator-paid", "订单支付日期", "2027-02-05"]
];
const firstSliderDay = PRESALE_MIN / DAY;
const lastSliderDay = Math.floor(PRESALE_MAX / DAY);
const slides = slideSettings.map(([id, label, date]) => {
  const heading = element("span", "slider-heading");
  heading.dataset.slider = id;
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
  input.addEventListener("input", handleSliderInput);
  return { heading, input, output };
});

const [earliest, latest, payment] = slides;
const timeline = byId("calculator-sliders");
const rangeTrack = element("div", "slider-range-track");
const axis = element("div", "slider-axis");
axis.setAttribute("aria-hidden", "true");
const position = (day) => `${(day - firstSliderDay) / (lastSliderDay - firstSliderDay) * 100}%`;
// Each date occupies half a step on either side of its marker.
const { exemptFrom, resumeAt } = DEMO_FULFILLMENT;
const band = element("span", "slider-exempt");
band.style.setProperty("--exempt-start", position(exemptFrom / DAY - 0.5));
band.style.setProperty("--exempt-end", position(resumeAt / DAY - 0.5));
band.title = `免考核期：${formatUtc(exemptFrom).slice(5, 10)} 至 ${formatUtc(resumeAt - DAY).slice(5, 10)}，期间支付从 ${formatUtc(resumeAt).slice(5, 16)} UTC 起算`;
payment.input.setAttribute("aria-description", band.title);
axis.append(band);
const labels = element("div", "slider-point-labels");
labels.append(...slides.map(({ heading }) => heading));
rangeTrack.append(axis, earliest.input, latest.input, payment.input, labels);
const axisDates = element("div", "slider-axis-dates");
axisDates.setAttribute("aria-hidden", "true");
axisDates.append(element("span", "", formatUtc(PRESALE_MIN).slice(5, 10)),
  element("span", "", formatUtc(PRESALE_MAX).slice(5, 10)));
timeline.append(rangeTrack, axisDates);

function handleSliderInput({ currentTarget }) {
  const first = earliest.input.valueAsNumber;
  const last = latest.input.valueAsNumber;
  if (first >= last) {
    if (currentTarget === latest.input) latest.input.valueAsNumber = first + 1;
    if (currentTarget === earliest.input) earliest.input.valueAsNumber = last - 1;
  }
  updateCalculator();
}

function updateCalculator() {
  const dates = slides.map(({ input, output }) => {
    const day = Number(input.value) * DAY;
    output.value = formatUtc(day).slice(0, 10);
    input.setAttribute("aria-valuetext", output.value);
    return day;
  });
  const first = earliest.input.valueAsNumber;
  const last = latest.input.valueAsNumber;
  rangeTrack.style.setProperty("--range-start", position(first));
  rangeTrack.style.setProperty("--range-end", position(last));
  rangeTrack.style.setProperty("--payment-date", position(payment.input.valueAsNumber));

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

export function openCalculator() {
  form.reset();
  updateCalculator();
  dialog.showModal();
}
