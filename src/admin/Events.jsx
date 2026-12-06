import { useEffect, useState } from 'react'
import { IS_DEV, loadContent, saveSection, subscribe } from '../shared/content'
import TimePicker from './TimePicker.jsx'

const blank = { name: '', date: '', duration: '', description: '', cover: '', sessions: [{ id: 'new-0', time: '', ages: '' }] }
const imageTypes = ['image/jpeg', 'image/png', 'image/webp']
const maxImageSize = 5 * 1024 * 1024
const dateLabel = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'long', timeZone: 'UTC' })

// Картинка уменьшается и хранится прямо в данных мероприятия (иначе она не поместится в localStorage)
async function prepareCover(file) {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 900 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', 0.82)
}

const isPast = event => event.sessions.every(s => new Date(event.date + 'T' + s.time + ':00').getTime() + 3600 * 1000 < Date.now())

function EventForm({ draft, onSave, onCancel }) {
  const [cover, setCover] = useState(draft.cover)
  const [sessions, setSessions] = useState(draft.sessions.map(s => ({ ...s })))
  const [checkingCover, setCheckingCover] = useState(false)
  const [coverError, setCoverError] = useState('')
  const [error, setError] = useState('')

  async function chooseCover(event) {
    const input = event.currentTarget
    const file = input.files[0]
    input.value = ''
    if (!file) return
    if (!imageTypes.includes(file.type) || file.size === 0 || file.size > maxImageSize) {
      setCoverError('Выберите изображение JPG, PNG или WebP размером до 5 МБ.')
      return
    }
    setCheckingCover(true)
    setCoverError('')
    try {
      setCover(await prepareCover(file))
    } catch {
      setCoverError('Не удалось открыть картинку. Выберите другой файл.')
    } finally {
      setCheckingCover(false)
    }
  }

  function submit(event) {
    event.preventDefault()
    if (checkingCover) return
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    const name = String(fields.name).trim()
    const rows = sessions.filter(row => row.time)
    if (!name) return setError('Введите название мероприятия.')
    if (rows.length === 0) return setError('Добавьте хотя бы одно время начала.')
    try {
      onSave({
        id: draft.id ?? crypto.randomUUID(),
        name,
        date: String(fields.date),
        duration: String(fields.duration ?? ''),
        description: String(fields.description).trim(),
        cover,
        sessions: rows.map(row => ({ id: row.id, time: row.time, ages: row.ages.trim() })),
      })
    } catch (saveError) {
      setError(saveError.message)
    }
  }

  return <form className="panel classes-form" onSubmit={submit}>
    <h2>{draft.id ? 'Редактирование мероприятия' : 'Новое мероприятие'}</h2>
    <fieldset className="event-form">
      <div className="classes-fields">
        <label>Название<input name="name" defaultValue={draft.name} required maxLength={100} autoFocus /></label>
        <label>Длительность, мин<input name="duration" type="number" min="1" step="1" defaultValue={draft.duration} /></label>
        <label>Дата<input name="date" type="date" defaultValue={draft.date} required /></label>
      </div>
      <div className="schedule-editor">
        <span className="event-sessions-label">Время начала и возраст детей (запись открыта на каждое время)</span>
        <div className="schedule-table-wrap"><table className="schedule-table">
          <thead><tr><th>Время</th><th>Возраст детей</th><th><span className="visually-hidden">Действия</span></th></tr></thead>
          <tbody>{sessions.map((row, index) => <tr key={row.id}>
            <td><TimePicker label={'Время, строка ' + (index + 1)} value={row.time}
              onChange={time => setSessions(rows => rows.map(item => item.id === row.id ? { ...item, time } : item))} /></td>
            <td><input aria-label={'Возраст, строка ' + (index + 1)} value={row.ages} maxLength={40} placeholder="Например, 3–5 лет"
              onChange={event => setSessions(rows => rows.map(item => item.id === row.id ? { ...item, ages: event.target.value } : item))} /></td>
            <td><button type="button" className="classes-secondary" disabled={sessions.length === 1}
              onClick={() => setSessions(rows => rows.filter(item => item.id !== row.id))}>Удалить</button></td>
          </tr>)}</tbody>
        </table></div>
        <button type="button" className="classes-secondary"
          onClick={() => setSessions(rows => [...rows, { id: crypto.randomUUID(), time: '', ages: '' }])}>Добавить время</button>
      </div>
      <label>Описание<textarea name="description" rows={3} maxLength={1000} defaultValue={draft.description} /></label>
      <div className="event-form-cover">
        <label>Обложка<input type="file" accept={imageTypes.join(',')} onChange={chooseCover}
          disabled={checkingCover} aria-describedby="event-cover-hint" /></label>
        <small id="event-cover-hint">JPG, PNG или WebP, до 5 МБ. Если не выбрать, покажется картинка по умолчанию.</small>
        {checkingCover && <p role="status">Проверяем картинку…</p>}
        {coverError && <p role="alert">{coverError}</p>}
        {cover && <>
          <img className="event-cover-preview" src={cover} alt="" />
          <div className="classes-actions">
            <button className="classes-secondary" type="button" disabled={checkingCover} onClick={() => {
              setCover('')
              setCoverError('')
            }}>Удалить обложку</button>
          </div>
        </>}
      </div>
      <div className="classes-actions">
        <button className="classes-primary" type="submit" disabled={checkingCover}>Сохранить мероприятие</button>
        <button className="classes-secondary" type="button" onClick={onCancel}>Отмена</button>
      </div>
    </fieldset>
    {error && <p role="alert">{error}</p>}
  </form>
}

