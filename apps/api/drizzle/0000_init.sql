CREATE TYPE "public"."role" AS ENUM('user', 'admin');--> statement-breakpoint
CREATE TYPE "public"."subscription_kind" AS ENUM('trial', 'paid');--> statement-breakpoint
CREATE TYPE "public"."theme" AS ENUM('light', 'dark', 'system');--> statement-breakpoint
CREATE TYPE "public"."user_status" AS ENUM('active', 'blocked');--> statement-breakpoint
CREATE TYPE "public"."archive_reason" AS ENUM('goal_reached', 'client_decided', 'lost_contact', 'referred', 'other');--> statement-breakpoint
CREATE TYPE "public"."payment_method" AS ENUM('cash', 'card');--> statement-breakpoint
CREATE TYPE "public"."scale_type" AS ENUM('wb', 'gad7', 'phq9');--> statement-breakpoint
CREATE TYPE "public"."session_mode" AS ENUM('online', 'offline');--> statement-breakpoint
CREATE TYPE "public"."session_status" AS ENUM('scheduled', 'cancelled', 'no_show');--> statement-breakpoint
CREATE TYPE "public"."diary_tag" AS ENUM('after_session', 'reflection', 'feelings', 'idea', 'for_supervision', 'learning');--> statement-breakpoint
CREATE TYPE "public"."household_category" AS ENUM('food', 'cafe', 'clothes', 'transport', 'home', 'health', 'fun', 'beauty', 'gifts', 'other');--> statement-breakpoint
CREATE TYPE "public"."supervision_type" AS ENUM('sup', 'ther', 'int', 'edu');--> statement-breakpoint
CREATE TYPE "public"."tax_base" AS ENUM('income', 'profit');--> statement-breakpoint
CREATE TYPE "public"."technique_status" AS ENUM('draft', 'published', 'archived');--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"actor_id" uuid,
	"impersonator_id" uuid,
	"action" varchar(100) NOT NULL,
	"target_type" varchar(60),
	"target_id" varchar(120),
	"owner_id" uuid,
	"meta" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"ip" "inet",
	"user_agent" varchar(500)
);
--> statement-breakpoint
CREATE TABLE "owner_state" (
	"owner_id" uuid PRIMARY KEY NOT NULL,
	"reconciled_at" timestamp with time zone,
	"last_activity_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "plans" (
	"key" varchar(40) PRIMARY KEY NOT NULL,
	"title" varchar(120) NOT NULL,
	"months" integer NOT NULL,
	"price_minor" integer NOT NULL,
	"currency" varchar(3) DEFAULT 'BYN' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "refresh_tokens" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"family_id" uuid NOT NULL,
	"token_hash" varchar(64) NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"replaced_by" uuid,
	"impersonator_id" uuid,
	"ip" varchar(64),
	"user_agent" varchar(500),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "subscription_history" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"kind" "subscription_kind" NOT NULL,
	"plan_key" varchar(40),
	"starts_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"changed_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "subscriptions" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"kind" "subscription_kind" NOT NULL,
	"plan_key" varchar(40),
	"starts_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"updated_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "system_meta" (
	"key" varchar(60) PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_settings" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"theme" "theme" DEFAULT 'system' NOT NULL,
	"timezone" varchar(64) DEFAULT 'Europe/Minsk' NOT NULL,
	"currency" varchar(3) DEFAULT 'BYN' NOT NULL,
	"home_mode" boolean DEFAULT false NOT NULL,
	"default_price_minor" integer DEFAULT 8000 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY NOT NULL,
	"email" varchar(254) NOT NULL,
	"password_hash" text NOT NULL,
	"name" varchar(120) NOT NULL,
	"role" "role" DEFAULT 'user' NOT NULL,
	"status" "user_status" DEFAULT 'active' NOT NULL,
	"token_version" integer DEFAULT 0 NOT NULL,
	"last_login_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "client_goals" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" uuid NOT NULL,
	"client_id" uuid NOT NULL,
	"text_enc" "bytea" NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"legacy_ref" varchar(120),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "client_notes" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" uuid NOT NULL,
	"client_id" uuid NOT NULL,
	"date" date NOT NULL,
	"text_enc" "bytea" NOT NULL,
	"legacy_ref" varchar(120),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "client_packages" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" uuid NOT NULL,
	"client_id" uuid NOT NULL,
	"sessions_count" integer NOT NULL,
	"price_minor" integer NOT NULL,
	"purchased_on" date NOT NULL,
	"legacy_ref" varchar(120),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "client_packages_count_ck" CHECK ("client_packages"."sessions_count" > 0)
);
--> statement-breakpoint
CREATE TABLE "clients" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" uuid NOT NULL,
	"name_enc" "bytea" NOT NULL,
	"contact_enc" "bytea",
	"mode" "session_mode" DEFAULT 'online' NOT NULL,
	"request_enc" "bytea",
	"prior_history" jsonb,
	"archived_on" date,
	"archive_reason" "archive_reason",
	"archive_summary_enc" "bytea",
	"legacy_ref" varchar(120),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "recurring_series" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" uuid NOT NULL,
	"client_id" uuid NOT NULL,
	"anchor_date" date NOT NULL,
	"start_time" time(0) NOT NULL,
	"duration_min" integer,
	"price_minor" integer NOT NULL,
	"payment_method" "payment_method" DEFAULT 'cash' NOT NULL,
	"service_id" uuid,
	"service_name" varchar(120),
	"mode" "session_mode",
	"materialized_until" date NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"ended_on" date,
	"legacy_ref" varchar(120),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "scale_results" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" uuid NOT NULL,
	"client_id" uuid NOT NULL,
	"type" "scale_type" NOT NULL,
	"date" date NOT NULL,
	"payload_enc" "bytea" NOT NULL,
	"legacy_ref" varchar(120),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "services" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" uuid NOT NULL,
	"name" varchar(120) NOT NULL,
	"price_minor" integer,
	"archived" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session_goal_marks" (
	"session_id" uuid NOT NULL,
	"goal_id" uuid NOT NULL,
	"owner_id" uuid NOT NULL,
	"mark" smallint NOT NULL,
	CONSTRAINT "session_goal_marks_session_id_goal_id_pk" PRIMARY KEY("session_id","goal_id"),
	CONSTRAINT "session_goal_marks_ck" CHECK ("session_goal_marks"."mark" between -1 and 1)
);
--> statement-breakpoint
CREATE TABLE "session_techniques" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" uuid NOT NULL,
	"session_id" uuid NOT NULL,
	"technique_slug" varchar(120) NOT NULL,
	"title_snapshot" varchar(300) NOT NULL,
	"rating" smallint,
	"sort" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "session_techniques_rating_ck" CHECK ("session_techniques"."rating" is null or ("session_techniques"."rating" between 0 and 2))
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" uuid NOT NULL,
	"client_id" uuid NOT NULL,
	"series_id" uuid,
	"original_date" date NOT NULL,
	"date" date NOT NULL,
	"start_time" time(0) NOT NULL,
	"duration_min" integer,
	"price_minor" integer NOT NULL,
	"payment_method" "payment_method" DEFAULT 'cash' NOT NULL,
	"paid" boolean DEFAULT false NOT NULL,
	"service_id" uuid,
	"service_name" varchar(120),
	"mode" "session_mode",
	"status" "session_status" DEFAULT 'scheduled' NOT NULL,
	"package_id" uuid,
	"no_package" boolean DEFAULT false NOT NULL,
	"note_enc" "bytea",
	"load" smallint,
	"legacy_ref" varchar(120),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sessions_load_ck" CHECK ("sessions"."load" is null or ("sessions"."load" between 1 and 5))
);
--> statement-breakpoint
CREATE TABLE "vacations" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" uuid NOT NULL,
	"from_date" date NOT NULL,
	"to_date" date NOT NULL,
	"legacy_ref" varchar(120),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vacations_range_ck" CHECK ("vacations"."from_date" <= "vacations"."to_date")
);
--> statement-breakpoint
CREATE TABLE "work_settings" (
	"owner_id" uuid PRIMARY KEY NOT NULL,
	"work_days" smallint[] DEFAULT '{0,1,2,3,4,5,6}' NOT NULL,
	"default_duration_min" integer DEFAULT 50 NOT NULL,
	"slots" text[] DEFAULT '{10:00,11:30,14:00,15:30,17:00,18:30}' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "crisis_plans" (
	"owner_id" uuid PRIMARY KEY NOT NULL,
	"text_enc" "bytea" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "day_notes" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" uuid NOT NULL,
	"date" date NOT NULL,
	"text_enc" "bytea" NOT NULL,
	"legacy_ref" varchar(120),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "diary_entries" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" uuid NOT NULL,
	"date" date NOT NULL,
	"written_at" timestamp with time zone DEFAULT now() NOT NULL,
	"text_enc" "bytea" NOT NULL,
	"tag" "diary_tag",
	"mood" smallint,
	"legacy_ref" varchar(120),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "diary_mood_ck" CHECK ("diary_entries"."mood" is null or ("diary_entries"."mood" between 0 and 5))
);
--> statement-breakpoint
CREATE TABLE "expenses" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" uuid NOT NULL,
	"period" char(7) NOT NULL,
	"name" varchar(200) NOT NULL,
	"amount_minor" integer NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "expenses_period_ck" CHECK ("expenses"."period" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')
);
--> statement-breakpoint
CREATE TABLE "finance_settings" (
	"owner_id" uuid PRIMARY KEY NOT NULL,
	"tax_rate" numeric(5, 2) DEFAULT 5 NOT NULL,
	"tax_base" "tax_base" DEFAULT 'income' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "household_expenses" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" uuid NOT NULL,
	"date" date NOT NULL,
	"amount_minor" integer NOT NULL,
	"category" "household_category" NOT NULL,
	"note" varchar(500) DEFAULT '' NOT NULL,
	"legacy_ref" varchar(120),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "household_settings" (
	"owner_id" uuid PRIMARY KEY NOT NULL,
	"monthly_budget_minor" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "supervision_records" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" uuid NOT NULL,
	"type" "supervision_type" NOT NULL,
	"date" date NOT NULL,
	"hours" numeric(5, 2) DEFAULT 0 NOT NULL,
	"cost_minor" integer DEFAULT 0 NOT NULL,
	"text_enc" "bytea",
	"expense_id" uuid,
	"legacy_ref" varchar(120),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "supervision_topics" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" uuid NOT NULL,
	"client_id" uuid,
	"date" date NOT NULL,
	"text_enc" "bytea" NOT NULL,
	"resolved" boolean DEFAULT false NOT NULL,
	"legacy_ref" varchar(120),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "concepts" (
	"id" varchar(60) PRIMARY KEY NOT NULL,
	"label" varchar(120) NOT NULL,
	"stems" text[] NOT NULL,
	"format_key" varchar(40),
	"alias_of" varchar(60),
	"factor" numeric(4, 2),
	"strict" boolean DEFAULT false NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "custom_techniques" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" uuid NOT NULL,
	"slug" varchar(120) NOT NULL,
	"fields" jsonb NOT NULL,
	"legacy_ref" varchar(120),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "formats" (
	"key" varchar(40) PRIMARY KEY NOT NULL,
	"label" varchar(120) NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "library_favorites" (
	"owner_id" uuid NOT NULL,
	"technique_slug" varchar(120) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "library_favorites_owner_id_technique_slug_pk" PRIMARY KEY("owner_id","technique_slug")
);
--> statement-breakpoint
CREATE TABLE "library_recents" (
	"owner_id" uuid NOT NULL,
	"technique_slug" varchar(120) NOT NULL,
	"viewed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "library_recents_owner_id_technique_slug_pk" PRIMARY KEY("owner_id","technique_slug")
);
--> statement-breakpoint
CREATE TABLE "modalities" (
	"key" varchar(40) PRIMARY KEY NOT NULL,
	"name" varchar(120) NOT NULL,
	"essence" text DEFAULT '' NOT NULL,
	"theses" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"best_for" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"limits" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"people" text DEFAULT '' NOT NULL,
	"aliases" text[] DEFAULT '{}' NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "technique_notes" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" uuid NOT NULL,
	"technique_slug" varchar(120) NOT NULL,
	"text_enc" "bytea" NOT NULL,
	"legacy_ref" varchar(120),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "technique_overrides" (
	"owner_id" uuid NOT NULL,
	"technique_slug" varchar(120) NOT NULL,
	"fields" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "technique_overrides_owner_id_technique_slug_pk" PRIMARY KEY("owner_id","technique_slug")
);
--> statement-breakpoint
CREATE TABLE "technique_tags" (
	"technique_id" uuid NOT NULL,
	"concept_id" varchar(60) NOT NULL,
	"weight" smallint NOT NULL,
	CONSTRAINT "technique_tags_technique_id_concept_id_pk" PRIMARY KEY("technique_id","concept_id"),
	CONSTRAINT "technique_tags_weight_ck" CHECK ("technique_tags"."weight" between 1 and 3)
);
--> statement-breakpoint
CREATE TABLE "techniques" (
	"id" uuid PRIMARY KEY NOT NULL,
	"slug" varchar(120) NOT NULL,
	"title" varchar(300) NOT NULL,
	"modality_key" varchar(40),
	"formats" text[] DEFAULT '{}' NOT NULL,
	"duration_min" integer NOT NULL,
	"goal" text DEFAULT '' NOT NULL,
	"materials" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"steps" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"reflection" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"limits" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"keywords" text DEFAULT '' NOT NULL,
	"status" "technique_status" DEFAULT 'published' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"updated_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "owner_state" ADD CONSTRAINT "owner_state_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription_history" ADD CONSTRAINT "subscription_history_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_plan_key_plans_key_fk" FOREIGN KEY ("plan_key") REFERENCES "public"."plans"("key") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "client_goals" ADD CONSTRAINT "client_goals_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "client_goals" ADD CONSTRAINT "client_goals_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "client_notes" ADD CONSTRAINT "client_notes_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "client_notes" ADD CONSTRAINT "client_notes_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "client_packages" ADD CONSTRAINT "client_packages_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "client_packages" ADD CONSTRAINT "client_packages_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clients" ADD CONSTRAINT "clients_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurring_series" ADD CONSTRAINT "recurring_series_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurring_series" ADD CONSTRAINT "recurring_series_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurring_series" ADD CONSTRAINT "recurring_series_service_id_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."services"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scale_results" ADD CONSTRAINT "scale_results_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scale_results" ADD CONSTRAINT "scale_results_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "services" ADD CONSTRAINT "services_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_goal_marks" ADD CONSTRAINT "session_goal_marks_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_goal_marks" ADD CONSTRAINT "session_goal_marks_goal_id_client_goals_id_fk" FOREIGN KEY ("goal_id") REFERENCES "public"."client_goals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_goal_marks" ADD CONSTRAINT "session_goal_marks_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_techniques" ADD CONSTRAINT "session_techniques_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_techniques" ADD CONSTRAINT "session_techniques_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_series_id_recurring_series_id_fk" FOREIGN KEY ("series_id") REFERENCES "public"."recurring_series"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_service_id_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."services"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_package_id_client_packages_id_fk" FOREIGN KEY ("package_id") REFERENCES "public"."client_packages"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vacations" ADD CONSTRAINT "vacations_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_settings" ADD CONSTRAINT "work_settings_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crisis_plans" ADD CONSTRAINT "crisis_plans_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "day_notes" ADD CONSTRAINT "day_notes_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "diary_entries" ADD CONSTRAINT "diary_entries_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance_settings" ADD CONSTRAINT "finance_settings_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "household_expenses" ADD CONSTRAINT "household_expenses_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "household_settings" ADD CONSTRAINT "household_settings_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supervision_records" ADD CONSTRAINT "supervision_records_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supervision_topics" ADD CONSTRAINT "supervision_topics_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supervision_topics" ADD CONSTRAINT "supervision_topics_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "concepts" ADD CONSTRAINT "concepts_format_key_formats_key_fk" FOREIGN KEY ("format_key") REFERENCES "public"."formats"("key") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "custom_techniques" ADD CONSTRAINT "custom_techniques_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_favorites" ADD CONSTRAINT "library_favorites_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_recents" ADD CONSTRAINT "library_recents_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "technique_notes" ADD CONSTRAINT "technique_notes_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "technique_overrides" ADD CONSTRAINT "technique_overrides_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "technique_tags" ADD CONSTRAINT "technique_tags_technique_id_techniques_id_fk" FOREIGN KEY ("technique_id") REFERENCES "public"."techniques"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "technique_tags" ADD CONSTRAINT "technique_tags_concept_id_concepts_id_fk" FOREIGN KEY ("concept_id") REFERENCES "public"."concepts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "techniques" ADD CONSTRAINT "techniques_modality_key_modalities_key_fk" FOREIGN KEY ("modality_key") REFERENCES "public"."modalities"("key") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_at_idx" ON "audit_log" USING btree ("at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "audit_actor_idx" ON "audit_log" USING btree ("actor_id","at");--> statement-breakpoint
CREATE INDEX "audit_target_idx" ON "audit_log" USING btree ("target_type","target_id");--> statement-breakpoint
CREATE UNIQUE INDEX "refresh_tokens_hash_uq" ON "refresh_tokens" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "refresh_tokens_user_idx" ON "refresh_tokens" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "refresh_tokens_family_idx" ON "refresh_tokens" USING btree ("family_id");--> statement-breakpoint
CREATE INDEX "subscription_history_user_idx" ON "subscription_history" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "subscriptions_expires_idx" ON "subscriptions" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_uq" ON "users" USING btree (lower("email"));--> statement-breakpoint
CREATE INDEX "client_goals_client_idx" ON "client_goals" USING btree ("client_id");--> statement-breakpoint
CREATE INDEX "client_notes_client_idx" ON "client_notes" USING btree ("client_id","date");--> statement-breakpoint
CREATE INDEX "client_packages_client_idx" ON "client_packages" USING btree ("client_id","purchased_on");--> statement-breakpoint
CREATE INDEX "client_packages_owner_idx" ON "client_packages" USING btree ("owner_id","purchased_on");--> statement-breakpoint
CREATE INDEX "clients_owner_idx" ON "clients" USING btree ("owner_id","archived_on");--> statement-breakpoint
CREATE UNIQUE INDEX "clients_legacy_uq" ON "clients" USING btree ("owner_id","legacy_ref");--> statement-breakpoint
CREATE INDEX "recurring_series_owner_idx" ON "recurring_series" USING btree ("owner_id","active");--> statement-breakpoint
CREATE INDEX "scale_results_client_idx" ON "scale_results" USING btree ("client_id","type","date");--> statement-breakpoint
CREATE UNIQUE INDEX "services_owner_name_uq" ON "services" USING btree ("owner_id",lower("name"));--> statement-breakpoint
CREATE INDEX "session_techniques_session_idx" ON "session_techniques" USING btree ("session_id");--> statement-breakpoint
CREATE INDEX "session_techniques_owner_slug_idx" ON "session_techniques" USING btree ("owner_id","technique_slug");--> statement-breakpoint
CREATE INDEX "sessions_owner_date_idx" ON "sessions" USING btree ("owner_id","date","start_time");--> statement-breakpoint
CREATE INDEX "sessions_client_date_idx" ON "sessions" USING btree ("client_id","date");--> statement-breakpoint
CREATE UNIQUE INDEX "sessions_series_date_uq" ON "sessions" USING btree ("series_id","original_date") WHERE "sessions"."series_id" is not null;--> statement-breakpoint
CREATE INDEX "sessions_unpaid_idx" ON "sessions" USING btree ("owner_id","client_id") WHERE "sessions"."paid" = false and "sessions"."package_id" is null and "sessions"."status" = 'scheduled';--> statement-breakpoint
CREATE UNIQUE INDEX "sessions_legacy_uq" ON "sessions" USING btree ("owner_id","legacy_ref");--> statement-breakpoint
CREATE INDEX "vacations_owner_idx" ON "vacations" USING btree ("owner_id","from_date");--> statement-breakpoint
CREATE INDEX "day_notes_owner_date_idx" ON "day_notes" USING btree ("owner_id","date");--> statement-breakpoint
CREATE INDEX "diary_owner_date_idx" ON "diary_entries" USING btree ("owner_id","date");--> statement-breakpoint
CREATE INDEX "expenses_owner_period_idx" ON "expenses" USING btree ("owner_id","period");--> statement-breakpoint
CREATE INDEX "household_expenses_owner_idx" ON "household_expenses" USING btree ("owner_id","date");--> statement-breakpoint
CREATE INDEX "supervision_owner_date_idx" ON "supervision_records" USING btree ("owner_id","date");--> statement-breakpoint
CREATE INDEX "supervision_topics_owner_idx" ON "supervision_topics" USING btree ("owner_id","resolved");--> statement-breakpoint
CREATE UNIQUE INDEX "custom_techniques_owner_slug_uq" ON "custom_techniques" USING btree ("owner_id","slug");--> statement-breakpoint
CREATE INDEX "technique_notes_owner_idx" ON "technique_notes" USING btree ("owner_id","technique_slug");--> statement-breakpoint
CREATE UNIQUE INDEX "techniques_slug_uq" ON "techniques" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "techniques_modality_idx" ON "techniques" USING btree ("modality_key");