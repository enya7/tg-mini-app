import { useEffect, useState } from 'react'
import { fetchFormats, formats, saveFormat, weekdays } from '../visitFormats'

const categories = { tour: 'Экскурсии', specialist: 'Консультации' }

function ScheduleSlot({ slot, index, onRemove }) {
  const weekly = /^[1-7]$/.test(slot.day)
  return <div className="visit-slot">
    {weekly
      ? <label>День недели<select name="day" defaultValue={slot.day} required>
        {weekdays.map((day, index) => <option key={day} value={index + 1}>{day}</option>)}
      </select></label>
      : <label>Дата<input name="day" type="date" defaultValue={slot.day} required /></label>}
    <label>Время (МСК)<input name="time" type="time" defaultValue={slot.time} required /></label>
    <button type="button" className="classes-secondary" aria-label={'Удалить время ' + (index + 1)} onClick={onRemove}>Удалить</button>
  </div>
}

function FormatEditor({ format, onSave, onCancel }) {
  const [slots, setSlots] = useState(() => format.slots.map((slot, index) => ({ ...slot, key: index })))
  const [nextKey, setNextKey] = useState(slots.length)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')

  function addSlot(day) {
    setSlots(current => [...current, { day, time: '', key: nextKey }])
    setNextKey(nextKey + 1)
  }

  async function save(event) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const title = data.get('title').trim()
    const description = data.get('description').trim()
    const times = data.getAll('time')
    const updatedSlots = data.getAll('day').map((day, index) => ({ day, time: times[index] }))
    if (!title || !description) {
      setNotice('Введите название и описание.')
      return
    }
    if (new Set(updatedSlots.map(slot => slot.day + ' ' + slot.time)).size !== updatedSlots.length) {
      setNotice('Удалите повторяющиеся даты или дни недели с тем же временем.')
      return
    }
    setSaving(true)
    setNotice('')
    try {
      onSave(await saveFormat({ id: format.id, title, description, slots: updatedSlots, revision: format.revision ?? 0 }, data.get('key')))
    } catch (error) {
      setNotice(error.message)
    } finally {
      setSaving(false)
    }
  }

  return <form className="panel classes-form" onSubmit={save}>
    <h2>Редактирование</h2>
    <fieldset className="visit-fields" disabled={saving}>
      <label>Название<input name="title" defaultValue={format.title} maxLength={100} required /></label>
      <label>Описание<textarea name="description" defaultValue={format.description} rows={3} maxLength={1000} required /></label>
      <fieldset className="visit-fields">
        <legend>Расписание</legend>
        {slots.length === 0 && <p>Запись закрыта.</p>}
        {slots.map((slot, index) => <ScheduleSlot key={slot.key} slot={slot} index={index}
          onRemove={() => setSlots(current => current.filter(item => item.key !== slot.key))} />)}
        <div className="classes-actions">
          <button type="button" className="classes-secondary" disabled={slots.length >= 100} onClick={() => addSlot('1')}>Добавить еженедельное время</button>
          <button type="button" className="classes-secondary" disabled={slots.length >= 100} onClick={() => addSlot('')}>Добавить разовую дату</button>
        </div>
      </fieldset>
      <label>Ключ доступа<input name="key" type="password" autoComplete="off" required /></label>
      <div className="classes-actions">
        <button type="submit" className="classes-primary">Сохранить</button>
        <button type="button" className="classes-secondary" onClick={onCancel}>Отмена</button>
      </div>
    </fieldset>
    {saving && <p role="status">Сохраняем…</p>}
    {notice && <p role="alert">{notice}</p>}
  </form>
}

export default function VisitFormats() {
  const [saved, setSaved] = useState(null)
  const [filter, setFilter] = useState('')
  const [draft, setDraft] = useState(null)
  const [notice, setNotice] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    fetchFormats(null, controller.signal)
      .then(data => setSaved(data.formats))
      .catch(error => {
        if (!controller.signal.aborted) setNotice(error.message)
      })
    return () => controller.abort()
  }, [attempt])

  const visible = formats
    .filter(format => !filter || format.kind === filter)
    .map(format => ({ ...format, ...saved?.[format.id] }))

  return <div className="classes">
    <div className="panel classes-form">
      <label>Категория<select value={filter} onChange={event => setFilter(event.target.value)}>
        <option value="">Все</option>
        {Object.entries(categories).map(([kind, label]) => <option key={kind} value={kind}>{label}</option>)}
      </select></label>
      {!saved && !notice && <p role="status">Загружаем расписание…</p>}
      {notice && <p role="status">{notice}</p>}
      {!saved && notice && <button type="button" className="classes-secondary" onClick={() => {
        setNotice('')
        setAttempt(current => current + 1)
      }}>Повторить загрузку</button>}
    </div>
    {draft && <FormatEditor key={draft.id} format={draft} onCancel={() => setDraft(null)} onSave={format => {
      setSaved(current => ({ ...current, [format.id]: format }))
      setDraft(null)
      setNotice('Изменения сохранены.')
    }} />}
    <div className="classes-grid">
      {visible.map(format => <article className="panel class-card" key={format.id}>
        <div className="class-card-meta"><span>{categories[format.kind]}</span></div>
        <h2>{format.title}</h2>
        <p className="class-description">{format.description}</p>
        <ul className="visit-times">
          {format.slots.map(({ day, time }) => <li key={day + time}>{weekdays[Number(day) - 1] ?? day} · {time}</li>)}
        </ul>
        {format.slots.length === 0 && <p>Запись закрыта.</p>}
        <button type="button" className="classes-secondary" disabled={!saved || Boolean(draft)}
          aria-label={'Редактировать: ' + format.title} onClick={() => {
            setDraft(format)
            setNotice('')
          }}>Редактировать</button>
      </article>)}
    </div>
  </div>
}
