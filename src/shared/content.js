// =====================================================================
//  Общие данные мини-аппа и админ-панели.
//
//  Как это работает без сервера:
//   • npm run dev: мини-апп и админка открыты на одном адресе, поэтому
//     правки из админки (localStorage) сразу видны в мини-аппе, а записи из
//     мини-аппа сразу появляются в разделе «Бронирования» админки.
//   • npm run deploy: в опубликованный сайт попадает только «заводской»
//     контент из defaultContent.js. Правки админки без сервера опубликовать
//     нельзя, поэтому в боевой сборке мини-апп их НЕ читает.
//
//  Когда появится сервер, заменяются только функции в блоках «КОНТЕНТ»
//  и «ЗАПИСИ» (остальной код менять не нужно).
// =====================================================================

export const IS_DEV = import.meta.env.DEV

const KEY_CONTENT = 'matreshka.content.v1'
const KEY_BOOKINGS = 'matreshka.bookings.v1'
const CHANNEL = 'matreshka.sync.v1'

/* ---------- ЗАВОДСКОЙ КОНТЕНТ ---------- */

// Распорядок дня полного дня (8:00–19:00). Редактируется в админке.
const defaultSchedule = [
  ['08:00', 'Приём детей, свободные игры'],
  ['08:30', 'Завтрак'],
  ['09:00', 'Развивающие занятия'],
  ['10:30', 'Творчество и игры'],
  ['11:00', 'Прогулка'],
  ['12:30', 'Обед'],
  ['13:00', 'Дневной сон'],
  ['15:30', 'Подъём, полдник'],
  ['16:00', 'Занятия по интересам'],
  ['17:30', 'Прогулка и игры'],
  ['18:00', 'Ужин'],
  ['19:00', 'Домой с родителями'],
].map(([time, title], index) => ({ id: 'day-' + index, time, title }))

const defaultHome = [
  {
    id: 'promo',
    title: 'Самореклама',
    content: 'Ясли-сад полного дня и ГКП для детей 2+. Небольшие группы, мягкая адаптация, логопедический и нейропсихологический подход.',
    heading: 'Детский сад и центр развития «Матрёшка»',
    buttonText: '',
  },
  {
    id: 'address',
    title: 'Адрес',
    content: 'Рябиновая ул., 5, корп. 1,\nэтаж 1, офис 138\nОдинцово',
    full: 'Одинцово, ЖК “Одинцово-1”, ул.\u00a0Рябиновая, д.5, к.1, подъезд 3, офис 138',
  },
  { id: 'schedule', title: 'Распорядок дня', entries: defaultSchedule },
]

const allDays = [1, 2, 3, 4, 5, 6, 7]
const everyDay = (times) => allDays.flatMap((day) => times.map((time) => ({ day, time })))
// Время для занятий, по которым на сайте сада оно не указано (как и раньше, уточните реальное в админке)
const placeholderSlots = everyDay(['10:00', '11:00', '16:00', '17:00'])
const PACK = '8 занятий'

// Занятия и цены: страница услуг «Матрёшки» на Яндекс Картах (обновлена 2 декабря)
const defaultClasses = [
  {
    id: 'early-1', age: '1–2 года', name: 'Раннее развитие по системе Монтессори', badge: '1+',
    price: `8000 ₽ / ${PACK}`,
    description: 'Группа раннего развития для малышей 1+\nНебольшие группы: педагог уделяет внимание каждому ребёнку',
    slots: placeholderSlots,
  },
  {
    id: 'early-2', age: '2–4 года', name: 'Раннее развитие по системе Монтессори', badge: '2+',
    price: `8000 ₽ / ${PACK}`,
    description: 'Группа раннего развития для малышей 2+\nНебольшие группы: педагог уделяет внимание каждому ребёнку',
    slots: placeholderSlots,
  },
  {
    id: 'dance-3', age: '2–4 года', name: 'Хореография', badge: '3+',
    price: `7000 ₽ / ${PACK}`, description: 'Хореография для детей от 3 лет', slots: placeholderSlots,
  },
  {
    id: 'chess', age: '4–5 лет', name: 'Шахматы', badge: '4+',
    price: `7000 ₽ / ${PACK}`,
    description: 'Для начинающих и продолжающих\nПедагог с 10-летним опытом\nЛогика, внимание и стратегическое мышление\nКомандные соревнования и новые друзья',
    slots: placeholderSlots,
  },
  {
    id: 'english', age: '4–5 лет', name: 'Весёлый английский', badge: '4+',
    price: '1000 ₽ / занятие', description: 'Занятия английским языком для детей от 4 лет',
    slots: [{ day: 4, time: '19:00' }, { day: 7, time: '11:00' }],
  },
  {
    id: 'dance', age: '4–5 лет', name: 'Хореография', badge: '3+',
    price: `7000 ₽ / ${PACK}`, description: 'Хореография для детей от 3 лет', slots: placeholderSlots,
  },
  { id: 'music', age: '4–5 лет', name: 'Музыка', badge: '', price: '', description: '', slots: placeholderSlots },
  {
    id: 'sand', age: '4–5 лет', name: 'Песочная анимация', badge: '',
    price: `7000 ₽ / ${PACK}`, description: 'Творчество, где простые движения рук превращаются в истории',
    slots: placeholderSlots,
  },
  { id: 'science', age: '4–5 лет', name: 'Научная лаборатория', badge: '', price: '', description: '', slots: placeholderSlots },
  {
    id: 'start-5', age: '5–6 лет', name: '«Успешный старт»', badge: '5+',
    price: `8000 ₽ / ${PACK}`, description: 'Подготовка к школе для детей от 5 лет', slots: placeholderSlots,
  },
  {
    id: 'start-6', age: '6+', name: '«Успешный старт»', badge: '6+',
    price: `8000 ₽ / ${PACK}`, description: 'Подготовка к школе', slots: placeholderSlots,
  },
].map((item) => ({ teacher: '', duration: '', ...item }))

