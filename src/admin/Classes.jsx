import { useEffect, useState } from 'react'

import { ageGroups } from '../classCatalog'
import { IS_DEV, loadContent, saveSection, subscribe } from '../shared/content'

const ages = ageGroups.map(group => group.label)
const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const blank = { name: '', age: '', badge: '', teacher: '', duration: '', price: '', description: '', slots: [] }
const validTime = time => /^([01]\d|2[0-3]):[0-5]\d$/.test(time)
const dayIndex = name => weekdays.findIndex(day => day.toLowerCase() === name.trim().toLowerCase()) + 1

// «Пн-Пт 10:00, 11:00» / «Чт 19:00» -> [{ day, time }]; возвращает { slots } или { error }
function parseSchedule(text) {
  const slots = []
  for (const line of text.split('\n').map(item => item.trim()).filter(Boolean)) {
    const match = line.match(/^([А-Яа-я]{2}(?:\s*[-–]\s*[А-Яа-я]{2})?(?:\s*,\s*[А-Яа-я]{2}(?:\s*[-–]\s*[А-Яа-я]{2})?)*)\s+(.+)$/)
    if (!match) return { error: 'Строка «' + line + '» не понятна. Пример: Чт 19:00 или Пн-Пт 10:00, 16:00' }
    const days = []
    for (const part of match[1].split(',')) {
      const [from, to = part] = part.split(/[-–]/)
      const start = dayIndex(from)
      const end = dayIndex(to)
      if (!start || !end || end < start) return { error: 'Не понятны дни в строке «' + line + '». Используйте Пн, Вт, Ср, Чт, Пт, Сб, Вс.' }
      for (let day = start; day <= end; day++) days.push(day)
    }
    const times = match[2].split(/[,;\s]+/).filter(Boolean)
    if (times.some(time => !validTime(time))) return { error: 'Время в строке «' + line + '» указывайте как 10:00.' }
    days.forEach(day => times.forEach(time => slots.push({ day, time })))
  }
  return { slots }
}

// Обратная операция: дни с одинаковым временем объединяются в одну строку
function formatSchedule(slots = []) {
  const byDay = weekdays.map((_, index) => [...new Set(slots.filter(slot => slot.day === index + 1).map(slot => slot.time))].sort())
  const groups = new Map()
  byDay.forEach((times, index) => {
    if (!times.length) return
    const key = times.join(', ')
    groups.set(key, [...(groups.get(key) ?? []), index + 1])
  })
  return [...groups].map(([times, days]) => {
    const parts = []
    for (let i = 0; i < days.length; i++) {
      let j = i
      while (days[j + 1] === days[j] + 1) j++
      parts.push(j - i >= 2 ? weekdays[days[i] - 1] + '-' + weekdays[days[j] - 1] : days.slice(i, j + 1).map(day => weekdays[day - 1]).join(', '))
      i = j
    }
    return parts.join(', ') + ' ' + times
  }).join('\n')
}

