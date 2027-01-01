const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];
const RADIUS = 12;
const DRAG_THRESHOLD = 5;
const mobileQuery = window.matchMedia('(max-width: 768px)');

let jpHolidays = new Set();

function isVerticalMode() {
  return mobileQuery.matches;
}

function getAxisProps() {
  return isVerticalMode()
    ? { scrollProp: 'scrollTop', coordProp: 'clientY', dirKey: 'top' }
    : { scrollProp: 'scrollLeft', coordProp: 'clientX', dirKey: 'left' };
}

function formatDateKey(year, month, day) {
  const m = String(month + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

function getTodayKey() {
  const now = new Date();
  return formatDateKey(now.getFullYear(), now.getMonth(), now.getDate());
}

function normalizeCsvDate(raw) {
  const parts = raw.trim().split(/[/-]/);
  if (parts.length !== 3) return null;
  const [y, m, d] = parts;
  return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
}

async function loadHolidaysCsv() {
  try {
    const res = await fetch('./syukujitsu.csv', { cache: 'no-cache' });
    if (!res.ok) return;

    const buffer = await res.arrayBuffer();
    const text = new TextDecoder('shift-jis').decode(buffer);
    const lines = text.split(/\r?\n/);

    const nextSet = new Set();
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      const [dateCol] = line.split(',');
      const key = normalizeCsvDate(dateCol);
      if (key) nextSet.add(key);
    }

    jpHolidays = nextSet;
  } catch (e) {
    // 取得失敗時はそのまま表示
  }
}

function buildMonthGrid(year, month) {
  const firstDay = new Date(year, month, 1).getDay();
  const lastDate = new Date(year, month + 1, 0).getDate();
  const prevLastDate = new Date(year, month, 0).getDate();
  const cells = [];

  for (let i = firstDay - 1; i >= 0; i--) {
    const prevDate = new Date(year, month - 1, prevLastDate - i);
    cells.push({
      year: prevDate.getFullYear(),
      month: prevDate.getMonth(),
      day: prevDate.getDate(),
      isCurrentMonth: false,
    });
  }

  for (let day = 1; day <= lastDate; day++) {
    cells.push({ year, month, day, isCurrentMonth: true });
  }

  let nextDay = 1;
  while (cells.length < 42) {
    const nextDate = new Date(year, month + 1, nextDay);
    cells.push({
      year: nextDate.getFullYear(),
      month: nextDate.getMonth(),
      day: nextDate.getDate(),
      isCurrentMonth: false,
    });
    nextDay++;
  }

  return cells;
}

function renderMonthCard(year, month) {
  const card = document.createElement('div');
  card.className = 'month-card';

  const title = document.createElement('div');
  title.className = 'month-title';
  title.textContent = `${year}年${month + 1}月`;
  card.appendChild(title);

  const weekdaysEl = document.createElement('div');
  weekdaysEl.className = 'weekdays';
  WEEKDAYS.forEach((label) => {
    const el = document.createElement('div');
    el.textContent = label;
    weekdaysEl.appendChild(el);
  });
  card.appendChild(weekdaysEl);

  const gridEl = document.createElement('div');
  gridEl.className = 'days-grid';
  const cells = buildMonthGrid(year, month);

  cells.forEach((cellData, index) => {
    const cell = document.createElement('div');
    cell.className = 'day-cell';
    cell.textContent = cellData.day;

    const dayOfWeek = index % 7;
    if (dayOfWeek === 0) cell.classList.add('is-sunday');
    if (dayOfWeek === 6) cell.classList.add('is-saturday');

    const dateKey = formatDateKey(cellData.year, cellData.month, cellData.day);
    cell.dataset.date = dateKey;

    if (jpHolidays.has(dateKey)) cell.classList.add('is-holiday');
    if (!cellData.isCurrentMonth) cell.classList.add('is-other-month');
    if (dateKey === todayKey && cellData.isCurrentMonth) {
      cell.classList.add('is-today');
    }

    gridEl.appendChild(cell);
  });

  card.appendChild(gridEl);
  return card;
}

function renderMonthRange(baseYear, baseMonth, radius = RADIUS) {
  viewport.innerHTML = '';
  for (let offset = -radius; offset <= radius; offset++) {
    const target = new Date(baseYear, baseMonth + offset, 1);
    viewport.appendChild(renderMonthCard(target.getFullYear(), target.getMonth()));
  }
}

function getStepSize() {
  const firstCard = viewport.querySelector('.month-card');
  if (!firstCard) return 0;

  const gap = parseFloat(getComputedStyle(viewport).gap) || 0;
  const rect = firstCard.getBoundingClientRect();
  return (isVerticalMode() ? rect.height : rect.width) + gap;
}

function getCenterTodayScrollOffset() {
  return getStepSize() * (RADIUS - 1);
}

function applyInitialScroll() {
  const { scrollProp } = getAxisProps();
  viewport[scrollProp] = getCenterTodayScrollOffset();
}

function scrollToAxis(targetOffset, behavior = 'smooth') {
  const { dirKey } = getAxisProps();
  viewport.scrollTo({ [dirKey]: targetOffset, behavior });
}

function scrollByAxis(delta, behavior = 'smooth') {
  const { dirKey } = getAxisProps();
  viewport.scrollBy({ [dirKey]: delta, behavior });
}

const todayKey = getTodayKey();
const now = new Date();
const viewport = document.querySelector('.calendar-viewport');
const prevBtn = document.querySelector('.prev-btn');
const nextBtn = document.querySelector('.next-btn');
const todayBtn = document.querySelector('.today-btn');

renderMonthRange(now.getFullYear(), now.getMonth(), RADIUS);
applyInitialScroll();

loadHolidaysCsv().then(() => {
  renderMonthRange(now.getFullYear(), now.getMonth(), RADIUS);
  applyInitialScroll();
});

todayBtn.addEventListener('click', () => {
  scrollToAxis(getCenterTodayScrollOffset(), 'smooth');
});

prevBtn.addEventListener('click', () => {
  scrollByAxis(-getStepSize(), 'smooth');
});

nextBtn.addEventListener('click', () => {
  scrollByAxis(getStepSize(), 'smooth');
});

let isPointerDown = false;
let isDragging = false;
let startPos = 0;
let startScroll = 0;

viewport.addEventListener('mousedown', (e) => {
  if (e.button !== 0) return;
  const { scrollProp, coordProp } = getAxisProps();
  isPointerDown = true;
  isDragging = false;
  startPos = e[coordProp];
  startScroll = viewport[scrollProp];
});

window.addEventListener('mousemove', (e) => {
  if (!isPointerDown) return;
  const { scrollProp, coordProp } = getAxisProps();
  const delta = e[coordProp] - startPos;

  if (!isDragging && Math.abs(delta) > DRAG_THRESHOLD) {
    isDragging = true;
    viewport.classList.add('is-dragging');
  }

  if (isDragging) {
    viewport[scrollProp] = startScroll - delta;
  }
});

function endDrag() {
  if (!isPointerDown) return;
  isPointerDown = false;
  viewport.classList.remove('is-dragging');

  requestAnimationFrame(() => {
    isDragging = false;
  });
}

window.addEventListener('mouseup', endDrag);
viewport.addEventListener('mouseleave', endDrag);