function EventCard({ event, editing, onEdit, onDelete }) {
  return <article className="panel class-card">
    {event.cover && <img className="event-card-cover" src={event.cover} alt="" />}
    <div className="class-card-meta">
      <span><time dateTime={event.date}>{dateLabel.format(new Date(event.date + 'T00:00:00Z'))}</time></span>
      {event.duration && <span>{event.duration} мин</span>}
      {isPast(event) && <span>Прошло (в мини-аппе не показывается)</span>}
    </div>
    <h2>{event.name}</h2>
    <p>{event.sessions.map(s => s.time + (s.ages ? ' (' + s.ages + ')' : '')).join(' · ')}</p>
    {event.description && <p className="class-description">{event.description}</p>}
    <div className="classes-actions">
      <button className="classes-secondary" type="button" disabled={editing}
        aria-label={'Редактировать ' + event.name} onClick={onEdit}>Редактировать</button>
      <button className="classes-secondary classes-danger" type="button" disabled={editing}
        aria-label={'Удалить ' + event.name} onClick={onDelete}>Удалить</button>
    </div>
  </article>
}

export default function Events({ editId }) {
  const [events, setEvents] = useState(() => loadContent().events)
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState(() => events.find(item => item.id === editId) ?? null)
  const [notice, setNotice] = useState('')

  useEffect(() => subscribe(() => setEvents(loadContent().events)), [])

  function persist(updated, message) {
    saveSection('events', updated)
    setEvents(updated)
    setNotice(message + (IS_DEV ? ' Мини-апп обновится сразу.' : ''))
  }

  function update(entry) {
    const exists = events.some(item => item.id === entry.id)
    persist(exists ? events.map(item => item.id === entry.id ? entry : item) : [...events, entry], 'Мероприятие сохранено.')
    setQuery('')
    setDraft(null)
  }

  function remove(entry) {
    if (!window.confirm('Удалить мероприятие «' + entry.name + '»? Это нельзя отменить.')) return
    persist(events.filter(item => item.id !== entry.id), 'Мероприятие удалено.')
  }

  const search = query.trim().toLocaleLowerCase('ru')
  const visible = events.filter(item => item.name.toLocaleLowerCase('ru').includes(search))
    .sort((a, b) => (a.date + a.sessions[0]?.time).localeCompare(b.date + b.sessions[0]?.time) || a.name.localeCompare(b.name, 'ru'))

  return <div className="classes">
    <div className="panel-head classes-heading">
      <h2>Каталог мероприятий</h2>
      {!draft && <button className="classes-primary" type="button" onClick={() => { setNotice(''); setDraft(blank) }}>Добавить мероприятие</button>}
    </div>
    {notice && <p role="status" className="classes-notice">{notice}</p>}
    {draft && <EventForm key={draft.id ?? 'new'} draft={draft} onSave={update} onCancel={() => setDraft(null)} />}
    <div className="panel classes-filters">
      <label>Поиск по названию<input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
    </div>
    {visible.length === 0 && <p className="panel">{search ? 'Мероприятия не найдены.' : 'Мероприятий пока нет.'}</p>}
    <div className="classes-grid">
      {visible.map(entry => <EventCard key={entry.id} event={entry} editing={Boolean(draft)}
        onEdit={() => { setNotice(''); setDraft(entry) }} onDelete={() => remove(entry)} />)}
    </div>
  </div>
}
