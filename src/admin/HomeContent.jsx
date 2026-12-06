import { useEffect, useState } from 'react'
import { IS_DEV, loadContent, saveSection, subscribe } from '../shared/content'
import TimePicker from './TimePicker.jsx'

const builtIn = ['promo', 'address', 'schedule']

export default function HomeContent() {
  const [sections, setSections] = useState(() => loadContent().home)
  const [draft, setDraft] = useState(null)
  const [notice, setNotice] = useState('')
  const [scheduleRows, setScheduleRows] = useState([])
  const [draggedRowId, setDraggedRowId] = useState(null)

  useEffect(() => subscribe(() => setSections(loadContent().home)), [])

  function persist(updated, message) {
    try {
      saveSection('home', updated)
      setSections(updated)
      setNotice(message + (IS_DEV ? ' Мини-апп обновится сразу.' : ' Без сервера в опубликованный сайт это не попадёт.'))
    } catch (error) {
      setNotice(error.message)
    }
  }

  function save(event) {
    event.preventDefault()
    const form = Object.fromEntries(new FormData(event.currentTarget))
    const id = draft.id ?? crypto.randomUUID()
    const title = String(form.title ?? draft.title).trim()
    let item
    if (id === 'schedule') {
      item = { id, title, entries: scheduleRows.filter(row => row.time.trim() && row.title.trim()).sort((a, b) => a.time.localeCompare(b.time)) }
    } else if (id === 'promo') {
      item = { id, title: draft.title, heading: String(form.heading).trim(), content: String(form.content).trim(), buttonText: String(form.buttonText).trim() }
    } else if (id === 'address') {
      item = { id, title: draft.title, content: String(form.content).trim(), full: String(form.full).trim() }
    } else {
      item = { id, title, content: String(form.content).trim() }
    }
    persist(draft.id ? sections.map(section => section.id === draft.id ? item : section) : [...sections, item], 'Изменения сохранены.')
    setDraft(null)
  }

  function remove(section) {
    if (!window.confirm('Удалить блок «' + section.title + '»?')) return
    persist(sections.filter(item => item.id !== section.id), 'Блок удалён.')
  }

  function moveScheduleRow(targetRowId) {
    setScheduleRows(rows => {
      const updated = [...rows]
      const sourceIndex = updated.findIndex(row => row.id === draggedRowId)
      const targetIndex = updated.findIndex(row => row.id === targetRowId)
      if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) return rows
      const [moved] = updated.splice(sourceIndex, 1)
      updated.splice(targetIndex, 0, moved)
      return updated
    })
    setDraggedRowId(null)
  }

  const isSchedule = draft?.id === 'schedule'
  const isPromo = draft?.id === 'promo'
  const isAddress = draft?.id === 'address'

  return <div className="home-content">
    <div className="panel-head classes-heading">
      <div><h2>Блоки главной страницы</h2><p>{IS_DEV ? 'Режим dev · правки сразу видны в мини-аппе' : 'Без сервера · правки сохраняются только в этом браузере'}</p></div>
      {!draft && <button type="button" className="classes-primary" onClick={() => {
        setDraft({ title: '', content: '' })
        setScheduleRows([])
        setNotice('')
      }}>Добавить элемент</button>}
    </div>
    {notice && <p role="status" className="classes-notice">{notice}</p>}
    {draft && <form key={draft.id ?? 'new'} className="panel home-content-form" onSubmit={save}>
      <h2>{draft.id ? 'Изменить элемент' : 'Новый элемент'}</h2>
      {!isPromo && !isAddress && <label>Название<input name="title" defaultValue={draft.title} required maxLength={100} autoFocus /></label>}
      {isSchedule
        ? <div className="schedule-editor">
          <div className="schedule-table-wrap"><table className="schedule-table">
            <thead><tr><th><span className="visually-hidden">Перемещение</span></th><th>Время</th><th>Название</th><th><span className="visually-hidden">Действия</span></th></tr></thead>
            <tbody>{scheduleRows.map((row, index) => <tr key={row.id}
              className={draggedRowId === row.id ? 'schedule-row-dragging' : ''}
              onDragOver={event => event.preventDefault()}
              onDrop={event => {
                event.preventDefault()
                moveScheduleRow(row.id)
              }}>
              <td><button type="button" className="schedule-drag-handle" draggable
                aria-label={'Перетащить строку ' + (index + 1)} title="Перетащите строку, чтобы изменить порядок"
                onDragStart={event => {
                  event.dataTransfer.effectAllowed = 'move'
                  setDraggedRowId(row.id)
                }}
                onDragEnd={() => setDraggedRowId(null)}>⠿</button></td>
              <td><TimePicker label={'Время, строка ' + (index + 1)} value={row.time} onChange={time => setScheduleRows(rows => rows.map(item => item.id === row.id ? { ...item, time } : item))} /></td>
              <td><input aria-label={'Название, строка ' + (index + 1)} value={row.title} required maxLength={150} onChange={event => setScheduleRows(rows => rows.map(item => item.id === row.id ? { ...item, title: event.target.value } : item))} /></td>
              <td><button type="button" className="classes-secondary" aria-label={'Удалить строку ' + (index + 1)} onClick={() => setScheduleRows(rows => rows.filter(item => item.id !== row.id))}>Удалить</button></td>
            </tr>)}</tbody>
          </table></div>
          <button type="button" className="classes-secondary" onClick={() => setScheduleRows(rows => [...rows, { id: crypto.randomUUID(), time: '', title: '' }])}>Добавить время</button>
        </div>
        : isPromo
          ? <>
            <label>Заголовок на главной<input name="heading" defaultValue={draft.heading} maxLength={100} autoFocus /></label>
            <label>Текст<textarea name="content" rows={5} defaultValue={draft.content} maxLength={600} /></label>
            <label>Текст кнопки (пусто = без кнопки; ведёт на запись на экскурсию)<input name="buttonText" defaultValue={draft.buttonText} maxLength={60} /></label>
          </>
          : isAddress
            ? <>
              <label>Адрес в карточке «Информация» (каждая строка с новой строки)<textarea name="content" rows={4} defaultValue={draft.content} maxLength={300} autoFocus /></label>
              <label>Полный адрес (внизу, под мероприятиями, и для карты)<textarea name="full" rows={3} defaultValue={draft.full} maxLength={300} /></label>
            </>
            : <label>Информация<textarea name="content" rows={5} defaultValue={draft.content} maxLength={3000} /></label>}
      <div className="classes-actions">
        <button className="classes-primary">Сохранить</button>
        <button type="button" className="classes-secondary" onClick={() => setDraft(null)}>Отмена</button>
      </div>
    </form>}
    <div className="home-content-list">
      {sections.map(section => <article className="panel home-content-card" key={section.id}>
        <h2>{section.title}</h2>
        {section.id === 'schedule'
          ? (section.entries?.length
            ? <ul className="schedule-preview">{section.entries.map(entry => <li key={entry.id}><time>{entry.time}</time><span>{entry.title}</span></li>)}</ul>
            : <p>Информация пока не добавлена.</p>)
          : section.id === 'promo'
            ? <p>{[section.heading, section.content, section.buttonText && 'Кнопка: ' + section.buttonText].filter(Boolean).join('\n\n') || 'Информация пока не добавлена.'}</p>
            : <p>{section.content || 'Информация пока не добавлена.'}</p>}
        <div className="classes-actions">
          <button type="button" className="classes-secondary" disabled={Boolean(draft)} onClick={() => {
            setDraft(section)
            setScheduleRows((section.entries ?? []).map(entry => ({ ...entry })))
            setNotice('')
          }}>Изменить</button>
          {!builtIn.includes(section.id) && <button type="button" className="classes-secondary classes-danger" disabled={Boolean(draft)} onClick={() => remove(section)}>Удалить</button>}
        </div>
      </article>)}
    </div>
  </div>
}
