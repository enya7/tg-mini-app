import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import Analytics from './Analytics.jsx'
import Classes from './Classes.jsx'
import HomeContent from './HomeContent.jsx'
import Mailings from './Mailings.jsx'
import TimePicker from './TimePicker.jsx'
import logo from '../assets/matreshka_doll.svg'
import Events from './Events.jsx'
import Mailings from './Mailings.jsx'
import VisitFormats from './VisitFormats.jsx'
import './admin.css'

const groups = [
  { items: [['home', '⌂', 'Главная'], ['content', '▤', 'Контент главной страницы']] },
  { label: 'Программы', items: [
    ['classes', '◇', 'Занятия'],
    ['tours', '↗', 'Экскурсии', 'Программы, даты и время'],
    ['consultations', '✚', 'Консультации', 'Расписание консультаций'],
    ['events', '☆', 'Мероприятия', 'Афиша, события и участники'],
    ['tours', '↗', 'Экскурсии и Консультации'],
    ['events', '☆', 'Мероприятия'],
    ['schedule', '▦', 'Расписание'],
    ['bookings', '☷', 'Бронирования'],
  ] },
  { label: 'Управление', items: [
    ['analytics', '▥', 'Аналитика', 'Популярность занятий, клики и конверсия'],
    ['employees', '♙', 'Сотрудники'],
    ['analytics', '▥', 'Аналитика'],
    ['users', '♙', 'Пользователи', 'Сотрудники и права доступа'],
    ['mailings', '✉', 'Рассылки'],
  ] },
]
const sections = groups.flatMap(({ items }) => items)
const today = new Date()
const demoBookings = [
  { id: 104, name: 'Анна К.', program: 'Лепка из глины', type: 'Занятие', date: new Date(today.getFullYear(), today.getMonth(), today.getDate()), status: 'Новая' },
  { id: 103, name: 'Мария С.', program: 'Семейная экскурсия', type: 'Экскурсия', date: new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1), status: 'Новая' },
  { id: 102, name: 'Елена В.', program: 'Роспись матрёшек', type: 'Занятие', date: new Date(today.getFullYear(), today.getMonth(), today.getDate() + 2), status: 'Подтверждена' },
]
const dateLabel = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' })
const monthLabel = new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' })
const demoEvents = [
  { id: 1, name: 'Лепка из глины', type: 'Занятие', time: '11:00', places: 4 },
  { id: 2, name: 'Семейная экскурсия', type: 'Экскурсия', time: '14:30', places: 2 },
  { id: 3, name: 'Роспись матрёшек', type: 'Занятие', time: '12:00', places: 6 },
  { id: 4, name: 'Консультация логопеда', type: 'Консультация', time: '16:00', places: 1 },
].map((event, i) => ({ ...event, date: new Date(today.getFullYear(), today.getMonth(), today.getDate() + i) }))

const storageKey = 'matreshka.admin.demo-events'

function loadEvents() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
    if (Array.isArray(saved)) return saved.map(event => ({ ...event, date: new Date(event.date) }))
  } catch {
    return demoEvents
  }
  return demoEvents
}

function readSection(route) {
  const id = route.slice(1).split('?')[0]
  return sections.find(([key]) => key === id) ?? sections[0]
}

