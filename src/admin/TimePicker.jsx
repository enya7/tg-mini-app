const hours = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, '0'))
const minutes = Array.from({ length: 60 }, (_, minute) => String(minute).padStart(2, '0'))

export default function TimePicker({ value = '', onChange, label }) {
  const [hour = '', minute = ''] = value.split(':')

  function update(nextHour, nextMinute) {
    onChange([nextHour, nextMinute].every(Boolean) ? `${nextHour}:${nextMinute}` : '')
  }

  return <div className="time-picker">
    <span className="visually-hidden">{label}</span>
    <select aria-label={label + ', часы'} value={hour} onChange={event => update(event.target.value, minute)} required>
      <option value="" disabled>Часы</option>
      {hours.map(item => <option key={item} value={item}>{item}</option>)}
    </select>
    <span aria-hidden="true">:</span>
    <select aria-label={label + ', минуты'} value={minute} onChange={event => update(hour, event.target.value)} required>
      <option value="" disabled>Минуты</option>
      {minutes.map(item => <option key={item} value={item}>{item}</option>)}
    </select>
  </div>
}
