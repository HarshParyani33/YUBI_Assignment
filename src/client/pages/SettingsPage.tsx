import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { ThemeSwitcher } from '../components/ThemeSwitcher';
import {
  Badge,
  Button,
  Card,
  Input,
  LoadingSkeleton,
  PageHeader,
  StatusBanner,
} from '../components/ui';

export const SettingsPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const [notes, setNotes] = useState<any[]>([]);
  const [fullName, setFullName] = useState('');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteClientId, setNoteClientId] = useState('CLI-001');
  const [noteContent, setNoteContent] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadWorkspace = async () => {
    setLoading(true);
    try {
      const res = await api.getUserWorkspace();
      setNotes(res.notes ?? []);
      setFullName(res.user?.fullName ?? '');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWorkspace();
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.updateUserPreferences({ fullName });
    await refreshUser();
    setStatusMsg('Profile preferences updated and saved to your isolated user record.');
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.createUserNote({
      title: noteTitle,
      clientId: noteClientId,
      content: noteContent,
    });
    setNoteTitle('');
    setNoteContent('');
    await loadWorkspace();
  };

  const handleDeleteNote = async (noteId: string) => {
    await api.deleteUserNote(noteId);
    await loadWorkspace();
  };

  if (loading) return <LoadingSkeleton rows={2} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Account & Workspace Settings"
        subtitle="Manage your profile, global theme preference, and private analyst notes isolated strictly to your user account."
        actions={<Badge tone="info">Role: {user?.role}</Badge>}
      />

      {statusMsg && <StatusBanner tone="success" message={statusMsg} />}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6 space-y-5">
          <h2 className="text-[18px] font-bold">Profile & Theme Preferences</h2>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <Input
              label="Full Name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
            <Input label="Email Address" value={user?.email ?? ''} disabled />
            <div className="space-y-1.5">
              <div className="text-[13px] font-semibold">Color Theme</div>
              <ThemeSwitcher />
              <p className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>
                Persists across sessions and updates all charts, tables, and dialogs.
              </p>
            </div>
            <Button type="submit">Save Profile</Button>
          </form>
        </Card>

        <Card className="p-6 space-y-4">
          <h2 className="text-[18px] font-bold">Saved Client Watchlist</h2>
          {(user?.savedWatchlistClientIds ?? []).length === 0 ? (
            <p className="text-[14px]" style={{ color: 'var(--text-secondary)' }}>
              No clients starred yet. Visit the Client Directory to star accounts into your private watchlist.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {(user?.savedWatchlistClientIds ?? []).map((cid) => (
                <Link
                  key={cid}
                  to={`/app/clients/${cid}`}
                  className="px-3 py-1.5 rounded-lg border font-mono-num text-[13px] font-semibold"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--accent-primary)',
                  }}
                >
                  {cid}
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* User-Isolated Private Analyst Notes */}
      <Card className="p-6 space-y-5">
        <div>
          <h2 className="text-[18px] font-bold">Private Analyst Notes (User-Isolated)</h2>
          <p className="text-[13px] mt-1" style={{ color: 'var(--text-secondary)' }}>
            Stored privately under your user ID ({user?.userId}). Other authenticated users cannot view or modify these records.
          </p>
        </div>

        <form onSubmit={handleAddNote} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          <Input
            label="Note Title"
            required
            placeholder="Review CLI-001 bond duration"
            value={noteTitle}
            onChange={(e) => setNoteTitle(e.target.value)}
          />
          <Input
            label="Client ID"
            value={noteClientId}
            onChange={(e) => setNoteClientId(e.target.value)}
            className="font-mono-num"
          />
          <Input
            label="Observation"
            required
            placeholder="Conservative mandate verified..."
            value={noteContent}
            onChange={(e) => setNoteContent(e.target.value)}
          />
          <Button type="submit">
            <Plus className="w-4 h-4" /> Save Private Note
          </Button>
        </form>

        <div className="space-y-2.5">
          {notes.map((n) => (
            <div
              key={n.noteId}
              className="p-4 rounded-xl border flex items-start justify-between gap-4"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[15px]">{n.title}</span>
                  {n.clientId && <Badge tone="info">{n.clientId}</Badge>}
                </div>
                <p className="text-[14px] mt-1">{n.content}</p>
              </div>
              <button
                type="button"
                onClick={() => handleDeleteNote(n.noteId)}
                aria-label={`Delete note ${n.title}`}
                className="p-1.5 rounded-lg cursor-pointer"
                style={{ color: 'var(--status-error)' }}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};
