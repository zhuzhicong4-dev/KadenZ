import { useEffect, useMemo, useState } from 'react'
import {
  DAILY_KEY,
  addToDailyLog,
  formatDayLabel,
  getSortedDays,
  loadDailyLog,
  removeFromDailyLog,
  removeHistoryEntry,
  toDateKey,
} from './dailyLog'
import './App.css'

const STORAGE_KEY = 'todo-list:v2'
const THEME_KEY = 'todo-list:theme'

const loadTodos = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      const legacy = localStorage.getItem('todo-list:v1')
      if (legacy) {
        const parsed = JSON.parse(legacy)
        return parsed.map((t) => ({
          ...t,
          urgent: false,
          completedAt: t.done ? t.id : null,
        }))
      }
      return []
    }
    return JSON.parse(raw).map((t) => ({
      ...t,
      urgent: t.urgent ?? false,
      completedAt: t.completedAt ?? (t.done ? t.id : null),
    }))
  } catch {
    return []
  }
}

const loadTheme = () => {
  const saved = localStorage.getItem(THEME_KEY)
  if (saved === 'light' || saved === 'dark') return saved
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

const formatTime = (ts) =>
  new Date(ts).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })

export default function App() {
  const [todos, setTodos] = useState(loadTodos)
  const [dailyLog, setDailyLog] = useState(loadDailyLog)
  const [input, setInput] = useState('')
  const [filter, setFilter] = useState('all')
  const [theme, setTheme] = useState(loadTheme)
  const [exitingIds, setExitingIds] = useState(() => new Set())
  const [selectedDay, setSelectedDay] = useState(() => toDateKey(Date.now()))
  const [sidebarOpen, setSidebarOpen] = useState(true)

  const dayKeys = useMemo(() => getSortedDays(dailyLog), [dailyLog])

  useEffect(() => {
    if (dayKeys.length === 0) {
      setSelectedDay(toDateKey(Date.now()))
      return
    }
    if (!dayKeys.includes(selectedDay)) {
      setSelectedDay(dayKeys[0])
    }
  }, [dayKeys, selectedDay])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem(THEME_KEY, theme)
  }, [theme])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(todos))
  }, [todos])

  useEffect(() => {
    localStorage.setItem(DAILY_KEY, JSON.stringify(dailyLog))
  }, [dailyLog])

  useEffect(() => {
    setDailyLog((log) => {
      let next = log
      let changed = false
      for (const t of todos) {
        if (!t.done || !t.completedAt) continue
        const key = toDateKey(t.completedAt)
        if (t.skipDailyLog || log[key]?.some((e) => e.id === t.id)) continue
        next = addToDailyLog(next, {
          id: t.id,
          text: t.text,
          urgent: t.urgent,
          completedAt: t.completedAt,
        })
        changed = true
      }
      return changed ? next : log
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const trimmed = input.trim()
  const canAdd = trimmed.length > 0

  const addTodo = (e) => {
    e.preventDefault()
    if (!canAdd) return
    setTodos([
      { id: Date.now(), text: trimmed, done: false, urgent: false, completedAt: null },
      ...todos,
    ])
    setInput('')
  }

  const toggleTodo = (id) => {
    const todo = todos.find((t) => t.id === id)
    if (!todo) return

    if (!todo.done) {
      const completedAt = Date.now()
      const entry = { id, text: todo.text, urgent: todo.urgent, completedAt }
      setTodos(
        todos.map((t) =>
          t.id === id
            ? { ...t, done: true, completedAt, skipDailyLog: false }
            : t,
        ),
      )
      setDailyLog((log) => addToDailyLog(log, entry))
      setSelectedDay(toDateKey(completedAt))
      return
    }

    setTodos(
      todos.map((t) =>
        t.id === id ? { ...t, done: false, completedAt: null } : t,
      ),
    )
    setDailyLog((log) => removeFromDailyLog(log, id))
  }

  const toggleUrgent = (id) =>
    setTodos(todos.map((t) => (t.id === id ? { ...t, urgent: !t.urgent } : t)))

  const removeTodo = (id) => {
    setExitingIds((prev) => new Set(prev).add(id))
    setTimeout(() => {
      setTodos((list) => list.filter((t) => t.id !== id))
      setExitingIds((prev) => {
        const next = new Set(prev)
        next.delete(id)
        return next
      })
    }, 300)
  }

  const clearCompleted = () => {
    setTodos(todos.filter((t) => !t.done))
  }

  const deleteHistoryEntry = (dayKey, id, completedAt) => {
    setDailyLog((log) => removeHistoryEntry(log, dayKey, id, completedAt))
    setTodos((list) =>
      list.map((t) =>
        t.id === id && t.completedAt === completedAt
          ? { ...t, skipDailyLog: true }
          : t,
      ),
    )
  }

  const visible = useMemo(() => {
    if (filter === 'active') return todos.filter((t) => !t.done)
    if (filter === 'completed') return todos.filter((t) => t.done)
    return todos
  }, [todos, filter])

  const remaining = todos.filter((t) => !t.done).length
  const selectedEntries = dailyLog[selectedDay] ?? []
  const todayKey = toDateKey(Date.now())

  return (
    <div className={`layout${sidebarOpen ? '' : ' sidebar-collapsed'}`}>
      <aside className={`sidebar${sidebarOpen ? ' open' : ''}`}>
        <div className="sidebar-header">
          <h2>每日记录</h2>
          <button
            type="button"
            className="sidebar-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="收起侧边栏"
          >
            ‹
          </button>
        </div>

        <ul className="day-list">
          {dayKeys.length === 0 && (
            <li className="day-empty">完成任务后会出现在这里</li>
          )}
          {dayKeys.map((key) => (
            <li key={key}>
              <button
                type="button"
                className={`day-btn${selectedDay === key ? ' active' : ''}`}
                onClick={() => setSelectedDay(key)}
              >
                <span className="day-label">{formatDayLabel(key)}</span>
                <span className="day-count">{dailyLog[key].length}</span>
              </button>
            </li>
          ))}
        </ul>

        <div className="day-detail">
          <h3>{formatDayLabel(selectedDay)}</h3>
          <p className="day-summary">
            共完成 {selectedEntries.length} 项
            {selectedDay === todayKey && ' · 今日'}
          </p>
          <ul className="history-list">
            {selectedEntries.length === 0 && (
              <li className="history-empty">这一天还没有完成的任务</li>
            )}
            {selectedEntries.map((e) => (
              <li key={`${e.id}-${e.completedAt}`} className="history-item">
                {e.urgent && <span className="urgent-dot" aria-hidden />}
                <span className="history-text status-done">{e.text}</span>
                <time className="history-time">{formatTime(e.completedAt)}</time>
                <button
                  type="button"
                  className="history-delete"
                  onClick={() =>
                    deleteHistoryEntry(selectedDay, e.id, e.completedAt)
                  }
                  aria-label="删除记录"
                  title="删除记录"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <div className="main-wrap">
        {!sidebarOpen && (
          <button
            type="button"
            className="sidebar-open-btn"
            onClick={() => setSidebarOpen(true)}
            aria-label="展开每日记录"
          >
            记录
          </button>
        )}

        <div className="app">
          <header className="app-header">
            <h1>Todo</h1>
            <button
              type="button"
              className="theme-toggle"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? '切换浅色模式' : '切换深色模式'}
              title={theme === 'dark' ? '浅色模式' : '深色模式'}
            >
              {theme === 'dark' ? '☀' : '☾'}
            </button>
          </header>

          <form className="add-form" onSubmit={addTodo}>
            <input
              type="text"
              placeholder="添加任务，回车确认..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !canAdd) e.preventDefault()
              }}
              autoFocus
            />
            <button type="submit" disabled={!canAdd}>
              添加
            </button>
          </form>

          <div className="filters">
            {['all', 'active', 'completed'].map((f) => (
              <button
                key={f}
                type="button"
                className={filter === f ? 'active' : ''}
                onClick={() => setFilter(f)}
              >
                {f === 'all' ? '全部' : f === 'active' ? '未完成' : '已完成'}
              </button>
            ))}
          </div>

          <ul className="todo-list">
            {visible.length === 0 && <li className="empty">暂无任务</li>}
            {visible.map((t) => (
              <li
                key={t.id}
                className={`todo-item${t.done ? ' done' : ''}${exitingIds.has(t.id) ? ' exiting' : ''}`}
              >
                <label>
                  <input
                    type="checkbox"
                    checked={t.done}
                    onChange={() => toggleTodo(t.id)}
                  />
                  <span className="todo-text-wrap">
                    {t.urgent && <span className="urgent-dot" aria-hidden />}
                    <span
                      className={`todo-text${t.done ? ' status-done' : ' status-active'}`}
                    >
                      {t.text}
                    </span>
                  </span>
                </label>
                <div className="todo-actions">
                  <button
                    type="button"
                    className={`urgent-btn${t.urgent ? ' active' : ''}`}
                    onClick={() => toggleUrgent(t.id)}
                    title={t.urgent ? '取消紧急' : '标为紧急'}
                    aria-label={t.urgent ? '取消紧急' : '标为紧急'}
                  >
                    ●
                  </button>
                  <button
                    type="button"
                    className="delete"
                    onClick={() => removeTodo(t.id)}
                    aria-label="删除"
                  >
                    ×
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <div className="footer">
            <span>剩余 {remaining} 项</span>
            <button
              type="button"
              onClick={clearCompleted}
              disabled={remaining === todos.length}
            >
              清除已完成
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
