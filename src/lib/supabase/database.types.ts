// Tipos gerados manualmente a partir de supabase/schema.sql.
// Para manter 100% sincronizado no futuro, rode:
//   npx supabase gen types typescript --project-id SEU_PROJECT_ID > src/lib/supabase/database.types.ts
//
// Nota: cada tabela precisa do campo `Relationships` (mesmo vazio) e o schema
// precisa de `Views`/`Functions`/`Enums`/`CompositeTypes` para bater com o tipo
// genérico `GenericSchema` que o @supabase/supabase-js espera. Sem isso, o
// TypeScript não consegue casar `Database` com o client e todos os métodos
// (`insert`, `update`, `select`...) silenciosamente caem para `never`.

import type { FeeCharge, FeeMine, FeeRow } from '@/lib/fees';
import type { GroupKind, GroupMember, GroupSummary } from '@/lib/groups';
import type { Lesson } from '@/lib/lessons';
import type { PixKeyType } from '@/lib/pix';
import type { UsageReport } from '@/lib/usage';

export type UserRole = 'personal' | 'aluno';
export type PlanType = 'free' | 'pro' | 'premium';
export type InviteStatus = 'pending' | 'accepted' | 'expired';
export type AnamneseStatus = 'pending' | 'completed';
// Periodização (ver migration 008)
export type TrainingGoal = 'emagrecimento' | 'hipertrofia' | 'forca' | 'condicionamento';
export type ExperienceLevel = 'iniciante' | 'intermediario' | 'avancado';
export type CycleStatus = 'draft' | 'active' | 'completed' | 'paused';
export type MesocycleFocus = 'adaptacao' | 'hipertrofia' | 'forca' | 'deload';
// Rank regional (ver migration 016)
export type MedalKind = 'geral' | 'regiao' | 'aerobico' | 'musculacao' | 'constancia' | 'regiao_campea' | 'indicacao';
export type CheerKind = 'fogo' | 'forca' | 'palmas' | 'foguete';
export type FriendStatus = 'eu' | 'nenhum' | 'enviado' | 'recebido' | 'amigos';
export type MicrocycleStatus = 'upcoming' | 'current' | 'done' | 'skipped';

export type ContactGoal = 'emagrecer' | 'massa' | 'saude' | 'desempenho' | 'comecar';
export type ContactStatus = 'novo' | 'chamado' | 'aceito' | 'recusado';