export default function Classes({ editId }) {
  const [classes, setClasses] = useState(() => loadContent().classes)
  const [age, setAge] = useState('')
  const [teacher, setTeacher] = useState('')
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState(() => classes.find(item => item.id === editId) ?? null)
  const [notice, setNotice] = useState('')

  useEffect(() => subscribe(() => setClasses(loadContent().classes)), [])

  const availableAges = [...new Set([...ages, ...classes.map(item => item.age).filter(Boolean)])]
  const draftAges = draft?.age && !ages.includes(draft.age) ? [...ages, draft.age] : ages
  const teachers = [...new Set(classes.map(item => item.teacher).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ru'))
  const visible = classes.filter(item =>
    (!age || item.age === age) &&
    (!teacher || item.teacher === teacher) &&
    item.name.toLocaleLowerCase('ru').includes(query.trim().toLocaleLowerCase('ru'))
  )

  function open(item) {
    setDraft(item)
    setNotice('')
  }

  function persist(updated, message) {
    try {
      saveSection('classes', updated)
      setClasses(updated)
      setNotice(message + (IS_DEV ? ' Мини-апп обновится сразу.' : ''))
    } catch (error) {
      setNotice(error.message)
    }
  }

  function save(event) {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    const name = data.name.trim()
    if (!name) return setNotice('Введите название занятия.')
    const parsed = parseSchedule(data.schedule)
    if (parsed.error) return setNotice(parsed.error)
    const entry = {
      ...draft,
      name,
      age: data.age,
      badge: data.badge.trim(),
      teacher: data.teacher.trim(),
      duration: data.duration,
      price: data.price.trim(),
      description: data.description.trim(),
      slots: parsed.slots,
      id: draft.id ?? crypto.randomUUID(),
    }
    persist(draft.id ? classes.map(item => item.id === draft.id ? entry : item) : [...classes, entry], 'Занятие сохранено.')
    setAge('')
    setTeacher('')
    setQuery('')
    setDraft(null)
  }

  function remove(item) {
    if (!window.confirm('Удалить занятие «' + item.name + '»?')) return
    persist(classes.filter(entry => entry.id !== item.id), 'Занятие удалено.')
  }

  return <div className="classes">
    <div className="panel-head classes-heading">
      <div><h2>Каталог занятий</h2><p>{classes.length} в каталоге</p></div>
      {!draft && <button type="button" className="classes-primary" onClick={() => open(blank)}>Добавить занятие</button>}
    </div>
    {notice && <p role="status" className="classes-notice">{notice}</p>}
    {draft && <form key={draft.id ?? 'new'} className="panel classes-form" onSubmit={save}>
      <h2>{draft.id ? 'Редактирование занятия' : 'Новое занятие'}</h2>
      <div className="classes-fields">
        <label>Название<input name="name" defaultValue={draft.name} required maxLength={100} autoFocus /></label>
        <label>Возрастная группа<select name="age" defaultValue={draft.age} required>
          <option value="" disabled>Выбрать группу</option>
          {draftAges.map(group => <option key={group}>{group}</option>)}
        </select></label>
        <label>Метка возраста (например, 4+)<input name="badge" defaultValue={draft.badge} maxLength={10} /></label>
        <label>Стоимость<input name="price" defaultValue={draft.price} maxLength={60} placeholder="Например, 750 ₽ / занятие" /></label>
        <label>Преподаватель<input name="teacher" defaultValue={draft.teacher} list="class-teachers" maxLength={100} /></label>
        <datalist id="class-teachers">{teachers.map(name => <option key={name} value={name} />)}</datalist>
        <label>Длительность, мин<input name="duration" type="number" min="1" step="1" defaultValue={draft.duration} /></label>
        <label>Дни и время (по строке на день или группу дней)<textarea name="schedule" rows={3} defaultValue={formatSchedule(draft.slots)} placeholder={'Пн-Пт 10:00, 16:00\nСб 11:00'} /></label>
      </div>
      <label>Описание (каждая строка станет пунктом в мини-аппе)<textarea name="description" rows={3} maxLength={1000} defaultValue={draft.description} /></label>
      <div className="classes-actions">
        <button type="submit" className="classes-primary">Сохранить занятие</button>
        <button type="button" className="classes-secondary" onClick={() => {
          setDraft(null)
          setNotice('')
        }}>Отмена</button>
      </div>
    </form>}
    <div className="panel classes-filters">
      <label>Поиск по названию<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Например, шахматы" /></label>
      <label>Возрастная группа<select value={age} onChange={event => setAge(event.target.value)}>
        <option value="">Все группы</option>
        {availableAges.map(group => <option key={group}>{group}</option>)}
      </select></label>
      <label>Преподаватель<select value={teacher} onChange={event => setTeacher(event.target.value)}>
        <option value="">Все преподаватели</option>
        {teachers.map(name => <option key={name}>{name}</option>)}
      </select></label>
    </div>
    {visible.length === 0 && <p className="panel">По этим фильтрам занятий нет.</p>}
    <div className="classes-grid">
      {visible.map(item => <article className="panel class-card" key={item.id}>
        <div className="class-card-meta"><span>{item.age}</span>{item.duration && <span>{item.duration} мин</span>}</div>
        <h2>{item.name}</h2>
        {item.teacher && <p>Преподаватель · {item.teacher}</p>}
        {item.price && <p>{item.price}</p>}
        <p className="class-schedule">{formatSchedule(item.slots).replace(/\n/g, ' · ') || 'Дни и время не указаны'}</p>
        {item.description && <p className="class-description">{item.description}</p>}
        <div className="classes-actions">
          <button type="button" className="classes-secondary" aria-label={'Редактировать ' + item.name}
            disabled={Boolean(draft)} onClick={() => open(item)}>Редактировать</button>
          <button type="button" className="classes-secondary classes-danger" aria-label={'Удалить ' + item.name}
            disabled={Boolean(draft)} onClick={() => remove(item)}>Удалить</button>
        </div>
      </article>)}
    </div>
  </div>
}
