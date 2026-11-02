const paths = {
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  tool: 'm14 6-7 7-3 1-1 3 4 4 3-1 1-3 7-7 M14 6V2l4 4 4-1-1 5-4 1-3-5Z',
  board: 'M3 4h18v16H3z M9 4v16 M15 4v16',
  people:
    'M15 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z M17 4a4 4 0 0 1 0 8 M21 21v-2a4 4 0 0 0-3-4',
  box: 'm12 3 9 5-9 5-9-5 9-5Z M3 8v9l9 5 9-5V8 M12 13v9 M7 5.8l9 5',
  receipt: 'M5 3h14v19l-3-2-4 2-4-2-3 2V3Z M9 8h6 M9 12h6 M9 16h3',
  activity: 'M3 12h4l3-8 4 16 3-8h4',
  settings:
    'M9 3h6l1 3 3 1 2 5-2 2-1 4-4 3-3-1-4-1-3-4V9l3-2 2-4Z M15 12a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z',
  arrow: 'M5 12h14 m-5-5 5 5-5 5',
  chevron: 'm9 5 7 7-7 7',
  plus: 'M12 5v14 M5 12h14',
  search: 'M21 21l-5-5 M18 10a8 8 0 1 0-16 0 8 8 0 0 0 16 0Z',
  calendar: 'M4 5h16v16H4z M16 3v4 M8 3v4 M4 11h16',
  clock: 'M12 8v5l3 2 M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0Z',
  check: 'm5 12 4 4L19 6',
  phone: 'M7 2h10v20H7z M11 18h2',
  laptop: 'M4 3h16v13H4z M1 20h22l-3-4H4l-3 4Z',
  tablet: 'M4 2h16v20H4z M11 18h2',
  console: 'M7 6h10l5 11-4 2-4-4h-4l-4 4-4-2L7 6Z M6 11h5 M8.5 8.5v5 M16 10h.01 M18 12h.01',
  logout: 'M9 4H3v16h6 M9 12h12 m-4-4 4 4-4 4',
  refresh: 'M20 7v5h-5 M4 17v-5h5 M6 6a8 8 0 0 1 14 3 M4 15a8 8 0 0 0 14 3',
  menu: 'M3 6h18 M3 12h18 M3 18h18',
  close: 'm6 6 12 12 M6 18 18 6',
  note: 'M5 3h14v18H5z M9 8h6 M9 12h6 M9 16h4',
  link: 'm10 13 4-4 M8 15l-2 2a4 4 0 0 1-5-5l5-5a4 4 0 0 1 5 0 M16 9l2-2a4 4 0 0 1 5 5l-5 5a4 4 0 0 1-5 0',
  shield: 'm12 3 9 4v6c0 6-9 9-9 9s-9-3-9-9V7l9-4Z m-4 9 3 3 5-6',
  mail: 'M3 4h18v16H3z m0 1 9 8 9-8',
  download: 'M12 3v12 m-5-5 5 5 5-5 M4 16v5h16v-5',
  print: 'M6 9V3h12v6 M6 17H3V9h18v8h-3 M6 14h12v7H6z',
  spark: 'm12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7Z',
  alert: 'M12 3 2 21h20L12 3Z M12 9v5 M12 17h.01',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z M12 2v2 M12 20v2 M4.9 4.9l1.4 1.4 M17.7 17.7l1.4 1.4 M2 12h2 M20 12h2 M4.9 19.1l1.4-1.4 M17.7 6.3l1.4-1.4',
  moon: 'M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10Z',
  money: 'M3 5h18v14H3z M15 12a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z M6 9h.01 M18 15h.01',
};

/** Inline SVG icon. Unknown names fall back to the tool icon. */
export const icon = (name, size = 18) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name] || paths.tool}"/></svg>`;

/** Device type -> icon name. */
export const deviceIcon = (job) =>
  ({ PHONE: 'phone', LAPTOP: 'laptop', TABLET: 'tablet', CONSOLE: 'console' })[job.deviceType] ||
  'tool';
