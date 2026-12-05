import { useEffect, useState } from 'react'
import { buttonLabels, loadAnalytics } from '../analytics'
import { ageGroups } from '../classCatalog'

const classNames = new Map(ageGroups.flatMap(group => group.items.map(item => [item.id, item.name])))
const tourNames = new Map([
  ['garden', 'Экскурсия по саду с главной'],
  ['full', 'Полный день'],
  ['short', 'Группа кратковременного пребывания'],
  ['weekend', 'Сад выходного дня'],
])
const numberLabel = new Intl.NumberFormat('ru-RU')
const dateLabel = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
const className = id => classNames.get(id) ?? id
const date = value => new Date(value + 'T00:00:00Z')

function ClickTable({ buttons }) {
  const sorted = [...buttons].sort((left, right) => right.clicks - left.clicks ||
    left.id.localeCompare(right.id) || left.classId.localeCompare(right.classId))

  return <section className="panel">
    <div className="panel-head"><h2 id="analytics-buttons">Нажатия по кнопкам</h2></div>
    {sorted.length > 0 ? <table className="analytics-table" aria-labelledby="analytics-buttons">
      <thead><tr><th scope="col">Кнопка</th><th scope="col">Нажатия</th></tr></thead>
      <tbody>
        {sorted.map(row => <tr key={row.id + ':' + row.classId}>
          <th scope="row">{buttonLabels[row.id] ?? row.id}{row.classId && <small>{className(row.classId)}</small>}</th>
          <td>{numberLabel.format(row.clicks)}</td>
        </tr>)}
      </tbody>
    </table> : <p>За этот период нажатий нет.</p>}
  </section>
}

function Ranking({ rows, names, headingId, title, itemLabel, emptyMessage, showOpens = false }) {
  const [sortBy, setSortBy] = useState('bookings')
  const secondary = sortBy === 'bookings' ? 'clicks' : 'bookings'
  const name = id => names.get(id) ?? id
  const sorted = [...rows].sort((left, right) => (right[sortBy] ?? 0) - (left[sortBy] ?? 0) ||
    right[secondary] - left[secondary] || name(left.id).localeCompare(name(right.id), 'ru'))

  return <section className="panel">
    <div className="panel-head">
      <h2 id={headingId}>{title}</h2>
      {sorted.length > 0 && <label className="analytics-order">Сортировка
        <select value={sortBy} onChange={event => setSortBy(event.target.value)}>
          <option value="bookings">По подтверждённым записям</option>
          <option value="clicks">По нажатиям «Записаться»</option>
          {showOpens && <option value="opens">По открытиям карточек</option>}
        </select>
      </label>}
    </div>
    {sorted.length > 0 ? <table className="analytics-table" aria-labelledby={headingId}>
      <thead><tr>
        <th scope="col">{itemLabel}</th>
        {showOpens && <th scope="col" aria-sort={sortBy === "opens" ? "descending" : undefined}>Открытия карточки</th>}
        <th scope="col" aria-sort={sortBy === 'clicks' ? 'descending' : undefined}>Нажатия «Записаться»</th>
        <th scope="col" aria-sort={sortBy === 'bookings' ? 'descending' : undefined}>Подтверждённые записи</th>
      </tr></thead>
      <tbody>
        {sorted.map(row => <tr key={row.id}>
          <th scope="row">{name(row.id)}</th>
          {showOpens && <td>{row.id === "garden" ? "—" : numberLabel.format(row.opens ?? 0)}</td>}
          <td>{numberLabel.format(row.clicks)}</td>
          <td>{numberLabel.format(row.bookings)}</td>
        </tr>)}
      </tbody>
    </table> : <p>{emptyMessage}</p>}
  </section>
}

export default function Analytics() {
  const [days, setDays] = useState('7')
  const [result, setResult] = useState(null)
  const [error, setError] = useState(false)
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    loadAnalytics(days, controller.signal)
      .then(report => {
        if (!controller.signal.aborted) setResult(report)
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true)
      })
    return () => controller.abort()
  }, [days, refresh])

  function clearReport() {
    setResult(null)
    setError(false)
  }

  return <div className="stack">
    <section className="panel analytics-controls">
      <label className="analytics-order">Период
        <select value={days} onChange={event => {
          clearReport()
          setDays(event.target.value)
        }}>
          <option value="1">Сегодня</option>
          <option value="7">Последние 7 дней</option>
          <option value="30">Последние 30 дней</option>
          <option value="90">Последние 90 дней</option>
        </select>
      </label>
      <button type="button" className="classes-secondary" onClick={() => {
        clearReport()
        setRefresh(current => current + 1)
      }}>Обновить</button>
      {result && <p>{dateLabel.formatRange(date(result.from), date(result.to))} · МСК</p>}
    </section>
    {error && <p className="panel" role="alert">Не удалось загрузить аналитику. Попробуйте обновить отчёт.</p>}
    {!result && !error && <p className="panel" role="status">Загружаем статистику…</p>}
    {result && <>
      <Ranking rows={result.classes} names={classNames} headingId="analytics-classes" title="Популярность занятий"
        itemLabel="Занятие" emptyMessage="За этот период активности по занятиям нет." />
      {result.tours ? <Ranking rows={result.tours} names={tourNames} headingId="analytics-tours" title="Популярность экскурсий"
        itemLabel="Экскурсия" showOpens emptyMessage="За этот период активности по экскурсиям нет." />
        : <section className="panel">
          <div className="panel-head"><h2>Популярность экскурсий</h2></div>
          <p>Обновите развёртывание Apps Script, чтобы загрузить отчёт по экскурсиям.</p>
        </section>}
      <ClickTable buttons={result.buttons} />
    </>}
  </div>
}
