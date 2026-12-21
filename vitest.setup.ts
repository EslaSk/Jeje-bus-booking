import "@testing-library/jest-dom/vitest";

// jsdom does not implement scrolling; the seat map scrolls focused seats into view.
if (typeof Element !== "undefined" && !Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = function scrollIntoView() {};
}
