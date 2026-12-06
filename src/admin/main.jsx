import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import Analytics from './Analytics.jsx'
import Classes from './Classes.jsx'
import Events from './Events.jsx'
import HomeContent from './HomeContent.jsx'
import Mailings from './Mailings.jsx'
import VisitFormats from './VisitFormats.jsx'
import logo from '../assets/matreshka_doll.svg'
import { IS_DEV, loadBookings, loadContent, setBookingStatus, subscribe } from '../shared/content'
import './admin.css'

const groups = [
  { items: [['home', '⌂', 'Главная'], ['content', '▤', 'Контент главной страницы']] },
  { label: 'Программы', items: [
    ['classes', '◇', 'Занятия'],
    ['tours', '↗', 'Экскурсии и консультации', 'Программы, даты и время'],
    ['events', '☆', 'Мероприятия', 'Афиша, события и участники'],
    ['schedule', '▦', 'Расписание'],
    ['bookings', '☷', 'Бронирования'],
  ] },
  { label: 'Управление', items: [
    ['analytics', '▥', 'Аналитика', 'Популярность занятий, клики и конверсия'],
    ['employees', '♙', 'Сотрудники'],
    ['mailings', '✉', 'Рассылки'],
  ] },
]
const sections = groups.flatMap(({ items }) => items)
const today = new Date()
const dateLabel = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' })
const longDateLabel = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
const dateTimeLabel = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'short', timeStyle: 'short' })
const monthLabel = new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' })

const kindLabels = { class: 'Занятие', tour: 'Экскурсия', specialist: 'Консультация', event: 'Мероприятие', nanny: 'Няня на час' }
const statusLabels = { new: 'Новая', confirmed: 'Подтверждена', cancelled: 'Отменена' }
const changedByLabels = { admin: 'администратором', user: 'пользователем в мини-аппе' }

const parseDate = key => new Date(key + 'T12:00:00')

function parseRoute(route) {
  const [path, query = ''] = route.slice(1).split('?')
  return { id: path, params: new URLSearchParams(query) }
}

function readSection(id) {
  if (id === 'consultations') id = 'tours' // старая ссылка: консультации теперь в одном разделе с экскурсиями
  return sections.find(([key]) => key === id) ?? sections[0]
}

// Мероприятия и записи из общего хранилища (обновляются сами, когда мини-апп или другая вкладка что-то меняют)
function useStoreData() {
  const read = () => ({ events: loadContent().events, bookings: loadBookings() })
  const [data, setData] = useState(read)
  useEffect(() => subscribe(() => setData(read())), [])
  return data
}

function buildItems(events, bookings) {
  const eventItems = events.flatMap(event => event.sessions.map(session => ({
    id: 'e:' + event.id + ':' + session.id,
    date: parseDate(event.date),
    time: session.time,
    name: event.name,
    type: 'Мероприятие',
    href: '#events?edit=' + event.id,
  })))
  const bookingItems = bookings.filter(booking => booking.status !== 'cancelled').map(booking => ({
    id: 'b:' + booking.id,
    date: parseDate(booking.date),
    time: booking.allDay ? 'весь день' : booking.time,
    name: booking.title,
    type: 'Запись · ' + booking.name,
    href: '#bookings?id=' + booking.id,
  }))
  return [...eventItems, ...bookingItems]
}

function Calendar({ items }) {
  const [month, setMonth] = useState(new Date(today.getFullYear(), today.getMonth(), 1))
  const [selected, setSelected] = useState(today.toDateString())
  const year = month.getFullYear()
  const index = month.getMonth()
  const leading = (month.getDay() + 6) % 7
  const days = new Date(year, index + 1, 0).getDate()
  const visibleItems = items.filter(({ date }) => date.toDateString() === selected)
    .sort((a, b) => a.time.localeCompare(b.time))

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
        const hasItems = items.some(item => item.date.toDateString() === key)
        return <button key={key} aria-label={dateLabel.format(date) + (hasItems ? ', есть события' : '')}
          aria-pressed={key === selected} className={hasItems ? 'has-events' : ''}
          onClick={() => setSelected(key)}>{i + 1}</button>
      })}
    </div>
    <div className="calendar-summary" aria-live="polite">
      <strong>{dateLabel.format(new Date(selected))}</strong>
      {visibleItems.length
        ? visibleItems.map(item => <div className="calendar-event" key={item.id}>
          <div>{item.time} · {item.name} · {item.type}</div>
          <div className="calendar-event-actions">
            <a href={item.href}>Открыть</a>
          </div>
        </div>)
        : <div>На эту дату событий нет</div>}
    </div>
  </section>
}

function StatusBadge({ status }) {
  return <span className={'status ' + (status === 'new' ? 'new' : status === 'cancelled' ? 'cancelled' : '')}>{statusLabels[status] ?? status}</span>
}

