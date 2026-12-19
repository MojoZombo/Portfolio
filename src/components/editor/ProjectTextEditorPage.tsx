import React, { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef } from 'react';
import { projectsData as initialProjectsData } from '../../data/projectsData';
import {
  Project,
  MediaItem,
  StructuredSection,
  SubSection,
  ProjectSpec,
  HiddenProjectSections,
} from '../../types/project';
import { useTheme } from '../../context/ThemeContext';
import { POSTER_VERSION } from '../../canvas/ModelPreloadManager';
import { BackgroundGrid } from '../BackgroundGrid';
import { CompanyLogo } from '../CompanyLogo';
import { ModelViewer } from '../../canvas/ModelViewer';
import { serializeProjectsData } from './serializeProjectsData';
import { usePointerReorder, ReorderAxis } from './usePointerReorder';
import {
  PROJECT_SUGGESTIONS,
  RESUME_AND_ROLE_TAG_GROUPS,
  COMMON_SPEC_TEMPLATES,
  SpecSuggestion,
} from './editorSuggestions';
import {
  ArrowLeft,
  Save,
  ChevronLeft,
  ChevronRight,
  Check,
  RotateCcw,
  Copy,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Search,
  CheckCircle2,
  Circle,
  Sun,
  Moon,
  ArrowUpRight,
  ExternalLink,
  Box,
  SlidersHorizontal,
  Sparkles,
  Eye,
  EyeOff,
  GripVertical,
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

function getHiddenSectionCount(project: Project): number {
  let count = 0;
  const hs = project.hiddenSections;
  if (hs) {
    if (hs.tags) count += 1;
    if (hs.specs) count += 1;
    if (hs.materialsAndManufacturing) count += 1;
    if (hs.keyChallenges) count += 1;
  }
  if (project.structuredSections) {
    for (const sec of project.structuredSections) {
      if (sec.hidden) count += 1;
    }
  }
  return count;
}

interface AutoTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  value: string;
}

/**
 * Auto-growing inline textarea that mirrors exact site typography and wraps cleanly
 * across project switches and viewport resizes.
 */
const AutoTextarea: React.FC<AutoTextareaProps> = ({ value, className = '', ...rest }) => {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  const syncHeight = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = '0px';
    el.style.height = `${el.scrollHeight}px`;
  }, []);

  useLayoutEffect(() => {
    syncHeight();
  }, [value, syncHeight]);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let rafId = 0;
    const ro = new ResizeObserver(() => {
      window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(syncHeight);
    });
    ro.observe(el);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [syncHeight]);

  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      className={`w-full bg-transparent overflow-hidden resize-none rounded-md px-1.5 -mx-1.5 py-0.5 transition-colors hover:bg-blue-500/5 focus:bg-blue-500/10 focus:outline-none focus:ring-2 focus:ring-blue-500/40 ${className}`}
      {...rest}
    />
  );
};

const INLINE_INPUT_BASE =
  'bg-transparent rounded-md px-1.5 -mx-1.5 py-0.5 transition-colors hover:bg-blue-500/5 focus:bg-blue-500/10 focus:outline-none focus:ring-2 focus:ring-blue-500/40';

