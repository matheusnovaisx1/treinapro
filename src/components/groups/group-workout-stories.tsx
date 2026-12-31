'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Loader2, MessageCircle, Send, Trash2, UsersRound } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { createClient } from '@/lib/supabase/client';
import { groupError, STORY_BUCKET, type GroupSummary } from '@/lib/groups';

const EMOTIONS = ['🔥', '💪', '👏', '❤️', '😍', '🚀'] as const;

type StorySummary = {
  id: string;
  storage_path: string;
  display_name: string;
  created_at: string;
  expires_at: string;
  is_mine: boolean;
  is_seen: boolean;
  reaction_emojis: string[];
  reaction_count: number;
  my_reaction: string | null;
  comment_count: number;
};

type StoryWithUrl = StorySummary & { imageUrl: string };
type StoryComment = { id: string; display_name: string; body: string; created_at: string; is_mine: boolean };
type StoryReaction = { emoji: string; amount: number; mine: boolean };

export function WorkoutGroupStoryShare({ image, disabled = false }: { image: Blob | null; disabled?: boolean }) {
  const supabase = useMemo(() => createClient(), []);
  const [open, setOpen] = useState(false);
  const [groups, setGroups] = useState<Pick<GroupSummary, 'id' | 'name'>[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    setLoadingGroups(true);
    supabase.rpc('rank_groups_mine').then(({ data, error }) => {
      if (!alive) return;
      setLoadingGroups(false);
      if (error) {
        toast.error(groupError(error.message));
        setGroups([]);
        return;
      }
      setGroups((data ?? []).map((group) => ({ id: group.id, name: group.name })));
    });
    return () => {
      alive = false;
    };
  }, [open, supabase]);

  function toggleGroup(id: string) {
    setSelected((current) => current.includes(id) ? current.filter((groupId) => groupId !== id) : [...current, id]);
  }

  async function share() {
    if (!image || !selected.length || sharing) return;
    setSharing(true);
    let path: string | null = null;
    try {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error('Entre na sua conta para compartilhar.');
      path = auth.user.id + '/' + crypto.randomUUID() + '.png';
      const { error: uploadError } = await supabase.storage.from(STORY_BUCKET).upload(path, image, {
        contentType: 'image/png',
        cacheControl: '3600',
        upsert: false,
      });
      if (uploadError) throw uploadError;

      const { error } = await supabase.rpc('rank_group_story_create', {
        p_storage_path: path,
        p_group_ids: selected,
      });
      if (error) throw error;

      toast.success('Story compartilhado nos grupos por 24 horas.');
      setOpen(false);
      setSelected([]);
    } catch (error) {
      if (path) await supabase.storage.from(STORY_BUCKET).remove([path]).catch(() => {});
      toast.error('Não foi possível compartilhar nos grupos.', {
        description: error instanceof Error ? groupError(error.message) : undefined,
      });
    } finally {
      setSharing(false);
    }
  }

  return (
    <>
      <Button type="button" variant="outline" className="w-full" onClick={() => setOpen(true)} disabled={disabled}>
        <UsersRound className="h-4 w-4" /> Compartilhar nos grupos do ranking
      </Button>
      <Dialog open={open} onOpenChange={(value) => !sharing && setOpen(value)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Compartilhar com os grupos</DialogTitle>
            <DialogDescription>
              Escolha em quais grupos do ranking seus amigos poderão ver e comentar este story pelas próximas 24 horas.
            </DialogDescription>
          </DialogHeader>

          {loadingGroups ? (
            <div className="flex justify-center py-6"><Loader2 className="h-6 w-6 animate-spin" /></div>
          ) : groups.length ? (
            <div className="max-h-64 space-y-2 overflow-y-auto">
              {groups.map((group) => (
                <label key={group.id} className="flex cursor-pointer items-center gap-3 rounded-xl border p-3">
                  <input
                    type="checkbox"
                    checked={selected.includes(group.id)}
                    onChange={() => toggleGroup(group.id)}
                    className="h-4 w-4 accent-accent"
                  />
                  <span className="font-semibold">{group.name}</span>
                </label>
              ))}
            </div>
          ) : (
            <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">
              Você ainda não participa de um grupo do ranking. <Link className="font-bold text-accent underline" href="/aluno/grupos">Ver grupos</Link>
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={sharing}>Cancelar</Button>
            <Button type="button" variant="accent" onClick={share} disabled={loadingGroups || !groups.length || !selected.length || sharing || !image}>
              {sharing && <Loader2 className="h-4 w-4 animate-spin" />}
              Compartilhar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function RankGroupStories({ groupId }: { groupId: string }) {
  const supabase = useMemo(() => createClient(), []);
  const [stories, setStories] = useState<StoryWithUrl[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [active, setActive] = useState<StoryWithUrl | null>(null);
  const [comments, setComments] = useState<StoryComment[]>([]);
  const [reactions, setReactions] = useState<StoryReaction[]>([]);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [sending, setSending] = useState(false);
  const [reacting, setReacting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let alive = true;
    let expiryTimer: ReturnType<typeof setTimeout> | undefined;
    let pollTimer: ReturnType<typeof setInterval> | undefined;
    async function load() {
      if (expiryTimer) clearTimeout(expiryTimer);
      expiryTimer = undefined;
      const { data, error } = await supabase.rpc('rank_group_stories', { p_group: groupId });
      if (!alive) return;
      if (error) {
        console.error('Falha ao carregar stories do grupo:', error);
        setStories([]);
        setLoading(false);
        return;
      }

      const rows = (data ?? []) as StorySummary[];
      const withUrls = await Promise.all(rows.map(async (story) => {
        const untilExpiry = Math.floor((Date.parse(story.expires_at) - Date.now()) / 1000);
        if (!story.storage_path || untilExpiry <= 0) return null;
        const { data: signed, error: signedError } = await supabase.storage.from(STORY_BUCKET).createSignedUrl(
          story.storage_path,
          Math.max(1, Math.min(300, untilExpiry))
        );
        if (signedError || !signed?.signedUrl) return null;
        return { ...story, imageUrl: signed.signedUrl };
      }));
      if (!alive) return;
      const available = withUrls.filter((story): story is StoryWithUrl => story !== null);
      setStories(available);
      setActive((current) => current ? available.find((story) => story.id === current.id) ?? null : null);
      setLoading(false);

      const nextExpiry = Math.min(...available.map((story) => Date.parse(story.expires_at)));
      if (Number.isFinite(nextExpiry)) {
        expiryTimer = setTimeout(() => { void load(); }, Math.max(1000, nextExpiry - Date.now() + 1000));
      }
    }
    pollTimer = setInterval(() => { void load(); }, 60_000);
    void load();
    return () => {
      alive = false;
      if (expiryTimer) clearTimeout(expiryTimer);
      if (pollTimer) clearInterval(pollTimer);
    };
  }, [groupId, refreshKey, supabase]);

  async function loadDetails(storyId: string) {
    setDetailsLoading(true);
    const [commentResult, reactionResult] = await Promise.all([
      supabase.rpc('rank_group_story_comments', { p_story: storyId }),
      supabase.rpc('rank_group_story_reactions', { p_story: storyId }),
    ]);
    if (commentResult.error) toast.error('Não foi possível carregar os comentários.');
    else setComments((commentResult.data ?? []) as StoryComment[]);
    if (reactionResult.error) toast.error('Não foi possível carregar as reações.');
    else setReactions((reactionResult.data ?? []) as StoryReaction[]);
    setDetailsLoading(false);
  }

  async function openStory(story: StoryWithUrl) {
    setActive(story);
    setConfirming(false);
    setComments([]);
    setReactions([]);
    void supabase.rpc('rank_group_story_view', { p_story: story.id }).then(({ error }) => {
      if (error) console.error('Falha ao marcar story como visto:', error);
    });
    setStories((current) => current.map((item) => item.id === story.id ? { ...item, is_seen: true } : item));
    await loadDetails(story.id);
  }

  async function react(emoji: string) {
    if (!active || reacting) return;
    const next = active.my_reaction === emoji ? null : emoji;
    setReacting(true);
    const { error } = await supabase.rpc('rank_group_story_react', { p_story: active.id, p_emoji: next });
    setReacting(false);
    if (error) {
      toast.error('Não foi possível salvar sua reação.');
      return;
    }
    setActive((current) => current ? { ...current, my_reaction: next } : null);
    setRefreshKey((key) => key + 1);
    await loadDetails(active.id);
  }

  async function removeStory() {
    if (!active || deleting) return;
    setDeleting(true);
    const { data: path, error } = await supabase.rpc('rank_group_story_delete', { p_story: active.id });
    // Se o arquivo não sair agora, a limpeza diária apaga.
    if (!error && path) await supabase.storage.from(STORY_BUCKET).remove([path]).catch(() => {});
    setDeleting(false);
    if (error) {
      toast.error('Não foi possível apagar o story. Tente de novo.');
      return;
    }
    toast.success('Story apagado.');
    setStories((current) => current.filter((story) => story.id !== active.id));
    setActive(null);
  }

  async function sendComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!active || !commentText.trim() || sending) return;
    setSending(true);
    const { error } = await supabase.rpc('rank_group_story_comment', {
      p_story: active.id,
      p_body: commentText.trim(),
    });
    setSending(false);
    if (error) {
      toast.error('Não foi possível enviar o comentário.');
      return;
    }
    setCommentText('');
    setRefreshKey((key) => key + 1);
    await loadDetails(active.id);
  }

  return (
    <>
      <section aria-label="Stories do grupo" className="space-y-2">
        <h2 className="text-sm font-bold">Stories do grupo</h2>
        {loading ? (
          <div className="h-24 animate-pulse rounded-2xl bg-muted" aria-label="Carregando stories" />
        ) : stories.length ? (
          <div className="flex gap-3 overflow-x-auto pb-1">
            {stories.map((story) => {
              const previews = (story.reaction_emojis ?? []).slice(0, 2);
              const unread = !story.is_mine && !story.is_seen;
              return (
                <button
                  key={story.id}
                  type="button"
                  onClick={() => void openStory(story)}
                  aria-label={'Ver story de ' + story.display_name}
                  className="flex w-[4.75rem] shrink-0 flex-col items-center gap-1 text-center"
                >
                  <span className={'flex h-16 w-16 items-center justify-center overflow-hidden rounded-full p-[3px] ring-2 ' + (unread ? 'ring-accent' : 'ring-muted-foreground/40')}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={story.imageUrl} alt="" className="h-full w-full rounded-full object-cover" />
                  </span>
                  <span className="w-full truncate text-xs font-semibold">{story.display_name}</span>
                  {story.reaction_count > 0 && (
                    <span className="flex min-h-5 items-center gap-0.5 rounded-full bg-muted px-1.5 text-xs" aria-label={story.reaction_count + ' reações'}>
                      {previews.map((emoji, index) => <span key={emoji + index}>{emoji}</span>)}
                      {story.reaction_count > previews.length && <span className="font-bold">+</span>}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <p className="rounded-2xl bg-muted/60 px-4 py-3 text-sm text-muted-foreground">
            Ainda não há stories. Compartilhe a foto do seu próximo treino com o grupo.
          </p>
        )}
      </section>

      <Dialog open={!!active} onOpenChange={(open) => { if (!open) setActive(null); }}>
        <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
          {active && (
            <>
              <DialogHeader>
                <DialogTitle>{active.display_name}</DialogTitle>
                <DialogDescription>
                  Story do grupo · expira {new Date(active.expires_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                </DialogDescription>
              </DialogHeader>

              <div className="overflow-hidden rounded-2xl bg-black">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={active.imageUrl} alt={'Story de treino publicado por ' + active.display_name} className="mx-auto max-h-[38dvh] w-auto max-w-full object-contain" />
              </div>

              {active.is_mine && (
                confirming ? (
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-muted p-3">
                    <p className="text-sm font-bold">Apagar de todos os grupos?</p>
                    <div className="flex gap-2">
                      <Button type="button" size="sm" variant="ghost" onClick={() => setConfirming(false)} disabled={deleting}>Manter</Button>
                      <Button type="button" size="sm" variant="destructive" onClick={removeStory} disabled={deleting}>Apagar</Button>
                    </div>
                  </div>
                ) : (
                  <Button type="button" variant="outline" size="sm" onClick={() => setConfirming(true)}>
                    <Trash2 className="h-4 w-4" /> Apagar meu story
                  </Button>
                )
              )}

              <div className="space-y-2">
                <p className="text-sm font-bold">Reagir</p>
                <div className="flex flex-wrap gap-2">
                  {EMOTIONS.map((emoji) => {
                    const summary = reactions.find((reaction) => reaction.emoji === emoji);
                    return (
                      <button
                        key={emoji}
                        type="button"
                        aria-pressed={active.my_reaction === emoji}
                        onClick={() => void react(emoji)}
                        disabled={reacting}
                        className={'rounded-full border px-3 py-2 text-sm ' + (active.my_reaction === emoji ? 'border-accent bg-accent/15' : 'border-border')}
                      >
                        {emoji}{summary?.amount ? ' ' + summary.amount : ''}
                      </button>
                    );
                  })}
                </div>
                {active.my_reaction && (
                  <button type="button" onClick={() => void react(active.my_reaction!)} className="text-xs text-muted-foreground underline">
                    Remover minha reação
                  </button>
                )}
              </div>

              <section className="space-y-2" aria-label="Comentários do story">
                <h3 className="flex items-center gap-2 text-sm font-bold"><MessageCircle className="h-4 w-4" /> Comentários</h3>
                {detailsLoading ? (
                  <div className="flex justify-center py-3"><Loader2 className="h-5 w-5 animate-spin" /></div>
                ) : comments.length ? (
                  <div className="max-h-44 space-y-3 overflow-y-auto rounded-xl bg-muted/60 p-3">
                    {comments.map((comment) => (
                      <article key={comment.id} className="text-sm">
                        <p className="font-bold">{comment.display_name}</p>
                        <p className="whitespace-pre-wrap break-words">{comment.body}</p>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">Seja a primeira pessoa a comentar.</p>
                )}

                <form onSubmit={sendComment} className="flex items-end gap-2">
                  <textarea
                    value={commentText}
                    onChange={(event) => setCommentText(event.target.value)}
                    maxLength={500}
                    rows={2}
                    placeholder="Escreva um comentário"
                    aria-label="Escreva um comentário"
                    className="min-h-11 flex-1 resize-none rounded-xl border bg-background px-3 py-2 text-sm"
                  />
                  <Button type="submit" size="icon" variant="accent" aria-label="Enviar comentário" disabled={!commentText.trim() || sending}>
                    {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  </Button>
                </form>
              </section>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