const defaultEvents = [
  {
    id: 'halloween-2026',
    name: 'Хеллоуин',
    date: '2026-10-31',
    duration: '',
    description: '',
    cover: '', // пусто = встроенная картинка
    sessions: [
      { id: 's1', time: '10:00', ages: '3-5 лет' },
      { id: 's2', time: '11:00', ages: '5-12 лет' },
    ],
  },
  {
    id: 'winter-workshop-2026',
    name: 'Зимняя мастерская',
    date: '2026-12-12',
    duration: '',
    description: 'Делаем ёлочные игрушки своими руками.',
    cover: '',
    sessions: [
      { id: 's1', time: '11:00', ages: '3–6 лет' },
      { id: 's2', time: '13:00', ages: '6–10 лет' },
    ],
  },
]

export const DEFAULT_CONTENT = { home: defaultHome, classes: defaultClasses, events: defaultEvents }

/* ---------- СИНХРОНИЗАЦИЯ ВКЛАДОК ---------- */
let channel = null
try {
  if (typeof BroadcastChannel !== 'undefined') channel = new BroadcastChannel(CHANNEL)
} catch {
  channel = null
}

const listeners = new Set()

// Сообщает об изменении и другим вкладкам, и своей собственной
function broadcast() {
  try {
    channel?.postMessage({ ts: Date.now() })
  } catch {
    /* ignore */
  }
  listeners.forEach((callback) => callback())
}

// callback вызывается, когда что-то изменилось: в этой вкладке или в другой (админка / мини-апп)
export function subscribe(callback) {
  const onStorage = (event) => {
    if (event.key === KEY_CONTENT || event.key === KEY_BOOKINGS) callback()
  }
  const onMessage = () => callback()
  window.addEventListener('storage', onStorage)
  channel?.addEventListener('message', onMessage)
  listeners.add(callback)
  return () => {
    window.removeEventListener('storage', onStorage)
    channel?.removeEventListener('message', onMessage)
    listeners.delete(callback)
  }
}

/* ---------- КОНТЕНТ ---------- */
function readStored() {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY_CONTENT) ?? 'null')
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

// Встроенные блоки главной всегда на месте (даже если в сохранённых данных их нет)
function withBuiltInHome(home) {
  const list = Array.isArray(home) ? home : []
  const missing = defaultHome.filter((block) => !list.some((item) => item.id === block.id))
  return [...missing.filter((block) => block.id === 'promo'), ...list, ...missing.filter((block) => block.id !== 'promo')]
}

// Для админки: заводской контент + всё, что сохранено в браузере
export function loadContent() {
  const stored = readStored()
  return {
    home: withBuiltInHome(stored.home ?? structuredClone(DEFAULT_CONTENT.home)),
    classes: Array.isArray(stored.classes) ? stored.classes : structuredClone(DEFAULT_CONTENT.classes),
    events: Array.isArray(stored.events) ? stored.events : structuredClone(DEFAULT_CONTENT.events),
  }
}

// Для мини-аппа: в dev видны правки админки, в опубликованной сборке только заводской контент
export function loadSiteContent() {
  return IS_DEV ? loadContent() : structuredClone(DEFAULT_CONTENT)
}

// section: 'home' | 'classes' | 'events'
export function saveSection(section, value) {
  const stored = readStored()
  stored[section] = value
  try {
    localStorage.setItem(KEY_CONTENT, JSON.stringify(stored))
  } catch {
    throw new Error('Не удалось сохранить: в браузере закончилось место (возможно, слишком большая картинка).')
  }
  broadcast()
}

export function resetContent() {
  localStorage.removeItem(KEY_CONTENT)
  broadcast()
}

/* ---------- ЗАПИСИ (все записи, которые видит админка) ---------- */
// status: 'new' (ждёт подтверждения) | 'confirmed' | 'cancelled'
export function loadBookings() {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY_BOOKINGS) ?? '[]')
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeBookings(list) {
  try {
    localStorage.setItem(KEY_BOOKINGS, JSON.stringify(list))
  } catch {
    /* localStorage недоступен */
  }
  broadcast()
}

export const makeRecordId = () => 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)

// Вызывается из мини-аппа при записи (только в dev)
export function addBooking(slot, profile, tg = {}) {
  if (!IS_DEV) return
  const record = {
    id: slot.recordId,
    kind: slot.kind,
    refId: slot.refId,
    title: slot.title,
    date: slot.date,
    time: slot.time,
    allDay: Boolean(slot.allDay),
    name: profile?.name || '',
    phone: profile?.phone || '',
    consentAt: profile?.consentAt || '',
    tgId: tg.id || '',
    tgUsername: tg.username || '',
    status: 'new',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    changedBy: 'user',
  }
  writeBookings([record, ...loadBookings().filter((item) => item.id !== record.id)])
}

// by: 'admin' | 'user'
export function setBookingStatus(id, status, by = 'admin') {
  const list = loadBookings().map((item) =>
    item.id === id ? { ...item, status, updatedAt: new Date().toISOString(), changedBy: by } : item,
  )
  writeBookings(list)
  return list
}