function Calendar({ events, onEdit }) {
  const [month, setMonth] = useState(new Date(today.getFullYear(), today.getMonth(), 1))
  const [selected, setSelected] = useState(today.toDateString())
  const year = month.getFullYear()
  const index = month.getMonth()
  const leading = (month.getDay() + 6) % 7
  const days = new Date(year, index + 1, 0).getDate()
  const visibleEvents = events.filter(({ date }) => date.toDateString() === selected)

  return <section className="panel calendar">
    <div className="panel-head">
      <h2>Календарь</h2>
      <div className="month-controls">
        <button aria-label="Предыдущий месяц" onClick={() => setMonth(new Date(year, index - 1, 1))}>‹</button>
        <span>{monthLabel.format(month)}</span>
        <button aria-label="Следующий месяц" onClick={() => setMonth(new Date(year, index + 1, 1))}>›</button>
      </div>
    </div>
    <div className="calendar-grid">
      {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map(day => <span key={day}>{day}</span>)}
      {Array.from({ length: leading }, (_, i) => <span key={'blank' + i} />)}
      {Array.from({ length: days }, (_, i) => {
        const date = new Date(year, index, i + 1)
        const key = date.toDateString()
        const hasEvents = events.some(event => event.date.toDateString() === key)
        return <button key={key} aria-label={dateLabel.format(date) + (hasEvents ? ', есть события' : '')}
          aria-pressed={key === selected} className={hasEvents ? 'has-events' : ''}
          onClick={() => setSelected(key)}>{i + 1}</button>
      })}
    </div>
    <div className="calendar-summary" aria-live="polite">
      <strong>{dateLabel.format(new Date(selected))}</strong>
      {visibleEvents.length
        ? visibleEvents.map(event => <div className="calendar-event" key={event.id}>
          <div>{event.time} · {event.name} · {event.type} · Свободно {event.places}</div>
          <div className="calendar-event-actions">
            <button type="button" className="classes-secondary" onClick={() => onEdit(event)}>Редактировать</button>
          </div>
        </div>)
        : <div>На эту дату событий нет</div>}
    </div>
  </section>
}

function Bookings({ preview = false, onlyNew = false }) {
  const [filter, setFilter] = useState(onlyNew ? 'Новая' : '')
  const [typeFilter, setTypeFilter] = useState('')
  const [dateFilter, setDateFilter] = useState('')
  const rows = demoBookings.filter(booking =>
    (preview ? booking.status === 'Новая' : !filter || booking.status === filter) &&
    (!typeFilter || booking.type === typeFilter) &&
    (!dateFilter || booking.date.toISOString().slice(0, 10) === dateFilter)
  ).sort((a, b) => a.date - b.date)
  return <section className="panel">
    <div className="panel-head">
      <h2>{preview ? 'Новые заявки' : 'Все заявки'}</h2>
      {preview ? <a href="#bookings?new">Открыть заявки →</a> :
        <div className="booking-sort">
          <label>Тип<select aria-label="Фильтр по типу" value={typeFilter} onChange={event => setTypeFilter(event.target.value)}>
            <option value="">Все типы</option><option>Занятие</option><option>Экскурсия</option><option>Консультация</option>
          </select></label>
          <label>Дата<input aria-label="Фильтр по дате" type="date" value={dateFilter} onChange={event => setDateFilter(event.target.value)} /></label>
          <label>Статус<select aria-label="Фильтр по статусу" value={filter} onChange={event => setFilter(event.target.value)}>
            <option value="">Все статусы</option><option>Новая</option><option>Подтверждена</option>
          </select></label>
        </div>}
    </div>
    {rows.map((booking, index) => <div className="list-row" key={booking.id}>
      <span className="tile booking-number" aria-label={'Заявка ' + (index + 1)}>{index + 1}</span>
      <div className="row-copy"><strong>{booking.program}</strong><small>{booking.name} · {booking.type} · {dateLabel.format(booking.date)}</small></div>
      <span className={'status ' + (booking.status === 'Новая' ? 'new' : '')}>{booking.status}</span>
    </div>)}
  </section>
}

function Dashboard({ events, onEdit }) {
  return <>
    <div className="metrics">
      <a href="#bookings?new"><small>Новые заявки</small><strong>{demoBookings.filter(booking => booking.status === 'Новая').length}</strong><span>К списку заявок →</span></a>
      <a href="#schedule"><small>Ближайшие события</small><strong>{events.length}</strong><span>К расписанию →</span></a>
    </div>
    <div className="dashboard-grid">
      <Calendar events={events} onEdit={onEdit} />
      <div className="stack">
        <Bookings preview />
        <section className="panel">
          <div className="panel-head"><h2>Ближайшие события</h2></div>
          {events.map(event => <div className="list-row" key={event.id}>
            <span className="tile event-date" aria-hidden="true">{event.date.getDate()}</span>
            <div className="row-copy"><strong>{event.name}</strong><small>{dateLabel.format(event.date)} · {event.time} · {event.type}</small></div>
            <span className="places">Свободно {event.places}</span>
          </div>)}
        </section>
      </div>
    </div>
  </>
}