function BookingDetail({ booking }) {
  const [notice, setNotice] = useState('')
  if (!booking) {
    return <section className="panel">
      <p>Запись не найдена. Возможно, данные были очищены.</p>
      <a className="back-link" href="#bookings">← Ко всем заявкам</a>
    </section>
  }

  const change = (status, message) => {
    setBookingStatus(booking.id, status, 'admin')
    setNotice(message + (IS_DEV ? ' Мини-апп обновится сразу.' : ''))
  }
  const cancel = () => {
    if (window.confirm('Отменить запись «' + booking.title + '» для ' + (booking.name || 'гостя') + '? Из мини-аппа она пропадёт.')) {
      change('cancelled', 'Запись отменена.')
    }
  }

  return <div className="booking-detail">
    <a className="back-link" href="#bookings">← Ко всем заявкам</a>
    {notice && <p role="status" className="classes-notice">{notice}</p>}
    <div className="dashboard-grid">
      <section className="panel">
        <div className="panel-head"><h2>Запись</h2><StatusBadge status={booking.status} /></div>
        <dl className="detail-list">
          <div><dt>Что</dt><dd>{booking.title}</dd></div>
          <div><dt>Тип</dt><dd>{kindLabels[booking.kind] ?? booking.kind}</dd></div>
          <div><dt>Когда</dt><dd>{longDateLabel.format(parseDate(booking.date))}{booking.allDay ? ', весь день' : ', ' + booking.time}</dd></div>
          <div><dt>Создана</dt><dd>{dateTimeLabel.format(new Date(booking.createdAt))}</dd></div>
          {booking.updatedAt !== booking.createdAt && <div><dt>Последнее изменение</dt><dd>{dateTimeLabel.format(new Date(booking.updatedAt))}, {changedByLabels[booking.changedBy] ?? ''}</dd></div>}
        </dl>
        <div className="classes-actions">
          {booking.status === 'new' && <button type="button" className="classes-primary" onClick={() => change('confirmed', 'Запись подтверждена.')}>Подтвердить</button>}
          {booking.status !== 'cancelled' && <button type="button" className="classes-secondary classes-danger" onClick={cancel}>Отменить запись</button>}
        </div>
        {booking.status === 'cancelled' && <p className="classes-notice">Запись отменена{booking.changedBy ? ' ' + (changedByLabels[booking.changedBy] ?? '') : ''}, в расписании пользователя её нет.</p>}
      </section>
      <section className="panel">
        <div className="panel-head"><h2>Кто записался</h2></div>
        <dl className="detail-list">
          <div><dt>Имя</dt><dd>{booking.name || 'не указано'}</dd></div>
          <div><dt>Телефон</dt><dd>{booking.phone ? <a href={'tel:' + booking.phone.replace(/[^\d+]/g, '')}>{booking.phone}</a> : 'не указан'}</dd></div>
          <div><dt>Telegram</dt><dd>{booking.tgUsername
            ? <a href={'https://t.me/' + booking.tgUsername.replace('@', '')} target="_blank" rel="noopener noreferrer">{booking.tgUsername}</a>
            : 'не указан'}{booking.tgId ? ' · id ' + booking.tgId : ''}</dd></div>
          <div><dt>Согласие на обработку данных</dt><dd>{booking.consentAt ? dateTimeLabel.format(new Date(booking.consentAt)) : 'нет данных'}</dd></div>
        </dl>
      </section>
    </div>
  </div>
}

