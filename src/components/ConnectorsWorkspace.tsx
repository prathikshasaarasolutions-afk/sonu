import React, { useState } from 'react';
import { CheckCircle2, Plug, Plus, RefreshCw, AlertCircle } from 'lucide-react';
import type { SoftwareConnector } from '../types/saara';

interface ConnectorsWorkspaceProps {
  connectors: SoftwareConnector[];
  onRefreshState: () => Promise<void>;
}

export const ConnectorsWorkspace: React.FC<ConnectorsWorkspaceProps> = ({
  connectors,
  onRefreshState,
}) => {
  const [testingId, setTestingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editEndpoint, setEditEndpoint] = useState('');
  const [showNewForm, setShowNewForm] = useState(false);

  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<SoftwareConnector['category']>('API');
  const [newProtocol, setNewProtocol] = useState('HTTP REST / JSON');
  const [newEndpoint, setNewEndpoint] = useState('http://localhost:8000');
  const [newDescription, setNewDescription] = useState('');

  const handleTest = async (id: string) => {
    setTestingId(id);
    try {
      await fetch(`/api/connectors/${id}/test`, { method: 'POST' });
      await onRefreshState();
    } finally {
      setTestingId(null);
    }
  };

  const handleToggle = async (conn: SoftwareConnector) => {
    await fetch(`/api/connectors/${conn.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: !conn.enabled }),
    });
    await onRefreshState();
  };

  const handleSaveEndpoint = async (id: string) => {
    await fetch(`/api/connectors/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint: editEndpoint }),
    });
    setEditingId(null);
    await onRefreshState();
  };

  const handleCreateConnector = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newEndpoint.trim()) return;
    const resp = await fetch('/api/connectors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: newName,
        category: newCategory,
        protocol: newProtocol,
        endpoint: newEndpoint,
        description: newDescription,
      }),
    });
    if (resp.ok) {
      setNewName('');
      setNewDescription('');
      setShowNewForm(false);
      await onRefreshState();
    }
  };

  return (
    <div className="space-y-6">
      <section className="border border-slate-200 bg-white rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Free Reusable Software Connectors
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Open-standard HTTP, XML, CSV, and SMTP integrations · Zero paid connector marketplace
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNewForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap shrink-0 self-start sm:self-center"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Free Connector
        </button>
      </section>

      {showNewForm && (
        <form
          onSubmit={handleCreateConnector}
          className="border border-slate-200 bg-white rounded-xl p-6 space-y-4"
        >
          <h2 className="text-sm font-semibold text-slate-900">Register Custom Open Connector</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Connector Name (e.g., Local PostgreSQL ERP Bridge)"
              className="px-3 py-2 text-xs border border-slate-200 rounded-lg"
              required
            />
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as SoftwareConnector['category'])}
              className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
            >
              <option value="Accounting">Accounting</option>
              <option value="API">API / Webhook</option>
              <option value="Files">Files / CSV</option>
              <option value="Database">Database</option>
              <option value="Messaging">Messaging</option>
            </select>
            <input
              type="text"
              value={newProtocol}
              onChange={(e) => setNewProtocol(e.target.value)}
              placeholder="Protocol (e.g., HTTP REST / ODBC)"
              className="px-3 py-2 text-xs border border-slate-200 rounded-lg"
              required
            />
            <input
              type="text"
              value={newEndpoint}
              onChange={(e) => setNewEndpoint(e.target.value)}
              placeholder="Endpoint URL or Path"
              className="px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
              required
            />
          </div>
          <input
            type="text"
            value={newDescription}
            onChange={(e) => setNewDescription(e.target.value)}
            placeholder="Short description of data exchanged"
            className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewForm(false)}
              className="px-3.5 py-2 text-xs text-slate-600 hover:text-slate-900"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
            >
              Save Connector (₹0.00/mo)
            </button>
          </div>
        </form>
      )}

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {connectors.map((conn) => (
          <article
            key={conn.id}
            className="border border-slate-200 bg-white rounded-xl p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <div className="p-2 rounded-lg bg-slate-100 text-slate-700 shrink-0">
                    <Plug className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">{conn.name}</h3>
                    <div className="text-xs text-slate-500">
                      {conn.category} · {conn.protocol} · ₹0.00/mo
                    </div>
                  </div>
                </div>
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={conn.enabled}
                    onChange={() => handleToggle(conn)}
                    className="accent-teal-700"
                  />
                  <span>{conn.enabled ? 'Enabled' : 'Disabled'}</span>
                </label>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">{conn.description}</p>

              <div className="text-xs text-slate-500">License: {conn.license}</div>

              {editingId === conn.id ? (
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={editEndpoint}
                    onChange={(e) => setEditEndpoint(e.target.value)}
                    className="flex-1 px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                  />
                  <button
                    type="button"
                    onClick={() => handleSaveEndpoint(conn.id)}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-md"
                  >
                    Save
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                  <span className="font-mono text-slate-700 truncate">{conn.endpoint}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(conn.id);
                      setEditEndpoint(conn.endpoint);
                    }}
                    className="text-teal-700 hover:text-teal-800 font-medium whitespace-nowrap shrink-0"
                  >
                    Edit Endpoint
                  </button>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 text-xs min-w-0">
                {conn.lastStatus === 'Connected' || conn.lastStatus === 'Ready' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                )}
                <span className="font-medium text-slate-800 shrink-0">{conn.lastStatus}:</span>
                <span className="text-slate-500 truncate">{conn.lastMessage}</span>
              </div>

              <button
                type="button"
                onClick={() => handleTest(conn.id)}
                disabled={testingId === conn.id}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-md whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${testingId === conn.id ? 'animate-spin' : ''}`} />
                {testingId === conn.id ? 'Testing...' : 'Test'}
              </button>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
};
