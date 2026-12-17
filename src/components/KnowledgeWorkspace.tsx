import React, { useRef, useState } from 'react';
import {
  BookOpen,
  FileText,
  Plus,
  Search,
  Trash2,
  Upload,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import type { ChatCitation, KnowledgeDocument, UsageMetrics } from '../types/saara';
import { extractDocumentLocally } from '../utils/pdfExtractor';

interface KnowledgeWorkspaceProps {
  documents: KnowledgeDocument[];
  onDocumentsChanged: () => Promise<void>;
  onUsageUpdate: (usage: UsageMetrics) => void;
  onAskAboutDoc: (prompt: string) => void;
}

export const KnowledgeWorkspace: React.FC<KnowledgeWorkspaceProps> = ({
  documents,
  onDocumentsChanged,
  onUsageUpdate,
  onAskAboutDoc,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedId, setSelectedId] = useState<string>(documents[0]?.id || '');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Array<ChatCitation & { score?: number }>>([]);
  const [searching, setSearching] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [showNoteForm, setShowNoteForm] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');

  const selectedDoc = documents.find((d) => d.id === selectedId) || documents[0] || null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setFeedback(null);
    try {
      const extracted = await extractDocumentLocally(file);
      const resp = await fetch('/api/documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(extracted),
      });
      const data = (await resp.json()) as {
        document?: KnowledgeDocument;
        usage?: UsageMetrics;
        error?: string;
      };
      if (!resp.ok || !data.document) {
        setFeedback({ type: 'err', text: data.error || 'Failed to index document.' });
      } else {
        if (data.usage) onUsageUpdate(data.usage);
        await onDocumentsChanged();
        setSelectedId(data.document.id);
        setFeedback({
          type: 'ok',
          text: `Indexed "${data.document.title}" (${data.document.pageCount} page(s)) locally at ₹0.00 cost.`,
        });
      }
    } catch {
      setFeedback({
        type: 'err',
        text: 'Could not read file locally. Ensure it is a valid PDF, TXT, MD, CSV, or JSON document.',
      });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAddTextNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() || !noteBody.trim()) return;
    setUploading(true);
    try {
      const resp = await fetch('/api/documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: noteTitle.trim(),
          fileName: `${noteTitle.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_')}.txt`,
          fileType: 'txt',
          sizeBytes: new Blob([noteBody]).size,
          pageCount: 1,
          ocrUsed: false,
          chunks: [{ id: `chunk-${Date.now()}`, pageNumber: 1, text: noteBody.trim() }],
        }),
      });
      const data = (await resp.json()) as { document?: KnowledgeDocument; usage?: UsageMetrics };
      if (data.usage) onUsageUpdate(data.usage);
      await onDocumentsChanged();
      if (data.document) setSelectedId(data.document.id);
      setNoteTitle('');
      setNoteBody('');
      setShowNoteForm(false);
      setFeedback({ type: 'ok', text: 'Saved local knowledge note at ₹0.00 cost.' });
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/documents/${id}`, { method: 'DELETE' });
    await onDocumentsChanged();
    if (selectedId === id) {
      setSelectedId('');
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    try {
      const resp = await fetch('/api/documents/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: searchQuery }),
      });
      const data = (await resp.json()) as { results?: Array<ChatCitation & { score?: number }> };
      setSearchResults(data.results || []);
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <section className="border border-slate-200 bg-white rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Free Local PDF &amp; Document Knowledge Base
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Client-side PDF parsing via PDF.js + local BM25 search · Zero document subscription fees
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.txt,.md,.csv,.json"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => setShowNoteForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Add OCR / Text Note
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            {uploading ? 'Extracting Locally...' : 'Upload PDF / Document'}
          </button>
        </div>
      </section>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {showNoteForm && (
        <form
          onSubmit={handleAddTextNote}
          className="border border-slate-200 bg-white rounded-xl p-6 space-y-4"
        >
          <h2 className="text-sm font-semibold text-slate-900">
            Index New Local Business Policy or OCR Text
          </h2>
          <div className="grid grid-cols-1 gap-3">
            <input
              type="text"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="Document Title (e.g., Vendor Credit Policy 2026)"
              className="px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
              required
            />
            <textarea
              rows={4}
              value={noteBody}
              onChange={(e) => setNoteBody(e.target.value)}
              placeholder="Paste text or scanned invoice OCR notes to index locally..."
              className="px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNoteForm(false)}
              className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
            >
              Save &amp; Index Locally
            </button>
          </div>
        </form>
      )}

      {/* Search Bar */}
      <section className="border border-slate-200 bg-white rounded-xl p-5 space-y-4">
        <form onSubmit={handleSearch} className="flex items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search indexed PDFs, GST rules, Tally manuals, or invoices..."
              className="w-full pl-10 pr-4 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap shrink-0"
          >
            {searching ? 'Searching...' : 'Search Index'}
          </button>
        </form>

        {searchResults.length > 0 && (
          <div className="divide-y divide-slate-100 border-t border-slate-100 pt-2">
            {searchResults.map((res, idx) => (
              <div key={`${res.docId}-${idx}`} className="py-3 flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setSelectedId(res.docId)}
                    className="font-semibold text-teal-800 hover:underline text-left"
                  >
                    {res.docTitle} · Page {res.pageNumber}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onAskAboutDoc(`Based on ${res.docTitle} page ${res.pageNumber}: ${searchQuery}`)
                    }
                    className="text-xs font-medium text-slate-700 hover:text-slate-900 whitespace-nowrap"
                  >
                    Ask AI →
                  </button>
                </div>
                <p className="text-xs text-slate-600">{res.snippet}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Master-Detail Reader */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Document List */}
        <aside className="lg:col-span-5 border border-slate-200 bg-white rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Indexed Documents ({documents.length})
            </h2>
            <span className="text-xs text-slate-500">100% Local</span>
          </div>

          {documents.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 space-y-2">
              <BookOpen className="w-6 h-6 mx-auto text-slate-400" />
              <p>No documents indexed yet. Upload a PDF or text file above.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {documents.map((doc) => {
                const active = selectedDoc?.id === doc.id;
                return (
                  <div
                    key={doc.id}
                    className={`p-4 flex items-start justify-between gap-3 transition-colors ${
                      active ? 'bg-slate-50' : 'hover:bg-slate-50/60'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(doc.id)}
                      className="text-left flex-1 min-w-0 space-y-1"
                    >
                      <div className="text-sm font-semibold text-slate-900 truncate">
                        {doc.title}
                      </div>
                      <div className="text-xs text-slate-500">
                        {doc.fileType.toUpperCase()} · {doc.pageCount} page(s) ·{' '}
                        {Math.max(1, Math.round(doc.sizeBytes / 1024))} KB
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(doc.id)}
                      title="Remove document"
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded-md shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </aside>

        {/* Reader Pane */}
        <section className="lg:col-span-7 border border-slate-200 bg-white rounded-xl p-6 space-y-4">
          {selectedDoc ? (
            <>
              <div className="pb-4 border-b border-slate-100 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <FileText className="w-3.5 h-3.5" />
                    <span>{selectedDoc.fileName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedDoc.ocrUsed ? 'OCR Fallback' : 'Text Extracted'}</span>
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 mt-1">{selectedDoc.title}</h2>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onAskAboutDoc(`Summarize key action points from "${selectedDoc.title}".`)
                  }
                  className="px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap shrink-0"
                >
                  Ask Local AI About This Doc
                </button>
              </div>

              <div className="space-y-4 max-h-[440px] overflow-y-auto pr-1">
                {selectedDoc.chunks.map((chunk) => (
                  <div key={chunk.id} className="p-4 border border-slate-200 rounded-lg space-y-1.5">
                    <div className="text-xs font-semibold text-slate-500 font-mono">
                      Page {chunk.pageNumber}
                    </div>
                    <p className="text-sm text-slate-700 leading-relaxed">{chunk.text}</p>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="py-12 text-center text-sm text-slate-500">
              Select a document on the left to inspect its locally extracted pages.
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
