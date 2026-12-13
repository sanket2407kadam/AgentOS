import { useEffect, useState } from 'react'
import { BrowserRouter, Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import {
  Activity, ArrowRight, Bot, ChartNoAxesCombined, Check, ChevronDown, CircleCheck,
  Database, Layers3, LayoutDashboard, LogOut, Menu, Plus, Search, Settings,
  ShieldCheck, Sparkles, Users, Workflow, X, Zap
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis
} from 'recharts'
import axios from 'axios'
import './App.css'

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api/v1' })
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('agentos_access')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const request = error.config
    const refresh = localStorage.getItem('agentos_refresh')
    if (error.response?.status === 401 && refresh && !request._retry) {
      request._retry = true
      try {
        const { data } = await axios.post(
          `${import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api/v1'}/auth/refresh/`,
          { refresh },
        )
        localStorage.setItem('agentos_access', data.access)
        request.headers.Authorization = `Bearer ${data.access}`
        return api.request(request)
      } catch {
        localStorage.removeItem('agentos_access')
        localStorage.removeItem('agentos_refresh')
        localStorage.removeItem('agentos_is_admin')
      }
    }
    return Promise.reject(error)
  },
)

function AuthGate() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null)

  useEffect(() => {
    if (!localStorage.getItem('agentos_access')) {
      setAuthenticated(false)
      return
    }
    api.get('/auth/me/')
      .then(() => setAuthenticated(true))
      .catch(() => {
        localStorage.removeItem('agentos_access')
        localStorage.removeItem('agentos_refresh')
        localStorage.removeItem('agentos_is_admin')
        setAuthenticated(false)
      })
  }, [])

  if (authenticated === null) return <div className="auth-loading">Checking session...</div>
  return authenticated ? <Shell /> : <Navigate to="/login" replace />
}

