(function () {
  const style = document.createElement('style');
  style.textContent = `
    svg[data-a11y-inspector-ui] {
      all: initial !important;
      position: fixed !important;
      inset: 0 !important;
      width: 100% !important;
      height: 100% !important;
      pointer-events: none !important;
      z-index: 2147483647 !important;
    }
    svg[data-a11y-inspector-ui] rect {
      fill: none !important;
      stroke: #14b8a6 !important;
      stroke-width: 3px !important;
      pointer-events: none !important;
    }
  `;
  document.head.appendChild(style);
})();