export type Database = {
  public: {
    Tables: {
      // Agenda de aulas (ver migration 035); escrita só pelas funções lesson_*.
      lessons: { Row: Lesson; Insert: never; Update: never; Relationships: [] };
      profiles: {
        Row: {
          id: string;
          role: UserRole;
          full_name: string | null;
          email: string;
          avatar_url: string | null;
          photo_name: string | null;
          personal_id: string | null;
          stripe_customer_id: string | null;
          stripe_subscription_id: string | null;
          plan: PlanType;
          plan_price: number;
          phone: string | null;
          bio: string | null;
          brand_color: string | null;
          brand_logo_url: string | null;
          public_slug: string | null;
          is_public_page_enabled: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['profiles']['Row']> & { id: string; email: string };
        Update: Partial<Database['public']['Tables']['profiles']['Row']>;
        Relationships: [];
      };
      invites: {
        Row: {
          id: string;
          personal_id: string;
          token: string;
          email: string | null;
          status: InviteStatus;
          expires_at: string;
          reusable: boolean;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['invites']['Row']> & { personal_id: string; token: string };
        Update: Partial<Database['public']['Tables']['invites']['Row']>;
        Relationships: [];
      };
      students: {
        Row: {
          id: string;
          personal_id: string;
          profile_id: string;
          status: string;
          notes: string | null;
          created_at: string;
          linked_at: string;
        };
        Insert: Partial<Database['public']['Tables']['students']['Row']> & { personal_id: string; profile_id: string };
        Update: Partial<Database['public']['Tables']['students']['Row']>;
        Relationships: [];
      };
      anamnese_templates: {
        Row: {
          id: string;
          personal_id: string | null;
          name: string;
          questions: unknown;
          is_default: boolean;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['anamnese_templates']['Row']> & { name: string };
        Update: Partial<Database['public']['Tables']['anamnese_templates']['Row']>;
        Relationships: [];
      };
      anamneses: {
        Row: {
          id: string;
          student_id: string;
          template_id: string | null;
          questions: unknown;
          answers: unknown;
          status: AnamneseStatus;
          sent_at: string;
          completed_at: string | null;
        };
        Insert: Partial<Database['public']['Tables']['anamneses']['Row']> & { student_id: string };
        Update: Partial<Database['public']['Tables']['anamneses']['Row']>;
        Relationships: [];
      };
      assessments: {
        Row: {
          id: string;
          student_id: string;
          type: string;
          data: unknown;
          images: string[];
          requested: boolean;
          created_by: string | null;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['assessments']['Row']> & { student_id: string; type: string };
        Update: Partial<Database['public']['Tables']['assessments']['Row']>;
        Relationships: [];
      };
      exercises: {
        Row: {
          id: string;
          name: string;
          video_url: string | null;
          category: string | null;
          muscle_group: string | null;
          equipment: string | null;
          instructions: string | null;
          is_public: boolean;
          created_by: string | null;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['exercises']['Row']> & { name: string };
        Update: Partial<Database['public']['Tables']['exercises']['Row']>;
        Relationships: [];
      };
      workouts: {
        Row: {
          id: string;
          personal_id: string;
          student_id: string;
          name: string;
          start_date: string | null;
          end_date: string | null;
          days: unknown;
          is_extra: boolean;
          is_active: boolean;
          microcycle_id: string | null;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['workouts']['Row']> & { personal_id: string; student_id: string; name: string };
        Update: Partial<Database['public']['Tables']['workouts']['Row']>;
        Relationships: [];
      };
      workout_logs: {
        Row: {
          id: string;
          workout_id: string;
          student_id: string;
          day_key: string | null;
          completed_at: string;
          pse: number | null;
          comment: string | null;
          duration_seconds: number | null;
          loads: unknown;
        };
        Insert: Partial<Database['public']['Tables']['workout_logs']['Row']> & { workout_id: string; student_id: string };
        Update: Partial<Database['public']['Tables']['workout_logs']['Row']>;
        Relationships: [];
      };
      messages: {
        Row: {
          id: string;
          sender_id: string;
          receiver_id: string;
          text: string;
          read_at: string | null;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['messages']['Row']> & { sender_id: string; receiver_id: string; text: string };
        Update: Partial<Database['public']['Tables']['messages']['Row']>;
        Relationships: [];
      };
      training_plans: {
        Row: {
          id: string;
          personal_id: string;
          student_id: string;
          name: string;
          goal: TrainingGoal;
          experience: ExperienceLevel;
          weekly_frequency: number;
          session_minutes: number | null;
          restrictions: string | null;
          start_date: string;
          end_date: string | null;
          status: CycleStatus;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['training_plans']['Row']> & {
          personal_id: string;
          student_id: string;
          goal: TrainingGoal;
          experience: ExperienceLevel;
          start_date: string;
        };
        Update: Partial<Database['public']['Tables']['training_plans']['Row']>;
        Relationships: [];
      };
      mesocycles: {
        Row: {
          id: string;
          plan_id: string;
          ord: number;
          focus: MesocycleFocus;
          planned_weeks: number;
          start_date: string;
          end_date: string;
          status: CycleStatus;
          target_volume: number;
          target_intensity: number;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['mesocycles']['Row']> & {
          plan_id: string;
          ord: number;
          focus: MesocycleFocus;
          start_date: string;
          end_date: string;
        };
        Update: Partial<Database['public']['Tables']['mesocycles']['Row']>;
        Relationships: [];
      };
      microcycles: {
        Row: {
          id: string;
          mesocycle_id: string;
          week_number: number;
          start_date: string;
          end_date: string;
          status: MicrocycleStatus;
          volume_multiplier: number;
          intensity_multiplier: number;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['microcycles']['Row']> & {
          mesocycle_id: string;
          week_number: number;
          start_date: string;
          end_date: string;
        };
        Update: Partial<Database['public']['Tables']['microcycles']['Row']>;
        Relationships: [];
      };
      challenges: {
        Row: {
          id: string;
          personal_id: string;
          name: string;
          description: string | null;
          start_date: string;
          end_date: string;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['challenges']['Row']> & {
          personal_id: string;
          name: string;
          start_date: string;
          end_date: string;
        };
        Update: Partial<Database['public']['Tables']['challenges']['Row']>;
        Relationships: [];
      };
      challenge_participants: {
        Row: {
          id: string;
          challenge_id: string;
          student_id: string;
          joined_at: string;
        };
        Insert: Partial<Database['public']['Tables']['challenge_participants']['Row']> & {
          challenge_id: string;
          student_id: string;
        };
        Update: Partial<Database['public']['Tables']['challenge_participants']['Row']>;
        Relationships: [];
      };
      workout_templates: {
        Row: {
          id: string;
          personal_id: string;
          name: string;
          days: unknown;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['workout_templates']['Row']> & {
          personal_id: string;
          name: string;
        };
        Update: Partial<Database['public']['Tables']['workout_templates']['Row']>;
        Relationships: [];
      };
      push_prefs: {
        Row: { profile_id: string; reminders: boolean; last_sent_on: string | null };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      // Mensalidades (ver migration 038): só o servidor lê direto; o resto passa pelas RPCs fee_*
      fee_charges: {
        Row: FeeCharge & { student_id: string | null; personal_id: string };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      push_subscriptions: {
        Row: {
          id: string;
          user_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['push_subscriptions']['Row']> & {
          user_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
        };
        Update: Partial<Database['public']['Tables']['push_subscriptions']['Row']>;
        Relationships: [];
      };
      // Treino com IA (ver migration 043): só o servidor grava
      ai_access: {
        Row: { profile_id: string; until: string; created_at: string };
        Insert: { profile_id: string; until: string };
        Update: { until?: string };
        Relationships: [];
      };
      ai_requests: {
        Row: {
          id: string;
          profile_id: string;
          kind: 'criar' | 'revisar';
          status: 'pendente' | 'pronto' | 'usado' | 'falhou';
          workout_id: string | null;
          input: unknown;
          result: unknown;
          model: string | null;
          input_tokens: number | null;
          output_tokens: number | null;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['ai_requests']['Row']> & { profile_id: string; kind: 'criar' | 'revisar' };
        Update: Partial<Database['public']['Tables']['ai_requests']['Row']>;
        Relationships: [];
      };
      user_consents: {
        Row: {
          id: string;
          user_id: string;
          kind: 'termos' | 'dados_saude';
          version: string;
          accepted_at: string;
          revoked_at: string | null;
        };
        Insert: Partial<Database['public']['Tables']['user_consents']['Row']> & {
          user_id: string;
          kind: 'termos' | 'dados_saude';
          version: string;
        };
        Update: Partial<Database['public']['Tables']['user_consents']['Row']>;
        Relationships: [];
      };
      // Rank regional (ver migration 016): só leitura; a escrita passa pelas RPCs rank_*
      rank_regions: {
        Row: {
          id: number;
          name: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      photo_reviews: {
        Row: { photo_name: string; kept_at: string };
        Insert: { photo_name: string };
        Update: never;
        Relationships: [];
      };
      rank_participants: {
        Row: {
          profile_id: string;
          region_id: number;
          display_name: string;
          consent_at: string;
          health_consent_at: string | null;
          friend_alerts: boolean;
          alert_pushed_at: string | null;
          show_photo: boolean;
          cheer_alerts: boolean;
          cheer_pushed_at: string | null;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      rank_activities: {
        Row: {
          id: string;
          profile_id: string;
          region_id: number;
          kind: 'musculacao' | 'aerobico';
          started_at: string;
          ended_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      rank_manual_activities: {
        Row: {
          id: string;
          profile_id: string;
          region_id: number;
          kind: 'musculacao' | 'aerobico';
          day: string;
          minutes: number;
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      rank_personals: {
        Row: {
          profile_id: string;
          display_name: string;
          consent_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      personal_listings: {
        Row: {
          profile_id: string;
          display_name: string;
          cref: string;
          about: string | null;
          region_ids: number[];
          main_region: number | null;
          online: boolean;
          consent_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      rank_medals: {
        Row: {
          id: string;
          profile_id: string;
          season: string;
          kind: MedalKind;
          place: number;
          region_id: number;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
    };
    Views: {
      public_personal_profiles: {
        Row: {
          id: string;
          full_name: string | null;
          avatar_url: string | null;
          bio: string | null;
          phone: string | null;
          brand_color: string | null;
          brand_logo_url: string | null;
          public_slug: string | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      create_training_plan: {
        Args: {
          p_student_id: string;
          p_name: string;
          p_goal: TrainingGoal;
          p_experience: ExperienceLevel;
          p_weekly_frequency: number;
          p_session_minutes: number | null;
          p_restrictions: string | null;
          p_start_date: string;
          p_end_date: string | null;
          p_mesocycles: unknown;
        };
        Returns: string;
      };
      create_challenge: {
        Args: {
          p_name: string;
          p_description: string | null;
          p_start: string;
          p_end: string;
        };
        Returns: string;
      };
      challenge_leaderboard: {
        Args: { p_challenge_id: string };
        Returns: {
          student_id: string;
          full_name: string | null;
          avatar_url: string | null;
          score: number;
          place: number;
        }[];
      };
      rank_join: { Args: { p_region_id: number; p_display_name: string }; Returns: undefined };
      rank_leave: { Args: Record<string, never>; Returns: undefined };
      rank_health_consent: { Args: { p_accept: boolean }; Returns: undefined };
      rank_sync: { Args: { p_items: unknown }; Returns: number };
      rank_region_board: {
        Args: { p_season: string };
        Returns: {
          region_id: number;
          name: string;
          participants: number | null;
          score: number | null;
          place: number | null;
        }[];
      };
      rank_leaderboard: {
        Args: { p_season: string; p_region_id?: number; p_prize_only?: boolean };
        Returns: {
          display_name: string;
          points: number;
          active_days: number;
          minutes: number;
          place: number;
          is_me: boolean;
          in_prize: boolean;
        }[];
      };
      // Lista completa, amigos e regiões aquecendo (ver migrations 019 e 022)
      rank_board_rows: {
        Args: { p_season: string; p_region_id?: number; p_prize_only?: boolean; p_offset?: number; p_limit?: number };
        Returns: {
          n: number;
          total: number;
          display_name: string;
          points: number;
          active_days: number;
          minutes: number;
          place: number;
          is_me: boolean;
          in_prize: boolean;
          manual: boolean;
          profile_code: string;
          photo: string | null;
        }[];
      };
      // Perfil que abre ao tocar em alguém (ver migration 030)
      rank_profile: {
        Args: { p_code: string };
        Returns: {
          display_name: string;
          region: string;
          member_since: string;
          active_days: number;
          is_me: boolean;
          medals: { season: string; kind: MedalKind; place: number }[];
          photo: string | null;
        }[];
      };
      // Denúncia de foto (ver migration 036)
      rank_report_photo: { Args: { p_code: string }; Returns: undefined };
      photo_hidden_mine: { Args: Record<string, never>; Returns: boolean };
      photo_reports_pending: {
        Args: Record<string, never>;
        Returns: { photo: string; display_name: string; reports: number; hidden: boolean }[];
      };
      rank_set_photo: { Args: { p_on: boolean }; Returns: undefined };
      rank_warm_regions: { Args: Record<string, never>; Returns: { region_id: number }[] };
      rank_friend_code: { Args: { p_renew?: boolean }; Returns: string | null };
      rank_friend_preview: { Args: { p_code: string }; Returns: { display_name: string; status: FriendStatus }[] };
      rank_friend_search: {
        Args: { p_query: string };
        Returns: { profile_code: string; display_name: string; photo: string | null; status: FriendStatus }[];
      };
      rank_friend_add: { Args: { p_profile_code: string }; Returns: FriendStatus };
      rank_friend_request: { Args: { p_code: string }; Returns: FriendStatus };
      rank_friend_accept: { Args: { p_id: string }; Returns: undefined };
      rank_friend_remove: { Args: { p_id: string }; Returns: undefined };
      referral_claim: { Args: { p_code: string }; Returns: boolean };
      referral_mine: { Args: Record<string, never>; Returns: { waiting: number; trained: number }[] };
      referral_settle: { Args: { p_inviter?: string }; Returns: { inviter_id: string; friends: number; new_medal: boolean }[] };
      rank_friends: { Args: Record<string, never>; Returns: { id: string; display_name: string; status: FriendStatus }[] };
      rank_friends_rows: {
        Args: { p_season: string };
        Returns: {
          n: number;
          total: number;
          display_name: string;
          points: number;
          active_days: number;
          minutes: number;
          place: number;
          is_me: boolean;
          in_prize: boolean;
          manual: boolean;
          profile_code: string;
          photo: string | null;
        }[];
      };
      // Duelo semanal e aviso de amigo (ver migration 020)
      rank_duel_board: {
        Args: { p_last?: boolean };
        Returns: {
          duel: number;
          side_1: number[];
          side_2: number[];
          score_1: number | null;
          score_2: number | null;
          winner: 0 | 1 | 2 | null;
          closed: boolean;
          my_side: 1 | 2 | null;
        }[];
      };
      rank_duel_me: { Args: Record<string, never>; Returns: { points: number; wins: number; duels: number }[] };
      rank_alerts: { Args: Record<string, never>; Returns: { display_name: string; gap: number }[] };
      rank_alerts_seen: { Args: Record<string, never>; Returns: undefined };
      rank_set_friend_alerts: { Args: { p_on: boolean }; Returns: undefined };
      rank_claim_alert_pushes: { Args: { p_actor: string }; Returns: { recipient_id: string; actor_name: string }[] };
      // Torcida entre amigos (ver migration 046)
      rank_friends_recent: {
        Args: Record<string, never>;
        Returns: {
          id: string;
          display_name: string;
          photo: string | null;
          profile_code: string;
          day: string;
          minutes: number;
          my_kind: CheerKind | null;
        }[];
      };
      rank_cheer: { Args: { p_friendship: string; p_day: string; p_kind: CheerKind | null }; Returns: string | null };
      rank_cheers_mine: {
        Args: Record<string, never>;
        Returns: { id: string; display_name: string; photo: string | null; day: string; kind: CheerKind; seen: boolean }[];
      };
      rank_cheers_seen: { Args: { p_ids: string[] }; Returns: undefined };
      rank_set_cheer_alerts: { Args: { p_on: boolean }; Returns: undefined };
      rank_claim_cheer_push: {
        Args: { p_actor: string; p_cheer: string };
        Returns: { recipient_id: string; actor_name: string; day: string }[];
      };
      // Lembretes no celular (ver migration 026)
      push_set_reminders: { Args: { p_on: boolean }; Returns: undefined };
      push_reminder_targets: { Args: Record<string, never>; Returns: { profile_id: string; days: string[] }[] };
      push_claim_day: { Args: { p_ids: string[] }; Returns: { profile_id: string }[] };
      // Desvincular, trocar de personal e avisos na hora (ver migration 028)
      end_personal_link: { Args: { p_student_id: string }; Returns: undefined };
      switch_personal: { Args: { p_token: string }; Returns: undefined };
      link_notices_mine: { Args: Record<string, never>; Returns: { other_name: string | null }[] };
      link_notices_seen: { Args: Record<string, never>; Returns: undefined };
      release_students: { Args: { p_personal: string }; Returns: number };
      lesson_create: { Args: { p_student_id: string; p_days: string[]; p_time: string; p_minutes: number; p_place?: string | null }; Returns: string };
      lesson_move: {
        Args: { p_id: string; p_day: string; p_time: string; p_minutes: number; p_place?: string | null; p_following?: boolean };
        Returns: undefined;
      };
      lesson_accept: { Args: { p_id: string; p_proposed: string }; Returns: undefined };
      lesson_cancel: { Args: { p_id: string; p_following?: boolean }; Returns: undefined };
      lesson_confirm: { Args: { p_ids: string[]; p_seen: string }; Returns: number };
      lesson_ask_change: {
        Args: { p_id: string; p_seen: string; p_day?: string | null; p_time?: string | null; p_note?: string | null };
        Returns: undefined;
      };
      // Alunos novos pelo app (ver migration 034)
      personal_listing_save: {
        Args: { p_display_name: string; p_cref: string; p_about: string; p_region_ids: number[]; p_online: boolean };
        Returns: undefined;
      };
      personal_listing_leave: { Args: Record<string, never>; Returns: undefined };
      personal_directory: {
        Args: { p_region_id?: number };
        Returns: {
          id: string;
          display_name: string;
          cref: string;
          about: string | null;
          region_ids: number[];
          online: boolean;
          avatar_url: string | null;
        }[];
      };
      personal_search: {
        Args: { p_query: string; p_region_id?: number };
        Returns: {
          id: string;
          display_name: string;
          cref: string;
          about: string | null;
          region_ids: number[];
          online: boolean;
          avatar_url: string | null;
        }[];
      };
      personal_search_rated: {
        Args: { p_query?: string; p_region_id?: number };
        Returns: {
          id: string;
          display_name: string;
          cref: string;
          about: string | null;
          region_ids: number[];
          online: boolean;
          rating: number | null;
          reviews: number;
          avatar_url: string | null;
        }[];
      };
      contact_thread: {
        Args: { p_id: string };
        Returns: { id: string; body: string; mine: boolean; created_at: string }[];
      };
      contact_message_send: { Args: { p_id: string; p_body: string }; Returns: undefined };
      contact_request_send: {
        Args: {
          p_personal_id: string;
          p_name: string;
          p_phone: string | null;
          p_region_id: number | null;
          p_goal: ContactGoal | null;
          p_message: string;
        };
        Returns: string;
      };
      contact_request_cancel: { Args: { p_id: string }; Returns: undefined };
      contact_requests_mine: {
        Args: Record<string, never>;
        Returns: {
          id: string;
          personal_id: string;
          personal_name: string;
          status: ContactStatus;
          created_at: string;
          invite_token: string | null;
        }[];
      };
      contact_requests_inbox: {
        Args: Record<string, never>;
        Returns: {
          id: string;
          student_name: string;
          phone: string | null;
          region_id: number | null;
          goal: ContactGoal | null;
          message: string | null;
          status: ContactStatus;
          created_at: string;
        }[];
      };
      contact_request_answer: { Args: { p_id: string; p_status: string }; Returns: string };
      menu_notify: { Args: { p_user: string; p_key: string; p_path: string }; Returns: undefined };
      menu_counts: { Args: { p_path?: string }; Returns: { destination: string; amount: number }[] };
      contact_messages_seen: { Args: { p_id: string; p_ids: string[] }; Returns: undefined };
      push_claim_once: { Args: { p_key: string }; Returns: boolean };
      // Mensalidades com Pix (ver migration 038)
      fee_settings_mine: {
        Args: Record<string, never>;
        Returns: {
          pix_type: PixKeyType | null;
          pix_key: string | null;
          pix_name: string | null;
          pix_city: string | null;
          auto_remind: boolean;
        }[];
      };
      fee_save_pix: { Args: { p_type: PixKeyType; p_key: string; p_name: string; p_city: string }; Returns: undefined };
      fee_set_reminders: { Args: { p_on: boolean }; Returns: undefined };
      fee_set: { Args: { p_student: string; p_amount_cents: number; p_due_day: number }; Returns: undefined };
      fee_stop: { Args: { p_student: string }; Returns: undefined };
      fee_students: {
        Args: Record<string, never>;
        Returns: { student_id: string; name: string | null; amount_cents: number | null; due_day: number | null }[];
      };
      fee_list: { Args: { p_month: string }; Returns: FeeRow[] };
      fee_mark: { Args: { p_charge: string; p_action: 'pago' | 'dispensar' | 'desfazer' }; Returns: undefined };
      fee_overview: { Args: Record<string, never>; Returns: { late: number; informed: number }[] };
      fee_mine: { Args: Record<string, never>; Returns: FeeMine | null };
      fee_inform: { Args: { p_charge: string }; Returns: undefined };
      fee_reminders: {
        Args: Record<string, never>;
        Returns: { charge_id: string; profile_id: string; personal_name: string | null; days: number }[];
      };
      // Registro manual durante os testes (ver migration 022)
      rank_manual_open: { Args: Record<string, never>; Returns: boolean };
      rank_manual_add: { Args: { p_kind: 'musculacao' | 'aerobico'; p_day: string; p_minutes: number }; Returns: undefined };
      rank_manual_remove: { Args: { p_id: string }; Returns: undefined };
      // Rank dos personais (ver migration 024)
      rank_personal_join: { Args: { p_display_name: string }; Returns: undefined };
      rank_personal_leave: { Args: Record<string, never>; Returns: undefined };
      rank_set_personal_share: { Args: { p_on: boolean }; Returns: undefined };
      rank_personal_board: {
        Args: { p_season: string };
        Returns: {
          place: number;
          total: number;
          display_name: string;
          slug: string | null;
          score: number;
          students: number;
          is_mine: boolean;
          manual: boolean;
        }[];
      };
      rank_personal_profiles: {
        Args: { p_season: string };
        Returns: {
          place: number;
          total: number;
          display_name: string;
          slug: string | null;
          score: number;
          students: number;
          is_mine: boolean;
          manual: boolean;
          rating: number | null;
          reviews: number;
          student_total: number;
          main_region: number | null;
          regions: number[];
          online: boolean;
          linked: boolean;
          can_rate: boolean;
          my_stars: number | null;
          contact_id: string | null;
          request_id: string | null;
          declined: boolean;
        }[];
      };
      personal_rate: { Args: { p_personal: string; p_stars: number }; Returns: undefined };
      personal_listing_regions: {
        Args: { p_display_name: string; p_cref: string; p_about: string; p_region_ids: number[]; p_online: boolean; p_main: number | null };
        Returns: undefined;
      };
      rank_personal_progress: { Args: { p_season: string }; Returns: { students: number; joined: number; counting: number }[] };
      rank_personal_mine: { Args: { p_season: string }; Returns: { display_name: string | null; my_days: number; counts: boolean }[] };
      // Grupos com meta da semana (ver migration 023)
      rank_group_create: { Args: { p_name: string; p_kind: GroupKind; p_goal: number }; Returns: string };
      rank_group_update: { Args: { p_group: string; p_name: string; p_kind: GroupKind; p_goal: number }; Returns: undefined };
      rank_group_delete: { Args: { p_group: string }; Returns: undefined };
      rank_group_code: { Args: { p_group: string; p_renew?: boolean }; Returns: string | null };
      rank_group_promote: { Args: { p_group: string; p_member: string }; Returns: undefined };
      rank_group_remove: { Args: { p_member: string }; Returns: undefined };
      rank_group_preview: {
        Args: { p_code: string };
        Returns: { id: string | null; name: string; kind: GroupKind; goal_days: number; owner_name: string }[];
      };
      rank_group_candidates: { Args: { p_group: string }; Returns: { friendship: string; display_name: string; photo: string | null; pending: boolean }[] };
      rank_group_invite_friend: { Args: { p_group: string; p_friendship: string }; Returns: undefined };
      rank_group_inbox: { Args: Record<string, never>; Returns: { id: string; name: string; sender: string; goal_days: number }[] };
      rank_group_respond: { Args: { p_invite: string; p_accept: boolean }; Returns: string | null };
      rank_group_join: { Args: { p_code: string }; Returns: string };
      rank_group_leave: { Args: { p_group: string }; Returns: undefined };
      rank_groups_mine: { Args: Record<string, never>; Returns: GroupSummary[] };
      rank_group_rows: {
        Args: { p_group: string; p_month?: boolean };
        Returns: {
          n: number;
          total: number;
          display_name: string;
          points: number;
          active_days: number;
          minutes: number;
          place: number;
          is_me: boolean;
          in_prize: boolean;
          manual: boolean;
          profile_code: string;
          photo: string | null;
        }[];
      };
      rank_group_members_list: { Args: { p_group: string }; Returns: GroupMember[] };
      rank_group_last_week: {
        Args: { p_group: string };
        Returns: { team_days: number; team_goal: number; best_name: string | null; best_points: number | null }[];
      };
      rank_account_friends: {
        Args: { p_season: string };
        Returns: {
          friendship_id: string;
          profile_id: string;
          display_name: string;
          photo: string | null;
          place: number;
          points: number;
          group_id: string | null;
          group_name: string | null;
          group_place: number | null;
          group_points: number | null;
        }[];
      };
      // Stories efêmeros dos grupos do rank (ver migration 047)
      rank_group_story_create: {
        Args: { p_storage_path: string; p_group_ids: string[] };
        Returns: string;
      };
      rank_group_stories: {
        Args: { p_group: string };
        Returns: {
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
        }[];
      };
      rank_group_story_view: { Args: { p_story: string }; Returns: undefined };
      rank_group_story_comments: {
        Args: { p_story: string };
        Returns: { id: string; display_name: string; body: string; created_at: string; is_mine: boolean }[];
      };
      rank_group_story_comment: { Args: { p_story: string; p_body: string }; Returns: undefined };
      rank_group_story_reactions: {
        Args: { p_story: string };
        Returns: { emoji: string; amount: number; mine: boolean }[];
      };
      rank_group_story_react: { Args: { p_story: string; p_emoji: string | null }; Returns: undefined };
      // Apagar o próprio story e limpeza diária (ver migration 051)
      rank_group_story_delete: { Args: { p_story: string }; Returns: string };
      rank_group_story_cleanup: { Args: Record<string, never>; Returns: string[] };
      rank_close_season: { Args: { p_season: string }; Returns: number };
      // Treino com IA (ver migration 043): só service_role
      ai_start: { Args: { p_profile: string; p_kind: string; p_input: unknown; p_workout: string | null; p_daily_cap: number }; Returns: string };
      // Números de uso (ver migration 025)
      is_app_owner: { Args: Record<string, never>; Returns: boolean };
      usage_track: { Args: { p_profile_id: string | null; p_page: 'inicio' | 'cadastro' | null }; Returns: undefined };
      usage_report: { Args: { p_days: number | null }; Returns: UsageReport };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
