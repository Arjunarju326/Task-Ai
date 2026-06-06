import React, { useState, useEffect } from 'react';
import api from '../services/axios';
import TopBar from '../components/TopBar';
import { MetricSkeleton, TableSkeleton, ChartSkeleton } from '../components/Skeletons';
import { 
  Search, Plus, AlertCircle, Play, 
  CheckCircle2, Clock, Flame, FileDown, Trash2, ChevronLeft, ChevronRight, X
} from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip } from 'recharts';
import toast from 'react-hot-toast';

interface SubTask {
  id?: number;
  title: string;
  is_completed: boolean;
}

interface Task {
  id: number;
  title: string;
  description: string;
  estimated_hours: string;
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  status: 'Todo' | 'In Progress' | 'Blocked' | 'Completed';
  due_date: string | null;
  roadmap: number | null;
  dependencies: number[];
  dependency_details?: { id: number; title: string }[];
  subtasks: SubTask[];
}

const Dashboard: React.FC = () => {
  // Metrics & Graph States
  const [metrics, setMetrics] = useState<any>(null);
  const [chartData, setChartData] = useState<any[]>([]);
  const [loadingStats, setLoadingStats] = useState(true);

  // Tasks States
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loadingTasks, setLoadingTasks] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Multi-select / Bulk Delete States
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  // Task Form Modal States
  const [showModal, setShowModal] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formHours, setFormHours] = useState('0.0');
  const [formPriority, setFormPriority] = useState<'Low' | 'Medium' | 'High' | 'Critical'>('Medium');
  const [formStatus, setFormStatus] = useState<'Todo' | 'In Progress' | 'Blocked' | 'Completed'>('Todo');
  const [formDueDate, setFormDueDate] = useState('');
  const [formSubtasks, setFormSubtasks] = useState<SubTask[]>([]);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [formDependencies, setFormDependencies] = useState<number[]>([]);

  // Fetch Dashboard Stats & Chart Data
  const fetchStats = async () => {
    try {
      const res = await api.get('analytics/dashboard/');
      setMetrics(res.data.metrics);
      setChartData(res.data.chart_data);
    } catch (err) {
      toast.error('Failed to load dashboard metrics');
    } finally {
      setLoadingStats(false);
    }
  };

  // Fetch Tasks with parameters
  const fetchTasks = async () => {
    setLoadingTasks(true);
    try {
      const params: any = { page };
      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;
      if (priorityFilter) params.priority = priorityFilter;

      const res = await api.get('tasks/', { params });
      setTasks(res.data.results || []);
      setTotalPages(Math.ceil((res.data.count || 0) / 20));
    } catch (err) {
      toast.error('Failed to load tasks');
    } finally {
      setLoadingTasks(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  useEffect(() => {
    fetchTasks();
  }, [page, search, statusFilter, priorityFilter]);

  // Bulk Actions
  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(tasks.map(t => t.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectOne = (id: number) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleBulkDelete = async () => {
    if (!window.confirm(`Are you sure you want to delete ${selectedIds.length} tasks?`)) return;
    try {
      await api.post('tasks/bulk-delete/', { ids: selectedIds });
      toast.success('Tasks deleted successfully');
      setSelectedIds([]);
      fetchTasks();
      fetchStats();
    } catch (err) {
      toast.error('Bulk delete failed');
    }
  };

  // Data Exports
  const handleExport = async (format: 'json' | 'csv') => {
    try {
      const response = await api.get(`tasks/export/?format=${format}`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `tasks.${format}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      toast.error('Export failed');
    }
  };

  // Open task create or edit modal
  const openFormModal = (task: Task | null = null) => {
    if (task) {
      setEditingTask(task);
      setFormTitle(task.title);
      setFormDesc(task.description || '');
      setFormHours(task.estimated_hours);
      setFormPriority(task.priority);
      setFormStatus(task.status);
      setFormDueDate(task.due_date || '');
      setFormSubtasks(task.subtasks || []);
      setFormDependencies(task.dependencies || []);
    } else {
      setEditingTask(null);
      setFormTitle('');
      setFormDesc('');
      setFormHours('0.0');
      setFormPriority('Medium');
      setFormStatus('Todo');
      setFormDueDate('');
      setFormSubtasks([]);
      setFormDependencies([]);
    }
    setShowModal(true);
  };

  // Subtask operations inside modal
  const handleAddSubtask = () => {
    if (!newSubtaskTitle.trim()) return;
    setFormSubtasks([...formSubtasks, { title: newSubtaskTitle.trim(), is_completed: false }]);
    setNewSubtaskTitle('');
  };

  const handleRemoveSubtask = (index: number) => {
    setFormSubtasks(formSubtasks.filter((_, i) => i !== index));
  };

  const handleToggleSubtask = (index: number) => {
    setFormSubtasks(prev => 
      prev.map((sub, i) => i === index ? { ...sub, is_completed: !sub.is_completed } : sub)
    );
  };

  // Form submission
  const handleSubmitTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      toast.error('Task Title is required');
      return;
    }

    const payload = {
      title: formTitle,
      description: formDesc,
      estimated_hours: parseFloat(formHours) || 0,
      priority: formPriority,
      status: formStatus,
      due_date: formDueDate || null,
      subtasks: formSubtasks,
      dependencies: formDependencies,
    };

    try {
      if (editingTask) {
        await api.put(`tasks/${editingTask.id}/`, payload);
        toast.success('Task updated');
      } else {
        await api.post('tasks/', payload);
        toast.success('Task created');
      }
      setShowModal(false);
      fetchTasks();
      fetchStats();
    } catch (err: any) {
      toast.error('Failed to save task');
    }
  };

  const handleDeleteSingle = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this task?')) return;
    try {
      await api.delete(`tasks/${id}/`);
      toast.success('Task deleted');
      fetchTasks();
      fetchStats();
    } catch (err) {
      toast.error('Delete failed');
    }
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-background overflow-hidden relative">
      <TopBar title="Dashboard" />

      <main className="flex-1 overflow-y-auto p-8 space-y-8">
        
        {/* Metric Cards */}
        {loadingStats ? <MetricSkeleton /> : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="bg-card border border-border rounded-2xl p-6 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Total Tasks</p>
                <p className="text-2xl font-black text-foreground mt-1">{metrics?.total_tasks}</p>
              </div>
              <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                <Clock className="h-5 w-5" />
              </div>
            </div>

            <div className="bg-card border border-border rounded-2xl p-6 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Completed</p>
                <p className="text-2xl font-black text-foreground mt-1">{metrics?.completed_tasks}</p>
              </div>
              <div className="h-10 w-10 rounded-xl bg-green-500/10 flex items-center justify-center text-green-500">
                <CheckCircle2 className="h-5 w-5" />
              </div>
            </div>

            <div className="bg-card border border-border rounded-2xl p-6 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">In Progress</p>
                <p className="text-2xl font-black text-foreground mt-1">{metrics?.in_progress_tasks}</p>
              </div>
              <div className="h-10 w-10 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-500">
                <Play className="h-5 w-5" />
              </div>
            </div>

            <div className="bg-card border border-border rounded-2xl p-6 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Overdue</p>
                <p className="text-2xl font-black text-foreground mt-1">{metrics?.overdue_tasks}</p>
              </div>
              <div className="h-10 w-10 rounded-xl bg-destructive/10 flex items-center justify-center text-destructive">
                <AlertCircle className="h-5 w-5" />
              </div>
            </div>

            <div className="bg-card border border-border rounded-2xl p-6 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Daily Streak</p>
                <p className="text-2xl font-black text-foreground mt-1">{metrics?.streak} days</p>
              </div>
              <div className="h-10 w-10 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-500">
                <Flame className="h-5 w-5" />
              </div>
            </div>
          </div>
        )}

        {/* Charts & Graphs */}
        {loadingStats ? <ChartSkeleton /> : (
          <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
            <h2 className="text-lg font-bold text-foreground mb-4">Task Completion Rate (Past 7 Days)</h2>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorCompleted" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="date" stroke="currentColor" className="text-muted-foreground/60 text-xs" />
                  <YAxis stroke="currentColor" className="text-muted-foreground/60 text-xs" />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--card))', 
                      borderColor: 'hsl(var(--border))', 
                      borderRadius: 'var(--radius)',
                      color: 'hsl(var(--foreground))'
                    }}
                  />
                  <Area type="monotone" dataKey="completed" name="Completed Tasks" stroke="hsl(var(--primary))" strokeWidth={2} fillOpacity={1} fill="url(#colorCompleted)" />
                  <Area type="monotone" dataKey="created" name="Created Tasks" stroke="currentColor" strokeWidth={1} strokeDasharray="3 3" fillOpacity={0} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Task Control & Table */}
        <div className="bg-card border border-border rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-lg font-bold text-foreground">Active Task list</h2>
            
            <div className="flex flex-wrap items-center gap-3">
              {/* Export Buttons */}
              <button 
                onClick={() => handleExport('csv')}
                className="flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-xs font-semibold hover:bg-secondary transition-all"
              >
                <FileDown className="h-4 w-4" />
                <span>CSV</span>
              </button>
              <button 
                onClick={() => handleExport('json')}
                className="flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-xs font-semibold hover:bg-secondary transition-all"
              >
                <FileDown className="h-4 w-4" />
                <span>JSON</span>
              </button>

              {/* Add Task Button */}
              <button
                onClick={() => openFormModal(null)}
                className="flex items-center gap-2 rounded-xl bg-primary text-primary-foreground px-4 py-2.5 text-xs font-bold hover:bg-primary/95 transition-all shadow-md shadow-primary/20"
              >
                <Plus className="h-4 w-4" />
                <span>Add Task</span>
              </button>
            </div>
          </div>

          {/* Search and Filter Panel */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-muted-foreground pointer-events-none">
                <Search className="h-4 w-4" />
              </span>
              <input
                type="text"
                placeholder="Search tasks..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="block w-full rounded-xl border border-border bg-background py-2.5 pl-10 pr-3 text-foreground placeholder-muted-foreground text-xs focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary transition-all"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="block w-full rounded-xl border border-border bg-background py-2.5 px-3 text-foreground text-xs focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            >
              <option value="">All Statuses</option>
              <option value="Todo">Todo</option>
              <option value="In Progress">In Progress</option>
              <option value="Blocked">Blocked</option>
              <option value="Completed">Completed</option>
            </select>

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="block w-full rounded-xl border border-border bg-background py-2.5 px-3 text-foreground text-xs focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            >
              <option value="">All Priorities</option>
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Critical">Critical</option>
            </select>

            {/* Bulk actions trigger */}
            {selectedIds.length > 0 && (
              <button
                onClick={handleBulkDelete}
                className="flex items-center justify-center gap-2 bg-destructive text-destructive-foreground rounded-xl py-2 px-4 text-xs font-semibold hover:bg-destructive/90 transition-colors"
              >
                <Trash2 className="h-4 w-4" />
                <span>Delete Selected ({selectedIds.length})</span>
              </button>
            )}
          </div>

          {/* Task Table */}
          {loadingTasks ? <TableSkeleton /> : tasks.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">No tasks match your criteria.</p>
          ) : (
            <div className="overflow-x-auto border border-border rounded-xl">
              <table className="min-w-full divide-y divide-border text-left">
                <thead className="bg-secondary/40 text-xs font-bold text-muted-foreground uppercase">
                  <tr>
                    <th className="py-3 px-4 w-12">
                      <input 
                        type="checkbox" 
                        onChange={handleSelectAll} 
                        checked={selectedIds.length === tasks.length && tasks.length > 0}
                        className="rounded border-border text-primary focus:ring-primary h-4 w-4 bg-background"
                      />
                    </th>
                    <th className="py-3 px-4">Task</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Priority</th>
                    <th className="py-3 px-4">Estimated Hours</th>
                    <th className="py-3 px-4">Due Date</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-sm text-foreground bg-card">
                  {tasks.map((t) => (
                    <tr key={t.id} className="hover:bg-secondary/10 transition-colors">
                      <td className="py-3.5 px-4">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(t.id)}
                          onChange={() => handleSelectOne(t.id)}
                          className="rounded border-border text-primary focus:ring-primary h-4 w-4 bg-background"
                        />
                      </td>
                      <td className="py-3.5 px-4 font-medium">
                        <div>
                          <span>{t.title}</span>
                          {t.dependency_details && t.dependency_details.length > 0 && (
                            <div className="flex gap-1 items-center mt-1">
                              <span className="text-[10px] bg-secondary border border-border text-muted-foreground px-1.5 py-0.5 rounded font-mono">
                                Depends on: {t.dependency_details.map(d => d.title).join(', ')}
                              </span>
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                          t.status === 'Completed' ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' :
                          t.status === 'In Progress' ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400' :
                          t.status === 'Blocked' ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400' :
                          'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400'
                        }`}>
                          {t.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          t.priority === 'Critical' ? 'bg-rose-100 text-rose-800 dark:bg-rose-900/30 dark:text-rose-400' :
                          t.priority === 'High' ? 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400' :
                          t.priority === 'Medium' ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400' :
                          'bg-slate-100 text-slate-800 dark:bg-slate-900/30 dark:text-slate-400'
                        }`}>
                          {t.priority}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">{t.estimated_hours} hrs</td>
                      <td className="py-3.5 px-4">{t.due_date ? new Date(t.due_date).toLocaleDateString() : 'No date'}</td>
                      <td className="py-3.5 px-4 text-right space-x-2">
                        <button
                          onClick={() => openFormModal(t)}
                          className="text-xs text-primary font-semibold hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDeleteSingle(t.id)}
                          className="text-xs text-destructive font-semibold hover:underline"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-4">
              <span className="text-xs text-muted-foreground">Page {page} of {totalPages}</span>
              <div className="flex gap-2">
                <button
                  disabled={page === 1}
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  className="p-2 border border-border bg-card rounded-xl text-muted-foreground hover:text-foreground disabled:opacity-40 transition-colors"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  disabled={page === totalPages}
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  className="p-2 border border-border bg-card rounded-xl text-muted-foreground hover:text-foreground disabled:opacity-40 transition-colors"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Modal Dialog Form */}
      {showModal && (
        <div className="absolute inset-0 bg-background/80 backdrop-blur-sm z-30 flex items-center justify-center p-4">
          <div className="bg-card border border-border w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <h3 className="font-bold text-lg text-foreground">{editingTask ? 'Edit Task' : 'Add New Task'}</h3>
              <button 
                onClick={() => setShowModal(false)}
                className="p-1 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <form onSubmit={handleSubmitTask} className="flex-1 overflow-y-auto p-6 space-y-4">
              {/* Title */}
              <div>
                <label className="block text-xs font-bold text-foreground mb-1 uppercase tracking-wider">Title *</label>
                <input 
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="block w-full rounded-xl border border-border bg-background py-2.5 px-3 text-sm text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                  placeholder="Task title"
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-bold text-foreground mb-1 uppercase tracking-wider">Description</label>
                <textarea 
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  rows={3}
                  className="block w-full rounded-xl border border-border bg-background py-2.5 px-3 text-sm text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                  placeholder="Task details..."
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                {/* Hours */}
                <div>
                  <label className="block text-xs font-bold text-foreground mb-1 uppercase tracking-wider">Est. Hours</label>
                  <input 
                    type="number"
                    step="0.5"
                    value={formHours}
                    onChange={(e) => setFormHours(e.target.value)}
                    className="block w-full rounded-xl border border-border bg-background py-2.5 px-3 text-sm text-foreground focus:outline-none focus:border-primary"
                  />
                </div>
                {/* Due Date */}
                <div>
                  <label className="block text-xs font-bold text-foreground mb-1 uppercase tracking-wider">Due Date</label>
                  <input 
                    type="date"
                    value={formDueDate}
                    onChange={(e) => setFormDueDate(e.target.value)}
                    className="block w-full rounded-xl border border-border bg-background py-2.5 px-3 text-sm text-foreground focus:outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {/* Status */}
                <div>
                  <label className="block text-xs font-bold text-foreground mb-1 uppercase tracking-wider">Status</label>
                  <select 
                    value={formStatus}
                    onChange={(e: any) => setFormStatus(e.target.value)}
                    className="block w-full rounded-xl border border-border bg-background py-2.5 px-3 text-sm text-foreground focus:outline-none focus:border-primary"
                  >
                    <option value="Todo">Todo</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Blocked">Blocked</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>
                {/* Priority */}
                <div>
                  <label className="block text-xs font-bold text-foreground mb-1 uppercase tracking-wider">Priority</label>
                  <select 
                    value={formPriority}
                    onChange={(e: any) => setFormPriority(e.target.value)}
                    className="block w-full rounded-xl border border-border bg-background py-2.5 px-3 text-sm text-foreground focus:outline-none focus:border-primary"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Critical">Critical</option>
                  </select>
                </div>
              </div>

              {/* Task Dependencies */}
              <div>
                <label className="block text-xs font-bold text-foreground mb-1 uppercase tracking-wider">Dependencies</label>
                <div className="border border-border rounded-xl p-3 max-h-32 overflow-y-auto space-y-2 bg-secondary/20">
                  {tasks.filter(t => t.id !== editingTask?.id).map(t => (
                    <label key={t.id} className="flex items-center gap-2 text-xs text-foreground cursor-pointer">
                      <input 
                        type="checkbox"
                        checked={formDependencies.includes(t.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setFormDependencies([...formDependencies, t.id]);
                          } else {
                            setFormDependencies(formDependencies.filter(id => id !== t.id));
                          }
                        }}
                        className="rounded border-border text-primary h-3.5 w-3.5"
                      />
                      <span>{t.title}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Subtasks checklist */}
              <div className="space-y-3">
                <label className="block text-xs font-bold text-foreground uppercase tracking-wider">Subtasks Checklist</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newSubtaskTitle}
                    onChange={(e) => setNewSubtaskTitle(e.target.value)}
                    className="flex-1 rounded-xl border border-border bg-background py-2 px-3 text-sm text-foreground focus:outline-none focus:border-primary"
                    placeholder="Subtask title"
                  />
                  <button
                    type="button"
                    onClick={handleAddSubtask}
                    className="bg-primary text-primary-foreground text-xs font-semibold px-4 py-2 rounded-xl hover:bg-primary/90 transition-colors"
                  >
                    Add
                  </button>
                </div>

                <ul className="space-y-2">
                  {formSubtasks.map((sub, idx) => (
                    <li key={idx} className="flex items-center justify-between bg-secondary/30 border border-border px-3 py-2 rounded-xl text-xs">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={sub.is_completed}
                          onChange={() => handleToggleSubtask(idx)}
                          className="rounded border-border text-primary h-3.5 w-3.5"
                        />
                        <span className={sub.is_completed ? 'line-through text-muted-foreground' : 'text-foreground'}>
                          {sub.title}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveSubtask(idx)}
                        className="text-destructive font-bold hover:underline"
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-border">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-xl border border-border bg-background py-2.5 px-5 text-sm font-semibold text-foreground hover:bg-secondary transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-primary py-2.5 px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/95 transition-colors"
                >
                  Save Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