function Bookings({ bookings, preview = false, onlyNew = false }) {
  const [filter, setFilter] = useState(onlyNew ? 'new' : '')
  const [typeFilter, setTypeFilter] = useState('')
  const [dateFilter, setDateFilter] = useState('')
  const rows = bookings.filter(booking =>
    (preview ? booking.status === 'new' : !filter || booking.status === filter) &&
    (!typeFilter || booking.kind === typeFilter) &&
    (!dateFilter || booking.date === dateFilter)
  ).sort((a, b) => preview
    ? b.createdAt.localeCompare(a.createdAt)
    : (a.date + a.time).localeCompare(b.date + b.time))
  const shown = preview ? rows.slice(0, 5) : rows

  return <section className="panel">
    <div className="panel-head">
      <h2>{preview ? 'Новые заявки' : 'Все заявки'}</h2>
      {preview ? <a href="#bookings?new">Открыть заявки →</a> :
        <div className="booking-sort">
          <label>Тип<select aria-label="Фильтр по типу" value={typeFilter} onChange={event => setTypeFilter(event.target.value)}>
            <option value="">Все типы</option>
            {Object.entries(kindLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select></label>
          <label>Дата<input aria-label="Фильтр по дате" type="date" value={dateFilter} onChange={event => setDateFilter(event.target.value)} /></label>
          <label>Статус<select aria-label="Фильтр по статусу" value={filter} onChange={event => setFilter(event.target.value)}>
            <option value="">Все статусы</option>
            {Object.entries(statusLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select></label>
        </div>}
    </div>
    {shown.length === 0 && <p className="employee-note">{preview ? 'Новых заявок нет.' : 'Заявок пока нет. Они появятся здесь, когда кто-то запишется в мини-аппе.'}</p>}
    {shown.map((booking, index) => <a className="list-row booking-link" key={booking.id} href={'#bookings?id=' + booking.id}>
      <span className="tile booking-number" aria-label={'Заявка ' + (index + 1)}>{index + 1}</span>
      <div className="row-copy"><strong>{booking.title}</strong><small>{booking.name || 'без имени'} · {kindLabels[booking.kind] ?? booking.kind} · {dateLabel.format(parseDate(booking.date))}{booking.allDay ? '' : ', ' + booking.time}</small></div>
      <StatusBadge status={booking.status} />
    </a>)}
  </section>
}

function Dashboard({ items, bookings }) {
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const upcoming = items.filter(item => item.date >= startOfToday).sort((a, b) => a.date - b.date || a.time.localeCompare(b.time))
  return <>
    <div className="metrics">
      <a href="#bookings?new"><small>Новые заявки</small><strong>{bookings.filter(booking => booking.status === 'new').length}</strong><span>К списку заявок →</span></a>
      <a href="#schedule"><small>Ближайшие события</small><strong>{upcoming.length}</strong><span>К расписанию →</span></a>
    </div>
    <div className="dashboard-grid">
      <Calendar items={items} />
      <div className="stack">
        <Bookings bookings={bookings} preview />
        <section className="panel">
          <div className="panel-head"><h2>Ближайшие события</h2></div>
          {upcoming.length === 0 && <p className="employee-note">Ближайших событий нет.</p>}
          {upcoming.slice(0, 6).map(item => <a className="list-row booking-link" key={item.id} href={item.href}>
            <span className="tile event-date" aria-hidden="true">{item.date.getDate()}</span>
            <div className="row-copy"><strong>{item.name}</strong><small>{dateLabel.format(item.date)} · {item.time} · {item.type}</small></div>
          </a>)}
        </section>
      </div>
    </div>
  </>
}

function Admin() {
  const [route, setRoute] = useState(window.location.hash)
  const [open, setOpen] = useState(false)
  const { events, bookings } = useStoreData()
  const { id, params } = parseRoute(route)
  const [, , title] = readSection(id)
  const currentId = readSection(id)[0]
  const items = buildItems(events, bookings)

  useEffect(() => {
    const updateRoute = () => {
      setRoute(window.location.hash)
      setOpen(false)
    }
    window.addEventListener('hashchange', updateRoute)
    return () => window.removeEventListener('hashchange', updateRoute)
  }, [])

  return <div className="shell">
    <aside className="sidebar" aria-label="Боковая панель">
      <a className="brand" href="#home"><span><img src={logo} alt="" /></span><div>Матрешка<small>Админ-панель</small></div></a>
      <button className="menu-toggle" aria-controls="admin-nav" aria-expanded={open} onClick={() => setOpen(!open)}>Меню {open ? '−' : '+'}</button>
      <nav id="admin-nav" className={open ? 'open' : ''} aria-label="Разделы админ-панели">
        {groups.map(({ label, items: links }) => <div className="nav-group" key={label ?? 'main'}>
          {label && <p>{label}</p>}
          {links.map(([key, , name]) => <a key={key} href={'#' + key}
            aria-current={key === currentId ? 'page' : undefined} onClick={() => setOpen(false)}>
            {name}
          </a>)}
        </div>)}
      </nav>
    </aside>
    <main>
      <header className="topbar">
        <div><h1>{title}</h1>{currentId === 'home' && <p>Заявки и расписание</p>}</div>
        {currentId !== 'analytics' && currentId !== 'tours' && <span className="demo"
          title={IS_DEV ? 'Админка связана с мини-аппом через npm run dev' : 'Без сервера: правки не попадают в опубликованный сайт'}>
          {IS_DEV ? 'Демоданные · dev' : 'Демоданные'}
        </span>}
      </header>
      {currentId === 'home' && <Dashboard items={items} bookings={bookings} />}
      {currentId === 'schedule' && <Calendar items={items} />}
      {currentId === 'bookings' && (params.get('id')
        ? <BookingDetail key={params.get('id')} booking={bookings.find(booking => booking.id === params.get('id'))} />
        : <Bookings key={route} bookings={bookings} onlyNew={params.has('new')} />)}
      {currentId === 'classes' && <Classes />}
      {currentId === 'content' && <HomeContent />}
      {currentId === 'employees' && <section className="panel"><h2>Администратор</h2><p className="employee-note">Единственный сотрудник с доступом к админ-панели.</p></section>}
      {currentId === 'analytics' && <Analytics />}
      {currentId === 'events' && <Events key={route} editId={params.get('edit')} />}
      {currentId === 'tours' && <VisitFormats />}
      {currentId === 'mailings' && <Mailings />}
    </main>
  </div>
}

createRoot(document.getElementById('root')).render(<StrictMode><Admin /></StrictMode>)
