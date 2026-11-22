import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { projectsData as initialProjectsData } from '../../data/projectsData';
import { Project, MediaItem, StructuredSection, SubSection, ProjectSpec } from '../../types/project';
import { ProjectModal } from '../ProjectModal';
import { serializeProjectsData } from './serializeProjectsData';
import {
  ArrowLeft,
  Save,
  ChevronLeft,
  ChevronRight,
  Check,
  Eye,
  RotateCcw,
  Copy,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Search,
  CheckCircle2,
  Circle,
  FileCode2,
} from 'lucide-react';

function cloneProjects(list: Project[]): Project[] {
  return JSON.parse(JSON.stringify(list)) as Project[];
}

function moveItem<T>(arr: T[], from: number, to: number): T[] {
  if (to < 0 || to >= arr.length) return arr;
  const copy = [...arr];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}

const SECTION_INPUT_CLASS =
  'w-full rounded-lg bg-slate-950/90 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500';
const SECTION_TEXTAREA_CLASS =
  'w-full rounded-lg bg-slate-950/90 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y';
const LABEL_CLASS = 'block font-mono text-[11px] uppercase tracking-wider text-slate-400 mb-1.5';

export const ProjectTextEditorPage: React.FC<{ onExit: () => void }> = ({ onExit }) => {
  const [savedProjects, setSavedProjects] = useState<Project[]>(() =>
    cloneProjects(initialProjectsData)
  );
  const [projects, setProjects] = useState<Project[]>(() => cloneProjects(initialProjectsData));
  const [activeIndex, setActiveIndex] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [reviewedIds, setReviewedIds] = useState<Record<string, boolean>>({});
  const [previewProject, setPreviewProject] = useState<Project | null>(null);
  const [newTagInput, setNewTagInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [copiedTs, setCopiedTs] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, []);

  const activeProject = projects[activeIndex] || projects[0];

  const dirtyById = useMemo(() => {
    const map: Record<string, boolean> = {};
    projects.forEach((p, idx) => {
      map[p.id] = JSON.stringify(p) !== JSON.stringify(savedProjects[idx]);
    });
    return map;
  }, [projects, savedProjects]);

  const totalDirtyCount = useMemo(
    () => Object.values(dirtyById).filter(Boolean).length,
    [dirtyById]
  );

  const totalReviewedCount = useMemo(
    () => projects.filter((p) => reviewedIds[p.id]).length,
    [projects, reviewedIds]
  );

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects
      .map((p, index) => ({ project: p, index }))
      .filter(({ project }) => {
        if (!q) return true;
        return (
          project.title.toLowerCase().includes(q) ||
          (project.company || '').toLowerCase().includes(q) ||
          project.id.toLowerCase().includes(q)
        );
      });
  }, [projects, searchQuery]);

  const updateActiveProject = useCallback(
    (updater: (prev: Project) => Project) => {
      setProjects((prevList) =>
        prevList.map((item, idx) => (idx === activeIndex ? updater(item) : item))
      );
    },
    [activeIndex]
  );

  const handleSaveToFile = useCallback(async () => {
    setIsSaving(true);
    setStatusBanner(null);
    try {
      const tsContent = serializeProjectsData(projects);
      const res = await fetch('/api/save-projects-data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: tsContent }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error || 'Failed to save projectsData.ts');
      }
      setSavedProjects(cloneProjects(projects));
      setStatusBanner({
        type: 'success',
        text: 'Saved all edits directly to src/data/projectsData.ts!',
      });
      setTimeout(() => setStatusBanner(null), 5000);
    } catch (err: any) {
      setStatusBanner({
        type: 'error',
        text: err?.message || 'Save failed — use "Copy TypeScript" to copy the file manually.',
      });
    } finally {
      setIsSaving(false);
    }
  }, [projects]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSaveToFile();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSaveToFile]);

  const handleCopyTypeScript = async () => {
    const tsContent = serializeProjectsData(projects);
    try {
      await navigator.clipboard.writeText(tsContent);
      setCopiedTs(true);
      setTimeout(() => setCopiedTs(false), 2000);
    } catch {
      setStatusBanner({
        type: 'error',
        text: 'Clipboard copy was blocked by the browser.',
      });
    }
  };

  const handleRevertActiveProject = () => {
    const baseline = savedProjects[activeIndex];
    if (!baseline) return;
    setProjects((prev) =>
      prev.map((p, idx) => (idx === activeIndex ? cloneProjects([baseline])[0] : p))
    );
  };

  const toggleReviewed = (id: string) => {
    setReviewedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleAddTag = () => {
    const trimmed = newTagInput.trim();
    if (!trimmed) return;
    updateActiveProject((p) => ({
      ...p,
      tags: p.tags.includes(trimmed) ? p.tags : [...p.tags, trimmed],
    }));
    setNewTagInput('');
  };

  const renderMediaCaptionEditors = (
    items: MediaItem[] | undefined,
    label: string,
    onChangeItems: (next: MediaItem[]) => void
  ) => {
    if (!items || items.length === 0) return null;
    return (
      <div className="space-y-2 pt-2">
        <div className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
          {label} ({items.length})
        </div>
        <div className="space-y-2">
          {items.map((item, mIdx) => (
            <div key={mIdx} className="rounded-lg bg-slate-950/70 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
                <span className="truncate">
                  [{item.type}] {item.url}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={item.title || ''}
                  onChange={(e) => {
                    const next = [...items];
                    next[mIdx] = { ...next[mIdx], title: e.target.value || undefined };
                    onChangeItems(next);
                  }}
                  placeholder="Optional media title"
                  className={SECTION_INPUT_CLASS}
                />
                <input
                  type="text"
                  value={item.caption || ''}
                  onChange={(e) => {
                    const next = [...items];
                    next[mIdx] = { ...next[mIdx], caption: e.target.value || undefined };
                    onChangeItems(next);
                  }}
                  placeholder="Optional caption"
                  className={SECTION_INPUT_CLASS}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  if (!activeProject) return null;
  const isCurrentDirty = Boolean(dirtyById[activeProject.id]);
  const isCurrentReviewed = Boolean(reviewedIds[activeProject.id]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-blue-500 selection:text-white">
      {/* Top Toolbar */}
      <header className="sticky top-0 z-40 bg-slate-900/95 backdrop-blur-md px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onExit}
            className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-mono cursor-pointer inline-flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft size={14} />
            <span>Back to Portfolio</span>
          </button>

          <div className="flex items-center gap-2">
            <FileCode2 size={16} className="text-blue-400" />
            <h1 className="text-sm font-bold font-mono text-white">
              Project Text Editor
            </h1>
            <span className="hidden md:inline-block px-2 py-0.5 rounded bg-slate-800 font-mono text-[11px] text-slate-300">
              {totalReviewedCount} / {projects.length} reviewed
            </span>
            {totalDirtyCount > 0 && (
              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono text-[11px]">
                {totalDirtyCount} unsaved
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          {/* Prev / Next Stepper */}
          <div className="flex items-center gap-1 bg-slate-800/80 rounded-lg p-1">
            <button
              type="button"
              disabled={activeIndex === 0}
              onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
              className="p-1.5 rounded bg-slate-900/80 hover:bg-slate-700 text-slate-200 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed transition-colors"
              aria-label="Previous project"
              title="Previous project"
            >
              <ChevronLeft size={14} />
            </button>
            <span className="px-2 text-[11px] text-slate-300">
              {activeIndex + 1} / {projects.length}
            </span>
            <button
              type="button"
              disabled={activeIndex === projects.length - 1}
              onClick={() => setActiveIndex((i) => Math.min(projects.length - 1, i + 1))}
              className="p-1.5 rounded bg-slate-900/80 hover:bg-slate-700 text-slate-200 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed transition-colors"
              aria-label="Next project"
              title="Next project"
            >
              <ChevronRight size={14} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => toggleReviewed(activeProject.id)}
            className={`px-3 py-2 rounded-lg cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
              isCurrentReviewed
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
            }`}
          >
            <Check size={13} />
            <span>{isCurrentReviewed ? 'Reviewed' : 'Mark Reviewed'}</span>
          </button>

          <button
            type="button"
            onClick={() => setPreviewProject(activeProject)}
            className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer inline-flex items-center gap-1.5 transition-colors"
          >
            <Eye size={13} />
            <span>Preview Modal</span>
          </button>

          <button
            type="button"
            disabled={!isCurrentDirty}
            onClick={handleRevertActiveProject}
            className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-1.5 transition-colors"
            title="Revert current project to last saved state"
          >
            <RotateCcw size={13} />
            <span className="hidden sm:inline">Revert</span>
          </button>

          <button
            type="button"
            onClick={handleCopyTypeScript}
            className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer inline-flex items-center gap-1.5 transition-colors"
            title="Copy serialized projectsData.ts to clipboard"
          >
            {copiedTs ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
            <span className="hidden lg:inline">{copiedTs ? 'Copied TS' : 'Copy TS'}</span>
          </button>

          <button
            type="button"
            disabled={isSaving}
            onClick={handleSaveToFile}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold cursor-pointer inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            <Save size={13} />
            <span>{isSaving ? 'Saving…' : 'Save All to File'}</span>
          </button>
        </div>
      </header>

      {/* Status Banner */}
      {statusBanner && (
        <div
          className={`px-6 py-2 text-center font-mono text-xs font-medium ${
            statusBanner.type === 'success'
              ? 'bg-emerald-950 text-emerald-200'
              : 'bg-rose-950 text-rose-200'
          }`}
        >
          {statusBanner.text}
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row max-w-[1600px] w-full mx-auto gap-4 p-4 sm:p-6">
        {/* Left Sidebar: Project Checklist */}
        <aside className="lg:w-80 shrink-0 bg-slate-900 rounded-2xl p-3 flex flex-col gap-3 lg:sticky lg:top-[76px] lg:max-h-[calc(100vh-100px)]">
          <div className="relative">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter projects…"
              className="w-full rounded-lg bg-slate-950 pl-8 pr-3 py-2 text-xs font-mono text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <nav aria-label="Projects list" className="overflow-y-auto space-y-1 pr-1">
            {filteredList.map(({ project, index }) => {
              const isSelected = index === activeIndex;
              const isDirty = dirtyById[project.id];
              const isReviewed = reviewedIds[project.id];

              return (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => setActiveIndex(index)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl flex items-start justify-between gap-2 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-blue-600/20 text-white'
                      : 'bg-slate-950/40 hover:bg-slate-800/70 text-slate-300'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[10px] text-slate-500">
                        #{index + 1}
                      </span>
                      <span className="text-xs font-semibold truncate">{project.title}</span>
                    </div>
                    <div className="font-mono text-[10px] text-slate-400 truncate mt-0.5">
                      {project.company || 'Personal'} · {project.date}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                    {isDirty && (
                      <span
                        className="w-2 h-2 rounded-full bg-amber-400"
                        title="Unsaved edits"
                      />
                    )}
                    {isReviewed ? (
                      <CheckCircle2 size={14} className="text-emerald-400" />
                    ) : (
                      <Circle size={14} className="text-slate-600" />
                    )}
                  </div>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Right Editor Form */}
        <main className="flex-1 min-w-0 space-y-6 pb-16">
          {/* 1. Card & Header Info */}
          <section className="bg-slate-900 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-blue-400">
                1. Card & Header Info
              </h2>
              <span className="font-mono text-[11px] text-slate-500">
                id: {activeProject.id} · model: {activeProject.modelType}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={LABEL_CLASS}>Project Title</label>
                <input
                  type="text"
                  value={activeProject.title}
                  onChange={(e) =>
                    updateActiveProject((p) => ({ ...p, title: e.target.value }))
                  }
                  className={SECTION_INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Subtitle</label>
                <input
                  type="text"
                  value={activeProject.subtitle}
                  onChange={(e) =>
                    updateActiveProject((p) => ({ ...p, subtitle: e.target.value }))
                  }
                  className={SECTION_INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Company / Organization</label>
                <input
                  type="text"
                  value={activeProject.company || ''}
                  onChange={(e) =>
                    updateActiveProject((p) => ({
                      ...p,
                      company: e.target.value || undefined,
                    }))
                  }
                  className={SECTION_INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Company URL</label>
                <input
                  type="text"
                  value={activeProject.companyUrl || ''}
                  onChange={(e) =>
                    updateActiveProject((p) => ({
                      ...p,
                      companyUrl: e.target.value || undefined,
                    }))
                  }
                  placeholder="https://..."
                  className={SECTION_INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Timeline Date Label</label>
                <input
                  type="text"
                  value={activeProject.date}
                  onChange={(e) =>
                    updateActiveProject((p) => ({ ...p, date: e.target.value }))
                  }
                  className={SECTION_INPUT_CLASS}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={LABEL_CLASS}>Date Range (Optional)</label>
                  <input
                    type="text"
                    value={activeProject.dateRange || ''}
                    onChange={(e) =>
                      updateActiveProject((p) => ({
                        ...p,
                        dateRange: e.target.value || undefined,
                      }))
                    }
                    className={SECTION_INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Year</label>
                  <input
                    type="number"
                    value={activeProject.year}
                    onChange={(e) =>
                      updateActiveProject((p) => ({
                        ...p,
                        year: Number(e.target.value) || p.year,
                      }))
                    }
                    className={SECTION_INPUT_CLASS}
                  />
                </div>
              </div>
              <div className="md:col-span-2">
                <label className={LABEL_CLASS}>Project Website URL (Optional)</label>
                <input
                  type="text"
                  value={activeProject.projectWebsiteUrl || ''}
                  onChange={(e) =>
                    updateActiveProject((p) => ({
                      ...p,
                      projectWebsiteUrl: e.target.value || undefined,
                    }))
                  }
                  placeholder="https://..."
                  className={SECTION_INPUT_CLASS}
                />
              </div>
            </div>

            {/* Tags */}
            <div className="space-y-2 pt-1">
              <label className={LABEL_CLASS}>Tags</label>
              <div className="flex flex-wrap gap-2">
                {activeProject.tags.map((tag, tIdx) => (
                  <span
                    key={`${tag}-${tIdx}`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 text-xs font-mono text-slate-200"
                  >
                    <input
                      type="text"
                      value={tag}
                      onChange={(e) => {
                        const nextTags = [...activeProject.tags];
                        nextTags[tIdx] = e.target.value;
                        updateActiveProject((p) => ({ ...p, tags: nextTags }));
                      }}
                      className="bg-transparent text-xs font-mono text-slate-100 focus:outline-none w-auto min-w-[60px]"
                      style={{ width: `${Math.max(6, tag.length + 1)}ch` }}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateActiveProject((p) => ({
                          ...p,
                          tags: p.tags.filter((_, i) => i !== tIdx),
                        }))
                      }
                      className="text-slate-400 hover:text-rose-400 cursor-pointer"
                      aria-label={`Remove tag ${tag}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2 max-w-sm pt-1">
                <input
                  type="text"
                  value={newTagInput}
                  onChange={(e) => setNewTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddTag();
                    }
                  }}
                  placeholder="New tag…"
                  className={SECTION_INPUT_CLASS}
                />
                <button
                  type="button"
                  onClick={handleAddTag}
                  className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-mono text-slate-200 shrink-0 cursor-pointer inline-flex items-center gap-1"
                >
                  <Plus size={13} />
                  <span>Add</span>
                </button>
              </div>
            </div>
          </section>

          {/* 2. Summary & Extended Description */}
          <section className="bg-slate-900 rounded-2xl p-5 sm:p-6 space-y-4">
            <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-blue-400">
              2. Summary & Overview Paragraphs
            </h2>

            <div>
              <label className={LABEL_CLASS}>Summary Description</label>
              <textarea
                rows={3}
                value={activeProject.description}
                onChange={(e) =>
                  updateActiveProject((p) => ({ ...p, description: e.target.value }))
                }
                className={SECTION_TEXTAREA_CLASS}
              />
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className={LABEL_CLASS}>Extended Description Paragraphs</label>
                <button
                  type="button"
                  onClick={() =>
                    updateActiveProject((p) => ({
                      ...p,
                      extendedDescription: [...p.extendedDescription, ''],
                    }))
                  }
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-mono text-slate-200 cursor-pointer inline-flex items-center gap-1"
                >
                  <Plus size={12} />
                  <span>Add Paragraph</span>
                </button>
              </div>

              {activeProject.extendedDescription.map((para, pIdx) => (
                <div key={pIdx} className="flex items-start gap-2">
                  <textarea
                    rows={3}
                    value={para}
                    onChange={(e) => {
                      const next = [...activeProject.extendedDescription];
                      next[pIdx] = e.target.value;
                      updateActiveProject((p) => ({ ...p, extendedDescription: next }));
                    }}
                    className={SECTION_TEXTAREA_CLASS}
                  />
                  <div className="flex flex-col gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={pIdx === 0}
                      onClick={() =>
                        updateActiveProject((p) => ({
                          ...p,
                          extendedDescription: moveItem(
                            p.extendedDescription,
                            pIdx,
                            pIdx - 1
                          ),
                        }))
                      }
                      className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-30 cursor-pointer"
                      aria-label="Move paragraph up"
                    >
                      <ArrowUp size={12} />
                    </button>
                    <button
                      type="button"
                      disabled={pIdx === activeProject.extendedDescription.length - 1}
                      onClick={() =>
                        updateActiveProject((p) => ({
                          ...p,
                          extendedDescription: moveItem(
                            p.extendedDescription,
                            pIdx,
                            pIdx + 1
                          ),
                        }))
                      }
                      className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-30 cursor-pointer"
                      aria-label="Move paragraph down"
                    >
                      <ArrowDown size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateActiveProject((p) => ({
                          ...p,
                          extendedDescription: p.extendedDescription.filter(
                            (_, i) => i !== pIdx
                          ),
                        }))
                      }
                      className="p-1.5 rounded bg-slate-800 hover:bg-rose-900/70 text-slate-300 hover:text-rose-200 cursor-pointer"
                      aria-label="Delete paragraph"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 3. Structured Sections */}
          <section className="bg-slate-900 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-blue-400">
                3. Structured Sections ({activeProject.structuredSections?.length || 0})
              </h2>
              <button
                type="button"
                onClick={() =>
                  updateActiveProject((p) => ({
                    ...p,
                    structuredSections: [
                      ...(p.structuredSections || []),
                      { heading: 'New Section', paragraphs: [''] },
                    ],
                  }))
                }
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-mono text-slate-200 cursor-pointer inline-flex items-center gap-1"
              >
                <Plus size={12} />
                <span>Add Section</span>
              </button>
            </div>

            {(!activeProject.structuredSections ||
              activeProject.structuredSections.length === 0) && (
              <p className="text-xs font-mono text-slate-500">
                No structured sections on this project.
              </p>
            )}

            <div className="space-y-4">
              {(activeProject.structuredSections || []).map((section, sIdx) => {
                const updateSection = (
                  updater: (prev: StructuredSection) => StructuredSection
                ) => {
                  updateActiveProject((p) => {
                    const list = [...(p.structuredSections || [])];
                    list[sIdx] = updater(list[sIdx]);
                    return { ...p, structuredSections: list };
                  });
                };

                return (
                  <div
                    key={sIdx}
                    className="rounded-xl bg-slate-800/50 p-4 space-y-4"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-slate-400 shrink-0">
                        §{sIdx + 1}
                      </span>
                      <input
                        type="text"
                        value={section.heading}
                        onChange={(e) =>
                          updateSection((sec) => ({ ...sec, heading: e.target.value }))
                        }
                        placeholder="Section heading"
                        className={SECTION_INPUT_CLASS}
                      />
                      <button
                        type="button"
                        disabled={sIdx === 0}
                        onClick={() =>
                          updateActiveProject((p) => ({
                            ...p,
                            structuredSections: moveItem(
                              p.structuredSections || [],
                              sIdx,
                              sIdx - 1
                            ),
                          }))
                        }
                        className="p-2 rounded-lg bg-slate-900 hover:bg-slate-700 text-slate-300 disabled:opacity-30 cursor-pointer"
                        aria-label="Move section up"
                      >
                        <ArrowUp size={13} />
                      </button>
                      <button
                        type="button"
                        disabled={
                          sIdx === (activeProject.structuredSections?.length || 1) - 1
                        }
                        onClick={() =>
                          updateActiveProject((p) => ({
                            ...p,
                            structuredSections: moveItem(
                              p.structuredSections || [],
                              sIdx,
                              sIdx + 1
                            ),
                          }))
                        }
                        className="p-2 rounded-lg bg-slate-900 hover:bg-slate-700 text-slate-300 disabled:opacity-30 cursor-pointer"
                        aria-label="Move section down"
                      >
                        <ArrowDown size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateActiveProject((p) => ({
                            ...p,
                            structuredSections: (p.structuredSections || []).filter(
                              (_, i) => i !== sIdx
                            ),
                          }))
                        }
                        className="p-2 rounded-lg bg-slate-900 hover:bg-rose-900/70 text-slate-300 hover:text-rose-200 cursor-pointer"
                        aria-label="Delete section"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>

                    {/* Section Paragraphs */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                          Paragraphs
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateSection((sec) => ({
                              ...sec,
                              paragraphs: [...(sec.paragraphs || []), ''],
                            }))
                          }
                          className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-700 text-[11px] font-mono text-slate-300 cursor-pointer inline-flex items-center gap-1"
                        >
                          <Plus size={11} />
                          <span>Add Paragraph</span>
                        </button>
                      </div>
                      {(section.paragraphs || []).map((para, pIdx) => (
                        <div key={pIdx} className="flex items-start gap-2">
                          <textarea
                            rows={3}
                            value={para}
                            onChange={(e) => {
                              const next = [...(section.paragraphs || [])];
                              next[pIdx] = e.target.value;
                              updateSection((sec) => ({ ...sec, paragraphs: next }));
                            }}
                            className={SECTION_TEXTAREA_CLASS}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const next = (section.paragraphs || []).filter(
                                (_, i) => i !== pIdx
                              );
                              updateSection((sec) => ({
                                ...sec,
                                paragraphs: next.length > 0 ? next : undefined,
                              }));
                            }}
                            className="p-1.5 rounded bg-slate-900 hover:bg-rose-900/70 text-slate-400 hover:text-rose-200 cursor-pointer"
                            aria-label="Remove section paragraph"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      ))}
                    </div>

                    {/* Section SubSections */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                          Sub-Sections
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateSection((sec) => ({
                              ...sec,
                              subSections: [
                                ...(sec.subSections || []),
                                { title: '', content: '' },
                              ],
                            }))
                          }
                          className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-700 text-[11px] font-mono text-slate-300 cursor-pointer inline-flex items-center gap-1"
                        >
                          <Plus size={11} />
                          <span>Add Sub-Section</span>
                        </button>
                      </div>
                      {(section.subSections || []).map((sub: SubSection, subIdx) => (
                        <div
                          key={subIdx}
                          className="rounded-lg bg-slate-900/70 p-3 space-y-2"
                        >
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={sub.title}
                              onChange={(e) => {
                                const next = [...(section.subSections || [])];
                                next[subIdx] = { ...next[subIdx], title: e.target.value };
                                updateSection((sec) => ({ ...sec, subSections: next }));
                              }}
                              placeholder="Sub-section title"
                              className={SECTION_INPUT_CLASS}
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const next = (section.subSections || []).filter(
                                  (_, i) => i !== subIdx
                                );
                                updateSection((sec) => ({
                                  ...sec,
                                  subSections: next.length > 0 ? next : undefined,
                                }));
                              }}
                              className="p-2 rounded-lg bg-slate-950 hover:bg-rose-900/70 text-slate-400 hover:text-rose-200 cursor-pointer"
                              aria-label="Delete sub-section"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                          <textarea
                            rows={2}
                            value={sub.content}
                            onChange={(e) => {
                              const next = [...(section.subSections || [])];
                              next[subIdx] = { ...next[subIdx], content: e.target.value };
                              updateSection((sec) => ({ ...sec, subSections: next }));
                            }}
                            placeholder="Sub-section content"
                            className={SECTION_TEXTAREA_CLASS}
                          />
                          {sub.image && (
                            <div className="space-y-1">
                              <div className="font-mono text-[10px] text-slate-500 truncate">
                                image: {sub.image}
                              </div>
                              <input
                                type="text"
                                value={sub.imageCaption || ''}
                                onChange={(e) => {
                                  const next = [...(section.subSections || [])];
                                  next[subIdx] = {
                                    ...next[subIdx],
                                    imageCaption: e.target.value || undefined,
                                  };
                                  updateSection((sec) => ({ ...sec, subSections: next }));
                                }}
                                placeholder="Sub-section image caption"
                                className={SECTION_INPUT_CLASS}
                              />
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    {renderMediaCaptionEditors(section.images, 'Section Images', (next) =>
                      updateSection((sec) => ({ ...sec, images: next }))
                    )}
                    {renderMediaCaptionEditors(
                      section.carouselImages,
                      'Carousel Images',
                      (next) => updateSection((sec) => ({ ...sec, carouselImages: next }))
                    )}
                    {renderMediaCaptionEditors(section.media, 'Section Media', (next) =>
                      updateSection((sec) => ({ ...sec, media: next }))
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* 4. Technical Specifications */}
          <section className="bg-slate-900 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-blue-400">
                4. Technical Specifications ({activeProject.specs?.length || 0})
              </h2>
              <button
                type="button"
                onClick={() =>
                  updateActiveProject((p) => ({
                    ...p,
                    specs: [...(p.specs || []), { label: '', value: '' }],
                  }))
                }
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-mono text-slate-200 cursor-pointer inline-flex items-center gap-1"
              >
                <Plus size={12} />
                <span>Add Spec</span>
              </button>
            </div>

            <div className="space-y-2">
              {(activeProject.specs || []).map((spec: ProjectSpec, spIdx) => (
                <div key={spIdx} className="grid grid-cols-1 sm:grid-cols-[1fr_1.5fr_auto] gap-2 items-center">
                  <input
                    type="text"
                    value={spec.label}
                    onChange={(e) => {
                      const next = [...(activeProject.specs || [])];
                      next[spIdx] = { ...next[spIdx], label: e.target.value };
                      updateActiveProject((p) => ({ ...p, specs: next }));
                    }}
                    placeholder="Label (e.g. Payload Capacity)"
                    className={SECTION_INPUT_CLASS}
                  />
                  <input
                    type="text"
                    value={spec.value}
                    onChange={(e) => {
                      const next = [...(activeProject.specs || [])];
                      next[spIdx] = { ...next[spIdx], value: e.target.value };
                      updateActiveProject((p) => ({ ...p, specs: next }));
                    }}
                    placeholder="Value"
                    className={SECTION_INPUT_CLASS}
                  />
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={spIdx === 0}
                      onClick={() =>
                        updateActiveProject((p) => ({
                          ...p,
                          specs: moveItem(p.specs || [], spIdx, spIdx - 1),
                        }))
                      }
                      className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-30 cursor-pointer"
                      aria-label="Move spec up"
                    >
                      <ArrowUp size={12} />
                    </button>
                    <button
                      type="button"
                      disabled={spIdx === (activeProject.specs?.length || 1) - 1}
                      onClick={() =>
                        updateActiveProject((p) => ({
                          ...p,
                          specs: moveItem(p.specs || [], spIdx, spIdx + 1),
                        }))
                      }
                      className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-30 cursor-pointer"
                      aria-label="Move spec down"
                    >
                      <ArrowDown size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateActiveProject((p) => ({
                          ...p,
                          specs: (p.specs || []).filter((_, i) => i !== spIdx),
                        }))
                      }
                      className="p-2 rounded-lg bg-slate-800 hover:bg-rose-900/70 text-slate-300 hover:text-rose-200 cursor-pointer"
                      aria-label="Delete spec"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 5. Materials & Manufacturing + Engineering Challenges */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <section className="bg-slate-900 rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-blue-400">
                  5. Materials & Manufacturing
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    updateActiveProject((p) => ({
                      ...p,
                      materialsAndManufacturing: [
                        ...(p.materialsAndManufacturing || []),
                        '',
                      ],
                    }))
                  }
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-mono text-slate-200 cursor-pointer inline-flex items-center gap-1"
                >
                  <Plus size={12} />
                  <span>Add Item</span>
                </button>
              </div>
              <div className="space-y-2">
                {(activeProject.materialsAndManufacturing || []).map((mat, mIdx) => (
                  <div key={mIdx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={mat}
                      onChange={(e) => {
                        const next = [...(activeProject.materialsAndManufacturing || [])];
                        next[mIdx] = e.target.value;
                        updateActiveProject((p) => ({
                          ...p,
                          materialsAndManufacturing: next,
                        }));
                      }}
                      className={SECTION_INPUT_CLASS}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateActiveProject((p) => ({
                          ...p,
                          materialsAndManufacturing: (
                            p.materialsAndManufacturing || []
                          ).filter((_, i) => i !== mIdx),
                        }))
                      }
                      className="p-2 rounded-lg bg-slate-800 hover:bg-rose-900/70 text-slate-300 hover:text-rose-200 cursor-pointer"
                      aria-label="Delete material item"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            </section>

            <section className="bg-slate-900 rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-blue-400">
                  6. Engineering Challenges
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    updateActiveProject((p) => ({
                      ...p,
                      keyChallenges: [...(p.keyChallenges || []), ''],
                    }))
                  }
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-mono text-slate-200 cursor-pointer inline-flex items-center gap-1"
                >
                  <Plus size={12} />
                  <span>Add Challenge</span>
                </button>
              </div>
              <div className="space-y-2">
                {(activeProject.keyChallenges || []).map((ch, cIdx) => (
                  <div key={cIdx} className="flex items-start gap-2">
                    <textarea
                      rows={2}
                      value={ch}
                      onChange={(e) => {
                        const next = [...(activeProject.keyChallenges || [])];
                        next[cIdx] = e.target.value;
                        updateActiveProject((p) => ({ ...p, keyChallenges: next }));
                      }}
                      className={SECTION_TEXTAREA_CLASS}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateActiveProject((p) => ({
                          ...p,
                          keyChallenges: (p.keyChallenges || []).filter(
                            (_, i) => i !== cIdx
                          ),
                        }))
                      }
                      className="p-2 rounded-lg bg-slate-800 hover:bg-rose-900/70 text-slate-300 hover:text-rose-200 cursor-pointer"
                      aria-label="Delete challenge"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* 7. Media Gallery Captions */}
          {activeProject.mediaGallery && activeProject.mediaGallery.length > 0 && (
            <section className="bg-slate-900 rounded-2xl p-5 sm:p-6 space-y-3">
              <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-blue-400">
                7. Media Gallery Captions
              </h2>
              {renderMediaCaptionEditors(
                activeProject.mediaGallery,
                'Gallery Items',
                (next) => updateActiveProject((p) => ({ ...p, mediaGallery: next }))
              )}
            </section>
          )}
        </main>
      </div>

      {/* Live Preview Modal */}
      <ProjectModal
        project={previewProject}
        onClose={() => setPreviewProject(null)}
      />
    </div>
  );
};