function Admin() {
  const [route, setRoute] = useState(window.location.hash)
  const [open, setOpen] = useState(false)
  const [events, setEvents] = useState(loadEvents)
  const [eventDraft, setEventDraft] = useState(null)
  const [id, , title, description] = readSection(route)

  useEffect(() => {
    const updateRoute = () => {
      setRoute(window.location.hash)
      setOpen(false)
    }
    window.addEventListener('hashchange', updateRoute)
    return () => window.removeEventListener('hashchange', updateRoute)
  }, [])

  function saveEvent(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const updatedEvent = {
      ...eventDraft,
      name: String(form.get('name')).trim(),
      date: new Date(String(form.get('date') + 'T12:00:00')),
      time: String(form.get('time')),
      places: Number(form.get('places')),
    }
    const updatedEvents = events.map(item => item.id === updatedEvent.id ? updatedEvent : item)
    setEvents(updatedEvents)
    setEventDraft(null)
    try {
      localStorage.setItem(storageKey, JSON.stringify(updatedEvents))
    } catch {
      return
    }
  }

  return <div className="shell">
    <aside className="sidebar" aria-label="Боковая панель">
      <a className="brand" href="#home"><span><img src={logo} alt="" /></span><div>Матрешка<small>Админ-панель</small></div></a>
      <button className="menu-toggle" aria-controls="admin-nav" aria-expanded={open} onClick={() => setOpen(!open)}>Меню {open ? '−' : '+'}</button>
      <nav id="admin-nav" className={open ? 'open' : ''} aria-label="Разделы админ-панели">
        {groups.map(({ label, items }) => <div className="nav-group" key={label ?? 'main'}>
          {label && <p>{label}</p>}
          {items.map(([key, , name]) => <a key={key} href={'#' + key}
            aria-current={key === id ? 'page' : undefined} onClick={() => setOpen(false)}>
            {name}
          </a>)}
        </div>)}
      </nav>
    </aside>
    <main>
      <header className="topbar">
        <div><h1>{title}</h1>{id === 'home' && <p>Заявки и расписание</p>}</div>
        <span className="demo">Демоданные</span>
        <div><h1>{title}</h1>{id === 'home' && <p>Заявки, расписание и свободные места</p>}</div>
        {id !== 'analytics' && id !== 'tours' && <span className="demo">Демоданные</span>}
      </header>
      {id === 'home' && <Dashboard events={events} onEdit={setEventDraft} />}
      {id === 'schedule' && <Calendar events={events} onEdit={setEventDraft} />}
      {eventDraft && <form className="panel calendar-edit" onSubmit={saveEvent}>
        <h2>Редактирование {eventDraft.type.toLocaleLowerCase('ru')}</h2>
        <label>Название<input name="name" defaultValue={eventDraft.name} required maxLength={100} /></label>
        <label>Дата<input name="date" type="date" defaultValue={eventDraft.date.toISOString().slice(0, 10)} required /></label>
        <label>Время<TimePicker label="Время события" value={eventDraft.time} onChange={time => setEventDraft(current => ({ ...current, time }))} />
          <input type="hidden" name="time" value={eventDraft.time} /></label>
        <label>Свободные места<input name="places" type="number" min="0" step="1" defaultValue={eventDraft.places} required /></label>
        <div className="classes-actions"><button className="classes-primary">Сохранить</button>
          <button type="button" className="classes-secondary" onClick={() => setEventDraft(null)}>Отмена</button></div>
      </form>}
      {id === 'bookings' && <Bookings key={route} onlyNew={route === '#bookings?new'} />}
      {id === 'classes' && <Classes />}
      {id === 'content' && <HomeContent />}
      {id === 'employees' && <section className="panel"><h2>Администратор</h2><p className="employee-note">Единственный сотрудник с доступом к админ-панели.</p></section>}
      {id === 'analytics' && <Analytics />}
      {id === 'events' && <Events />}
      {id === 'tours' && <VisitFormats />}
      {id === 'mailings' && <Mailings />}
      {description && <section className="panel placeholder"><h2>Раздел в разработке</h2><p>{description}</p></section>}
    </main>
  </div>
}

createRoot(document.getElementById('root')).render(<StrictMode><Admin /></StrictMode>)
