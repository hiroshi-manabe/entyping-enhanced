// Small line icons share the same stroke so controls remain legible at text size.
const paths = {
  studio:
    '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  book: '<path d="M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1zM12 6v14"/>',
  chart: '<path d="M3 3v17h18M7 15v-3m5 3V8m5 7V5"/>',
  settings:
    '<path d="m9.8 3-.6 2.2-1.6 1-2.2-.6-2 3.4 1.6 1.6v2.3L3.4 15l2 3.4 2.3-.5 1.5.9.6 2.2h4.3l.7-2.2 1.6-.9 2.2.5 2-3.4-1.6-1.6v-2.7l1.6-1.6-2-3.4-2.2.6-1.6-1-.7-2.2z"/><circle cx="12" cy="12" r="3.2"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  time: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  calendar:
    '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v5m10-5v5M3 10h18"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  external: '<path d="M6 18 18 6M7 6h11v11"/>',
  target:
    '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  keyboard:
    '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M5.5 9h.5m3 0h.5m3 0h.5m3 0h.5m-11 3h.5m3 0h.5m3 0h.5m3 0h.5M8 15h8"/>',
  gauge:
    '<path d="M3 17a9 9 0 1 1 18 0H3zM12 14l4-5M5 13h1m2-5 1 1m3-3v1m6 6h1"/><circle cx="12" cy="15" r="1"/>',
  edit: '<path d="M12 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7M10 15l1-4 8-8 3 3-8 8z"/>',
  flame:
    '<path d="M12 2c1 5-3 6-3 9-1-.4-2-1.6-2-3-3 4-4 7-2 10 3 5 11 5 14-1 2-4 0-7-2-10 0 3-1 4-2 5 1-4 0-7-3-10z"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  type: '<path d="M3 7V4h18v3m-9-3v16m-4 0h8"/>',
  headset:
    '<path d="M3 14v-2a9 9 0 0 1 18 0v2"/><rect x="3" y="12" width="4" height="8" rx="2"/><rect x="17" y="12" width="4" height="8" rx="2"/>',
};
export function icon(name) {
  return (
    '<svg aria-hidden="true" focusable="false" class="studio-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' +
    (paths[name] || "") +
    "</svg>"
  );
}