function Shell() {
  const [open, setOpen] = useState(true)
  const [organizationName, setOrganizationName] = useState('Personal workspace')
  const [username, setUsername] = useState('User')
  const location = useLocation()
  const navigate = useNavigate()
  useEffect(() => {
    api.get('/auth/me/').then(({ data }) => setUsername(data.first_name || data.username)).catch(() => {})
    api.get('/organizations/').then(({ data }) => {
      const organizations = data.results ?? data
      if (organizations?.[0]) setOrganizationName(organizations[0].name)
    }).catch(() => {})
  }, [])
  const baseLinks = [
    ['Dashboard', '/dashboard', LayoutDashboard],
    ['Agents', '/agents', Bot],
    ['Workflows', '/workflows', Layers3],
    ['Tasks', '/tasks', Activity],
    ['Knowledge', '/knowledge', Database],
    ['Approvals', '/approvals', ShieldCheck],
    ['Analytics', '/analytics', ChartNoAxesCombined],
  ] as const
  const dashboardLinks = baseLinks.map(([label, path, Icon]) => [label, `/dashboard${path === '/dashboard' ? '' : path}`, Icon] as const)
  const isAdmin = localStorage.getItem('agentos_is_admin') === 'true'
  const links = isAdmin
    ? ([['Admin', '/dashboard/admin', ShieldCheck], ...dashboardLinks] as const)
    : dashboardLinks

  if (isAdmin && location.pathname.startsWith('/dashboard/admin')) {
    return (
      <AdminShell
        username={username}
        organizationName={organizationName}
        onLogout={() => {
          localStorage.clear()
          navigate('/login')
        }}
      />
    )
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${open ? '' : 'collapsed'}`}>
        <div className="brand">
          <div className="brand-mark"><Activity size={18} /></div>
          {open && <span>Agent<span>OS</span></span>}
        </div>
        <nav>
          {links.map(([label, to, Icon]) => (
            <NavLink key={to} to={to} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              <Icon size={18} /><span>{label}</span>
              {label === 'Approvals' && <b>3</b>}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <NavLink to="/dashboard/team" className="nav-item"><Users size={18} /><span>Team</span></NavLink>
          <NavLink to="/dashboard/settings" className="nav-item"><Settings size={18} /><span>Settings</span></NavLink>
          <button className="nav-item logout" onClick={() => { localStorage.clear(); navigate('/login') }}>
            <LogOut size={18} /><span>Log out</span>
          </button>
        </div>
      </aside>

      <main>
        <header className="topbar">
          <button className="icon-button" aria-label="Toggle navigation" onClick={() => setOpen(!open)}>
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
          <div className="search"><Search size={16} /><input aria-label="Search" placeholder="Search agents, tasks, workflows..." /></div>
          <button className="profile-select" aria-label="Open user profile">
            <span className="profile-copy">
              <strong>{username}</strong>
              <small>{organizationName}</small>
            </span>
            <ChevronDown size={15} />
          </button>
          <div className="avatar">{username.slice(0, 2).toUpperCase()}</div>
        </header>
        <div className="content">
          <Routes>
            <Route path="" element={<Dashboard />} />
            <Route path="admin" element={isAdmin ? <AdminDashboard /> : <Navigate to="/dashboard" replace />} />
            <Route path="agents" element={<Agents />} />
            <Route path="workflows" element={<Workflows />} />
            <Route path="tasks" element={<Tasks />} />
            <Route path="knowledge" element={<Knowledge />} />
            <Route path="approvals" element={<Approvals />} />
            <Route path="analytics" element={<Analytics />} />
            <Route path="team" element={<Placeholder title="Team Management" />} />
            <Route path="settings" element={<AISettings />} />
          </Routes>
        </div>
      </main>
    </div>
  )
}

function AdminShell({
  username,
  organizationName,
  onLogout,
}: {
  username: string
  organizationName: string
  onLogout: () => void
}) {
  const navigate = useNavigate()

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <Link className="admin-brand" to="/dashboard/admin">
          <span className="brand-mark"><ShieldCheck size={18} /></span>
          <span><strong>AgentOS</strong><small>CONTROL CENTER</small></span>
        </Link>
        <div className="admin-nav-label">PLATFORM</div>
        <nav className="admin-nav">
          <NavLink to="/dashboard/admin" end className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}>
            <LayoutDashboard size={18} /> Overview
          </NavLink>
          <a className="admin-nav-item" href="#admin-operations"><Activity size={18} /> AI operations</a>
          <a className="admin-nav-item" href="#admin-users"><Users size={18} /> Users & access</a>
          <a className="admin-nav-item" href="#admin-workspaces"><Database size={18} /> Workspaces</a>
        </nav>
        <div className="admin-sidebar-bottom">
          <div className="admin-identity">
            <div className="admin-user-avatar">{username.slice(0, 2).toUpperCase()}</div>
            <div><strong>{username}</strong><span>Platform admin</span></div>
          </div>
          <button className="admin-nav-item" onClick={() => navigate('/dashboard')}><LayoutDashboard size={18} /> User workspace</button>
          <button className="admin-nav-item admin-logout" onClick={onLogout}><LogOut size={18} /> Sign out</button>
        </div>
      </aside>
      <main className="admin-main">
        <header className="admin-topbar">
          <div><span>AgentOS</span><b>/</b><strong>Administration</strong></div>
          <div className="admin-topbar-right">
            <span className="admin-topbar-workspace"><Database size={15} /> {organizationName}</span>
            <span className="admin-topbar-badge"><ShieldCheck size={14} /> Admin</span>
          </div>
        </header>
        <div className="admin-content">
          <AdminDashboard />
        </div>
      </main>
    </div>
  )
}

function Dashboard() {
  const [prompt, setPrompt] = useState('')
  const [running, setRunning] = useState(false)
  const [notice, setNotice] = useState('')
  const [agents, setAgents] = useState<Array<{id: string; name: string; role: string; enabled: boolean}>>([])
  const [selectedAgent, setSelectedAgent] = useState('')
  const [username, setUsername] = useState('there')
  const [metrics, setMetrics] = useState({
    active_agents: 0,
    tasks_completed: 0,
    running_workflows: 0,
    pending_tasks: 0,
    activity: [] as Array<{name: string; completed: number}>,
  })
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null)

  useEffect(() => {
    api.get('/auth/me/').then(({ data }) => setUsername(data.first_name || data.username)).catch(() => {})
    api.get('/analytics/dashboard/').then(({ data }) => setMetrics(data)).catch(() => {})
    api.get('/agents/').then(({data}) => {
      const rows = (data.results ?? data).filter((agent: {enabled: boolean}) => agent.enabled)
      setAgents(rows)
      setSelectedAgent(rows[0]?.id ?? '')
    }).catch(() => {})
    api.get('/ai/status/').then(({data}) => setAiConfigured(data.configured)).catch(() => setAiConfigured(false))
  }, [])

  async function submitTask() {
    if (!prompt.trim()) return
    if (!localStorage.getItem('agentos_access')) {
      setNotice('Sign in to submit tasks to the AgentOS backend.')
      setRunning(false)
      return
    }
    setRunning(true)
    setNotice('')
    try {
      const { data: task } = await api.post('/tasks/', {
        title: prompt.slice(0, 80),
        description: prompt,
        priority: 'medium',
        organization: await getOrganization(),
      })
      const { data: result } = await api.post(`/tasks/${task.id}/run/`, {
        agent_id: selectedAgent || undefined,
      })
      setNotice(result.status === 'approval'
        ? 'AI completed the task; its proposed external action is waiting for your approval.'
        : 'AI task completed. Open Tasks to review the answer.')
      setPrompt('')
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        setNotice('Your session has expired. Please sign in again.')
      } else if (axios.isAxiosError(error) && error.response?.data?.detail) {
        const detail = error.response.data.detail
        setNotice(detail.includes('no remaining API credits')
          ? 'OpenAI has no remaining API credits. Add credits to the OpenAI account or use another provider key.'
          : detail)
      } else if (axios.isAxiosError(error) && error.response) {
        setNotice('The task could not be submitted. Review the API validation response and try again.')
      } else {
        setNotice('The AgentOS API is unavailable. Please verify the Django server is running.')
      }
    } finally {
      setRunning(false)
    }
  }

  async function getOrganization() {
    const { data } = await api.get('/organizations/')
    const org = data.results?.[0] ?? data[0]
    if (!org) throw new Error('No organization')
    return org.id
  }

  return (
    <>
      <div className="page-heading">
        <div><p className="eyebrow">OVERVIEW</p><h1>Good morning, {username}</h1></div>
        <button className="primary" onClick={() => document.getElementById('task-input')?.focus()}><Plus size={17} /> New task</button>
      </div>

      <section className="composer">
        <div className="composer-icon"><Bot size={20} /></div>
        <div className="composer-content">
          <textarea id="task-input" value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Describe a task for your AI team..." />
          <div className="composer-controls">
            <label>
              AI agent
              <select value={selectedAgent} onChange={(e) => setSelectedAgent(e.target.value)} disabled={!agents.length}>
                {!agents.length && <option value="">No enabled agents</option>}
                {agents.map((agent) => <option key={agent.id} value={agent.id}>{agent.name} — {agent.role}</option>)}
              </select>
            </label>
            <button className="send" onClick={submitTask} disabled={running}>{running ? 'Running...' : 'Run with AI'}</button>
          </div>
        </div>
      </section>
      {notice && <div className="notice">{notice}</div>}
      {aiConfigured === false && <div className="notice ai-warning">AI provider is not configured. Set <code>OPENAI_API_KEY</code> in the backend environment and restart the API before running tasks.</div>}

      <div className="metrics">
        {[
          ['Active agents', String(metrics.active_agents), 'Enabled agents', Bot],
          ['Tasks completed', String(metrics.tasks_completed), 'All-time completed', CircleCheck],
          ['Running workflows', String(metrics.running_workflows), `${metrics.pending_tasks} awaiting approval`, Activity],
          ['Pending approvals', String(metrics.pending_tasks), 'Human review required', ChartNoAxesCombined],
        ].map(([label, value, detail, Icon]) => {
          const MetricIcon = Icon as LucideIcon
          return (
            <article className="metric-card" key={String(label)}>
              <div className="metric-icon"><MetricIcon size={18} /></div>
              <p>{String(label)}</p><strong>{String(value)}</strong><span>{String(detail)}</span>
            </article>
          )
        })}
      </div>

      <div className="dashboard-grid">
        <article className="panel chart-panel">
          <div className="panel-heading"><div><p>Task performance</p><h2>Execution activity</h2></div><button>Last 7 days <ChevronDown size={14} /></button></div>
          <ResponsiveContainer width="100%" height={230}>
            <AreaChart data={metrics.activity}>
              <defs><linearGradient id="completed" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#766ef3" stopOpacity={0.35}/><stop offset="95%" stopColor="#766ef3" stopOpacity={0}/></linearGradient></defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#25263a" vertical={false} />
              <XAxis dataKey="name" stroke="#77798f" tickLine={false} axisLine={false} />
              <YAxis stroke="#77798f" tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ background: '#171825', border: '1px solid #303249', borderRadius: 10 }} />
              <Area type="monotone" dataKey="completed" stroke="#8c82ff" fill="url(#completed)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </article>

        <article className="panel activity-panel">
          <div className="panel-heading"><div><p>Live</p><h2>Agent activity</h2></div><button className="ghost-button">View all</button></div>
          {agents.slice(0, 4).map((agent) => (
            <div className="activity-row" key={agent.name}>
              <div className="agent-avatar" style={{ background: '#7c73ff22', color: '#9b94ff' }}>{agent.name[0]}</div>
              <div><strong>{agent.name}</strong><span>{agent.role}</span></div>
              <div className="live-status"><i className={agent.enabled ? '' : 'paused'} />{agent.enabled ? 'Active' : 'Paused'}</div>
            </div>
          ))}
          {!agents.length && <div className="empty-activity">No agents configured yet.</div>}
        </article>
      </div>
    </>
  )
}

function Agents() {
  const [agents, setAgents] = useState<Array<{name:string;role:string;status:string;runs:number;accent:string}>>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [role, setRole] = useState('research')
  const [description, setDescription] = useState('')
  const [organization, setOrganization] = useState('')
  async function loadAgents() {
    setError('')
    try {
      const [{ data }, { data: orgs }] = await Promise.all([api.get('/agents/'), api.get('/organizations/')])
      const rows = data.results ?? data
      setAgents(rows.map((row: { name: string; role: string; enabled: boolean }) => ({
        name: row.name,
        role: row.role,
        status: row.enabled ? 'Active' : 'Paused',
        runs: 0,
        accent: '#7c73ff',
      })))
      const orgRows = orgs.results ?? orgs
      setOrganization(orgRows[0]?.id ?? '')
    } catch {
      setError('Could not load agents. Check your connection and sign-in.')
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    void loadAgents()
  }, [])
  async function createAgent(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    try {
      await api.post('/agents/', {
        organization,
        name,
        role,
        description,
        model: 'gpt-4o-mini',
        system_instructions: description,
      })
      setCreating(false)
      setName('')
      setDescription('')
      await loadAgents()
    } catch (error) {
      setError(axios.isAxiosError(error) ? JSON.stringify(error.response?.data ?? error.message) : 'Could not create agent.')
    }
  }
  return (
    <>
      <div className="page-heading">
        <div><p className="eyebrow">AI WORKFORCE</p><h1>Agents</h1></div>
        <button className="primary" onClick={() => setCreating(true)}><Plus size={17} /> Create agent</button>
      </div>
      {error && <div className="notice">{error}</div>}
      {creating && <form className="panel editor-form" onSubmit={createAgent}>
        <h2>Configure an agent</h2>
        <label>Name<input value={name} onChange={e => setName(e.target.value)} required /></label>
        <label>Role<select value={role} onChange={e => setRole(e.target.value)}>{['orchestrator','research','analyst','report','qa','communication'].map(value => <option key={value} value={value}>{value}</option>)}</select></label>
        <label>Description / system instructions<textarea value={description} onChange={e => setDescription(e.target.value)} required /></label>
        <div className="form-actions"><button type="button" className="secondary" onClick={() => setCreating(false)}>Cancel</button><button className="primary" disabled={!organization}>Save agent</button></div>
      </form>}
      {loading ? (
        <article className="panel empty-panel"><p>Loading agents...</p></article>
      ) : (
        <div className="agent-grid">
          {agents.length ? agents.map((agent) => (
            <article className="agent-card" key={agent.name}>
              <div className="agent-card-top">
                <div className="agent-avatar large" style={{ background: `${agent.accent}22`, color: agent.accent }}>{agent.name[0]}</div>
                <span className={agent.status === 'Active' ? 'status active' : 'status'}>{agent.status}</span>
              </div>
              <h2>{agent.name}</h2>
              <p>{agent.role} agent</p>
              <div className="agent-footer"><span>{agent.runs} executions</span><button>Configure</button></div>
            </article>
          )) : (
            <article className="panel empty-panel">
              <Bot size={28}/><h2>No agents configured</h2>
              <p>Create an agent to begin building your AI workforce.</p>
            </article>
          )}
        </div>
      )}
    </>
  )
}

function Workflows() {
  const [workflows, setWorkflows] = useState<Array<{id:string;name:string;description:string}>>([])
  const [organizations, setOrganizations] = useState<Array<{id:string;name:string}>>([])
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [taskInput, setTaskInput] = useState('')
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)
  const [executing, setExecuting] = useState('')
  const [result, setResult] = useState('')
  async function load() {
    try {
      const [{data: workflowData}, {data: orgData}] = await Promise.all([api.get('/workflows/'), api.get('/organizations/')])
      setWorkflows(workflowData.results ?? workflowData)
      setOrganizations(orgData.results ?? orgData)
    } catch {
      setError('Could not load workflows. Check your connection and sign-in.')
    }
  }
  useEffect(() => { void load() }, [])
  async function saveWorkflow(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    try {
      await api.post('/workflows/', {
        organization: organizations[0]?.id,
        name,
        description,
        graph: { nodes: [{ id: 'start', type: 'task', label: 'AI task execution' }], edges: [] },
      })
      setCreating(false)
      setName('')
      setDescription('')
      await load()
    } catch (error) {
      setError(axios.isAxiosError(error) ? JSON.stringify(error.response?.data ?? error.message) : 'Could not save workflow.')
    }
  }
  async function execute(id: string) {
    setExecuting(id)
    setError('')
    setResult('')
    try {
      const {data} = await api.post(`/workflows/${id}/execute/`, {input: taskInput})
      setResult(data.output.answer)
    } catch (error) {
      setError(axios.isAxiosError(error) ? (error.response?.data?.detail ?? JSON.stringify(error.response?.data ?? error.message)) : 'Workflow execution failed.')
    } finally {
      setExecuting('')
    }
  }
  return <>
    <div className="page-heading"><div><p className="eyebrow">AUTOMATION</p><h1>Workflows</h1></div><button className="primary" onClick={() => setCreating(true)}><Plus size={17} /> New workflow</button></div>
    {error && <div className="notice">{error}</div>}
    {creating && <form className="panel editor-form" onSubmit={saveWorkflow}>
      <h2>Create workflow</h2>
      <label>Name<input value={name} onChange={e => setName(e.target.value)} required /></label>
      <label>Description<textarea value={description} onChange={e => setDescription(e.target.value)} /></label>
      <div className="form-actions"><button type="button" className="secondary" onClick={() => setCreating(false)}>Cancel</button><button className="primary" disabled={!organizations.length}>Save workflow</button></div>
    </form>}
    {!workflows.length && !creating ? <article className="panel empty-panel"><Layers3 size={28}/><h2>No workflows yet</h2><p>Create a workflow to run AI tasks under a reusable definition.</p></article> : workflows.map(workflow => (
      <article className="panel workflow-card" key={workflow.id}>
        <div><h2>{workflow.name}</h2><p>{workflow.description || 'Reusable AI task workflow'}</p></div>
        <div className="workflow-execute"><input aria-label={`Task input for ${workflow.name}`} value={executing === workflow.id ? taskInput : taskInput} onChange={e => setTaskInput(e.target.value)} placeholder="Describe the task to execute..." /><button className="primary" disabled={!!executing || !taskInput.trim()} onClick={() => void execute(workflow.id)}>{executing === workflow.id ? 'Running…' : 'Run'}</button></div>
      </article>
    ))}
    {result && <article className="panel result-card"><h2>AI result</h2><p>{result}</p></article>}
  </>
}

function Tasks() {
  const [tasks, setTasks] = useState<Array<{id:string;title:string;description:string;status:string;priority:string;created_at:string;result:Record<string,string>}>>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  async function loadTasks() {
    try {
      const {data} = await api.get('/tasks/')
      setTasks(data.results ?? data)
      setError('')
    } catch {
      setError('Could not load tasks. Please sign in again and reload.')
    }
  }
  useEffect(() => { void loadTasks() }, [])
  async function runTask(id: string) {
    setBusy(id)
    setError('')
    try {
      await api.post(`/tasks/${id}/run/`)
      await loadTasks()
    } catch (error) {
      setError(axios.isAxiosError(error) ? (error.response?.data?.detail ?? JSON.stringify(error.response?.data ?? error.message)) : 'Task execution failed.')
      await loadTasks()
    } finally {
      setBusy('')
    }
  }
  return <>
    <div className="page-heading"><div><p className="eyebrow">OPERATIONS</p><h1>Task Management</h1></div><button className="secondary" onClick={() => void loadTasks()}>Refresh</button></div>
    {error && <div className="notice">{error}</div>}
    <article className="panel task-table">{tasks.length ? tasks.map(task => <div className="task-row task-expanded" key={task.id}>
      <div><strong>{task.title}</strong><span>{new Date(task.created_at).toLocaleString()}</span></div>
      <b className={`priority ${task.priority}`}>{task.priority}</b>
      <span className={`status ${task.status === 'completed' ? 'active' : ''}`}>{task.status.replace('_',' ')}</span>
      {(task.status === 'queued' || task.status === 'failed') && <button className="primary compact" disabled={!!busy} onClick={() => void runTask(task.id)}>{busy === task.id ? 'Running…' : 'Run AI'}</button>}
      {task.result?.answer && <p className="task-result">{task.result.answer}</p>}
      {task.result?.error && <p className="task-result task-error">{task.result.error}</p>}
    </div>) : <div className="empty-panel"><Bot size={28}/><h2>No tasks yet</h2><p>Create a task from the dashboard and run it with your configured AI provider.</p></div>}</article>
  </>
}
function Knowledge() {
  return <Placeholder title="Knowledge Base" />
}
function Approvals() {
  const [tasks, setTasks] = useState<Array<{id:string;title:string;plan:unknown[];status:string}>>([])
  const [error,setError] = useState('')
  async function load() {
    try {
      const {data}=await api.get('/tasks/')
      setTasks((data.results ?? data).filter((task:{status:string}) => task.status === 'approval'))
      setError('')
    } catch {
      setError('Approvals could not be loaded.')
    }
  }
  useEffect(() => { void load() }, [])
  async function decide(id:string, approved:boolean) {
    try {
      await api.post(`/tasks/${id}/${approved ? 'approve' : 'reject'}/`)
    } catch (error) {
      setError(axios.isAxiosError(error) ? (error.response?.data?.detail ?? 'Decision could not be saved.') : 'Decision could not be saved.')
      return
    }
    setTasks(rows => rows.filter(row => row.id !== id))
  }
  return <><div className="page-heading"><div><p className="eyebrow">CONTROL</p><h1>Approval Center</h1></div></div>{error && <div className="notice">{error}</div>}{tasks.length ? <div className="approval-grid">{tasks.map(task => <article className="panel approval-card" key={task.id}><h2>{task.title}</h2><p>{task.plan.length} orchestration steps require review</p><div className="approval-actions"><button className="secondary" onClick={() => void decide(task.id,false)}>Reject</button><button className="primary" onClick={() => void decide(task.id,true)}>Approve</button></div></article>)}</div> : <article className="panel empty-panel"><ShieldCheck size={28}/><h2>No approvals pending</h2><p>All proposed actions have been reviewed.</p></article>}</>
}
function Analytics() {
  const [metrics, setMetrics] = useState<{total_tasks:number;tasks_completed:number;pending_tasks:number;running_workflows:number}>({
    total_tasks:0,tasks_completed:0,pending_tasks:0,running_workflows:0,
  })
  const [error,setError] = useState('')
  useEffect(() => {
    api.get('/analytics/dashboard/').then(({data}) => setMetrics(data)).catch(() => setError('Analytics could not be loaded.'))
  }, [])
  return <>
    <div className="page-heading"><div><p className="eyebrow">INSIGHTS</p><h1>Analytics</h1></div></div>
    {error && <div className="notice">{error}</div>}
    <div className="metrics">
      {[
        ['All tasks',metrics.total_tasks,'In this workspace',Activity],
        ['Completed',metrics.tasks_completed,'Completed with AI',CircleCheck],
        ['Pending review',metrics.pending_tasks,'Approval required',ShieldCheck],
        ['Active workflows',metrics.running_workflows,'Currently running',Layers3],
      ].map(([label,value,description,Icon]) => {
        const MetricIcon=Icon as LucideIcon
        return <article className="metric-card" key={String(label)}><div className="metric-icon"><MetricIcon size={18}/></div><p>{String(label)}</p><strong>{String(value)}</strong><span>{String(description)}</span></article>
      })}
    </div>
  </>
}

function AISettings() {
  const [status,setStatus] = useState<{configured:boolean;provider:string;model:string}|null>(null)
  const [error,setError] = useState('')
  useEffect(() => {
    api.get('/ai/status/').then(({data}) => setStatus(data)).catch(() => setError('AI provider status could not be checked.'))
  }, [])
  return <>
    <div className="page-heading"><div><p className="eyebrow">CONFIGURATION</p><h1>AI Provider</h1></div></div>
    {error && <div className="notice">{error}</div>}
    <article className="panel settings-card">
      <h2>OpenAI connection</h2>
      <p>AI task execution uses the server-side provider configuration. API keys are never sent to or stored in the browser.</p>
      {status && <div className="provider-status"><span className={status.configured ? 'provider-dot ready' : 'provider-dot'} />{status.configured ? `${status.provider} is configured · ${status.model}` : 'Provider is not configured'}</div>}
      {!status?.configured && <div className="setup-instructions">
        <p>1. Copy <code>.env.example</code> to <code>.env</code> in the project root.</p>
        <p>2. Set <code>OPENAI_API_KEY</code> in <code>.env</code>.</p>
        <p>3. Restart the Django API. The key stays on the server.</p>
      </div>}
    </article>
  </>
}

function AdminDashboard() {
  const [metrics, setMetrics] = useState({
    users: 0,
    organizations: 0,
    agents: 0,
    workflows: 0,
    tasks: 0,
    completed_tasks: 0,
    pending_tasks: 0,
    failed_tasks: 0,
    active_agents: 0,
    active_users: 0,
    staff_users: 0,
    task_activity: [] as Array<{ name: string; tasks: number; completed: number }>,
    recent_tasks: [] as Array<{ id: string; title: string; status: string; organization: string; owner: string }>,
    recent_users: [] as Array<{ id: number; username: string; email: string; is_staff: boolean }>,
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/analytics/admin-dashboard/')
      .then(({ data }) => setMetrics(data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <article className="panel empty-panel"><p>Loading administration data...</p></article>

  return (
    <>
      <div className="page-heading">
        <div><p className="eyebrow">SYSTEM ADMINISTRATION</p><h1>Platform overview</h1><p className="page-subtitle">Monitor users, AI operations, and platform health.</p></div>
        <div className="admin-actions">
          <button className="secondary" onClick={() => window.location.reload()}>Refresh</button>
          <button className="primary" onClick={() => window.open(`${import.meta.env.VITE_API_URL?.replace('/api/v1', '') || 'http://127.0.0.1:8000'}/admin/`, '_blank')}>Open Django admin</button>
        </div>
      </div>
      <div className="admin-health">
        <span><i /> Platform operational</span>
        <span>Local AI provider available</span>
        <span>{metrics.active_users} active users</span>
      </div>
      <div className="metrics admin-metrics">
        {[
          ['Total users', metrics.users, `${metrics.staff_users} administrators`, Users],
          ['Organizations', metrics.organizations, 'Tenant workspaces', Database],
          ['AI agents', metrics.agents, `${metrics.active_agents} enabled`, Bot],
          ['Tasks', metrics.tasks, `${metrics.completed_tasks} completed`, Activity],
        ].map(([label, value, detail, Icon]) => {
          const MetricIcon = Icon as LucideIcon
          return (
            <article className="metric-card" key={String(label)}>
              <div className="metric-icon"><MetricIcon size={18} /></div>
              <p>{String(label)}</p><strong>{String(value)}</strong><span>{String(detail)}</span>
            </article>
          )
        })}
      </div>
      <div className="admin-grid" id="admin-operations">
        <article className="panel admin-chart">
          <div className="panel-heading"><div><p>Execution volume</p><h2>Task activity</h2></div><span className="admin-period">Last 7 days</span></div>
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={metrics.task_activity}>
              <defs><linearGradient id="adminTasks" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#766ef3" stopOpacity={0.4}/><stop offset="95%" stopColor="#766ef3" stopOpacity={0}/></linearGradient></defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#303142" vertical={false} />
              <XAxis dataKey="name" stroke="#77798f" tickLine={false} axisLine={false} />
              <YAxis stroke="#77798f" tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip contentStyle={{ background: '#171825', border: '1px solid #303249', borderRadius: 10 }} />
              <Area type="monotone" dataKey="tasks" stroke="#9188ff" fill="url(#adminTasks)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </article>
        <article className="panel admin-status-card">
          <div className="panel-heading"><div><p>Operations</p><h2>Task health</h2></div></div>
          <div className="health-ring">
            <div><strong>{metrics.tasks ? Math.round((metrics.completed_tasks / metrics.tasks) * 100) : 0}%</strong><span>completion</span></div>
          </div>
          <div className="health-list">
            <span><i className="success" /> Completed <strong>{metrics.completed_tasks}</strong></span>
            <span><i className="warning" /> Awaiting approval <strong>{metrics.pending_tasks}</strong></span>
            <span><i className="danger" /> Failed <strong>{metrics.failed_tasks}</strong></span>
          </div>
        </article>
      </div>
      <div className="admin-grid lower">
        <article className="panel admin-table-card" id="admin-workspaces">
          <div className="panel-heading"><div><p>Latest activity</p><h2>Recent tasks</h2></div></div>
          <div className="admin-table">
            <div className="admin-table-head"><span>Task</span><span>Workspace</span><span>Owner</span><span>Status</span></div>
            {metrics.recent_tasks.map(task => (
              <div className="admin-table-row" key={task.id}>
                <strong>{task.title}</strong><span>{task.organization}</span><span>{task.owner}</span><b className={`admin-status ${task.status}`}>{task.status}</b>
              </div>
            ))}
            {!metrics.recent_tasks.length && <p className="admin-empty">No tasks have been submitted yet.</p>}
          </div>
        </article>
        <article className="panel admin-users-card" id="admin-users">
          <div className="panel-heading"><div><p>Accounts</p><h2>Recent users</h2></div></div>
          {metrics.recent_users.map(user => (
            <div className="admin-user-row" key={user.id}>
              <div className="admin-user-avatar">{user.username.slice(0, 2).toUpperCase()}</div>
              <div><strong>{user.username}</strong><span>{user.email || 'No email'}</span></div>
              <b>{user.is_staff ? 'Admin' : 'User'}</b>
            </div>
          ))}
          {!metrics.recent_users.length && <p className="admin-empty">No registered users.</p>}
        </article>
      </div>
    </>
  )
}

function Placeholder({ title }: { title: string }) {
  return <><div className="page-heading"><div><p className="eyebrow">AGENTOS</p><h1>{title}</h1></div></div><article className="panel empty-panel"><Bot size={28}/><h2>{title} workspace</h2><p>This module is ready to connect to its Django API endpoints.</p></article></>
}

function LandingPage() {
  useEffect(() => {
    document.title = 'AgentOS - Multi-Agent AI Automation Platform'
  }, [])

  const features = [
    {
      icon: Bot,
      title: 'Specialized AI agents',
      description: 'Create role-specific agents with custom instructions and models for repeatable work.',
    },
    {
      icon: Workflow,
      title: 'Visual workflows',
      description: 'Connect tasks, agent roles, and approvals into reliable automation pipelines.',
    },
    {
      icon: ShieldCheck,
      title: 'Human-in-the-loop',
      description: 'Review sensitive actions before they complete while keeping routine work moving.',
    },
    {
      icon: Zap,
      title: 'Local-first AI',
      description: 'Run compatible models locally to keep AI workloads private and avoid API usage fees.',
    },
  ]

  return (
    <div className="marketing-page">
      <header className="marketing-nav">
        <Link className="marketing-brand" to="/" aria-label="AgentOS home">
          <span className="brand-mark"><Activity size={18} /></span>
          <span>Agent<span>OS</span></span>
        </Link>
        <nav aria-label="Primary navigation">
          <a href="#features">Features</a>
          <a href="#how-it-works">How it works</a>
          <a href="#security">Security</a>
        </nav>
        <div className="marketing-actions">
          <Link className="marketing-login" to="/login">Sign in</Link>
          <Link className="marketing-primary" to="/login?mode=register">Start free <ArrowRight size={16} /></Link>
        </div>
      </header>

      <main>
        <section className="hero-section">
          <div className="hero-copy">
            <div className="hero-badge"><Sparkles size={15} /> Multi-agent automation, simplified</div>
            <h1>AI agents that get <span>work done.</span></h1>
            <p>Build a secure AI workforce, automate complex tasks, and keep every important decision under human control.</p>
            <div className="hero-actions">
              <Link className="marketing-primary large" to="/login?mode=register">Create your workspace <ArrowRight size={18} /></Link>
              <a className="marketing-secondary" href="#features">Explore features</a>
            </div>
            <div className="hero-proof">
              <span><Check size={15} /> No credit card required</span>
              <span><Check size={15} /> Local AI ready</span>
            </div>
          </div>
          <div className="hero-product" aria-label="AgentOS dashboard preview">
            <div className="preview-toolbar"><i /><i /><i /><span>AgentOS workspace</span></div>
            <div className="preview-layout">
              <aside><strong>AgentOS</strong><span className="active">Dashboard</span><span>Agents</span><span>Workflows</span><span>Tasks</span></aside>
              <div className="preview-main">
                <div className="preview-heading"><div><small>OVERVIEW</small><strong>Good morning, Alex</strong></div><button>Run task</button></div>
                <div className="preview-task"><Bot size={18} /><div><span>Task orchestrator</span><strong>Prepare a market research report</strong></div><b>Running</b></div>
                <div className="preview-metrics"><div><small>Active agents</small><strong>4</strong></div><div><small>Completed</small><strong>12</strong></div><div><small>Approvals</small><strong>2</strong></div></div>
              </div>
            </div>
          </div>
        </section>

        <section className="trust-strip" aria-label="Platform highlights">
          <span><ShieldCheck size={18} /> Tenant-isolated workspaces</span>
          <span><Bot size={18} /> Specialized agents</span>
          <span><Workflow size={18} /> Structured workflows</span>
          <span><Activity size={18} /> Complete audit trail</span>
        </section>

        <section className="marketing-section" id="features">
          <div className="section-heading"><span>EVERYTHING YOUR AI TEAM NEEDS</span><h2>From prompt to production workflow</h2><p>AgentOS gives teams a practical operating layer for AI work without losing visibility or control.</p></div>
          <div className="feature-grid">
            {features.map(({ icon: Icon, title, description }) => (
              <article key={title}><div className="feature-icon"><Icon size={21} /></div><h3>{title}</h3><p>{description}</p></article>
            ))}
          </div>
        </section>

        <section className="marketing-section workflow-section" id="how-it-works">
          <div className="section-heading"><span>HOW IT WORKS</span><h2>Three steps from idea to outcome</h2></div>
          <div className="steps-grid">
            <article><b>01</b><h3>Define the work</h3><p>Create a task or reusable workflow with clear goals and priorities.</p></article>
            <article><b>02</b><h3>Assign your agents</h3><p>Choose specialists with the right role, model, and system instructions.</p></article>
            <article><b>03</b><h3>Review and approve</h3><p>Track execution, inspect results, and approve sensitive actions.</p></article>
          </div>
        </section>

        <section className="marketing-section security-section" id="security">
          <div><span>BUILT FOR CONTROL</span><h2>Your workspace. Your agents. Your rules.</h2><p>Organization-scoped data, authenticated APIs, and explicit approval controls keep AI automation accountable.</p></div>
          <ul><li><Check size={17} /> Organization-level tenant isolation</li><li><Check size={17} /> JWT-authenticated access</li><li><Check size={17} /> Configurable human approvals</li><li><Check size={17} /> Local or hosted AI providers</li></ul>
        </section>

        <section className="cta-section"><div><span>START AUTOMATING TODAY</span><h2>Give your team an AI workforce.</h2><p>Create your workspace and launch your first agent in minutes.</p></div><Link className="marketing-primary large" to="/login?mode=register">Get started free <ArrowRight size={18} /></Link></section>
      </main>

      <footer className="marketing-footer"><Link className="marketing-brand" to="/"><span className="brand-mark"><Activity size={18} /></span><span>Agent<span>OS</span></span></Link><p>Secure multi-agent automation for modern teams.</p><span>© {new Date().getFullYear()} AgentOS</span></footer>
    </div>
  )
}

function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [email, setEmail] = useState('')
  const [mode, setMode] = useState<'login' | 'register'>(
    () => new URLSearchParams(location.search).get('mode') === 'register' ? 'register' : 'login',
  )
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  useEffect(() => {
    const isRegister = mode === 'register'
    document.title = isRegister
      ? 'Create your AgentOS workspace'
      : 'Sign in to AgentOS'
    const description = document.querySelector('meta[name="description"]')
    description?.setAttribute('content', isRegister
      ? 'Create your free AgentOS workspace and start automating work with specialized AI agents.'
      : 'Sign in to your secure AgentOS workspace to manage AI agents, tasks, and workflows.')
  }, [mode])
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      let profile
      if (mode === 'register') {
        const { data } = await api.post('/auth/register/', { username, email, password })
        localStorage.setItem('agentos_access', data.access)
        localStorage.setItem('agentos_refresh', data.refresh)
        profile = {
          username: data.username,
          is_staff: false,
        }
      } else {
        const { data } = await api.post('/auth/login/', { username, password })
        localStorage.setItem('agentos_access', data.access)
        localStorage.setItem('agentos_refresh', data.refresh)
        const response = await api.get('/auth/me/')
        profile = response.data
      }
      localStorage.setItem('agentos_is_admin', profile.is_staff ? 'true' : 'false')
      if (!profile.is_staff) {
        try {
          const organizations = await api.get('/organizations/')
          const existing = organizations.data.results ?? organizations.data
          if (!existing?.length) {
            await api.post('/organizations/', {
              name: `${username}'s Workspace`,
              slug: `${username.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-workspace`,
              plan: 'starter',
            })
          }
        } catch {
          // Authentication succeeded; organization creation can be retried from settings.
        }
      }
      navigate(profile.is_staff ? '/dashboard/admin' : '/dashboard')
    } catch (requestError) {
      if (axios.isAxiosError(requestError)) {
        const data = requestError.response?.data
        const detail = typeof data?.detail === 'string'
          ? data.detail
          : data?.username?.[0]
            || data?.email?.[0]
            || data?.password?.[0]
            || data?.non_field_errors?.[0]
        setError(detail || (mode === 'register'
          ? 'Registration failed. The username may already exist or the password is too weak.'
          : 'Invalid username or password.'))
      } else {
        setError('The AgentOS API is unavailable. Please verify the backend server is running.')
      }
    } finally {
      setSubmitting(false)
    }
  }
  return (
    <main className="auth-page">
      <section className="auth-showcase" aria-label="AgentOS platform overview">
        <Link className="auth-brand" to="/" aria-label="AgentOS home">
          <span className="brand-mark"><Activity size={18} /></span>
          <span>Agent<span>OS</span></span>
        </Link>
        <div className="auth-showcase-copy">
          <span className="auth-eyebrow"><Sparkles size={14} /> Your AI workforce, organized</span>
          <h1>Turn complex work into <span>automated outcomes.</span></h1>
          <p>Manage specialized agents, run secure workflows, and keep people in control of every important decision.</p>
        </div>
        <div className="auth-proof-grid">
          <article><Bot size={19} /><div><strong>4 specialized agents</strong><span>Ready for your workspace</span></div></article>
          <article><ShieldCheck size={19} /><div><strong>Human approvals</strong><span>Control sensitive actions</span></div></article>
          <article><Zap size={19} /><div><strong>Local AI support</strong><span>Private and cost-efficient</span></div></article>
        </div>
        <p className="auth-quote">“A practical control center for AI-powered work.”</p>
      </section>

      <section className="auth-form-panel">
        <Link className="auth-mobile-brand" to="/" aria-label="AgentOS home">
          <span className="brand-mark"><Activity size={18} /></span>
          <span>Agent<span>OS</span></span>
        </Link>
        <div className="auth-card">
          <div className="auth-card-heading">
            <span>{mode === 'login' ? 'WELCOME BACK' : 'GET STARTED'}</span>
            <h2>{mode === 'login' ? 'Sign in to AgentOS' : 'Create your workspace'}</h2>
            <p>{mode === 'login'
              ? 'Continue to your AI workspace.'
              : 'Start automating with your own secure AI team.'}</p>
          </div>
          <form onSubmit={submit}>
            <label>
              Username
              <input
                value={username}
                onChange={e => setUsername(e.target.value)}
                required
                autoComplete="username"
                placeholder="Enter your username"
              />
            </label>
            {mode === 'register' && (
              <label>
                Email
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                />
              </label>
            )}
            <label>
              Password
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                minLength={8}
                required
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                placeholder={mode === 'login' ? 'Enter your password' : 'At least 8 characters'}
              />
            </label>
            {error && <div className="form-error" role="alert">{error}</div>}
            <button className="primary auth-submit" disabled={submitting}>
              {submitting ? 'Please wait...' : mode === 'login' ? 'Sign in' : 'Create free workspace'}
              {!submitting && <ArrowRight size={17} />}
            </button>
          </form>
          <p className="auth-switch">
            {mode === 'login' ? 'New to AgentOS?' : 'Already have an account?'}
            <button type="button" onClick={() => {
              setMode(mode === 'login' ? 'register' : 'login')
              setError('')
            }}>
              {mode === 'login' ? 'Create an account' : 'Sign in'}
            </button>
          </p>
          <p className="auth-terms">By continuing, you agree to AgentOS terms and privacy practices.</p>
        </div>
      </section>
    </main>
  )
}

export default function App() {
  useEffect(() => { document.title = 'AgentOS' }, [])
  return <BrowserRouter><Routes><Route path="/" element={<LandingPage />}/><Route path="/login" element={<Login />}/><Route path="/dashboard/*" element={<AuthGate />}/><Route path="*" element={<Navigate to="/" replace />}/></Routes></BrowserRouter>
}
