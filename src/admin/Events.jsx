import { useCallback, useEffect, useState } from 'react'
import { loadEvents, saveEvent } from './eventStore'

const blank = { name: '', date: '', time: '', duration: '', places: '', description: '', cover: null }
const imageTypes = ['image/jpeg', 'image/png', 'image/webp']
const maxImageSize = 5 * 1024 * 1024
const minutes = Array.from({ length: 60 }, (_, index) => String(index).padStart(2, '0'))
const hours = minutes.slice(0, 24)
const dateLabel = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'long', timeZone: 'UTC' })

function EventCover({ cover, className }) {
  const attachCover = useCallback(node => {
    if (!node || !cover) return
    const url = URL.createObjectURL(cover)
    node.src = url
    return () => URL.revokeObjectURL(url)
  }, [cover])

  if (!cover) return null
  return <img ref={attachCover} className={className} alt="" />
}

function EventForm({ draft, onSave, onCancel }) {
  const [cover, setCover] = useState(draft.cover)
  const [checkingCover, setCheckingCover] = useState(false)
  const [coverError, setCoverError] = useState('')
  const [saving, setSaving] = useState(false)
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
      const image = await createImageBitmap(file)
      image.close()
      setCover(file)
    } catch {
      setCoverError('Не удалось открыть картинку. Выберите другой файл.')
    } finally {
      setCheckingCover(false)
    }
  }

  async function submit(event) {
    event.preventDefault()
    if (saving || checkingCover) return
    const data = Object.fromEntries(new FormData(event.currentTarget))
    const { hour, minute, ...fields } = data
    const name = fields.name.trim()
    if (!name) {
      setError('Введите название мероприятия.')
      return
    }

    setError('')
    setSaving(true)
    try {
      const entry = {
        ...fields,
        time: hour + ':' + minute,
        id: draft.id ?? crypto.randomUUID(),
        name,
        description: fields.description.trim(),
        cover,
      }
      await saveEvent(entry)
      onSave(entry)
    } catch {
      setError('Не удалось сохранить мероприятие. Проверьте, что в браузере доступно место для хранения, и попробуйте ещё раз.')
    } finally {
      setSaving(false)
    }
  }

  return <form className="panel classes-form" onSubmit={submit}>
    <h2>{draft.id ? 'Редактирование мероприятия' : 'Новое мероприятие'}</h2>
    <fieldset className="event-form" disabled={saving}>
      <div className="classes-fields">
        <label>Название<input name="name" defaultValue={draft.name} required maxLength={100} autoFocus /></label>
        <label>Длительность, мин<input name="duration" type="number" min="1" step="1" defaultValue={draft.duration} /></label>
        <label>Дата<input name="date" type="date" defaultValue={draft.date} required /></label>
        <div className="event-time" role="group" aria-labelledby="event-time-label">
          <span id="event-time-label">Время начала</span>
          <div className="event-time-fields">
            <select name="hour" aria-label="Часы" defaultValue={draft.time.slice(0, 2)} required>
              <option value="" disabled>Часы</option>
              {hours.map(hour => <option key={hour}>{hour}</option>)}
            </select>
            <span aria-hidden="true">:</span>
            <select name="minute" aria-label="Минуты" defaultValue={draft.time.slice(3)} required>
              <option value="" disabled>Минуты</option>
              {minutes.map(minute => <option key={minute}>{minute}</option>)}
            </select>
          </div>
        </div>
        <label>Количество мест<input name="places" type="number" min="1" step="1" defaultValue={draft.places} /></label>
      </div>
      <label>Описание<textarea name="description" rows={3} maxLength={1000} defaultValue={draft.description} /></label>
      <div className="event-form-cover">
        <label>Обложка<input type="file" accept={imageTypes.join(',')} onChange={chooseCover}
          disabled={checkingCover} aria-describedby="event-cover-hint" /></label>
        <small id="event-cover-hint">JPG, PNG или WebP, до 5 МБ</small>
        {checkingCover && <p role="status">Проверяем картинку…</p>}
        {coverError && <p role="alert">{coverError}</p>}
        {cover && <>
          <EventCover cover={cover} className="event-cover-preview" />
          <div className="classes-actions">
            <span>{cover.name}</span>
            <button className="classes-secondary" type="button" disabled={checkingCover} onClick={() => {
              setCover(null)
              setCoverError('')
            }}>Удалить обложку</button>
          </div>
        </>}
      </div>
      <div className="classes-actions">
        <button className="classes-primary" type="submit" disabled={checkingCover}>{saving ? 'Сохраняем…' : 'Сохранить мероприятие'}</button>
        <button className="classes-secondary" type="button" onClick={onCancel}>Отмена</button>
      </div>
    </fieldset>
    {error && <p role="alert">{error}</p>}
  </form>
}

function EventCard({ event, editing, onEdit }) {
  const date = dateLabel.format(new Date(event.date + 'T00:00:00Z'))

  return <article className="panel class-card">
    <EventCover cover={event.cover} className="event-card-cover" />
    <div className="class-card-meta">
      <span><time dateTime={event.date + 'T' + event.time}>{date} · {event.time}</time></span>
      {event.duration && <span>{event.duration} мин</span>}
      {event.places && <span>Мест: {event.places}</span>}
    </div>
    <h2>{event.name}</h2>
    {event.description && <p className="class-description">{event.description}</p>}
    <button className="classes-secondary" type="button" disabled={editing}
      aria-label={'Редактировать ' + event.name} onClick={onEdit}>Редактировать</button>
  </article>
}

export default function Events() {
  const [events, setEvents] = useState(null)
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState(null)
  const [notice, setNotice] = useState('')
  const [loadError, setLoadError] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    loadEvents()
      .then(items => { if (active) setEvents(items) })
      .catch(() => { if (active) setLoadError(true) })
    return () => { active = false }
  }, [attempt])

  function edit(entry) {
    setNotice('')
    setDraft(entry)
  }

  function update(entry) {
    setEvents(current => [...current.filter(item => item.id !== entry.id), entry])
    setQuery('')
    setDraft(null)
    setNotice('Мероприятие сохранено.')
  }

  const search = query.trim().toLocaleLowerCase('ru')
  const visible = events?.filter(item => item.name.toLocaleLowerCase('ru').includes(search))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time) || a.name.localeCompare(b.name, 'ru'))

  return <div className="classes">
    <div className="panel-head classes-heading">
      <h2>Каталог мероприятий</h2>
      {events && !draft && <button className="classes-primary" type="button" onClick={() => edit(blank)}>Добавить мероприятие</button>}
    </div>
    {notice && <p role="status" className="classes-notice">{notice}</p>}
    {loadError && <div className="panel classes-form">
      <p role="alert">Не удалось загрузить мероприятия из хранилища браузера.</p>
      <div><button className="classes-secondary" type="button" onClick={() => {
        setLoadError(false)
        setAttempt(current => current + 1)
      }}>Повторить</button></div>
    </div>}
    {!events && !loadError && <p className="panel" role="status">Загружаем мероприятия…</p>}
    {draft && <EventForm draft={draft} onSave={update} onCancel={() => setDraft(null)} />}
    {events && <>
      <div className="panel classes-filters">
        <label>Поиск по названию<input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
      </div>
      {visible.length === 0 && <p className="panel">{search ? 'Мероприятия не найдены.' : 'Мероприятий пока нет.'}</p>}
      <div className="classes-grid">
        {visible.map(entry => <EventCard key={entry.id} event={entry} editing={Boolean(draft)} onEdit={() => edit(entry)} />)}
      </div>
    </>}
  </div>
}
