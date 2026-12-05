import { GOOGLE_WEBHOOK_URL } from './googleWebhook'

export const buttonLabels = {
  'welcome-phone': 'Приветствие · Позвонить',
  'home-phone': 'Главная · Позвонить',
  'welcome-map': 'Приветствие · Открыть карту',
  'home-map': 'Главная · Открыть карту',
  'nav-home': 'Навигация · Главная',
  'nav-kindergarten': 'Навигация · Детский сад',
  'nav-classes': 'Навигация · Занятия',
  'nav-doctors': 'Навигация · Логопед',
  'privacy': 'Профиль · Политика конфиденциальности',
  'profile-save': 'Профиль · Сохранить',
  'profile-cancel': 'Профиль · Отмена',
  'booking-close': 'Форма записи · Закрыть',
  'booking-date': 'Форма записи · Выбрать дату',
  'booking-time': 'Форма записи · Выбрать время',
  'booking-nanny': 'Форма записи · Выбрать няню',
  'booking-continue': 'Форма записи · Продолжить',
  'booking-cancel': 'Главная · Отменить запись',
  'tour-formats': 'Главная · Открыть форматы экскурсий',
  'tour-booking': 'Главная · Записаться на экскурсию',
  'garden-full': 'Детский сад · Полный день',
  'garden-short': 'Детский сад · Группа кратковременного пребывания',
  'garden-weekend': 'Детский сад · Сад выходного дня',
  'garden-nanny': 'Детский сад · Няня на час',
  'garden-back': 'Детский сад · Назад',
  'garden-book-full': 'Полный день · Записаться на экскурсию',
  'garden-book-short': 'Группа кратковременного пребывания · Записаться на экскурсию',
  'garden-book-weekend': 'Сад выходного дня · Записаться на экскурсию',
  'garden-book-nanny': 'Няня на час · Записаться',
  'garden-question': 'Детский сад · Задать вопрос',
  'classes-age': 'Занятия · Выбрать возраст',
  'classes-date': 'Занятия · Выбрать дату',
  'class-details': 'Занятия · Открыть карточку',
  'class-booking': 'Занятия · Записаться',
  'class-booked': 'Занятия · Уже записаны',
  'class-close': 'Занятия · Закрыть карточку',
  'class-question': 'Занятия · Задать вопрос',
  'specialist-speech': 'Специалисты · Логопед',
  'specialist-neuro': 'Специалисты · Нейропсихолог',
  'specialist-unknown': 'Специалисты · Помочь с выбором',
  'specialist-close': 'Специалисты · Закрыть',
  'specialist-book-speech': 'Логопед · Записаться',
  'specialist-book-neuro': 'Нейропсихолог · Записаться',
  'specialist-question': 'Специалисты · Связаться с администратором',
}

const batchLimit = 40

export function collectAnalytics() {
  let events = []
  let timer

  function flush() {
    clearTimeout(timer)
    timer = undefined
    if (!events.length) return
    const body = new URLSearchParams({ action: 'analytics_clicks', events: JSON.stringify(events) })
    events = []
    void fetch(GOOGLE_WEBHOOK_URL, { method: 'POST', body, keepalive: true }).catch(() => {})
  }

  function capture(event) {
    const control = event.target instanceof Element && event.target.closest('[data-analytics]')
    if (!control || control.matches(':disabled')) return
    const { analytics, class: classId = '' } = control.dataset
    if (!Object.hasOwn(buttonLabels, analytics)) return

    events.push([analytics, classId])
    if (events.length === batchLimit) flush()
    else timer ??= setTimeout(flush, 800)
  }

  function flushWhenHidden() {
    if (document.visibilityState === 'hidden') flush()
  }

  document.addEventListener('click', capture, true)
  document.addEventListener('visibilitychange', flushWhenHidden)
  window.addEventListener('pagehide', flush)
  return () => {
    document.removeEventListener('click', capture, true)
    document.removeEventListener('visibilitychange', flushWhenHidden)
    window.removeEventListener('pagehide', flush)
    flush()
  }
}

export async function loadAnalytics(days, signal) {
  const url = new URL(GOOGLE_WEBHOOK_URL)
  url.searchParams.set('action', 'analytics_report')
  url.searchParams.set('days', days)
  const response = await fetch(url, { cache: 'no-store', signal })
  const data = await response.json()
  if (!response.ok || data.status !== 'success') throw new Error('Не удалось загрузить аналитику.')
  return data
}
