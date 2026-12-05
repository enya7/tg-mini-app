import { DAY_VISITS, SPECIALISTS } from './scheduleData'
import { fromKey, weekdayOf } from './bookingStore'

export const GOOGLE_WEBHOOK_URL = import.meta.env.VITE_GOOGLE_WEBHOOK_URL || 'https://script.google.com/macros/s/AKfycbyi8aXPDtPje2UTndyqWbqVAxnP5SdLdgG9J9N-WfA6smJjedQp0I2JYsymbVPXCuylLA/exec'

export const weekdays = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье']

export const formats = [
  { id: 'full', kind: 'tour', title: 'Полный день', description: 'Экскурсия по группе полного дня.' },
  { id: 'weekend', kind: 'tour', title: 'Сад выходного дня', description: 'Экскурсия по саду выходного дня.' },
  { id: 'short', kind: 'tour', title: 'Группа кратковременного пребывания', description: 'Экскурсия по группе кратковременного пребывания.' },
  { id: 'neuro', kind: 'specialist', title: 'Нейропсихолог', description: 'Консультация нейропсихолога.' },
  { id: 'speech', kind: 'specialist', title: 'Логопед', description: 'Консультация логопеда.' },
].map(format => ({
  ...format,
  slots: weekdays.flatMap((_, index) => {
    const day = String(index + 1)
    const visit = DAY_VISITS[format.id]
    const times = visit
      ? (visit.days.includes(Number(day)) ? [visit.start] : [])
      : SPECIALISTS[format.id].filter(rule => rule.days.includes(Number(day))).flatMap(rule => rule.times)
    return times.map(time => ({ day, time }))
  }),
}))

export function formatTimes(format, date, busy) {
  const day = String(weekdayOf(fromKey(date)))
  return [...new Set(format.slots
    .filter(slot => (slot.day === date || slot.day === day) && !busy.has(format.kind + ':' + format.id + ':' + date + ':' + slot.time))
    .map(slot => slot.time))].sort()
}

export async function fetchFormats(id, signal) {
  const url = new URL(GOOGLE_WEBHOOK_URL)
  url.searchParams.set('action', 'visit_formats')
  if (id) url.searchParams.set('format_id', id)
  const response = await fetch(url, { cache: 'no-store', signal })
  const data = await response.json()
  if (!response.ok || data.status !== 'success') throw new Error('Не удалось загрузить расписание.')
  return data
}

export async function saveFormat(format, key) {
  const response = await fetch(GOOGLE_WEBHOOK_URL, {
    method: 'POST',
    body: new URLSearchParams({ action: 'save_visit_format', key, format: JSON.stringify(format) }),
  })
  const data = await response.json()
  if (!response.ok || data.status !== 'success') {
    const messages = {
      forbidden: 'Ключ доступа не принят. Проверьте настройки Apps Script.',
      conflict: 'Формат уже изменён. Обновите страницу перед повторным редактированием.',
      invalid: 'Проверьте название и расписание.',
    }
    throw new Error(messages[data.status] ?? 'Не удалось сохранить формат.')
  }
  return data.format
}
