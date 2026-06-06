import React, { useState, useEffect } from 'react';
import api from '../services/axios';
import TopBar from '../components/TopBar';
import { Upload, Trash2, Eye, Play, Edit3, X } from 'lucide-react';
import toast from 'react-hot-toast';

interface Roadmap {
  id: number;
  title: string;
  description: string;
  uploaded_file: string | null;
  parsed_text: string | null;
  ai_status: string;
  created_at: string;
}

const Roadmaps: React.FC = () => {
  const [roadmaps, setRoadmaps] = useState<Roadmap[]>([]);
  const [loading, setLoading] = useState(true);
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [previewRoadmap, setPreviewRoadmap] = useState<Roadmap | null>(null);
  
  // Renaming State
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');

  // Review Tasks States
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [reviewTasks, setReviewTasks] = useState<any[]>([]);
  const [activeRoadmapId, setActiveRoadmapId] = useState<number | null>(null);
  const [savingTasks, setSavingTasks] = useState(false);
  const [newSubtaskInputs, setNewSubtaskInputs] = useState<{[key: number]: string}>({});

  const fetchRoadmaps = async () => {
    try {
      const res = await api.get('roadmaps/');
      setRoadmaps(res.data.results || res.data);
    } catch (err: any) {
      toast.error('Failed to load roadmaps');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRoadmaps();
  }, []);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const uploadFile = async (file: File) => {
    if (file.size > 10 * 1024 * 1024) {
      toast.error("File exceeds 10MB limit.");
      return;
    }

    setUploading(true);
    const formData = new FormData();
    formData.append('title', file.name.substring(0, file.name.lastIndexOf('.')) || file.name);
    formData.append('uploaded_file', file);

    try {
      await api.post('roadmaps/', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      toast.success('Roadmap uploaded and text extracted!');
      fetchRoadmaps();
    } catch (err: any) {
      toast.error(err.response?.data?.uploaded_file?.[0] || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      uploadFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      uploadFile(e.target.files[0]);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm("Are you sure you want to delete this roadmap?")) return;
    try {
      await api.delete(`roadmaps/${id}/`);
      toast.success('Roadmap deleted');
      fetchRoadmaps();
      if (previewRoadmap?.id === id) setPreviewRoadmap(null);
    } catch (err) {
      toast.error('Failed to delete roadmap');
    }
  };

  const handleStartRename = (r: Roadmap) => {
    setEditingId(r.id);
    setEditTitle(r.title);
  };

  const handleSaveRename = async (id: number) => {
    if (!editTitle.trim()) {
      toast.error("Title cannot be empty");
      return;
    }
    try {
      await api.patch(`roadmaps/${id}/`, { title: editTitle });
      toast.success("Roadmap renamed");
      setEditingId(null);
      fetchRoadmaps();
    } catch (err) {
      toast.error("Rename failed");
    }
  };

  const triggerAnalysis = async (id: number) => {
    const loaderId = toast.loading("Analyzing roadmap with AI...");
    try {
      const res = await api.post(`roadmaps/${id}/analyze/`);
      setReviewTasks(res.data);
      setActiveRoadmapId(id);
      setShowReviewModal(true);
      toast.success("AI analysis complete! Please review tasks.", { id: loaderId });
      fetchRoadmaps();
    } catch (err: any) {
      toast.error(err.response?.data?.detail || "AI analysis failed.", { id: loaderId });
    }
  };

  // Task list modifiers
  const handleUpdateTaskField = (idx: number, field: string, value: any) => {
    setReviewTasks(prev => 
      prev.map((t, i) => i === idx ? { ...t, [field]: value } : t)
    );
  };

  const handleDeleteTask = (idx: number) => {
    setReviewTasks(prev => prev.filter((_, i) => i !== idx));
  };

  const handleAddTask = () => {
    setReviewTasks(prev => [
      ...prev,
      {
        title: "New Task",
        description: "",
        estimated_hours: 0.0,
        priority: "Medium",
        subtasks: []
      }
    ]);
  };

  // Subtask list modifiers inside tasks
  const handleUpdateSubtask = (taskIdx: number, subIdx: number, value: string) => {
    setReviewTasks(prev =>
      prev.map((t, i) => {
        if (i !== taskIdx) return t;
        const newSubs = t.subtasks.map((s: string, j: number) => j === subIdx ? value : s);
        return { ...t, subtasks: newSubs };
      })
    );
  };

  const handleDeleteSubtask = (taskIdx: number, subIdx: number) => {
    setReviewTasks(prev =>
      prev.map((t, i) => {
        if (i !== taskIdx) return t;
        const newSubs = t.subtasks.filter((_: string, j: number) => j !== subIdx);
        return { ...t, subtasks: newSubs };
      })
    );
  };

  const handleAddSubtask = (taskIdx: number) => {
    const text = newSubtaskInputs[taskIdx] || '';
    if (!text.trim()) return;
    
    setReviewTasks(prev =>
      prev.map((t, i) => {
        if (i !== taskIdx) return t;
        return { ...t, subtasks: [...t.subtasks, text.trim()] };
      })
    );
    setNewSubtaskInputs(prev => ({ ...prev, [taskIdx]: '' }));
  };

  // Save confirmed tasks to backend
  const handleSaveTasks = async () => {
    if (!activeRoadmapId) return;
    if (reviewTasks.length === 0) {
      toast.error("Please add at least one task");
      return;
    }

    setSavingTasks(true);
    try {
      await api.post(`roadmaps/${activeRoadmapId}/save-tasks/`, { tasks: reviewTasks });
      toast.success("Tasks successfully added to your Dashboard!");
      setShowReviewModal(false);
      fetchRoadmaps();
    } catch (err: any) {
      toast.error(err.response?.data?.detail || "Failed to save tasks");
    } finally {
      setSavingTasks(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-background relative overflow-hidden">
      <TopBar title="Roadmaps" />

      <main className="flex-1 overflow-y-auto p-8 max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Upload Zone */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
            <h2 className="text-lg font-bold text-foreground mb-4">Upload Roadmap</h2>
            <div
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
              className={`flex flex-col items-center justify-center border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${
                dragActive ? 'border-primary bg-primary/5' : 'border-border bg-secondary/20 hover:border-primary/50'
              }`}
              onClick={() => document.getElementById('file-upload')?.click()}
            >
              <input
                id="file-upload"
                type="file"
                className="hidden"
                accept=".txt,.md,.pdf,.docx,image/*"
                onChange={handleFileChange}
              />
              <Upload className="h-10 w-10 text-muted-foreground mb-4" />
              <p className="text-sm font-semibold text-foreground">Drag & drop your file here</p>
              <p className="text-xs text-muted-foreground mt-1">PDF, DOCX, TXT, MD or Images (Max 10MB)</p>
            </div>
            
            {uploading && (
              <div className="mt-4 space-y-2">
                <div className="flex justify-between text-xs font-semibold text-muted-foreground">
                  <span>Uploading file...</span>
                  <span>Extracting text</span>
                </div>
                <div className="h-1.5 w-full bg-secondary rounded-full overflow-hidden">
                  <div className="h-full bg-primary animate-pulse w-3/4 rounded-full"></div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Roadmap List */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
            <h2 className="text-lg font-bold text-foreground mb-4">Your Roadmaps</h2>
            
            {loading ? (
              <div className="space-y-4">
                {[1, 2, 3].map(i => (
                  <div key={i} className="h-16 bg-secondary/50 rounded-xl animate-pulse"></div>
                ))}
              </div>
            ) : roadmaps.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">No roadmaps uploaded yet.</p>
            ) : (
              <div className="divide-y divide-border">
                {roadmaps.map((r) => (
                  <div key={r.id} className="flex items-center justify-between py-4 first:pt-0 last:pb-0">
                    <div className="flex-1 min-w-0 mr-4">
                      {editingId === r.id ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            className="bg-background border border-border rounded-lg px-2 py-1 text-sm text-foreground focus:outline-none focus:border-primary"
                          />
                          <button 
                            onClick={() => handleSaveRename(r.id)}
                            className="text-xs bg-primary text-primary-foreground rounded px-2 py-1"
                          >
                            Save
                          </button>
                          <button 
                            onClick={() => setEditingId(null)}
                            className="text-xs bg-secondary text-foreground rounded px-2 py-1"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold text-sm text-foreground truncate">{r.title}</h3>
                          <button 
                            onClick={() => handleStartRename(r)}
                            className="text-muted-foreground hover:text-foreground"
                          >
                            <Edit3 className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Uploaded on {new Date(r.created_at).toLocaleDateString()}
                      </p>
                      
                      {/* Status Badge */}
                      <span className={`inline-flex items-center px-2 py-0.5 mt-2 rounded-full text-xs font-medium ${
                        r.ai_status === 'saved' ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' :
                        r.ai_status === 'processing' ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400 animate-pulse' :
                        r.ai_status === 'failed' ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400' :
                        'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400'
                      }`}>
                        {r.ai_status}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setPreviewRoadmap(r)}
                        className="p-2 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
                        title="View Text"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => triggerAnalysis(r.id)}
                        className="p-2 rounded-lg hover:bg-secondary text-muted-foreground hover:text-primary transition-colors"
                        title="Analyze Roadmap"
                      >
                        <Play className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(r.id)}
                        className="p-2 rounded-lg hover:bg-secondary text-muted-foreground hover:text-destructive transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Slide-out Text Preview Drawer */}
      {previewRoadmap && (
        <div className="absolute inset-0 bg-background/80 backdrop-blur-sm z-30 flex justify-end">
          <div className="w-full max-w-lg bg-card border-l border-border h-full shadow-2xl flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <h3 className="font-bold text-lg text-foreground">Extracted Text Preview</h3>
              <button 
                onClick={() => setPreviewRoadmap(null)}
                className="p-1 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 p-6 overflow-y-auto">
              <h4 className="font-semibold text-sm text-primary mb-2">{previewRoadmap.title}</h4>
              <pre className="text-xs text-foreground bg-secondary/30 p-4 rounded-xl border border-border overflow-x-auto whitespace-pre-wrap font-mono leading-relaxed">
                {previewRoadmap.parsed_text || "No text could be parsed from this file."}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* AI Task Review Modal */}
      {showReviewModal && (
        <div className="absolute inset-0 bg-background/80 backdrop-blur-sm z-40 flex items-center justify-center p-4">
          <div className="bg-card border border-border w-full max-w-3xl rounded-2xl shadow-2xl flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <h3 className="font-bold text-lg text-foreground">Review AI-Generated Tasks</h3>
              <button 
                onClick={() => setShowReviewModal(false)}
                className="p-1 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <p className="text-xs text-muted-foreground">
                We parsed the roadmap document. Below are the tasks and time durations we identified. Review, edit, or append subtasks before pushing to your Dashboard.
              </p>

              <div className="space-y-4">
                {reviewTasks.map((t, taskIdx) => (
                  <div key={taskIdx} className="bg-secondary/20 border border-border rounded-xl p-4 space-y-3 relative">
                    <button
                      type="button"
                      onClick={() => handleDeleteTask(taskIdx)}
                      className="absolute right-4 top-4 text-xs font-bold text-destructive hover:underline"
                    >
                      Remove Task
                    </button>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {/* Task Title */}
                      <div className="md:col-span-2">
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">Task Title</label>
                        <input
                          type="text"
                          value={t.title}
                          onChange={(e) => handleUpdateTaskField(taskIdx, 'title', e.target.value)}
                          className="block w-full rounded-lg border border-border bg-background py-1.5 px-3 text-sm text-foreground focus:outline-none focus:border-primary"
                        />
                      </div>
                      
                      {/* Estimated hours */}
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">Duration (Hours)</label>
                        <input
                          type="number"
                          step="0.5"
                          value={t.estimated_hours}
                          onChange={(e) => handleUpdateTaskField(taskIdx, 'estimated_hours', e.target.value)}
                          className="block w-full rounded-lg border border-border bg-background py-1.5 px-3 text-sm text-foreground focus:outline-none focus:border-primary"
                        />
                      </div>
                    </div>

                    {/* Task Description */}
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">Description</label>
                      <input
                        type="text"
                        value={t.description || ''}
                        onChange={(e) => handleUpdateTaskField(taskIdx, 'description', e.target.value)}
                        className="block w-full rounded-lg border border-border bg-background py-1.5 px-3 text-xs text-foreground focus:outline-none"
                        placeholder="Task description"
                      />
                    </div>

                    {/* Subtasks checklist */}
                    <div className="space-y-2">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Subtasks</label>
                      <ul className="space-y-1.5 pl-4 list-disc text-xs text-foreground">
                        {t.subtasks.map((sub: string, subIdx: number) => (
                          <li key={subIdx} className="group">
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={sub}
                                onChange={(e) => handleUpdateSubtask(taskIdx, subIdx, e.target.value)}
                                className="bg-transparent border-b border-transparent focus:border-border text-xs text-foreground focus:outline-none py-0.5"
                              />
                              <button
                                type="button"
                                onClick={() => handleDeleteSubtask(taskIdx, subIdx)}
                                className="text-[10px] text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                              >
                                Delete
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                      
                      {/* Add subtask */}
                      <div className="flex gap-2 items-center pt-1 max-w-md">
                        <input
                          type="text"
                          placeholder="Add subtask..."
                          value={newSubtaskInputs[taskIdx] || ''}
                          onChange={(e) => setNewSubtaskInputs(prev => ({ ...prev, [taskIdx]: e.target.value }))}
                          className="flex-1 rounded-lg border border-border bg-background py-1 px-3 text-xs text-foreground focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddSubtask(taskIdx)}
                          className="bg-primary text-primary-foreground rounded-lg py-1 px-3 text-xs hover:bg-primary/95"
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={handleAddTask}
                className="w-full border border-dashed border-border rounded-xl py-3 text-xs font-semibold hover:border-primary/50 text-muted-foreground hover:text-foreground transition-all"
              >
                + Add Custom Task
              </button>
            </div>

            <div className="flex justify-end gap-3 px-6 py-4 border-t border-border">
              <button
                type="button"
                onClick={() => setShowReviewModal(false)}
                className="rounded-xl border border-border bg-background py-2 px-5 text-sm font-semibold text-foreground hover:bg-secondary transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveTasks}
                disabled={savingTasks}
                className="rounded-xl bg-primary py-2 px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/95 transition-colors disabled:opacity-50 flex items-center justify-center min-w-32"
              >
                {savingTasks ? (
                  <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent"></div>
                ) : (
                  'Confirm & Save'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Roadmaps;

