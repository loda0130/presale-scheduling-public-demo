export const byId = (id) => document.getElementById(id);

export function element(tag, className = "", text = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

export function thumbnail(product, showName = false) {
  const image = element("span", `thumbnail thumbnail-${product.color}`, product.icon);
  image.setAttribute("role", "img");
  image.setAttribute("aria-label", product.name);
  if (!showName) return image;
  const caption = element("span", "product-image");
  image.setAttribute("aria-hidden", "true");
  caption.append(image, element("span", "", product.name));
  return caption;
}

export function tableHeader(headers) {
  const row = document.createElement("tr");
  for (const [label, className] of headers) {
    const cell = element("th", className, typeof label === "string" ? label : "");
    cell.scope = "col";
    if (typeof label !== "string") cell.append(label);
    row.append(cell);
  }
  return row;
}

export function tableRow(cells) {
  const row = document.createElement("tr");
  for (const [value, className] of cells) {
    const cell = element("td", className);
    cell.append(value);
    row.append(cell);
  }
  return row;
}
