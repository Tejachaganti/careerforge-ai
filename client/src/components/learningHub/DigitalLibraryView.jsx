import { useState, useEffect, useCallback } from "react";
import {
  FiBookmark,
  FiEdit3,
  FiExternalLink,
  FiFolder,
  FiPlus,
  FiSearch,
  FiStar,
  FiTrash2,
  FiUpload,
  FiMessageCircle,
  FiX,
} from "react-icons/fi";
import learningHubService from "../../services/learningHub.service";
import { Badge, Button, EmptyState } from "../ui/DesignSystem";
import VisualKnowledgeExplorer from "./VisualKnowledgeExplorer";
import { getSafeExternalUrl } from "../../utils/safeExternalUrl";

const RESOURCE_TYPES = [
  { id: "", label: "All Types" },
  { id: "lesson", label: "Lessons" },
  { id: "explanation", label: "AI Explanations" },
  { id: "note", label: "Personal Notes" },
  { id: "snippet", label: "Code Snippets" },
  { id: "diagram", label: "Visual Diagrams" },
  { id: "youtube", label: "YouTube Notes" },
  { id: "documentation", label: "Docs & Articles" },
  { id: "document", label: "Uploaded Docs" },
];

export default function DigitalLibraryView({ onReopenTopicInStudio }) {
  const [resources, setResources] = useState([]);
  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedType, setSelectedType] = useState("");
  const [selectedCollection, setSelectedCollection] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  // Selected reader & editor
  const [activeItem, setActiveItem] = useState(null);
  const [titleDraft, setTitleDraft] = useState("");
  const [topicDraft, setTopicDraft] = useState("");
  const [collectionDraft, setCollectionDraft] = useState("");
  const [notesDraft, setNotesDraft] = useState("");
  const [tagsDraft, setTagsDraft] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);
  const [confirmDeleteItem, setConfirmDeleteItem] = useState(null);

  // Modals: New Collection & Add Resource / Upload Note
  const [newColName, setNewColName] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [newForm, setNewForm] = useState({
    type: "note",
    title: "",
    topic: "",
    content: "",
    externalUrl: "",
    tags: "",
    collectionId: "",
  });

  const loadLibrary = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [items, cols] = await Promise.all([
        learningHubService.listLibrary({
          type: selectedType || undefined,
          collectionId: selectedCollection || undefined,
          favoritesOnly: favoritesOnly || undefined,
          q: searchQuery.trim() || undefined,
        }),
        learningHubService.listCollections(),
      ]);
      setResources(Array.isArray(items) ? items : []);
      setCollections(Array.isArray(cols) ? cols : []);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Unable to load Digital Library.");
    } finally {
      setLoading(false);
    }
  }, [selectedType, selectedCollection, favoritesOnly, searchQuery]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadLibrary();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadLibrary]);

  const handleSelectItem = (item) => {
    setActiveItem(item);
    setTitleDraft(item.title || "");
    setTopicDraft(item.topic || "");
    setCollectionDraft(item.collectionId || "");
    setNotesDraft(item.personalNotes || "");
    setTagsDraft((item.tags || []).join(", "));
  };

  const handleToggleFavorite = async (item) => {
    try {
      const updated = await learningHubService.updateLibraryItem(item.resourceId, {
        isFavorite: !item.isFavorite,
      });
      setResources((prev) =>
        prev.map((r) => (r.resourceId === item.resourceId ? updated : r))
      );
      if (activeItem?.resourceId === item.resourceId) setActiveItem(updated);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not update favorite state.");
    }
  };

  const handleSaveNotes = async () => {
    if (!activeItem) return;
    setSavingNotes(true);
    try {
      const updated = await learningHubService.updateLibraryItem(activeItem.resourceId, {
        ...(titleDraft.trim() ? { title: titleDraft.trim() } : {}),
        topic: topicDraft.trim() || "general",
        collectionId: collectionDraft || null,
        personalNotes: notesDraft,
        tags: tagsDraft,
      });
      setResources((prev) =>
        prev.map((r) => (r.resourceId === updated.resourceId ? updated : r))
      );
      setActiveItem(updated);
      setTitleDraft(updated.title || "");
      setTopicDraft(updated.topic || "");
      setCollectionDraft(updated.collectionId || "");
    } catch (err) {
      setError(err?.response?.data?.message || "Could not save personal notes.");
    } finally {
      setSavingNotes(false);
    }
  };

  const handleDeleteItem = async (resourceId) => {
    try {
      await learningHubService.deleteLibraryItem(resourceId);
      setResources((prev) => prev.filter((r) => r.resourceId !== resourceId));
      if (activeItem?.resourceId === resourceId) setActiveItem(null);
      setConfirmDeleteItem(null);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not delete resource.");
    }
  };

  const handleCreateCollection = async (e) => {
    e.preventDefault();
    if (!newColName.trim()) return;
    try {
      const col = await learningHubService.createCollection({ name: newColName.trim() });
      setCollections((prev) => [col, ...prev]);
      setNewColName("");
    } catch (err) {
      setError(err?.response?.data?.message || "Could not create collection.");
    }
  };

  const handleSaveNewResource = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const created = await learningHubService.saveToLibrary({
        type: newForm.type,
        title: newForm.title,
        topic: newForm.topic || "general",
        content: newForm.content,
        externalUrl: newForm.externalUrl,
        tags: newForm.tags,
        collectionId: newForm.collectionId || null,
        sourceKind: newForm.externalUrl ? "external_verified" : "user_note",
      });
      setResources((prev) => [created, ...prev]);
      setShowAddModal(false);
      setNewForm({ type: "note", title: "", topic: "", content: "", externalUrl: "", tags: "", collectionId: "" });
      handleSelectItem(created);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Could not save item to library.");
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 512 * 1024) {
      setError("Uploaded study document must be under 512 KB.");
      return;
    }
    const text = await file.text();
    setNewForm((prev) => ({
      ...prev,
      type: "document",
      title: prev.title || file.name.replace(/\.[^.]+$/, ""),
      content: text.slice(0, 35000),
    }));
  };

  return (
    <div className="space-y-5">
      {/* Library Toolbar */}
      <div className="rounded-2xl border border-slate-800 bg-[#0e1118] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
          <div className="relative flex-1 min-w-[200px]">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search saved lessons, notes, snippets, tags..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-700 bg-[#141923] text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
          </div>

          <select
            aria-label="Filter by resource type"
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            className="rounded-xl border border-slate-700 bg-[#141923] px-3 py-2 text-xs text-slate-200"
          >
            {RESOURCE_TYPES.map((rt) => (
              <option key={rt.id} value={rt.id}>
                {rt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setFavoritesOnly((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
              favoritesOnly
                ? "bg-amber-950/60 border-amber-500/50 text-amber-200"
                : "bg-[#141923] border-slate-700 text-slate-300 hover:border-slate-500"
            }`}
          >
            <FiStar /> Favorites
          </button>
        </div>

        <Button variant="primary" size="sm" onClick={() => setShowAddModal(true)}>
          <FiPlus className="mr-1.5" /> Add Note / Link / Doc
        </Button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-2.5 text-xs text-rose-200 flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")} className="cursor-pointer">
            <FiX />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)] gap-5">
        {/* Collections Sidebar */}
        <aside className="rounded-2xl border border-slate-800 bg-[#0e1118] p-4 space-y-4 h-fit">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
              <FiFolder className="text-violet-400" /> Collections
            </h3>
            <span className="text-[11px] text-slate-400">{collections.length}</span>
          </div>

          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setSelectedCollection("")}
              className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                selectedCollection === ""
                  ? "bg-violet-600 text-white"
                  : "text-slate-300 hover:bg-slate-800/70"
              }`}
            >
              All Saved Knowledge ({resources.length})
            </button>
            {collections.map((col) => (
              <button
                key={col.collectionId}
                type="button"
                onClick={() => setSelectedCollection(col.collectionId)}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold transition cursor-pointer truncate ${
                  selectedCollection === col.collectionId
                    ? "bg-violet-600 text-white"
                    : "text-slate-300 hover:bg-slate-800/70"
                }`}
              >
                {col.name}
              </button>
            ))}
          </div>

          <form onSubmit={handleCreateCollection} className="pt-2 border-t border-slate-800 space-y-2">
            <input
              type="text"
              value={newColName}
              onChange={(e) => setNewColName(e.target.value)}
              placeholder="New folder name..."
              className="w-full rounded-lg border border-slate-700 bg-[#141923] px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500"
            />
            <Button
              variant="outline"
              size="xs"
              className="w-full !border-slate-700 !text-slate-200 hover:!bg-slate-800"
              type="submit"
            >
              Create Collection
            </Button>
          </form>
        </aside>

        {/* Main Library Grid + Reader */}
        <div className="space-y-4 min-w-0">
          {loading ? (
            <div className="rounded-2xl border border-slate-800 bg-[#0e1118] p-8 text-center text-xs text-slate-400">
              Loading your Digital Library...
            </div>
          ) : resources.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-[#0e1118] p-8">
              <EmptyState
                title="Your Digital Library is empty"
                description="Save AI lessons, diagrams, code snippets, YouTube notes, or personal Markdown study notes here."
                action={
                  <Button variant="primary" size="sm" onClick={() => setShowAddModal(true)}>
                    Save Your First Resource
                  </Button>
                }
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-4 items-start">
              {/* Saved Resources List */}
              <div className="space-y-2.5">
                {resources.map((item) => {
                  const isActive = activeItem?.resourceId === item.resourceId;
                  return (
                    <div
                      key={item.resourceId}
                      onClick={() => handleSelectItem(item)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => e.key === "Enter" && handleSelectItem(item)}
                      className={`rounded-xl border p-3.5 transition cursor-pointer space-y-2 ${
                        isActive
                          ? "border-violet-400 bg-[#171c2b] ring-1 ring-violet-400/40"
                          : "border-slate-800 bg-[#0e1118] hover:border-slate-600"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <Badge tone="indigo" size="xs">
                              {item.type.replace("_", " ")}
                            </Badge>
                            {item.topic && item.topic !== "general" && (
                              <Badge tone="slate" size="xs">
                                {item.topic}
                              </Badge>
                            )}
                            {item.collectionName && (
                              <Badge tone="emerald" size="xs">
                                {item.collectionName}
                              </Badge>
                            )}
                          </div>
                          <h4 className="text-sm font-bold text-slate-100 mt-1.5 truncate">
                            {item.title}
                          </h4>
                        </div>
                        <button
                          type="button"
                          aria-label={item.isFavorite ? "Remove from favorites" : "Add to favorites"}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleFavorite(item);
                          }}
                          className={`p-1.5 rounded-lg cursor-pointer ${
                            item.isFavorite ? "text-amber-400" : "text-slate-500 hover:text-slate-200"
                          }`}
                        >
                          <FiStar />
                        </button>
                      </div>

                      {(item.summary || item.content) && (
                        <p className="text-xs text-slate-400 line-clamp-2">
                          {item.summary || item.content}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Active Library Reader & Notes Editor */}
              {activeItem && (
                <div className="rounded-2xl border border-slate-800 bg-[#0e1118] p-5 space-y-4">
                  <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-800">
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-violet-300">
                        {activeItem.sourceKind?.replace("_", " ")} · {activeItem.type}
                      </span>
                      <h3 className="text-base font-black text-slate-100 mt-0.5 break-words">
                        {activeItem.title}
                      </h3>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {onReopenTopicInStudio && (
                        <Button
                          variant="secondary"
                          size="xs"
                          onClick={() => onReopenTopicInStudio(activeItem)}
                        >
                          <FiMessageCircle className="mr-1" /> Reopen
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        size="xs"
                        aria-label={`Delete ${activeItem.title}`}
                        className="!border-rose-500/40 !text-rose-300 hover:!bg-rose-950/60"
                        onClick={() => setConfirmDeleteItem(activeItem)}
                      >
                        <FiTrash2 />
                      </Button>
                    </div>
                  </div>

                  {(() => {
                    const safeHref = getSafeExternalUrl(activeItem.externalUrl);
                    return safeHref ? (
                      <a
                        href={safeHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-300 hover:underline break-all"
                      >
                        <FiExternalLink /> Open Verified External Resource ({activeItem.provider || "Link"})
                      </a>
                    ) : null;
                  })()}

                  {activeItem.diagramData && (
                    <VisualKnowledgeExplorer diagram={activeItem.diagramData} compact />
                  )}

                  {activeItem.content && (
                    <div className="rounded-xl border border-slate-800 bg-[#141923] p-4 max-h-72 overflow-y-auto text-xs text-slate-200 whitespace-pre-wrap leading-relaxed font-sans">
                      {activeItem.content}
                    </div>
                  )}

                  {/* Personal Notes, Metadata & Collection Assignment Editor */}
                  <div className="space-y-2.5 pt-2 border-t border-slate-800">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                          Title
                        </label>
                        <input
                          type="text"
                          aria-label="Edit resource title"
                          value={titleDraft}
                          onChange={(e) => setTitleDraft(e.target.value)}
                          className="w-full rounded-lg border border-slate-700 bg-[#141923] px-2.5 py-1.5 text-xs text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                          Topic
                        </label>
                        <input
                          type="text"
                          aria-label="Edit resource topic"
                          value={topicDraft}
                          onChange={(e) => setTopicDraft(e.target.value)}
                          className="w-full rounded-lg border border-slate-700 bg-[#141923] px-2.5 py-1.5 text-xs text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                          Collection
                        </label>
                        <select
                          aria-label="Assign resource collection"
                          value={collectionDraft}
                          onChange={(e) => setCollectionDraft(e.target.value)}
                          className="w-full rounded-lg border border-slate-700 bg-[#141923] px-2.5 py-1.5 text-xs text-slate-100"
                        >
                          <option value="">No Folder</option>
                          {collections.map((c) => (
                            <option key={c.collectionId} value={c.collectionId}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <label className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                      <FiEdit3 className="text-violet-300" /> Personal Notes
                    </label>
                    <textarea
                      rows={4}
                      value={notesDraft}
                      onChange={(e) => setNotesDraft(e.target.value)}
                      placeholder="Write your own takeaways, formulas, or reminders..."
                      className="w-full rounded-xl border border-slate-700 bg-[#141923] p-3 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500"
                    />
                    <div className="flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
                      <input
                        type="text"
                        value={tagsDraft}
                        onChange={(e) => setTagsDraft(e.target.value)}
                        placeholder="Tags (comma-separated, e.g. rag, python)"
                        className="flex-1 rounded-lg border border-slate-700 bg-[#141923] px-3 py-1.5 text-xs text-slate-200"
                      />
                      <Button variant="primary" size="xs" disabled={savingNotes} onClick={handleSaveNotes}>
                        {savingNotes ? "Saving..." : "Save Notes & Tags"}
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Add Personal Note / External Link / Study Document Modal */}
      {showAddModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-library-resource-title"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/80 p-4"
        >
          <form
            onSubmit={handleSaveNewResource}
            className="w-full max-w-lg rounded-2xl border border-slate-700 bg-[#11151e] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 id="add-library-resource-title" className="text-base font-black text-slate-100 flex items-center gap-2">
                <FiBookmark className="text-violet-400" /> Save to Digital Library
              </h3>
              <button type="button" onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <FiX />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1">Type</label>
                <select
                  value={newForm.type}
                  onChange={(e) => setNewForm((p) => ({ ...p, type: e.target.value }))}
                  className="w-full rounded-lg border border-slate-700 bg-[#141923] px-3 py-2 text-xs text-slate-100"
                >
                  <option value="note">Personal Note</option>
                  <option value="snippet">Code Snippet</option>
                  <option value="documentation">Documentation Link</option>
                  <option value="article">Technical Article</option>
                  <option value="document">Uploaded Study Document</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1">Topic</label>
                <input
                  type="text"
                  value={newForm.topic}
                  onChange={(e) => setNewForm((p) => ({ ...p, topic: e.target.value }))}
                  placeholder="e.g. react, rag, sql"
                  className="w-full rounded-lg border border-slate-700 bg-[#141923] px-3 py-2 text-xs text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">Title *</label>
              <input
                type="text"
                required
                value={newForm.title}
                onChange={(e) => setNewForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="Resource title"
                className="w-full rounded-lg border border-slate-700 bg-[#141923] px-3 py-2 text-xs text-slate-100"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                External URL (optional, https:// only)
              </label>
              <input
                type="url"
                value={newForm.externalUrl}
                onChange={(e) => setNewForm((p) => ({ ...p, externalUrl: e.target.value }))}
                placeholder="https://react.dev/learn"
                className="w-full rounded-lg border border-slate-700 bg-[#141923] px-3 py-2 text-xs text-slate-100"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-bold text-slate-400">Notes / Content / Code</label>
                <label className="inline-flex items-center gap-1 text-[11px] text-violet-300 font-semibold cursor-pointer hover:underline">
                  <FiUpload /> Upload .txt / .md
                  <input type="file" accept=".txt,.md,.json,.js,.py" onChange={handleFileUpload} className="hidden" />
                </label>
              </div>
              <textarea
                rows={4}
                value={newForm.content}
                onChange={(e) => setNewForm((p) => ({ ...p, content: e.target.value }))}
                placeholder="Paste study notes, code snippet, or upload a text/markdown file..."
                className="w-full rounded-lg border border-slate-700 bg-[#141923] p-2.5 text-xs text-slate-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={newForm.tags}
                onChange={(e) => setNewForm((p) => ({ ...p, tags: e.target.value }))}
                placeholder="Tags (comma-separated)"
                className="rounded-lg border border-slate-700 bg-[#141923] px-3 py-2 text-xs text-slate-100"
              />
              <select
                value={newForm.collectionId}
                onChange={(e) => setNewForm((p) => ({ ...p, collectionId: e.target.value }))}
                className="rounded-lg border border-slate-700 bg-[#141923] px-3 py-2 text-xs text-slate-100"
              >
                <option value="">No Folder</option>
                {collections.map((c) => (
                  <option key={c.collectionId} value={c.collectionId}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                className="!border-slate-700 !text-slate-200"
                type="button"
                onClick={() => setShowAddModal(false)}
              >
                Cancel
              </Button>
              <Button variant="primary" size="sm" type="submit">
                Save to Library
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Resource Confirmation Dialog */}
      {confirmDeleteItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-library-resource-title"
          className="fixed inset-0 z-[105] flex items-center justify-center bg-slate-950/80 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-rose-500/40 bg-[#11151e] p-5 space-y-4 shadow-2xl">
            <h3 id="delete-library-resource-title" className="text-base font-black text-slate-100">
              Delete Saved Resource?
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Are you sure you want to remove <strong>{confirmDeleteItem.title}</strong> from your Personal Digital Library? This action cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2">
              <Button
                variant="outline"
                size="xs"
                className="!border-slate-700 !text-slate-200"
                onClick={() => setConfirmDeleteItem(null)}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="xs"
                className="!bg-rose-600 hover:!bg-rose-500"
                onClick={() => handleDeleteItem(confirmDeleteItem.resourceId)}
              >
                Confirm Delete
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
