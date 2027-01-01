function buildMonthGrid(year, month) {
  const firstDay = new Date(year, month, 1).getDay();
  const lastDate = new Date(year, month + 1, 0).getDate();
  const prevLastDate = new Date(year, month, 0).getDate();
  const cells = [];

  // 前月分（先頭の空きマス）
  for (let i = firstDay - 1; i >= 0; i--) {
    const prevDate = new Date(year, month - 1, prevLastDate - i);
    cells.push({
      year: prevDate.getFullYear(),
      month: prevDate.getMonth(),
      day: prevDate.getDate(),
      isCurrentMonth: false,
    });
  }

  // 当月分
  for (let day = 1; day <= lastDate; day++) {
    cells.push({
      year,
      month,
      day,
      isCurrentMonth: true,
    });
  }

  // 翌月分（42マスまで）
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

const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];
let jpHolidays = new Set();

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
    renderMonthRange(now.getFullYear(), now.getMonth(), RADIUS);
    restoreScrollPosition(); // 今のスクロール位置復元処理
  } catch (e) {
    // 取得失敗時はそのまま表示
  }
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

    if (jpHolidays.has(dateKey)) {
      cell.classList.add('is-holiday');
    }

    if (!cellData.isCurrentMonth) {
      cell.classList.add('is-other-month');
    }

    if (dateKey === todayKey && cellData.isCurrentMonth) {
      cell.classList.add('is-today');
    }

    gridEl.appendChild(cell);
  });
  card.appendChild(gridEl);

  return card;
}

function renderThreeMonths(baseYear, baseMonth) {
  const viewport = document.querySelector('.calendar-viewport');
  viewport.innerHTML = '';

  for (let offset = 0; offset < 3; offset++) {
    const target = new Date(baseYear, baseMonth + offset, 1);
    const card = renderMonthCard(target.getFullYear(), target.getMonth());
    viewport.appendChild(card);
  }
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


function renderMonthRange(baseYear, baseMonth, radius = 6) {
  const viewport = document.querySelector('.calendar-viewport');
  viewport.innerHTML = '';

  for (let offset = -radius; offset <= radius; offset++) {
    const target = new Date(baseYear, baseMonth + offset, 1);
    const card = renderMonthCard(target.getFullYear(), target.getMonth());
    viewport.appendChild(card);
  }
}

const mobileQuery = window.matchMedia('(max-width: 768px)');

function isVerticalMode() {
  return mobileQuery.matches;
}

function getStepSize(viewport) {
  const firstCard = viewport.querySelector('.month-card');
  if (!firstCard) return 0;

  const gap = parseFloat(getComputedStyle(viewport).gap) || 0;
  const rect = firstCard.getBoundingClientRect();
  return (isVerticalMode() ? rect.height : rect.width) + gap;
}

function applyInitialScroll() {
  const initialOffset = getCenterTodayScrollOffset();
  if (isVerticalMode()) {
    viewport.scrollTop = initialOffset;
  } else {
    viewport.scrollLeft = initialOffset;
  }
}

const todayKey = getTodayKey();
const RADIUS = 6;
const now = new Date();
const viewport = document.querySelector('.calendar-viewport');
renderMonthRange(now.getFullYear(), now.getMonth(), RADIUS);
applyInitialScroll();

loadHolidaysCsv().then(() => {
  renderMonthRange(now.getFullYear(), now.getMonth(), RADIUS);
  applyInitialScroll();
});

function getCenterTodayScrollOffset() {
  return getStepSize(viewport) * (RADIUS - 1);
}

function scrollToAxis(targetOffset, behavior = 'smooth') {
  if (isVerticalMode()) {
    viewport.scrollTo({ top: targetOffset, behavior });
  } else {
    viewport.scrollTo({ left: targetOffset, behavior });
  }
}

function scrollByAxis(delta, behavior = 'smooth') {
  if (isVerticalMode()) {
    viewport.scrollBy({ top: delta, behavior });
  } else {
    viewport.scrollBy({ left: delta, behavior });
  }
}

const prevBtn = document.querySelector('.prev-btn');
const nextBtn = document.querySelector('.next-btn');
const todayBtn = document.querySelector('.today-btn');

// 初期表示で今月を真ん中に（縦横どちらでも対応）
const initialOffset = getCenterTodayScrollOffset();
if (isVerticalMode()) {
  viewport.scrollTop = initialOffset;
} else {
  viewport.scrollLeft = initialOffset;
}

todayBtn.addEventListener('click', () => {
  scrollToAxis(getCenterTodayScrollOffset(), 'smooth');
});

prevBtn.addEventListener('click', () => {
  scrollByAxis(-getStepSize(viewport), 'smooth');
});

nextBtn.addEventListener('click', () => {
  scrollByAxis(getStepSize(viewport), 'smooth');
});

let isPointerDown = false;
let isDragging = false;
let startPos = 0;
let startScroll = 0;
const DRAG_THRESHOLD = 5;

viewport.addEventListener('mousedown', (e) => {
  if (e.button !== 0) return;
  isPointerDown = true;
  isDragging = false;
  startPos = isVerticalMode() ? e.clientY : e.clientX;
  startScroll = isVerticalMode() ? viewport.scrollTop : viewport.scrollLeft;
});

window.addEventListener('mousemove', (e) => {
  if (!isPointerDown) return;

  const currentPos = isVerticalMode() ? e.clientY : e.clientX;
  const delta = currentPos - startPos;
  if (!isDragging && Math.abs(delta) > DRAG_THRESHOLD) {
    isDragging = true;
    viewport.classList.add('is-dragging');
  }

  if (isDragging) {
    if (isVerticalMode()) {
      viewport.scrollTop = startScroll - delta;
    } else {
      viewport.scrollLeft = startScroll - delta;
    }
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