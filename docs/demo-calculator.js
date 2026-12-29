import { byId, element } from "./demo-dom.js";
import { calculateFulfillment, DAY, dayStart, formatUtc, PRESALE_MAX, PRESALE_MIN } from "./demo-model.js?v=20261229-2";
import { DEMO_FULFILLMENT } from "./fulfillment-config.js?v=20261229-2";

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
  enableLabelDrag(heading, input);
  return { heading, input, output };
});

const [earliest, latest, payment] = slides;
const timeline = byId("calculator-sliders");
const rangeTrack = element("div", "slider-range-track");
const axis = element("div", "slider-axis");
axis.setAttribute("aria-hidden", "true");
const daySpan = lastSliderDay - firstSliderDay;
const fraction = (day) => (day - firstSliderDay) / daySpan;
const position = (day) => `${fraction(day) * 100}%`;
// The axis marks UTC midnights, so noon falls halfway between dates.
const { exemptFrom, resumeAt } = DEMO_FULFILLMENT;
const band = element("span", "slider-exempt");
band.style.setProperty("--exempt-start", position(exemptFrom / DAY));
band.style.setProperty("--exempt-end", position(resumeAt / DAY));
band.title = `免考核期：${formatUtc(exemptFrom).slice(0, 16)} 至 ${formatUtc(resumeAt).slice(0, 16)} UTC`;
payment.input.setAttribute("aria-description", band.title);
byId("calculator-exemption").textContent = band.title;
axis.append(band);
const labels = element("div", "slider-point-labels");
labels.append(...slides.map(({ heading }) => heading));
rangeTrack.append(axis, earliest.input, latest.input, payment.input, labels);
const axisDates = element("div", "slider-axis-dates");
// Older cached HTML may lack the static warning used by legacy scripts.
const warning = byId("calculator-error") ?? element("span", "feedback feedback-error");
warning.id = "calculator-error";
warning.setAttribute("role", "status");
axisDates.append(element("span", "", formatUtc(PRESALE_MIN).slice(5, 10)),
  warning,
  element("span", "", formatUtc(PRESALE_MAX).slice(5, 10)));
timeline.append(rangeTrack, axisDates);

// Drag by the pointer's displacement so a label clamped at either edge never jumps.
function enableLabelDrag(heading, input) {
  heading.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    input.focus({ preventScroll: true });
    heading.setPointerCapture(event.pointerId);
    const startDay = input.valueAsNumber;
    const dayWidth = axis.getBoundingClientRect().width / daySpan;
    function move(pointer) {
      if (pointer.pointerId !== event.pointerId) return;
      const previous = input.valueAsNumber;
      input.valueAsNumber = startDay + Math.round((pointer.clientX - event.clientX) / dayWidth);
      if (previous !== input.valueAsNumber) input.dispatchEvent(new Event("input", { bubbles: true }));
    }
    heading.addEventListener("pointermove", move);
    heading.addEventListener("lostpointercapture", () => {
      heading.removeEventListener("pointermove", move);
    }, { once: true });
  });
}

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
  rangeTrack.style.setProperty("--midpoint", fraction((first + last) / 2));
  rangeTrack.classList.toggle("adjacent-dates", last - first === 1);
  rangeTrack.style.setProperty("--payment-date", position(payment.input.valueAsNumber));

  const result = calculateFulfillment(...dates, DEMO_FULFILLMENT);
  warning.textContent = result.error ?? result.warning;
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