export const ProjectTextEditorPage: React.FC<{ onExit: () => void }> = ({ onExit }) => {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  const [savedProjects, setSavedProjects] = useState<Project[]>(() =>
    cloneProjects(initialProjectsData)
  );
  const [projects, setProjects] = useState<Project[]>(() => cloneProjects(initialProjectsData));
  const [activeIndex, setActiveIndex] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [reviewedIds, setReviewedIds] = useState<Record<string, boolean>>({});
  const [showLive3D, setShowLive3D] = useState(false);
  const [showMetaDrawer, setShowMetaDrawer] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(true);
  const [showTagSuggestions, setShowTagSuggestions] = useState(true);
  const [activeTagGroup, setActiveTagGroup] = useState<
    'project' | 'resume' | 'mechanisms' | 'robotics'
  >('project');
  const [showSpecSuggestions, setShowSpecSuggestions] = useState(true);
  const [activeSpecTab, setActiveSpecTab] = useState<'project' | 'templates'>('project');
  const [newTagInput, setNewTagInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [copiedTs, setCopiedTs] = useState(false);
  const reorder = usePointerReorder();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, []);

  // Reset live 3D viewer on project switch so stepping stays fast
  useEffect(() => {
    setShowLive3D(false);
  }, [activeIndex]);

  const activeProject = projects[activeIndex] || projects[0];
  const projectSuggestion = useMemo(
    () =>
      (activeProject && PROJECT_SUGGESTIONS[activeProject.id]) || {
        tags: [],
        specs: [],
      },
    [activeProject]
  );

  const existingTagsLower = useMemo(
    () => new Set((activeProject?.tags || []).map((t) => t.trim().toLowerCase())),
    [activeProject?.tags]
  );

  const existingSpecLabelsLower = useMemo(
    () => new Set((activeProject?.specs || []).map((s) => s.label.trim().toLowerCase())),
    [activeProject?.specs]
  );

  const updateActiveProject = useCallback(
    (updater: (prev: Project) => Project) => {
      setProjects((prevList) =>
        prevList.map((item, idx) => (idx === activeIndex ? updater(item) : item))
      );
    },
    [activeIndex]
  );

  const handleToggleSuggestedTag = useCallback(
    (tag: string) => {
      const norm = tag.trim().toLowerCase();
      updateActiveProject((p) => {
        const exists = p.tags.some((t) => t.trim().toLowerCase() === norm);
        return {
          ...p,
          tags: exists
            ? p.tags.filter((t) => t.trim().toLowerCase() !== norm)
            : [...p.tags, tag],
        };
      });
    },
    [updateActiveProject]
  );

  const handleAddSuggestedSpec = useCallback(
    (spec: SpecSuggestion) => {
      const norm = spec.label.trim().toLowerCase();
      updateActiveProject((p) => {
        const current = p.specs || [];
        if (current.some((s) => s.label.trim().toLowerCase() === norm)) {
          return p;
        }
        return {
          ...p,
          specs: [...current, { label: spec.label, value: spec.value }],
        };
      });
    },
    [updateActiveProject]
  );

  const toggleProjectSectionHidden = useCallback(
    (key: keyof HiddenProjectSections, label: string) => {
      updateActiveProject((p) => {
        const next: HiddenProjectSections = { ...(p.hiddenSections || {}) };
        const willHide = !next[key];
        if (willHide) {
          next[key] = true;
        } else {
          delete next[key];
        }
        reorder.announce(
          willHide ? `Hidden ${label} from public site` : `Showing ${label} on public site`
        );
        return {
          ...p,
          hiddenSections: Object.keys(next).length > 0 ? next : undefined,
        };
      });
    },
    [updateActiveProject, reorder]
  );

  const toggleStructuredSectionHidden = useCallback(
    (sIdx: number, heading: string) => {
      updateActiveProject((p) => {
        const list = [...(p.structuredSections || [])];
        const target = list[sIdx];
        if (!target) return p;
        const willHide = !target.hidden;
        list[sIdx] = willHide
          ? { ...target, hidden: true }
          : { ...target, hidden: undefined };
        reorder.announce(
          willHide
            ? `Hidden section "${heading}" from public site`
            : `Showing section "${heading}" on public site`
        );
        return { ...p, structuredSections: list };
      });
    },
    [updateActiveProject, reorder]
  );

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
        text: err?.message || 'Save failed — use "Copy TS" to copy the file manually.',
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

  const renderEditableImageCard = (
    img: MediaItem,
    onChangeImg: (next: MediaItem) => void,
    wide = false
  ) => (
    <div className="flex flex-col items-center gap-1.5">
      <div
        className={`rounded-lg overflow-hidden inline-block ${
          wide ? 'max-w-2xl' : 'max-w-full'
        } bg-slate-100 dark:bg-slate-800/60`}
      >
        <img
          src={img.url}
          alt={img.title || img.caption || 'Project photo'}
          className="block max-h-80 w-auto object-contain rounded-lg mx-auto"
          loading="lazy"
        />
      </div>
      <input
        type="text"
        value={img.caption || img.title || ''}
        onChange={(e) =>
          onChangeImg({
            ...img,
            caption: e.target.value || undefined,
          })
        }
        placeholder="Click to add photo caption…"
        className={`${INLINE_INPUT_BASE} w-full max-w-xl text-center text-xs font-mono text-slate-500 dark:text-slate-400 placeholder:text-slate-400/70 dark:placeholder:text-slate-600`}
      />
    </div>
  );

  const renderSectionImages = (
    section: StructuredSection,
    updateSection: (updater: (prev: StructuredSection) => StructuredSection) => void
  ) => {
    const imgs = section.images;
    if (!imgs || imgs.length === 0) return null;

    const updateImg = (idx: number, next: MediaItem) => {
      updateSection((sec) => {
        const list = [...(sec.images || [])];
        list[idx] = next;
        return { ...sec, images: list };
      });
    };

    if (section.imagesLayout === 'grid-2-1') {
      return (
        <div className="pt-2 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            {imgs.slice(0, 2).map((img, idx) => (
              <React.Fragment key={idx}>
                {renderEditableImageCard(img, (n) => updateImg(idx, n))}
              </React.Fragment>
            ))}
          </div>
          {imgs.length > 2 && renderEditableImageCard(imgs[2], (n) => updateImg(2, n), true)}
        </div>
      );
    }

    if (section.imagesLayout === 'grid-1-2') {
      return (
        <div className="pt-2 space-y-4">
          {renderEditableImageCard(imgs[0], (n) => updateImg(0, n), true)}
          {imgs.length > 1 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
              {imgs.slice(1).map((img, i) => (
                <React.Fragment key={i + 1}>
                  {renderEditableImageCard(img, (n) => updateImg(i + 1, n))}
                </React.Fragment>
              ))}
            </div>
          )}
        </div>
      );
    }

    if (section.imagesLayout === 'grid-2' || section.imagesLayout === 'carousel') {
      return (
        <div className="pt-2 space-y-2">
          {section.imagesLayout === 'carousel' && (
            <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
              Carousel Slides ({imgs.length}) — edit captions inline
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            {imgs.map((img, idx) => (
              <React.Fragment key={idx}>
                {renderEditableImageCard(img, (n) => updateImg(idx, n))}
              </React.Fragment>
            ))}
          </div>
        </div>
      );
    }

    return (
      <div className="pt-2">
        {renderEditableImageCard(imgs[0], (n) => updateImg(0, n), true)}
      </div>
    );
  };

  const renderVisibilityButton = (
    isHidden: boolean,
    onToggle: () => void,
    sectionName: string
  ) => (
    <button
      type="button"
      aria-pressed={isHidden}
      onClick={onToggle}
      className={`px-2 py-1 rounded text-[11px] font-mono cursor-pointer inline-flex items-center gap-1 transition-colors shrink-0 ${
        isHidden
          ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 hover:bg-amber-500/30 font-semibold'
          : 'bg-slate-100 dark:bg-slate-800 hover:bg-amber-500/20 hover:text-amber-700 dark:hover:text-amber-300 text-slate-500 dark:text-slate-300'
      }`}
      title={
        isHidden
          ? `Show ${sectionName} on public site`
          : `Hide ${sectionName} from public site`
      }
      aria-label={
        isHidden
          ? `Show ${sectionName} on public site`
          : `Hide ${sectionName} from public site`
      }
    >
      {isHidden ? <EyeOff size={12} /> : <Eye size={12} />}
      <span>{isHidden ? 'Hidden' : 'Hide'}</span>
    </button>
  );

  const renderHiddenBadge = () => (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 font-mono text-[10px] font-semibold shrink-0">
      <EyeOff size={10} />
      <span>Hidden on public site</span>
    </span>
  );

  const renderDropIndicator = (
    axis: ReorderAxis,
    dropPosition: 'before' | 'after' | null
  ) => {
    if (!dropPosition) return null;
    if (axis === 'vertical') {
      return (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute left-1 right-1 h-[3px] rounded-full bg-blue-500 z-20 ${
            dropPosition === 'before' ? '-top-1.5' : '-bottom-1.5'
          }`}
        />
      );
    }
    return (
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-1 bottom-1 w-[3px] rounded-full bg-blue-500 z-20 ${
          dropPosition === 'before' ? '-left-1.5' : '-right-1.5'
        }`}
      />
    );
  };

  const renderStepButtons = (
    axis: ReorderAxis,
    index: number,
    count: number,
    itemLabel: string,
    onMove: (from: number, to: number) => void,
    options?: { compact?: boolean; bgClass?: string }
  ) => {
    const compact = options?.compact;
    const bgClass = options?.bgClass || 'bg-slate-100 dark:bg-slate-800';
    const padClass = compact ? 'p-0.5' : 'p-1';
    const iconSize = compact ? 10 : 11;
    const PrevIcon = axis === 'vertical' ? ArrowUp : ChevronLeft;
    const NextIcon = axis === 'vertical' ? ArrowDown : ChevronRight;
    const prevWord = axis === 'vertical' ? 'up' : 'earlier';
    const nextWord = axis === 'vertical' ? 'down' : 'later';

    return (
      <>
        <button
          type="button"
          disabled={index === 0}
          onClick={() => {
            onMove(index, index - 1);
            reorder.announce(`Moved ${itemLabel} to position ${index} of ${count}`);
          }}
          className={`${padClass} rounded ${bgClass} hover:bg-blue-600 hover:text-white text-slate-400 dark:text-slate-300 disabled:opacity-25 cursor-pointer disabled:cursor-not-allowed transition-colors shrink-0`}
          title={`Move ${itemLabel} ${prevWord}`}
          aria-label={`Move ${itemLabel} ${prevWord}`}
        >
          <PrevIcon size={iconSize} />
        </button>
        <button
          type="button"
          disabled={index >= count - 1}
          onClick={() => {
            onMove(index, index + 1);
            reorder.announce(`Moved ${itemLabel} to position ${index + 2} of ${count}`);
          }}
          className={`${padClass} rounded ${bgClass} hover:bg-blue-600 hover:text-white text-slate-400 dark:text-slate-300 disabled:opacity-25 cursor-pointer disabled:cursor-not-allowed transition-colors shrink-0`}
          title={`Move ${itemLabel} ${nextWord}`}
          aria-label={`Move ${itemLabel} ${nextWord}`}
        >
          <NextIcon size={iconSize} />
        </button>
      </>
    );
  };

  if (!activeProject) return null;
  const isCurrentDirty = Boolean(dirtyById[activeProject.id]);
  const isCurrentReviewed = Boolean(reviewedIds[activeProject.id]);
  const posterUrl = `./posters/${activeProject.modelType}-shaded-${
    isDark ? 'dark' : 'light'
  }.png?v=${POSTER_VERSION}`;
  const isTagsHidden = Boolean(activeProject.hiddenSections?.tags);
  const isSpecsHidden = Boolean(activeProject.hiddenSections?.specs);
  const isMaterialsHidden = Boolean(
    activeProject.hiddenSections?.materialsAndManufacturing
  );
  const isChallengesHidden = Boolean(activeProject.hiddenSections?.keyChallenges);

  return (
    <div className="relative min-h-screen flex flex-col font-sans text-slate-900 dark:text-slate-100 selection:bg-blue-500 selection:text-white">
      <style>{'.editor-dragging, .editor-dragging * { cursor: grabbing !important; user-select: none !important; -webkit-user-select: none !important; }'}</style>
      <p role="status" className="sr-only">
        {reorder.announcement}
      </p>
      {/* Real Portfolio CAD Drafting Grid Background */}
      <BackgroundGrid />

      {/* Slim Sticky Editor Toolbar */}
      <header className="sticky top-0 z-40 bg-slate-100/95 dark:bg-[#0c121e]/95 backdrop-blur-md px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onExit}
            className="px-3 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 text-xs font-mono cursor-pointer inline-flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft size={13} />
            <span>Portfolio</span>
          </button>

          <div className="flex items-center gap-1 bg-slate-200/80 dark:bg-slate-800/80 rounded-lg p-0.5 font-mono text-xs">
            <button
              type="button"
              disabled={activeIndex === 0}
              onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
              className="p-1.5 rounded bg-white dark:bg-slate-900 hover:bg-blue-600 hover:text-white text-slate-700 dark:text-slate-200 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed transition-colors"
              aria-label="Previous project"
              title="Previous project"
            >
              <ChevronLeft size={14} />
            </button>
            <span className="px-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
              {activeIndex + 1} / {projects.length}
            </span>
            <button
              type="button"
              disabled={activeIndex === projects.length - 1}
              onClick={() => setActiveIndex((i) => Math.min(projects.length - 1, i + 1))}
              className="p-1.5 rounded bg-white dark:bg-slate-900 hover:bg-blue-600 hover:text-white text-slate-700 dark:text-slate-200 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed transition-colors"
              aria-label="Next project"
              title="Next project"
            >
              <ChevronRight size={14} />
            </button>
          </div>

          <span className="hidden md:inline-block px-2 py-1 rounded bg-slate-200/70 dark:bg-slate-800/80 font-mono text-[11px] text-slate-600 dark:text-slate-300">
            {totalReviewedCount}/{projects.length} reviewed
          </span>

          {totalDirtyCount > 0 && (
            <span className="px-2 py-1 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 font-mono text-[11px] font-semibold">
              {totalDirtyCount} unsaved
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <button
            type="button"
            onClick={toggleTheme}
            className="w-8 h-8 rounded-lg bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 flex items-center justify-center cursor-pointer transition-colors"
            title="Toggle Light / Dark Mode"
            aria-label="Toggle Light / Dark Mode"
          >
            {isDark ? <Sun size={14} /> : <Moon size={14} />}
          </button>

          <button
            type="button"
            onClick={() => setShowSuggestions((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
              showSuggestions
                ? 'bg-blue-600 text-white'
                : 'bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200'
            }`}
            title="Show or hide suggested tags and specifications"
          >
            <Sparkles size={13} />
            <span className="hidden sm:inline">Suggestions</span>
          </button>

          <button
            type="button"
            onClick={() => setShowMetaDrawer((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
              showMetaDrawer
                ? 'bg-blue-600 text-white'
                : 'bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200'
            }`}
            title="Edit company URL, website URL, year, and SEO summary"
          >
            <SlidersHorizontal size={13} />
            <span className="hidden sm:inline">Meta & Links</span>
          </button>

          <button
            type="button"
            onClick={() => toggleReviewed(activeProject.id)}
            className={`px-2.5 py-1.5 rounded-lg cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
              isCurrentReviewed
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200'
            }`}
          >
            <Check size={13} />
            <span>{isCurrentReviewed ? 'Reviewed' : 'Mark Reviewed'}</span>
          </button>

          <button
            type="button"
            disabled={!isCurrentDirty}
            onClick={handleRevertActiveProject}
            className="px-2.5 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-1 transition-colors"
            title="Revert this project to last saved state"
          >
            <RotateCcw size={13} />
            <span className="hidden lg:inline">Revert</span>
          </button>

          <button
            type="button"
            onClick={handleCopyTypeScript}
            className="px-2.5 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 cursor-pointer inline-flex items-center gap-1 transition-colors"
            title="Copy projectsData.ts to clipboard"
          >
            {copiedTs ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
            <span className="hidden xl:inline">{copiedTs ? 'Copied' : 'Copy TS'}</span>
          </button>

          <button
            type="button"
            disabled={isSaving}
            onClick={handleSaveToFile}
            className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold cursor-pointer inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            <Save size={13} />
            <span>{isSaving ? 'Saving…' : 'Save All'}</span>
          </button>
        </div>
      </header>

      {/* Status Toast Bar */}
      {statusBanner && (
        <div
          className={`relative z-30 px-6 py-2 text-center font-mono text-xs font-medium ${
            statusBanner.type === 'success'
              ? 'bg-emerald-600 text-white'
              : 'bg-rose-600 text-white'
          }`}
        >
          {statusBanner.text}
        </div>
      )}

      {/* Workspace Body */}
      <div className="relative z-10 flex-1 flex flex-col lg:flex-row max-w-[1520px] w-full mx-auto gap-6 px-4 sm:px-6 py-6">
        {/* Left Project Navigator (matches ProjectIndex flat surface style) */}
        <aside className="lg:w-72 shrink-0 bg-white/95 dark:bg-[#0c121e]/95 backdrop-blur-sm rounded-2xl p-3 flex flex-col gap-2.5 lg:sticky lg:top-[68px] lg:max-h-[calc(100vh-88px)]">
          <div className="relative">
            <Search
              size={13}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter projects…"
              className="w-full rounded-lg bg-slate-100 dark:bg-slate-900 pl-8 pr-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <p className="px-1 font-mono text-[10px] text-slate-400 dark:text-slate-500">
            Click any text on the right to edit inline · Ctrl+S to save
          </p>

          <nav aria-label="Projects list" className="overflow-y-auto space-y-1 pr-0.5">
            {filteredList.map(({ project, index }) => {
              const isSelected = index === activeIndex;
              const isDirty = dirtyById[project.id];
              const isReviewed = reviewedIds[project.id];
              const hiddenCount = getHiddenSectionCount(project);

              return (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => setActiveIndex(index)}
                  className={`w-full text-left px-2.5 py-2 rounded-lg flex items-start justify-between gap-2 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-blue-600 text-white'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`font-mono text-[10px] ${
                          isSelected ? 'text-blue-100' : 'text-slate-400'
                        }`}
                      >
                        #{index + 1}
                      </span>
                      <span className="text-xs font-semibold truncate">{project.title}</span>
                    </div>
                    <div
                      className={`font-mono text-[10px] truncate mt-0.5 ${
                        isSelected ? 'text-blue-100/90' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {project.company || 'Personal'} · {project.date}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                    {hiddenCount > 0 && (
                      <span
                        className={`inline-flex items-center gap-0.5 px-1 py-0.5 rounded font-mono text-[9px] font-semibold ${
                          isSelected
                            ? 'bg-amber-400/30 text-amber-100'
                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        }`}
                        title={`${hiddenCount} hidden section${hiddenCount === 1 ? '' : 's'}`}
                      >
                        <EyeOff size={10} />
                        <span>{hiddenCount}</span>
                      </span>
                    )}
                    {isDirty && (
                      <span
                        className={`w-2 h-2 rounded-full ${
                          isSelected ? 'bg-amber-300' : 'bg-amber-500'
                        }`}
                        title="Unsaved changes"
                      />
                    )}
                    {isReviewed ? (
                      <CheckCircle2
                        size={14}
                        className={isSelected ? 'text-emerald-200' : 'text-emerald-500'}
                      />
                    ) : (
                      <Circle
                        size={14}
                        className={isSelected ? 'text-blue-200/60' : 'text-slate-300 dark:text-slate-700'}
                      />
                    )}
                  </div>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Right WYSIWYG Live-Site Preview + Inline Editor */}
        <main className="flex-1 min-w-0 space-y-8 pb-20">
          {/* Collapsible Meta & Links Drawer */}
          {showMetaDrawer && (
            <section className="max-w-5xl mx-auto bg-white dark:bg-[#0c121e] rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Metadata, Links & Summary Description
                </h2>
                <span className="font-mono text-[11px] text-slate-400">
                  id: {activeProject.id} · model: {activeProject.modelType}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                    Subtitle
                  </label>
                  <input
                    type="text"
                    value={activeProject.subtitle}
                    onChange={(e) =>
                      updateActiveProject((p) => ({ ...p, subtitle: e.target.value }))
                    }
                    className="w-full rounded-lg bg-slate-100 dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                    Company Name
                  </label>
                  <input
                    type="text"
                    value={activeProject.company || ''}
                    onChange={(e) =>
                      updateActiveProject((p) => ({
                        ...p,
                        company: e.target.value || undefined,
                      }))
                    }
                    className="w-full rounded-lg bg-slate-100 dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                    Year
                  </label>
                  <input
                    type="number"
                    value={activeProject.year}
                    onChange={(e) =>
                      updateActiveProject((p) => ({
                        ...p,
                        year: Number(e.target.value) || p.year,
                      }))
                    }
                    className="w-full rounded-lg bg-slate-100 dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                    Company URL
                  </label>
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
                    className="w-full rounded-lg bg-slate-100 dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                    Project Webpage URL
                  </label>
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
                    className="w-full rounded-lg bg-slate-100 dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                    Date Range (Optional)
                  </label>
                  <input
                    type="text"
                    value={activeProject.dateRange || ''}
                    onChange={(e) =>
                      updateActiveProject((p) => ({
                        ...p,
                        dateRange: e.target.value || undefined,
                      }))
                    }
                    className="w-full rounded-lg bg-slate-100 dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                  Card / Metadata Summary Description
                </label>
                <AutoTextarea
                  value={activeProject.description}
                  onChange={(e) =>
                    updateActiveProject((p) => ({ ...p, description: e.target.value }))
                  }
                  className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-100 dark:bg-slate-900 px-3 py-2 mx-0 rounded-lg"
                />
              </div>
            </section>
          )}

          {/* 1. LIVE TIMELINE CARD PREVIEW (exact look on the main timeline!) */}
          <section className="max-w-5xl mx-auto">
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Timeline View Preview — edit title & date directly
              </span>
            </div>

            <div className="rounded-2xl bg-slate-50/70 dark:bg-[#141C28]/70 backdrop-blur-[1px] px-6 sm:px-10 py-6 grid grid-cols-1 md:grid-cols-12 items-center gap-6">
              <div className="md:col-span-5 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  {activeProject.company && (
                    <CompanyLogo
                      company={activeProject.company}
                      logoUrl={activeProject.companyLogo}
                      companyUrl={activeProject.companyUrl}
                      size="sm"
                    />
                  )}
                  <input
                    type="text"
                    value={activeProject.date}
                    onChange={(e) =>
                      updateActiveProject((p) => ({
                        ...p,
                        date: e.target.value,
                        dateRange: p.dateRange !== undefined ? e.target.value : undefined,
                      }))
                    }
                    aria-label="Project date"
                    className={`${INLINE_INPUT_BASE} font-mono text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-medium uppercase w-44`}
                  />
                </div>

                <AutoTextarea
                  value={activeProject.title}
                  onChange={(e) =>
                    updateActiveProject((p) => ({ ...p, title: e.target.value }))
                  }
                  aria-label="Project title"
                  className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-tight"
                />

                <div className="pt-1">
                  <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded text-xs font-mono font-medium bg-slate-900 text-white dark:bg-slate-200 dark:text-slate-900 select-none">
                    <span>Project Details</span>
                    <ArrowUpRight size={14} />
                  </span>
                </div>
              </div>

              <div className="md:col-span-7 flex items-center justify-center">
                <img
                  src={posterUrl}
                  alt={activeProject.title}
                  className="max-h-[250px] sm:max-h-[290px] w-auto object-contain select-none"
                />
              </div>
            </div>
          </section>

          {/* 2. LIVE PROJECT DETAIL MODAL SURFACE (1:1 WYSIWYG with ProjectModal.tsx!) */}
          <section className="max-w-5xl mx-auto">
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Project Detail Modal — click any heading, paragraph, spec, or caption to edit
              </span>
            </div>

            <div className="w-full flex flex-col bg-white dark:bg-[#0c121e] rounded-2xl overflow-hidden text-slate-900 dark:text-slate-100">
              {/* Exact ProjectModal Header Bar */}
              <div className="px-4 sm:px-6 py-4 flex items-center justify-between gap-3 bg-slate-100 dark:bg-slate-950">
                <div className="flex flex-wrap items-center gap-2 sm:gap-3 flex-1 min-w-0">
                  {activeProject.company && (
                    <CompanyLogo
                      company={activeProject.company}
                      logoUrl={activeProject.companyLogo}
                      companyUrl={activeProject.companyUrl}
                      size="sm"
                    />
                  )}
                  <input
                    type="text"
                    value={activeProject.date}
                    onChange={(e) =>
                      updateActiveProject((p) => ({
                        ...p,
                        date: e.target.value,
                        dateRange: p.dateRange !== undefined ? e.target.value : undefined,
                      }))
                    }
                    className="px-2 py-0.5 rounded text-[10px] sm:text-[11px] font-mono font-semibold uppercase bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-200 w-36 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <input
                    type="text"
                    value={activeProject.title}
                    onChange={(e) =>
                      updateActiveProject((p) => ({ ...p, title: e.target.value }))
                    }
                    className={`${INLINE_INPUT_BASE} text-sm sm:text-lg font-bold text-slate-900 dark:text-slate-100 tracking-tight flex-1 min-w-[200px]`}
                  />
                </div>

                {activeProject.projectWebsiteUrl && (
                  <a
                    href={activeProject.projectWebsiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-mono font-medium bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200 shrink-0"
                  >
                    <span>Project Webpage</span>
                    <ExternalLink size={12} />
                  </a>
                )}
              </div>

              {/* Exact ProjectModal Body */}
              <div className="p-4 sm:p-8 space-y-8">
                {/* 3D Model Showcase (instant 2x poster with optional Live 3D toggle) */}
                <div className="bg-slate-100 dark:bg-slate-800/60 rounded-lg p-3 relative">
                  <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20">
                    <button
                      type="button"
                      onClick={() => setShowLive3D((v) => !v)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-white text-slate-800 dark:bg-slate-900 dark:text-slate-200 text-xs font-mono font-medium cursor-pointer hover:bg-blue-600 hover:text-white transition-colors"
                    >
                      <Box size={13} />
                      <span>{showLive3D ? 'Show Fast Preview' : 'Load Live 3D'}</span>
                    </button>
                  </div>

                  {showLive3D ? (
                    <ModelViewer
                      modelType={activeProject.modelType}
                      isActive={true}
                      allowZoom={true}
                      className="h-80 sm:h-96 w-full"
                    />
                  ) : (
                    <div className="h-64 sm:h-80 w-full flex items-center justify-center">
                      <img
                        src={posterUrl}
                        alt={activeProject.title}
                        className="max-h-full w-auto object-contain select-none"
                      />
                    </div>
                  )}
                </div>

                {/* Exact Tag Bar (reorderable + hideable inline chips!) */}
                <div
                  className={`space-y-2.5 transition-colors ${
                    isTagsHidden
                      ? 'rounded-xl bg-amber-500/[0.06] dark:bg-amber-400/[0.05] p-3 -mx-3'
                      : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Tags
                      </h3>
                      {isTagsHidden && renderHiddenBadge()}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {showSuggestions && (
                        <button
                          type="button"
                          onClick={() => setShowTagSuggestions((v) => !v)}
                          className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded font-mono cursor-pointer transition-colors ${
                            showTagSuggestions
                              ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-blue-600 hover:text-white'
                          }`}
                        >
                          <Sparkles size={11} />
                          <span>{showTagSuggestions ? 'Hide Suggestions' : 'Suggest Tags'}</span>
                        </button>
                      )}
                      {renderVisibilityButton(
                        isTagsHidden,
                        () => toggleProjectSectionHidden('tags', 'Tags'),
                        'Tags'
                      )}
                    </div>
                  </div>

                  <div
                    className={`flex flex-wrap items-center gap-1.5 pb-1 transition-opacity ${
                      isTagsHidden ? 'opacity-55 hover:opacity-85' : ''
                    }`}
                  >
                    {activeProject.tags.map((tag, tIdx) => {
                      const drag = reorder.getItemDragState('tags', tIdx);
                      const handleReorderTag = (from: number, to: number) =>
                        updateActiveProject((p) => ({
                          ...p,
                          tags: moveItem(p.tags, from, to),
                        }));
                      return (
                        <span
                          key={tIdx}
                          ref={reorder.registerItem('tags', tIdx)}
                          style={drag.dragStyle}
                          className={`group/tag relative inline-flex items-center gap-0.5 pl-1 pr-1.5 py-0.5 text-xs rounded font-mono ${
                            drag.isDragging
                              ? 'bg-blue-600 text-white'
                              : 'bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {renderDropIndicator('grid', drag.dropPosition)}
                          <button
                            type="button"
                            {...reorder.getHandleProps({
                              groupKey: 'tags',
                              index: tIdx,
                              count: activeProject.tags.length,
                              axis: 'grid',
                              itemLabel: `tag "${tag}"`,
                              onReorder: handleReorderTag,
                            })}
                            className={`touch-none select-none cursor-grab p-0.5 rounded transition-opacity shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                              drag.isDragging
                                ? 'text-blue-100 opacity-100'
                                : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-100 opacity-50 group-hover/tag:opacity-100'
                            }`}
                            style={{ WebkitUserSelect: 'none' }}
                            title="Drag to reorder tag (or press Left/Right arrow keys)"
                            aria-label={`Reorder tag "${tag}"`}
                          >
                            <GripVertical size={11} />
                          </button>
                          <input
                            type="text"
                            value={tag}
                            onChange={(e) => {
                              const next = [...activeProject.tags];
                              next[tIdx] = e.target.value;
                              updateActiveProject((p) => ({ ...p, tags: next }));
                            }}
                            className="bg-transparent text-xs font-mono text-inherit focus:outline-none"
                            style={{ width: `${Math.max(4, tag.length + 1)}ch` }}
                          />
                          <span className="inline-flex items-center gap-0.5 opacity-0 group-hover/tag:opacity-100 focus-within:opacity-100 transition-opacity">
                            {renderStepButtons(
                              'grid',
                              tIdx,
                              activeProject.tags.length,
                              `tag "${tag}"`,
                              handleReorderTag,
                              {
                                compact: true,
                                bgClass: drag.isDragging
                                  ? 'bg-blue-500/40'
                                  : 'bg-white/70 dark:bg-slate-900/60',
                              }
                            )}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateActiveProject((p) => ({
                                ...p,
                                tags: p.tags.filter((_, i) => i !== tIdx),
                              }))
                            }
                            className={`cursor-pointer leading-none px-0.5 ${
                              drag.isDragging
                                ? 'text-blue-100 hover:text-white'
                                : 'text-slate-400 hover:text-rose-500'
                            }`}
                            aria-label={`Remove tag ${tag}`}
                          >
                            ×
                          </button>
                        </span>
                      );
                    })}
                    <div className="inline-flex items-center gap-1 rounded bg-slate-100 dark:bg-slate-800/50 px-2 py-0.5">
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
                        placeholder="+ add tag"
                        className="bg-transparent text-xs font-mono text-slate-700 dark:text-slate-200 placeholder:text-slate-400 w-24 focus:outline-none"
                      />
                      {newTagInput.trim() && (
                        <button
                          type="button"
                          onClick={handleAddTag}
                          className="text-blue-600 dark:text-blue-400 text-xs font-mono font-semibold cursor-pointer"
                        >
                          Add
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Inline Tag Suggestions Tray */}
                {showSuggestions && showTagSuggestions && (
                  <div className="rounded-xl bg-slate-100/80 dark:bg-slate-800/40 p-3 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                        <Sparkles size={12} />
                        <span>Suggested Tags</span>
                      </span>
                      <div className="flex flex-wrap items-center gap-1 font-mono text-[11px]">
                        <button
                          type="button"
                          onClick={() => setActiveTagGroup('project')}
                          className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${
                            activeTagGroup === 'project'
                              ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 font-semibold'
                              : 'bg-white/80 dark:bg-slate-900/60 text-slate-600 dark:text-slate-300 hover:bg-blue-600 hover:text-white'
                          }`}
                        >
                          For this project
                        </button>
                        {RESUME_AND_ROLE_TAG_GROUPS.map((grp) => (
                          <button
                            key={grp.id}
                            type="button"
                            onClick={() => setActiveTagGroup(grp.id)}
                            className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${
                              activeTagGroup === grp.id
                                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 font-semibold'
                                : 'bg-white/80 dark:bg-slate-900/60 text-slate-600 dark:text-slate-300 hover:bg-blue-600 hover:text-white'
                            }`}
                          >
                            {grp.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {(activeTagGroup === 'project'
                        ? projectSuggestion.tags
                        : RESUME_AND_ROLE_TAG_GROUPS.find((g) => g.id === activeTagGroup)
                            ?.tags || []
                      ).map((tag) => {
                        const isAdded = existingTagsLower.has(tag.trim().toLowerCase());
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => handleToggleSuggestedTag(tag)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-mono cursor-pointer transition-colors ${
                              isAdded
                                ? 'bg-emerald-600/15 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-medium'
                                : 'bg-white/90 dark:bg-slate-900/70 text-slate-700 dark:text-slate-200 hover:bg-blue-600 hover:text-white'
                            }`}
                            title={
                              isAdded
                                ? 'Click to remove tag from project'
                                : 'Click to add tag to project'
                            }
                          >
                            <span>{isAdded ? '✓' : '+'}</span>
                            <span>{tag}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Exact Structured Sections (or Extended Description fallback) */}
                {activeProject.structuredSections &&
                activeProject.structuredSections.length > 0 ? (
                  <div className="space-y-8">
                    {activeProject.structuredSections.map((section, sIdx) => {
                      const updateSection = (
                        updater: (prev: StructuredSection) => StructuredSection
                      ) => {
                        updateActiveProject((p) => {
                          const list = [...(p.structuredSections || [])];
                          list[sIdx] = updater(list[sIdx]);
                          return { ...p, structuredSections: list };
                        });
                      };

                      const isVideosOnly =
                        section.media && section.media.every((m) => m.type === 'youtube');
                      const isSectionHidden = Boolean(section.hidden);
                      const sectionCount = activeProject.structuredSections?.length || 1;
                      const sectionDrag = reorder.getItemDragState('sections', sIdx);
                      const handleReorderSection = (from: number, to: number) =>
                        updateActiveProject((p) => ({
                          ...p,
                          structuredSections: moveItem(p.structuredSections || [], from, to),
                        }));

                      return (
                        <div
                          key={sIdx}
                          ref={reorder.registerItem('sections', sIdx)}
                          style={sectionDrag.dragStyle}
                          className={`group/section relative space-y-4 transition-colors ${
                            isSectionHidden
                              ? 'rounded-xl bg-amber-500/[0.06] dark:bg-amber-400/[0.05] p-3 -mx-3'
                              : 'pb-6'
                          }`}
                        >
                          {renderDropIndicator('vertical', sectionDrag.dropPosition)}
                          {/* Section Heading + Visibility & Reorder Controls */}
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 flex-1 min-w-[200px]">
                              <button
                                type="button"
                                {...reorder.getHandleProps({
                                  groupKey: 'sections',
                                  index: sIdx,
                                  count: sectionCount,
                                  axis: 'vertical',
                                  itemLabel: `section "${section.heading}"`,
                                  onReorder: handleReorderSection,
                                })}
                                className="touch-none select-none cursor-grab p-1 rounded bg-slate-100/80 dark:bg-slate-800/70 text-slate-400 hover:text-slate-700 dark:hover:text-slate-100 opacity-50 group-hover/section:opacity-100 focus:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 shrink-0"
                                style={{ WebkitUserSelect: 'none' }}
                                title="Drag to reorder section (or press Up/Down arrow keys)"
                                aria-label={`Reorder section "${section.heading}"`}
                              >
                                <GripVertical size={13} />
                              </button>
                              <input
                                type="text"
                                value={section.heading}
                                onChange={(e) =>
                                  updateSection((sec) => ({ ...sec, heading: e.target.value }))
                                }
                                className={`${INLINE_INPUT_BASE} flex-1 min-w-0 text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 ${
                                  isSectionHidden ? 'opacity-65' : ''
                                }`}
                              />
                              {isSectionHidden && renderHiddenBadge()}
                            </div>
                            <div
                              className={`flex items-center gap-1 transition-opacity shrink-0 ${
                                isSectionHidden
                                  ? 'opacity-100'
                                  : 'opacity-50 group-hover/section:opacity-100 focus-within:opacity-100'
                              }`}
                            >
                              {renderVisibilityButton(
                                isSectionHidden,
                                () => toggleStructuredSectionHidden(sIdx, section.heading),
                                `section "${section.heading}"`
                              )}
                              {renderStepButtons(
                                'vertical',
                                sIdx,
                                sectionCount,
                                `section "${section.heading}"`,
                                handleReorderSection
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  updateActiveProject((p) => ({
                                    ...p,
                                    structuredSections: (
                                      p.structuredSections || []
                                    ).filter((_, i) => i !== sIdx),
                                  }))
                                }
                                className="p-1.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-rose-600 hover:text-white text-slate-500 dark:text-slate-300 cursor-pointer"
                                title="Delete section"
                                aria-label="Delete section"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </div>

                          <div
                            className={`space-y-4 transition-opacity ${
                              isSectionHidden ? 'opacity-55 hover:opacity-85' : ''
                            }`}
                          >
                          {/* Paragraphs */}
                          {section.paragraphs && section.paragraphs.length > 0 && (
                            <div className="space-y-2.5 text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed">
                              {section.paragraphs.map((para, pIdx) => {
                                const pGroup = `section-${sIdx}-paragraphs`;
                                const pCount = section.paragraphs?.length || 1;
                                const pDrag = reorder.getItemDragState(pGroup, pIdx);
                                const handleReorderPara = (from: number, to: number) =>
                                  updateSection((sec) => ({
                                    ...sec,
                                    paragraphs: moveItem(sec.paragraphs || [], from, to),
                                  }));

                                return (
                                  <div
                                    key={pIdx}
                                    ref={reorder.registerItem(pGroup, pIdx)}
                                    style={pDrag.dragStyle}
                                    className="group/para relative flex items-start gap-1.5"
                                  >
                                    {renderDropIndicator('vertical', pDrag.dropPosition)}
                                    <button
                                      type="button"
                                      {...reorder.getHandleProps({
                                        groupKey: pGroup,
                                        index: pIdx,
                                        count: pCount,
                                        axis: 'vertical',
                                        itemLabel: `paragraph ${pIdx + 1}`,
                                        onReorder: handleReorderPara,
                                      })}
                                      className="touch-none select-none cursor-grab p-1 mt-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-100 opacity-0 group-hover/para:opacity-100 focus:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 shrink-0"
                                      style={{ WebkitUserSelect: 'none' }}
                                      title="Drag to reorder paragraph"
                                      aria-label={`Reorder paragraph ${pIdx + 1}`}
                                    >
                                      <GripVertical size={12} />
                                    </button>
                                    <AutoTextarea
                                      value={para}
                                      onChange={(e) => {
                                        const next = [...(section.paragraphs || [])];
                                        next[pIdx] = e.target.value;
                                        updateSection((sec) => ({
                                          ...sec,
                                          paragraphs: next,
                                        }));
                                      }}
                                      className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed flex-1 min-w-0"
                                    />
                                    <div className="opacity-0 group-hover/para:opacity-100 focus-within:opacity-100 flex items-center gap-0.5 shrink-0 transition-opacity pt-0.5">
                                      {renderStepButtons(
                                        'vertical',
                                        pIdx,
                                        pCount,
                                        `paragraph ${pIdx + 1}`,
                                        handleReorderPara
                                      )}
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
                                        className="p-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-rose-600 hover:text-white text-slate-400 cursor-pointer shrink-0"
                                        title="Remove paragraph"
                                        aria-label="Remove paragraph"
                                      >
                                        <Trash2 size={11} />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* Sub-sections (exact 2-column ProjectModal grid!) */}
                          {section.subSections && section.subSections.length > 0 && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 pt-1">
                              {section.subSections.map((sub: SubSection, subIdx) => {
                                const subGroup = `section-${sIdx}-subsections`;
                                const subCount = section.subSections?.length || 1;
                                const subDrag = reorder.getItemDragState(subGroup, subIdx);
                                const handleReorderSub = (from: number, to: number) =>
                                  updateSection((sec) => ({
                                    ...sec,
                                    subSections: moveItem(sec.subSections || [], from, to),
                                  }));

                                return (
                                  <div
                                    key={subIdx}
                                    ref={reorder.registerItem(subGroup, subIdx)}
                                    style={subDrag.dragStyle}
                                    className="group/sub relative space-y-1"
                                  >
                                    {renderDropIndicator('grid', subDrag.dropPosition)}
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        {...reorder.getHandleProps({
                                          groupKey: subGroup,
                                          index: subIdx,
                                          count: subCount,
                                          axis: 'grid',
                                          itemLabel: `sub-section "${sub.title}"`,
                                          onReorder: handleReorderSub,
                                        })}
                                        className="touch-none select-none cursor-grab p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-100 opacity-0 group-hover/sub:opacity-100 focus:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 shrink-0"
                                        style={{ WebkitUserSelect: 'none' }}
                                        title="Drag to reorder sub-section"
                                        aria-label={`Reorder sub-section "${sub.title}"`}
                                      >
                                        <GripVertical size={12} />
                                      </button>
                                      <input
                                        type="text"
                                        value={sub.title}
                                        onChange={(e) => {
                                          const next = [...(section.subSections || [])];
                                          next[subIdx] = {
                                            ...next[subIdx],
                                            title: e.target.value,
                                          };
                                          updateSection((sec) => ({
                                            ...sec,
                                            subSections: next,
                                          }));
                                        }}
                                        placeholder="Sub-section title"
                                        className={`${INLINE_INPUT_BASE} flex-1 min-w-0 text-sm font-semibold text-slate-900 dark:text-slate-100 font-mono`}
                                      />
                                      <div className="opacity-0 group-hover/sub:opacity-100 focus-within:opacity-100 flex items-center gap-0.5 shrink-0 transition-opacity">
                                        {renderStepButtons(
                                          'grid',
                                          subIdx,
                                          subCount,
                                          `sub-section "${sub.title}"`,
                                          handleReorderSub
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const next = (section.subSections || []).filter(
                                              (_, i) => i !== subIdx
                                            );
                                            updateSection((sec) => ({
                                              ...sec,
                                              subSections:
                                                next.length > 0 ? next : undefined,
                                            }));
                                          }}
                                          className="p-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-rose-600 hover:text-white text-slate-400 cursor-pointer shrink-0"
                                          title="Delete sub-section"
                                          aria-label="Delete sub-section"
                                        >
                                          <Trash2 size={11} />
                                        </button>
                                      </div>
                                    </div>
                                    <AutoTextarea
                                      value={sub.content}
                                      onChange={(e) => {
                                        const next = [...(section.subSections || [])];
                                        next[subIdx] = {
                                          ...next[subIdx],
                                          content: e.target.value,
                                        };
                                        updateSection((sec) => ({
                                          ...sec,
                                          subSections: next,
                                        }));
                                      }}
                                      placeholder="Sub-section content"
                                      className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed"
                                    />
                                    {sub.image && (
                                      <div className="pt-1 space-y-1">
                                        <img
                                          src={sub.image}
                                          alt={sub.imageCaption || sub.title}
                                          className="max-h-40 w-auto rounded-lg object-contain bg-slate-100 dark:bg-slate-800/60"
                                          loading="lazy"
                                        />
                                        <input
                                          type="text"
                                          value={sub.imageCaption || ''}
                                          onChange={(e) => {
                                            const next = [...(section.subSections || [])];
                                            next[subIdx] = {
                                              ...next[subIdx],
                                              imageCaption: e.target.value || undefined,
                                            };
                                            updateSection((sec) => ({
                                              ...sec,
                                              subSections: next,
                                            }));
                                          }}
                                          placeholder="Optional image caption"
                                          className={`${INLINE_INPUT_BASE} w-full text-[11px] font-mono text-slate-500 dark:text-slate-400`}
                                        />
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* Section Photos */}
                          {renderSectionImages(section, updateSection)}

                          {/* Section Videos (real layout + inline editable title!) */}
                          {section.media && section.media.length > 0 && (
                            <div className="pt-2 space-y-4">
                              <div
                                className={
                                  isVideosOnly && section.media.length > 1
                                    ? 'grid grid-cols-1 md:grid-cols-2 gap-4'
                                    : 'space-y-4 max-w-3xl mx-auto'
                                }
                              >
                                {section.media.map((item, mIdx) => {
                                  const isDirectVideo =
                                    item.type === 'video' ||
                                    item.url.endsWith('.mp4') ||
                                    item.url.endsWith('.webm');
                                  const videoId = item.url.includes('v=')
                                    ? item.url.split('v=')[1]?.split('&')[0]
                                    : item.url.split('/').pop();

                                  return (
                                    <div key={mIdx} className="space-y-2">
                                      <div className="relative w-full aspect-video rounded-lg overflow-hidden bg-black flex items-center justify-center">
                                        {isDirectVideo ? (
                                          <video
                                            src={item.url}
                                            poster={item.poster}
                                            controls
                                            playsInline
                                            preload="metadata"
                                            className="w-full h-full object-contain"
                                          />
                                        ) : (
                                          <iframe
                                            src={`https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1`}
                                            title={item.title || `Project Video ${mIdx + 1}`}
                                            className="w-full h-full"
                                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                            allowFullScreen
                                          />
                                        )}
                                      </div>
                                      <input
                                        type="text"
                                        value={item.title || ''}
                                        onChange={(e) => {
                                          const next = [...(section.media || [])];
                                          next[mIdx] = {
                                            ...next[mIdx],
                                            title: e.target.value || undefined,
                                          };
                                          updateSection((sec) => ({
                                            ...sec,
                                            media: next,
                                          }));
                                        }}
                                        placeholder="Click to add video title…"
                                        className={`${INLINE_INPUT_BASE} w-full text-xs font-mono text-slate-500 dark:text-slate-400 ${
                                          isVideosOnly && section.media!.length > 1
                                            ? ''
                                            : 'text-center'
                                        }`}
                                      />
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* Quick Add Paragraph / Sub-Section buttons */}
                          <div className="flex flex-wrap items-center gap-2 pt-1 opacity-55 group-hover/section:opacity-100 focus-within:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={() =>
                                updateSection((sec) => ({
                                  ...sec,
                                  paragraphs: [...(sec.paragraphs || []), ''],
                                }))
                              }
                              className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-blue-600 hover:text-white text-[11px] font-mono text-slate-600 dark:text-slate-300 cursor-pointer inline-flex items-center gap-1 transition-colors"
                            >
                              <Plus size={11} />
                              <span>Paragraph</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateSection((sec) => ({
                                  ...sec,
                                  subSections: [
                                    ...(sec.subSections || []),
                                    { title: 'New Sub-section', content: '' },
                                  ],
                                }))
                              }
                              className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-blue-600 hover:text-white text-[11px] font-mono text-slate-600 dark:text-slate-300 cursor-pointer inline-flex items-center gap-1 transition-colors"
                            >
                              <Plus size={11} />
                              <span>Sub-section</span>
                            </button>
                          </div>
                          </div>
                        </div>
                      );
                    })}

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
                      className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-600 hover:text-white text-xs font-mono text-slate-600 dark:text-slate-300 cursor-pointer inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Plus size={12} />
                      <span>Add Section</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                      {activeProject.extendedDescription.map((para, idx) => {
                        const extCount = activeProject.extendedDescription.length;
                        const extDrag = reorder.getItemDragState('extendedDescription', idx);
                        const handleReorderExt = (from: number, to: number) =>
                          updateActiveProject((p) => ({
                            ...p,
                            extendedDescription: moveItem(p.extendedDescription, from, to),
                          }));

                        return (
                          <div
                            key={idx}
                            ref={reorder.registerItem('extendedDescription', idx)}
                            style={extDrag.dragStyle}
                            className="group/ext relative flex items-start gap-1.5"
                          >
                            {renderDropIndicator('vertical', extDrag.dropPosition)}
                            <button
                              type="button"
                              {...reorder.getHandleProps({
                                groupKey: 'extendedDescription',
                                index: idx,
                                count: extCount,
                                axis: 'vertical',
                                itemLabel: `paragraph ${idx + 1}`,
                                onReorder: handleReorderExt,
                              })}
                              className="touch-none select-none cursor-grab p-1 mt-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-100 opacity-0 group-hover/ext:opacity-100 focus:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 shrink-0"
                              style={{ WebkitUserSelect: 'none' }}
                              title="Drag to reorder paragraph"
                              aria-label={`Reorder paragraph ${idx + 1}`}
                            >
                              <GripVertical size={12} />
                            </button>
                            <AutoTextarea
                              value={para}
                              onChange={(e) => {
                                const next = [...activeProject.extendedDescription];
                                next[idx] = e.target.value;
                                updateActiveProject((p) => ({
                                  ...p,
                                  extendedDescription: next,
                                }));
                              }}
                              className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed flex-1 min-w-0"
                            />
                            <div className="opacity-0 group-hover/ext:opacity-100 focus-within:opacity-100 flex items-center gap-0.5 shrink-0 transition-opacity pt-0.5">
                              {renderStepButtons(
                                'vertical',
                                idx,
                                extCount,
                                `paragraph ${idx + 1}`,
                                handleReorderExt
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  updateActiveProject((p) => ({
                                    ...p,
                                    extendedDescription: p.extendedDescription.filter(
                                      (_, i) => i !== idx
                                    ),
                                  }))
                                }
                                className="p-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-rose-600 hover:text-white text-slate-400 cursor-pointer shrink-0"
                                aria-label="Remove paragraph"
                              >
                                <Trash2 size={11} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          updateActiveProject((p) => ({
                            ...p,
                            extendedDescription: [...p.extendedDescription, ''],
                          }))
                        }
                        className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-600 hover:text-white text-xs font-mono text-slate-600 dark:text-slate-300 cursor-pointer inline-flex items-center gap-1 transition-colors"
                      >
                        <Plus size={12} />
                        <span>Add Paragraph</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateActiveProject((p) => ({
                            ...p,
                            structuredSections: [
                              {
                                heading: 'Project Overview',
                                paragraphs:
                                  p.extendedDescription.length > 0
                                    ? [...p.extendedDescription]
                                    : [''],
                              },
                            ],
                          }))
                        }
                        className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-600 hover:text-white text-xs font-mono text-slate-600 dark:text-slate-300 cursor-pointer inline-flex items-center gap-1 transition-colors"
                      >
                        <Plus size={12} />
                        <span>Convert to Structured Sections</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Exact Technical Specifications Grid */}
                <div
                  className={`space-y-3 pt-2 transition-colors ${
                    isSpecsHidden
                      ? 'rounded-xl bg-amber-500/[0.06] dark:bg-amber-400/[0.05] p-3 -mx-3'
                      : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Technical Specifications
                      </h3>
                      {isSpecsHidden && renderHiddenBadge()}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {showSuggestions && (
                        <button
                          type="button"
                          onClick={() => setShowSpecSuggestions((v) => !v)}
                          className={`px-2 py-1 rounded text-[11px] font-mono cursor-pointer inline-flex items-center gap-1 transition-colors ${
                            showSpecSuggestions
                              ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-blue-600 hover:text-white'
                          }`}
                        >
                          <Sparkles size={11} />
                          <span>{showSpecSuggestions ? 'Hide Suggestions' : 'Suggest Specs'}</span>
                        </button>
                      )}
                      {renderVisibilityButton(
                        isSpecsHidden,
                        () => toggleProjectSectionHidden('specs', 'Technical Specifications'),
                        'Technical Specifications'
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          updateActiveProject((p) => ({
                            ...p,
                            specs: [...(p.specs || []), { label: 'Spec', value: '' }],
                          }))
                        }
                        className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-blue-600 hover:text-white text-[11px] font-mono text-slate-600 dark:text-slate-300 cursor-pointer inline-flex items-center gap-1 transition-colors"
                      >
                        <Plus size={11} />
                        <span>Add Spec</span>
                      </button>
                    </div>
                  </div>
                  <div
                    className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 py-1 transition-opacity ${
                      isSpecsHidden ? 'opacity-55 hover:opacity-85' : ''
                    }`}
                  >
                    {(activeProject.specs || []).map((spec: ProjectSpec, idx) => {
                      const specCount = activeProject.specs?.length || 1;
                      const specDrag = reorder.getItemDragState('specs', idx);
                      const handleReorderSpec = (from: number, to: number) =>
                        updateActiveProject((p) => ({
                          ...p,
                          specs: moveItem(p.specs || [], from, to),
                        }));

                      return (
                        <div
                          key={idx}
                          ref={reorder.registerItem('specs', idx)}
                          style={specDrag.dragStyle}
                          className="group/spec relative bg-slate-100/70 dark:bg-slate-800/60 p-2.5 rounded-lg flex flex-col justify-between"
                        >
                          {renderDropIndicator('grid', specDrag.dropPosition)}
                          <div className="flex items-center justify-between gap-1 mb-1">
                            <button
                              type="button"
                              {...reorder.getHandleProps({
                                groupKey: 'specs',
                                index: idx,
                                count: specCount,
                                axis: 'grid',
                                itemLabel: `specification "${spec.label}"`,
                                onReorder: handleReorderSpec,
                              })}
                              className="touch-none select-none cursor-grab p-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-100 opacity-45 group-hover/spec:opacity-100 focus:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 shrink-0"
                              style={{ WebkitUserSelect: 'none' }}
                              title="Drag to reorder specification"
                              aria-label={`Reorder specification "${spec.label}"`}
                            >
                              <GripVertical size={12} />
                            </button>
                            <div className="opacity-40 group-hover/spec:opacity-100 focus-within:opacity-100 flex items-center gap-0.5 transition-opacity">
                              {renderStepButtons(
                                'grid',
                                idx,
                                specCount,
                                `specification "${spec.label}"`,
                                handleReorderSpec,
                                {
                                  compact: true,
                                  bgClass: 'bg-white/80 dark:bg-slate-900/70',
                                }
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  updateActiveProject((p) => ({
                                    ...p,
                                    specs: (p.specs || []).filter((_, i) => i !== idx),
                                  }))
                                }
                                className="p-0.5 rounded bg-white/80 dark:bg-slate-900/70 hover:bg-rose-600 hover:text-white text-slate-400 cursor-pointer transition-colors"
                                aria-label="Delete specification"
                              >
                                <Trash2 size={10} />
                              </button>
                            </div>
                          </div>
                          <input
                            type="text"
                            value={spec.label}
                            onChange={(e) => {
                              const next = [...(activeProject.specs || [])];
                              next[idx] = { ...next[idx], label: e.target.value };
                              updateActiveProject((p) => ({ ...p, specs: next }));
                            }}
                            placeholder="Label"
                            className={`${INLINE_INPUT_BASE} text-[11px] font-mono text-slate-500 dark:text-slate-400`}
                          />
                          <AutoTextarea
                            value={spec.value}
                            onChange={(e) => {
                              const next = [...(activeProject.specs || [])];
                              next[idx] = { ...next[idx], value: e.target.value };
                              updateActiveProject((p) => ({ ...p, specs: next }));
                            }}
                            placeholder="Value"
                            className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5"
                          />
                        </div>
                      );
                    })}
                  </div>

                  {/* Inline Specification Suggestions Tray */}
                  {showSuggestions && showSpecSuggestions && (
                    <div className="rounded-xl bg-slate-100/80 dark:bg-slate-800/40 p-3.5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                          <Sparkles size={12} />
                          <span>Suggested Specifications</span>
                        </span>
                        <div className="flex flex-wrap items-center gap-1 font-mono text-[11px]">
                          <button
                            type="button"
                            onClick={() => setActiveSpecTab('project')}
                            className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${
                              activeSpecTab === 'project'
                                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 font-semibold'
                                : 'bg-white/80 dark:bg-slate-900/60 text-slate-600 dark:text-slate-300 hover:bg-blue-600 hover:text-white'
                            }`}
                          >
                            For this project
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveSpecTab('templates')}
                            className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${
                              activeSpecTab === 'templates'
                                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 font-semibold'
                                : 'bg-white/80 dark:bg-slate-900/60 text-slate-600 dark:text-slate-300 hover:bg-blue-600 hover:text-white'
                            }`}
                          >
                            Common Robotics / Mechanisms
                          </button>
                        </div>
                      </div>

                      {activeSpecTab === 'project' ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                          {projectSuggestion.specs.map((spec) => {
                            const isAdded = existingSpecLabelsLower.has(
                              spec.label.trim().toLowerCase()
                            );
                            return (
                              <button
                                key={spec.label}
                                type="button"
                                disabled={isAdded}
                                onClick={() => handleAddSuggestedSpec(spec)}
                                className={`p-2.5 rounded-lg text-left flex flex-col justify-between transition-colors ${
                                  isAdded
                                    ? 'bg-emerald-500/10 dark:bg-emerald-500/15 opacity-80 cursor-default'
                                    : 'bg-white/90 dark:bg-slate-900/70 hover:bg-blue-500/10 dark:hover:bg-blue-500/15 cursor-pointer'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2 w-full">
                                  <span
                                    className={`text-[11px] font-mono font-semibold ${
                                      isAdded
                                        ? 'text-emerald-700 dark:text-emerald-300'
                                        : 'text-blue-600 dark:text-blue-400'
                                    }`}
                                  >
                                    {isAdded ? `✓ ${spec.label}` : `+ ${spec.label}`}
                                  </span>
                                  {isAdded && (
                                    <span className="font-mono text-[10px] text-emerald-700 dark:text-emerald-300">
                                      Added
                                    </span>
                                  )}
                                </div>
                                <span className="text-xs font-medium text-slate-800 dark:text-slate-100 mt-1">
                                  {spec.value}
                                </span>
                                {spec.hint && (
                                  <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 mt-1">
                                    {spec.hint}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="space-y-3.5">
                          {COMMON_SPEC_TEMPLATES.map((group) => (
                            <div key={group.category} className="space-y-1.5">
                              <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                {group.category}
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                {group.specs.map((spec) => {
                                  const isAdded = existingSpecLabelsLower.has(
                                    spec.label.trim().toLowerCase()
                                  );
                                  return (
                                    <button
                                      key={spec.label}
                                      type="button"
                                      disabled={isAdded}
                                      onClick={() => handleAddSuggestedSpec(spec)}
                                      className={`p-2.5 rounded-lg text-left flex flex-col justify-between transition-colors ${
                                        isAdded
                                          ? 'bg-emerald-500/10 dark:bg-emerald-500/15 opacity-80 cursor-default'
                                          : 'bg-white/90 dark:bg-slate-900/70 hover:bg-blue-500/10 dark:hover:bg-blue-500/15 cursor-pointer'
                                      }`}
                                    >
                                      <div className="flex items-center justify-between gap-2 w-full">
                                        <span
                                          className={`text-[11px] font-mono font-semibold ${
                                            isAdded
                                              ? 'text-emerald-700 dark:text-emerald-300'
                                              : 'text-blue-600 dark:text-blue-400'
                                          }`}
                                        >
                                          {isAdded ? `✓ ${spec.label}` : `+ ${spec.label}`}
                                        </span>
                                        {isAdded && (
                                          <span className="font-mono text-[10px] text-emerald-700 dark:text-emerald-300">
                                            Added
                                          </span>
                                        )}
                                      </div>
                                      <span className="text-xs font-medium text-slate-700 dark:text-slate-200 mt-1">
                                        {spec.value}
                                      </span>
                                      {spec.hint && (
                                        <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 mt-1">
                                          {spec.hint}
                                        </span>
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Exact Materials & Manufacturing Methods */}
                <div
                  className={`space-y-3 pt-2 transition-colors ${
                    isMaterialsHidden
                      ? 'rounded-xl bg-amber-500/[0.06] dark:bg-amber-400/[0.05] p-3 -mx-3'
                      : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Materials &amp; Manufacturing Methods
                      </h3>
                      {isMaterialsHidden && renderHiddenBadge()}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {renderVisibilityButton(
                        isMaterialsHidden,
                        () =>
                          toggleProjectSectionHidden(
                            'materialsAndManufacturing',
                            'Materials & Manufacturing Methods'
                          ),
                        'Materials & Manufacturing Methods'
                      )}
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
                        className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-blue-600 hover:text-white text-[11px] font-mono text-slate-600 dark:text-slate-300 cursor-pointer inline-flex items-center gap-1 transition-colors"
                      >
                        <Plus size={11} />
                        <span>Add Item</span>
                      </button>
                    </div>
                  </div>
                  <ul
                    className={`grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs font-mono text-slate-700 dark:text-slate-300 transition-opacity ${
                      isMaterialsHidden ? 'opacity-55 hover:opacity-85' : ''
                    }`}
                  >
                    {(activeProject.materialsAndManufacturing || []).map((item, idx) => {
                      const matCount = activeProject.materialsAndManufacturing?.length || 1;
                      const matDrag = reorder.getItemDragState('materials', idx);
                      const handleReorderMat = (from: number, to: number) =>
                        updateActiveProject((p) => ({
                          ...p,
                          materialsAndManufacturing: moveItem(
                            p.materialsAndManufacturing || [],
                            from,
                            to
                          ),
                        }));

                      return (
                        <li
                          key={idx}
                          ref={reorder.registerItem('materials', idx)}
                          style={matDrag.dragStyle}
                          className="group/mat relative flex items-start gap-1.5 rounded-lg"
                        >
                          {renderDropIndicator('grid', matDrag.dropPosition)}
                          <button
                            type="button"
                            {...reorder.getHandleProps({
                              groupKey: 'materials',
                              index: idx,
                              count: matCount,
                              axis: 'grid',
                              itemLabel: `material item ${idx + 1}`,
                              onReorder: handleReorderMat,
                            })}
                            className="touch-none select-none cursor-grab p-0.5 mt-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-100 opacity-45 group-hover/mat:opacity-100 focus:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 shrink-0"
                            style={{ WebkitUserSelect: 'none' }}
                            title="Drag to reorder material item"
                            aria-label={`Reorder material item ${idx + 1}`}
                          >
                            <GripVertical size={12} />
                          </button>
                          <span className="text-slate-400 dark:text-slate-600 font-bold select-none pt-0.5">
                            •
                          </span>
                          <AutoTextarea
                            value={item}
                            onChange={(e) => {
                              const next = [
                                ...(activeProject.materialsAndManufacturing || []),
                              ];
                              next[idx] = e.target.value;
                              updateActiveProject((p) => ({
                                ...p,
                                materialsAndManufacturing: next,
                              }));
                            }}
                            className="text-xs font-mono text-slate-700 dark:text-slate-300 flex-1 min-w-0"
                          />
                          <div className="opacity-0 group-hover/mat:opacity-100 focus-within:opacity-100 flex items-center gap-0.5 shrink-0 transition-opacity pt-0.5">
                            {renderStepButtons(
                              'grid',
                              idx,
                              matCount,
                              `material item ${idx + 1}`,
                              handleReorderMat,
                              { compact: true }
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                updateActiveProject((p) => ({
                                  ...p,
                                  materialsAndManufacturing: (
                                    p.materialsAndManufacturing || []
                                  ).filter((_, i) => i !== idx),
                                }))
                              }
                              className="p-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-rose-600 hover:text-white text-slate-400 cursor-pointer shrink-0"
                              aria-label="Delete material item"
                            >
                              <Trash2 size={10} />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {/* Exact Engineering Challenges & Solutions */}
                <div
                  className={`space-y-3 pt-2 transition-colors ${
                    isChallengesHidden
                      ? 'rounded-xl bg-amber-500/[0.06] dark:bg-amber-400/[0.05] p-3 -mx-3'
                      : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Engineering Challenges &amp; Solutions
                      </h3>
                      {isChallengesHidden && renderHiddenBadge()}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {renderVisibilityButton(
                        isChallengesHidden,
                        () =>
                          toggleProjectSectionHidden(
                            'keyChallenges',
                            'Engineering Challenges & Solutions'
                          ),
                        'Engineering Challenges & Solutions'
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          updateActiveProject((p) => ({
                            ...p,
                            keyChallenges: [...(p.keyChallenges || []), ''],
                          }))
                        }
                        className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-blue-600 hover:text-white text-[11px] font-mono text-slate-600 dark:text-slate-300 cursor-pointer inline-flex items-center gap-1 transition-colors"
                      >
                        <Plus size={11} />
                        <span>Add Challenge</span>
                      </button>
                    </div>
                  </div>
                  <ul
                    className={`space-y-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 transition-opacity ${
                      isChallengesHidden ? 'opacity-55 hover:opacity-85' : ''
                    }`}
                  >
                    {(activeProject.keyChallenges || []).map((challenge, idx) => {
                      const chCount = activeProject.keyChallenges?.length || 1;
                      const chDrag = reorder.getItemDragState('challenges', idx);
                      const handleReorderChallenge = (from: number, to: number) =>
                        updateActiveProject((p) => ({
                          ...p,
                          keyChallenges: moveItem(p.keyChallenges || [], from, to),
                        }));

                      return (
                        <li
                          key={idx}
                          ref={reorder.registerItem('challenges', idx)}
                          style={chDrag.dragStyle}
                          className="group/ch relative bg-slate-100/60 dark:bg-slate-800/60 p-3 rounded-lg leading-relaxed flex items-start gap-2"
                        >
                          {renderDropIndicator('vertical', chDrag.dropPosition)}
                          <button
                            type="button"
                            {...reorder.getHandleProps({
                              groupKey: 'challenges',
                              index: idx,
                              count: chCount,
                              axis: 'vertical',
                              itemLabel: `challenge ${idx + 1}`,
                              onReorder: handleReorderChallenge,
                            })}
                            className="touch-none select-none cursor-grab p-0.5 mt-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-100 opacity-45 group-hover/ch:opacity-100 focus:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 shrink-0"
                            style={{ WebkitUserSelect: 'none' }}
                            title="Drag to reorder challenge"
                            aria-label={`Reorder challenge ${idx + 1}`}
                          >
                            <GripVertical size={13} />
                          </button>
                          <span className="text-blue-500 dark:text-blue-400 font-bold select-none pt-0.5">
                            •
                          </span>
                          <AutoTextarea
                            value={challenge}
                            onChange={(e) => {
                              const next = [...(activeProject.keyChallenges || [])];
                              next[idx] = e.target.value;
                              updateActiveProject((p) => ({ ...p, keyChallenges: next }));
                            }}
                            className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed flex-1 min-w-0"
                          />
                          <div className="opacity-0 group-hover/ch:opacity-100 focus-within:opacity-100 flex items-center gap-0.5 shrink-0 transition-opacity pt-0.5">
                            {renderStepButtons(
                              'vertical',
                              idx,
                              chCount,
                              `challenge ${idx + 1}`,
                              handleReorderChallenge,
                              { bgClass: 'bg-white/80 dark:bg-slate-900/80' }
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                updateActiveProject((p) => ({
                                  ...p,
                                  keyChallenges: (p.keyChallenges || []).filter(
                                    (_, i) => i !== idx
                                  ),
                                }))
                              }
                              className="p-1 rounded bg-white/80 dark:bg-slate-900/80 hover:bg-rose-600 hover:text-white text-slate-400 cursor-pointer shrink-0"
                              aria-label="Delete challenge"
                            >
                              <Trash2 size={11} />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {/* Optional Media Gallery Captions */}
                {activeProject.mediaGallery && activeProject.mediaGallery.length > 0 && (
                  <div className="space-y-3 pt-2">
                    <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Media Gallery Captions ({activeProject.mediaGallery.length})
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {activeProject.mediaGallery.map((item, idx) => (
                        <div key={idx}>
                          {renderEditableImageCard(item, (nextItem) => {
                            const next = [...(activeProject.mediaGallery || [])];
                            next[idx] = nextItem;
                            updateActiveProject((p) => ({ ...p, mediaGallery: next }));
                          })}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
};
