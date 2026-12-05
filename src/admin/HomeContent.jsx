import { useState } from 'react'
import TimePicker from './TimePicker.jsx'

const storageKey = 'matreshka.admin.demo-home-content'
const defaultSections = [
  { id: 'info', title: 'О центре', content: 'Центр детского развития «Матрёшка»' },
  { id: 'address', title: 'Адрес', content: 'Одинцово, ЖК «Одинцово-1», ул. Рябиновая, д. 5, к. 1, подъезд 3, офис 138' },
  { id: 'schedule', title: 'Распорядок дня', entries: [] },
]

function loadSections() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
    return Array.isArray(saved) ? saved : defaultSections
  } catch {
    return defaultSections
  }
}

export default function HomeContent() {
  const [sections, setSections] = useState(loadSections)
  const [draft, setDraft] = useState(null)
  const [notice, setNotice] = useState('')
  const [scheduleRows, setScheduleRows] = useState([])
  const [draggedRowId, setDraggedRowId] = useState(null)

  function persist(updated) {
    setSections(updated)
    try {
      localStorage.setItem(storageKey, JSON.stringify(updated))
      setNotice('Изменения сохранены.')
    } catch {
      setNotice('Изменения доступны до закрытия страницы, но браузер не сохранил их.')
    }
  }

  function save(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const item = {
      id: draft.id ?? crypto.randomUUID(),
      title: String(form.get('title')).trim(),
      ...(draft.id === 'schedule'
        ? { entries: scheduleRows.filter(row => row.time.trim() && row.title.trim()) }
        : { content: String(form.get('content')).trim() }),
    }
    const updated = draft.id
      ? sections.map(section => section.id === draft.id ? item : section)
      : [...sections, item]
    persist(updated)
    setDraft(null)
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

  return <div className="home-content">
    <div className="panel-head classes-heading">
      <div><h2>Блоки главной страницы</h2><p>Демо-режим · данные сохраняются в этом браузере</p></div>
      {!draft && <button type="button" className="classes-primary" onClick={() => {
        setDraft({ title: '', content: '', entries: [] })
        setScheduleRows([])
        setNotice('')
      }}>Добавить элемент</button>}
    </div>
    {notice && <p role="status" className="classes-notice">{notice}</p>}
    {draft && <form className="panel home-content-form" onSubmit={save}>
      <h2>{draft.id ? 'Изменить элемент' : 'Новый элемент'}</h2>
      <label>Название<input name="title" defaultValue={draft.title} required maxLength={100} autoFocus /></label>
      {draft.id === 'schedule'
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
        : <label>Информация<textarea name="content" rows={5} defaultValue={draft.content} maxLength={3000} /></label>}
      <div className="classes-actions">
        <button className="classes-primary">Сохранить</button>
        <button type="button" className="classes-secondary" onClick={() => setDraft(null)}>Отмена</button>
      </div>
    </form>}
    <div className="home-content-list">
      {sections.map(section => <article className="panel home-content-card" key={section.id}>
        <h2>{section.title}</h2>
        {section.id === 'schedule' && section.entries?.length
          ? <ul className="schedule-preview">{section.entries.map(entry => <li key={entry.id}><time>{entry.time}</time><span>{entry.title}</span></li>)}</ul>
          : <p>{section.content || 'Информация пока не добавлена.'}</p>}
        <button type="button" className="classes-secondary" disabled={Boolean(draft)} onClick={() => {
          setDraft(section)
          setScheduleRows((section.entries ?? []).map(entry => ({ ...entry })))
          setNotice('')
        }}>Изменить</button>
      </article>)}
    </div>
  </div>
}
