export const DAILY_KEY = 'todo-list:daily'

export const toDateKey = (timestamp) => {
  const d = new Date(timestamp)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export const formatDayLabel = (dateKey) => {
  const today = toDateKey(Date.now())
  const yesterday = toDateKey(Date.now() - 86400000)
  if (dateKey === today) return '今天'
  if (dateKey === yesterday) return '昨天'
  const [, m, d] = dateKey.split('-')
  const weekdays = ['日', '一', '二', '三', '四', '五', '六']
  const wd = weekdays[new Date(dateKey + 'T12:00:00').getDay()]
  return `${Number(m)}月${Number(d)}日 · 周${wd}`
}

export const loadDailyLog = () => {
  try {
    const raw = localStorage.getItem(DAILY_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

export const getSortedDays = (log) =>
  Object.keys(log)
    .filter((k) => log[k]?.length > 0)
    .sort((a, b) => b.localeCompare(a))

export const addToDailyLog = (log, entry) => {
  const key = toDateKey(entry.completedAt)
  const list = log[key] ?? []
  if (list.some((e) => e.id === entry.id)) return log
  return { ...log, [key]: [{ ...entry }, ...list] }
}

export const removeFromDailyLog = (log, id) => {
  let changed = false
  const next = {}
  for (const [day, items] of Object.entries(log)) {
    const filtered = items.filter((e) => e.id !== id)
    if (filtered.length !== items.length) changed = true
    if (filtered.length > 0) next[day] = filtered
  }
  return changed ? next : log
}

export const removeHistoryEntry = (log, dayKey, id, completedAt) => {
  const items = log[dayKey]
  if (!items) return log
  const filtered = items.filter(
    (e) => !(e.id === id && e.completedAt === completedAt),
  )
  if (filtered.length === items.length) return log
  if (filtered.length === 0) {
    const { [dayKey]: _, ...rest } = log
    return rest
  }
  return { ...log, [dayKey]: filtered }
}
