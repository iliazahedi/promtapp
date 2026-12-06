import React, { useEffect, useState } from 'react';
import {
  PromptComment,
  SavedPrompt,
  TeamWorkspace,
  UILocale,
} from '../core/types';
import { apiClient, getWorkspaceId } from '../services/apiClient';
import { CheckCircle2, Globe, MessageSquare, Plus, Share2, UserPlus, Users } from 'lucide-react';

interface TeamAndSharingProps {
  locale: UILocale;
  prompts: SavedPrompt[];
  onSwitchWorkspace: (workspaceId: string) => void;
  onRefreshParent: () => void;
}

export const TeamAndSharing: React.FC<TeamAndSharingProps> = ({
  locale,
  prompts,
  onSwitchWorkspace,
  onRefreshParent,
}) => {
  const isFa = locale === 'fa';
  const [workspaces, setWorkspaces] = useState<TeamWorkspace[]>([]);
  const [comments, setComments] = useState<PromptComment[]>([]);
  const activeWsId = getWorkspaceId();

  // New Workspace form
  const [wsName, setWsName] = useState('');
  const [wsDesc, setWsDesc] = useState('');

  // Invite form
  const [invName, setInvName] = useState('');
  const [invEmail, setInvEmail] = useState('');
  const [invRole, setInvRole] = useState<'admin' | 'editor' | 'viewer'>('editor');

  // Comment form
  const [commentPromptId, setCommentPromptId] = useState(prompts[0]?.id || '');
  const [commentBody, setCommentBody] = useState('');
  const [suggestedEdit, setSuggestedEdit] = useState('');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadWorkspaces = async () => {
    try {
      const res = await apiClient.getWorkspaces();
      setWorkspaces(res.workspaces);
      setComments(res.comments);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load workspaces');
    }
  };

  useEffect(() => {
    loadWorkspaces();
  }, []);

  const activeWs = workspaces.find((w) => w.id === activeWsId) || workspaces[0];

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      const res = await apiClient.createWorkspace({ name: wsName, description: wsDesc });
      setWsName('');
      setWsDesc('');
      await loadWorkspaces();
      onSwitchWorkspace(res.workspace.id);
      onRefreshParent();
      setStatusMsg(isFa ? 'فضای کاری جدید ایجاد شد.' : 'Workspace created.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Create workspace failed');
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWs) return;
    setErrorMsg(null);
    try {
      await apiClient.inviteWorkspaceMember(activeWs.id, {
        name: invName,
        email: invEmail,
        role: invRole,
      });
      setInvName('');
      setInvEmail('');
      await loadWorkspaces();
      setStatusMsg(isFa ? 'عضو جدید به فضای کاری اضافه شد.' : 'Member invited.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invite failed');
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentPromptId || !commentBody.trim()) return;
    try {
      await apiClient.addPromptComment(commentPromptId, {
        body: commentBody,
        suggestedEdit: suggestedEdit.trim() || undefined,
      });
      setCommentBody('');
      setSuggestedEdit('');
      await loadWorkspaces();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to post comment');
    }
  };

  const handleApproveComment = async (id: string, status: 'resolved' | 'approved') => {
    await apiClient.updateCommentStatus(id, status);
    await loadWorkspaces();
  };

  const handleShareChange = async (
    promptId: string,
    visibility: 'private' | 'anyone_with_link' | 'public'
  ) => {
    try {
      await apiClient.updatePromptShare(promptId, visibility);
      onRefreshParent();
      setStatusMsg(isFa ? 'تنظیمات اشتراک‌گذاری به‌روز شد.' : 'Share visibility updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Share update failed');
    }
  };

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-500">
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-500">
          {statusMsg}
        </div>
      )}

      {/* Team Workspaces & Members */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Users className="w-4 h-4 text-blue-500" />
            <span>{isFa ? 'فضاهای کاری تیمی (Workspaces)' : 'Team Workspaces'}</span>
          </h2>

          <div className="space-y-2">
            {workspaces.map((ws) => (
              <button
                key={ws.id}
                type="button"
                onClick={() => onSwitchWorkspace(ws.id)}
                className={`w-full text-start p-3 rounded-lg border transition-colors ${
                  ws.id === activeWsId
                    ? 'border-blue-500 bg-blue-500/10'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {ws.name}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                  {ws.members.length} {isFa ? 'عضو' : 'members'} · {ws.description}
                </div>
              </button>
            ))}
          </div>

          <form onSubmit={handleCreateWorkspace} className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              {isFa ? 'ایجاد فضای کاری جدید' : 'Create New Workspace'}
            </div>
            <input
              type="text"
              required
              value={wsName}
              onChange={(e) => setWsName(e.target.value)}
              placeholder={isFa ? 'نام فضای کاری' : 'Workspace name'}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-1.5 text-xs"
            />
            <input
              type="text"
              value={wsDesc}
              onChange={(e) => setWsDesc(e.target.value)}
              placeholder={isFa ? 'توضیح کوتاه' : 'Description'}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-1.5 text-xs"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isFa ? 'ساخت فضای کاری' : 'Create Workspace'}</span>
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
          {activeWs && (
            <>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {activeWs.name} — {isFa ? 'اعضا و دسترسی‌ها' : 'Members & Permissions'}
                </h2>
                <p className="text-xs text-slate-500">{activeWs.description}</p>
              </div>

              <div className="space-y-2">
                {activeWs.members.map((m) => (
                  <div
                    key={m.userId}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 dark:bg-[#0F131C] text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100">{m.name}</div>
                      <div className="text-slate-500">{m.email}</div>
                    </div>
                    <span className="font-mono text-blue-600 dark:text-blue-400 uppercase">
                      {m.role}
                    </span>
                  </div>
                ))}
              </div>

              <form onSubmit={handleInvite} className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2">
                <input
                  type="text"
                  required
                  value={invName}
                  onChange={(e) => setInvName(e.target.value)}
                  placeholder={isFa ? 'نام' : 'Name'}
                  className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs"
                />
                <input
                  type="email"
                  required
                  value={invEmail}
                  onChange={(e) => setInvEmail(e.target.value)}
                  placeholder="member@company.com"
                  className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs"
                />
                <select
                  value={invRole}
                  onChange={(e) => setInvRole(e.target.value as 'admin' | 'editor' | 'viewer')}
                  className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs"
                >
                  <option value="viewer">Viewer</option>
                  <option value="editor">Editor</option>
                  <option value="admin">Admin</option>
                </select>
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded bg-emerald-600 text-white text-xs font-semibold flex items-center justify-center gap-1"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{isFa ? 'دعوت' : 'Invite'}</span>
                </button>
              </form>

              {activeWs.activities.length > 0 && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
                  <div className="text-xs font-semibold text-slate-500">
                    {isFa ? 'تاریخچه فعالیت تیم' : 'Recent Team Activity'}
                  </div>
                  {activeWs.activities.slice(0, 6).map((act) => (
                    <div key={act.id} className="text-xs text-slate-600 dark:text-slate-300">
                      <strong>{act.actorName}</strong> · {act.action}: {act.targetTitle}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Prompt Review Comments & Public Sharing */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-blue-500" />
            <span>{isFa ? 'بازبینی، نظرات و پیشنهاد تغییر' : 'Prompt Reviews & Suggested Edits'}</span>
          </h2>

          <form onSubmit={handleAddComment} className="space-y-2">
            <select
              value={commentPromptId}
              onChange={(e) => setCommentPromptId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-1.5 text-xs"
            >
              {prompts
                .filter((p) => !p.isDeleted)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
            </select>
            <textarea
              rows={2}
              required
              value={commentBody}
              onChange={(e) => setCommentBody(e.target.value)}
              placeholder={isFa ? 'نظر یا بازخورد خود را بنویسید...' : 'Write review comment...'}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-1.5 text-xs"
            />
            <input
              type="text"
              value={suggestedEdit}
              onChange={(e) => setSuggestedEdit(e.target.value)}
              placeholder={isFa ? 'پیشنهاد جایگزینی (اختیاری)' : 'Suggested edit snippet (optional)'}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-1.5 text-xs"
            />
            <button
              type="submit"
              className="px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
            >
              {isFa ? 'ثبت نظر' : 'Post Comment'}
            </button>
          </form>

          <div className="space-y-2 max-h-64 overflow-y-auto">
            {comments.map((c) => (
              <div
                key={c.id}
                className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0F131C] space-y-1.5 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{c.authorName}</span>
                  <span className="text-[11px] text-slate-500">{c.status}</span>
                </div>
                <p className="text-slate-700 dark:text-slate-200">{c.body}</p>
                {c.suggestedEdit && (
                  <pre className="p-2 rounded bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-800 text-[11px]">
                    {c.suggestedEdit}
                  </pre>
                )}
                {c.status === 'open' && (
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleApproveComment(c.id, 'approved')}
                      className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{isFa ? 'تأیید' : 'Approve'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApproveComment(c.id, 'resolved')}
                      className="text-[11px] text-slate-500"
                    >
                      {isFa ? 'بستن' : 'Resolve'}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Public Prompt Sharing */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Share2 className="w-4 h-4 text-blue-500" />
            <span>{isFa ? 'اشتراک‌گذاری عمومی و پیوند امن' : 'Public & Link Sharing Controls'}</span>
          </h2>
          <p className="text-xs text-slate-500">
            {isFa
              ? 'لینک‌های اشتراک‌گذاری فقط متن پرامپت را نمایش می‌دهند و اطلاعات خصوصی یا یادداشت‌های داخلی مالک را حذف می‌کنند.'
              : 'Shared links expose read-only prompt templates while stripping private owner identifiers and internal notes.'}
          </p>

          <div className="space-y-2.5 max-h-80 overflow-y-auto">
            {prompts
              .filter((p) => !p.isDeleted)
              .map((p) => {
                const shareUrl = p.shareSlug
                  ? `${window.location.origin}/?share=${encodeURIComponent(p.shareSlug)}`
                  : '';
                return (
                  <div
                    key={p.id}
                    className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0F131C] space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold truncate max-w-[200px]">{p.title}</span>
                      <select
                        value={p.shareVisibility || 'private'}
                        onChange={(e) =>
                          handleShareChange(
                            p.id,
                            e.target.value as 'private' | 'anyone_with_link' | 'public'
                          )
                        }
                        className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0E14] px-2 py-1 text-xs"
                      >
                        <option value="private">{isFa ? 'خصوصی (Private)' : 'Private'}</option>
                        <option value="anyone_with_link">
                          {isFa ? 'دارندگان لینک' : 'Anyone with link'}
                        </option>
                        <option value="public">{isFa ? 'عمومی (Public)' : 'Public'}</option>
                      </select>
                    </div>
                    {shareUrl && p.shareVisibility !== 'private' && (
                      <div className="flex items-center justify-between gap-2 text-[11px] text-blue-600 dark:text-blue-400">
                        <span className="truncate font-mono flex items-center gap-1">
                          <Globe className="w-3.5 h-3.5 shrink-0" />
                          <span>{shareUrl}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => navigator.clipboard.writeText(shareUrl)}
                          className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 shrink-0"
                        >
                          {isFa ? 'کپی لینک' : 'Copy'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        </div>
      </div>
    </div>
  );
};
