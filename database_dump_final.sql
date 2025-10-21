--
-- PostgreSQL database dump
--

-- Dumped from database version 16.9 (63f4182)
-- Dumped by pg_dump version 16.9

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: user_role; Type: TYPE; Schema: public; Owner: neondb_owner
--

CREATE TYPE public.user_role AS ENUM (
    'solicitante',
    'atendente',
    'supervisor',
    'administrador'
);


ALTER TYPE public.user_role OWNER TO neondb_owner;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: allowed_domains; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.allowed_domains (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    domain text NOT NULL,
    description text,
    is_active boolean DEFAULT true NOT NULL,
    created_by character varying,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.allowed_domains OWNER TO neondb_owner;

--
-- Name: attachments; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.attachments (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    ticket_id character varying NOT NULL,
    file_name text NOT NULL,
    file_size integer NOT NULL,
    file_type text NOT NULL,
    file_path text NOT NULL,
    uploaded_by character varying NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.attachments OWNER TO neondb_owner;

--
-- Name: automation_rules; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.automation_rules (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    description text,
    is_active boolean DEFAULT true NOT NULL,
    trigger_event text NOT NULL,
    conditions text DEFAULT '[]'::text NOT NULL,
    actions text DEFAULT '[]'::text NOT NULL,
    priority integer DEFAULT 1 NOT NULL,
    created_by character varying,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.automation_rules OWNER TO neondb_owner;

--
-- Name: categories; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.categories (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    name character varying NOT NULL,
    description text,
    department_id character varying,
    sla_hours integer DEFAULT 24,
    is_active boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);


ALTER TABLE public.categories OWNER TO neondb_owner;

--
-- Name: comments; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.comments (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    ticket_id character varying NOT NULL,
    user_id character varying NOT NULL,
    content text NOT NULL,
    is_system boolean DEFAULT false NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.comments OWNER TO neondb_owner;

--
-- Name: custom_field_values; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.custom_field_values (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    ticket_id character varying NOT NULL,
    custom_field_id character varying NOT NULL,
    value text NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.custom_field_values OWNER TO neondb_owner;

--
-- Name: custom_fields; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.custom_fields (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    subcategory_id character varying NOT NULL,
    department_id character varying NOT NULL,
    name text NOT NULL,
    type text DEFAULT 'text'::text NOT NULL,
    required boolean DEFAULT false,
    placeholder text,
    options text[],
    "order" integer DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.custom_fields OWNER TO neondb_owner;

--
-- Name: departments; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.departments (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    description text,
    is_requester boolean DEFAULT true NOT NULL,
    is_responsible boolean DEFAULT true NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.departments OWNER TO neondb_owner;

--
-- Name: email_config; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.email_config (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    provider text DEFAULT 'microsoft'::text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    microsoft_client_id text,
    microsoft_client_secret text,
    microsoft_tenant_id text,
    sendgrid_api_key text,
    sender_email text NOT NULL,
    sender_name text DEFAULT 'TicketFlow Pro'::text,
    enable_service_order_emails boolean DEFAULT true,
    enable_notifications boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.email_config OWNER TO neondb_owner;

--
-- Name: pause_reasons; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.pause_reasons (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    ticket_id character varying,
    reason text NOT NULL,
    paused_at timestamp without time zone DEFAULT now(),
    paused_by character varying,
    expected_return_at timestamp without time zone,
    resumed_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now()
);


ALTER TABLE public.pause_reasons OWNER TO neondb_owner;

--
-- Name: priority_config; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.priority_config (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    value text NOT NULL,
    color text DEFAULT '#6b7280'::text NOT NULL,
    sla_hours integer DEFAULT 24 NOT NULL,
    "order" integer DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true,
    is_default boolean DEFAULT false,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.priority_config OWNER TO neondb_owner;

--
-- Name: role_permissions; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.role_permissions (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    role_id character varying NOT NULL,
    permission_id character varying NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.role_permissions OWNER TO neondb_owner;

--
-- Name: service_orders; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.service_orders (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    ticket_id character varying NOT NULL,
    order_number text NOT NULL,
    status text DEFAULT 'generated'::text NOT NULL,
    ticket_number text NOT NULL,
    subject text NOT NULL,
    description text NOT NULL,
    priority text NOT NULL,
    requester_name text NOT NULL,
    requester_email text NOT NULL,
    requester_department text,
    assigned_to_name text,
    assigned_to_email text,
    responsible_department text,
    resolution_comment text,
    hours_spent text,
    equipment_removed text,
    materials_used text,
    sla_hours integer,
    sla_status text,
    comments_history text,
    sent_to_requester boolean DEFAULT false,
    sent_to_assigned boolean DEFAULT false,
    requester_email_sent_at timestamp without time zone,
    assigned_email_sent_at timestamp without time zone,
    pdf_path text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.service_orders OWNER TO neondb_owner;

--
-- Name: sla_config; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.sla_config (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    category_id character varying,
    priority text,
    response_time_hours integer DEFAULT 4 NOT NULL,
    resolution_time_hours integer DEFAULT 24 NOT NULL,
    escalation_rules text,
    is_active boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.sla_config OWNER TO neondb_owner;

--
-- Name: sla_rules; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.sla_rules (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    department_id character varying,
    subcategory_id character varying,
    category text,
    priority text,
    resolution_time integer DEFAULT 48 NOT NULL,
    escalation_rules text,
    is_active boolean DEFAULT true,
    is_default boolean DEFAULT false,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.sla_rules OWNER TO neondb_owner;

--
-- Name: sla_tracking; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.sla_tracking (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    ticket_id character varying,
    sla_rule_id character varying,
    started_at timestamp without time zone DEFAULT now(),
    paused_at timestamp without time zone,
    resumed_at timestamp without time zone,
    completed_at timestamp without time zone,
    total_paused_minutes integer DEFAULT 0,
    effective_minutes integer DEFAULT 0,
    status character varying DEFAULT 'active'::character varying NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);


ALTER TABLE public.sla_tracking OWNER TO neondb_owner;

--
-- Name: status_config; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.status_config (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    value text NOT NULL,
    color text DEFAULT '#6b7280'::text NOT NULL,
    "order" integer DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true,
    is_default boolean DEFAULT false,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.status_config OWNER TO neondb_owner;

--
-- Name: subcategories; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.subcategories (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    name character varying NOT NULL,
    description text,
    category_id character varying NOT NULL,
    department_id character varying,
    is_active boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);


ALTER TABLE public.subcategories OWNER TO neondb_owner;

--
-- Name: system_permissions; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.system_permissions (
    id character varying NOT NULL,
    code text NOT NULL,
    name text NOT NULL,
    description text,
    category text NOT NULL,
    subcategory text,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.system_permissions OWNER TO neondb_owner;

--
-- Name: system_roles; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.system_roles (
    id character varying NOT NULL,
    name text NOT NULL,
    description text,
    color text DEFAULT 'bg-gray-100 text-gray-800'::text,
    is_system boolean DEFAULT false,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.system_roles OWNER TO neondb_owner;

--
-- Name: ticket_ratings; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.ticket_ratings (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    ticket_id character varying NOT NULL,
    rating integer NOT NULL,
    feedback text,
    rated_by character varying NOT NULL,
    rated_at timestamp without time zone DEFAULT now() NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.ticket_ratings OWNER TO neondb_owner;

--
-- Name: tickets; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.tickets (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    ticket_number text NOT NULL,
    subject text NOT NULL,
    description text NOT NULL,
    status text DEFAULT 'open'::text NOT NULL,
    priority text DEFAULT 'medium'::text NOT NULL,
    category_id character varying,
    subcategory_id character varying,
    tags text[],
    approval_status text DEFAULT 'none'::text,
    approval_required_by character varying,
    approval_requested_at timestamp without time zone,
    approved_by character varying,
    approved_at timestamp without time zone,
    approval_comments text,
    requester_name text,
    requester_email text,
    requester_phone text,
    form_data text,
    requester_department_id character varying,
    responsible_department_id character varying,
    created_by character varying NOT NULL,
    assigned_to character varying,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    resolved_at timestamp without time zone,
    pause_reason text,
    paused_at timestamp without time zone,
    total_paused_minutes integer DEFAULT 0 NOT NULL,
    sla_progress_percent integer DEFAULT 0
);


ALTER TABLE public.tickets OWNER TO neondb_owner;

--
-- Name: users; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.users (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    username text NOT NULL,
    password text NOT NULL,
    name text NOT NULL,
    email text NOT NULL,
    role text DEFAULT 'solicitante'::text NOT NULL,
    department_id character varying,
    is_active boolean DEFAULT true NOT NULL,
    is_blocked boolean DEFAULT false NOT NULL,
    last_login_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.users OWNER TO neondb_owner;

--
-- Data for Name: allowed_domains; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.allowed_domains (id, domain, description, is_active, created_by, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: attachments; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.attachments (id, ticket_id, file_name, file_size, file_type, file_path, uploaded_by, created_at) FROM stdin;
\.


--
-- Data for Name: automation_rules; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.automation_rules (id, name, description, is_active, trigger_event, conditions, actions, priority, created_by, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: categories; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.categories (id, name, description, department_id, sla_hours, is_active, created_at, updated_at) FROM stdin;
cat-ti-hardware	Hardware	Problemas com equipamentos físicos	dept-ti	8	t	2025-10-03 01:01:32.968042	2025-10-03 01:01:32.968042
cat-ti-software	Software	Problemas com aplicações e sistemas	dept-ti	4	t	2025-10-03 01:01:32.985205	2025-10-03 01:01:32.985205
cat-rh-beneficios	Benefícios	Questões sobre planos de saúde, vale, etc	dept-rh	24	t	2025-10-03 01:01:33.001153	2025-10-03 01:01:33.001153
cat-fin-pagamentos	Pagamentos	Contas a pagar e receber	dept-financeiro	12	t	2025-10-03 01:01:33.017813	2025-10-03 01:01:33.017813
\.


--
-- Data for Name: comments; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.comments (id, ticket_id, user_id, content, is_system, created_at) FROM stdin;
b596fc38-f1bd-48aa-8e81-29d8979bf108	eff53025-00cc-4fd5-8d4c-ad57b116fdde	user-admin	🔄 TICKET ATUALIZADO\n\nAlterações realizadas:\n• Status: Aberto → Em Andamento\n\nModificado em: 03/10/2025 às 13:01	t	2025-10-03 13:01:57.634
0a5d3d25-3a3e-4c78-8a99-c492dddf96e4	eff53025-00cc-4fd5-8d4c-ad57b116fdde	user-admin	📋 STATUS ALTERADO\n\nStatus: Aberto → Em Andamento\n\nAlterado em: 03/10/2025 às 13:01	t	2025-10-03 13:01:57.653
9176346b-96e8-4878-9ebe-b9ef1620bb49	eff53025-00cc-4fd5-8d4c-ad57b116fdde	user-admin	🔄 TICKET ATUALIZADO\n\nAlterações realizadas:\n• Status: Em Andamento → Aberto\n\nModificado em: 03/10/2025 às 13:01	t	2025-10-03 13:01:59.874
77df89b6-99da-4752-a087-653480848d43	eff53025-00cc-4fd5-8d4c-ad57b116fdde	user-admin	📋 STATUS ALTERADO\n\nStatus: Em Andamento → Aberto\n\nAlterado em: 03/10/2025 às 13:01	t	2025-10-03 13:01:59.894
\.


--
-- Data for Name: custom_field_values; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.custom_field_values (id, ticket_id, custom_field_id, value, created_at) FROM stdin;
\.


--
-- Data for Name: custom_fields; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.custom_fields (id, subcategory_id, department_id, name, type, required, placeholder, options, "order", is_active, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: departments; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.departments (id, name, description, is_requester, is_responsible, created_at, updated_at) FROM stdin;
dept-ti	Tecnologia da Informação	Suporte técnico e infraestrutura	t	t	2025-10-03 01:01:31.278454	2025-10-03 01:01:31.278454
dept-rh	Recursos Humanos	Gestão de pessoas e benefícios	t	t	2025-10-03 01:01:31.302045	2025-10-03 01:01:31.302045
dept-financeiro	Financeiro	Contas a pagar/receber e orçamento	t	t	2025-10-03 01:01:31.323233	2025-10-03 01:01:31.323233
dept-operacional	Operacional	Processos e operações gerais	t	t	2025-10-03 01:01:31.341177	2025-10-03 01:01:31.341177
\.


--
-- Data for Name: email_config; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.email_config (id, provider, is_active, microsoft_client_id, microsoft_client_secret, microsoft_tenant_id, sendgrid_api_key, sender_email, sender_name, enable_service_order_emails, enable_notifications, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: pause_reasons; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.pause_reasons (id, ticket_id, reason, paused_at, paused_by, expected_return_at, resumed_at, created_at) FROM stdin;
\.


--
-- Data for Name: priority_config; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.priority_config (id, name, value, color, sla_hours, "order", is_active, is_default, created_at, updated_at) FROM stdin;
3515c558-235b-416b-8de9-c446393324c6	Crítica	critical	#dc2626	24	1	t	f	2025-10-03 01:01:32.897771	2025-10-03 01:01:32.897771
5ebd02ce-5b1f-49aa-adf6-5927254cc155	Alta	high	#f59e0b	24	2	t	f	2025-10-03 01:01:32.91769	2025-10-03 01:01:32.91769
7164a145-b7b3-44e7-9a97-39ca15604d02	Média	medium	#3b82f6	24	3	t	t	2025-10-03 01:01:32.934412	2025-10-03 01:01:32.934412
38cbd4f2-e7e2-44e8-9539-8a881230b389	Baixa	low	#10b981	24	4	t	f	2025-10-03 01:01:32.951109	2025-10-03 01:01:32.951109
\.


--
-- Data for Name: role_permissions; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.role_permissions (id, role_id, permission_id, created_at) FROM stdin;
role-admin-perm_view_users	role-admin	perm-perm_view_users	2025-10-03 01:01:32.04028
role-admin-perm_create_users	role-admin	perm-perm_create_users	2025-10-03 01:01:32.059875
role-admin-perm_edit_users	role-admin	perm-perm_edit_users	2025-10-03 01:01:32.077074
role-admin-perm_delete_users	role-admin	perm-perm_delete_users	2025-10-03 01:01:32.096333
role-admin-perm_manage_user_roles	role-admin	perm-perm_manage_user_roles	2025-10-03 01:01:32.112292
role-admin-perm_manage_user_departments	role-admin	perm-perm_manage_user_departments	2025-10-03 01:01:32.129163
role-admin-perm_create_tickets	role-admin	perm-perm_create_tickets	2025-10-03 01:01:32.145985
role-admin-perm_view_own_tickets	role-admin	perm-perm_view_own_tickets	2025-10-03 01:01:32.162555
role-admin-perm_view_department_tickets	role-admin	perm-perm_view_department_tickets	2025-10-03 01:01:32.17968
role-admin-perm_view_all_tickets	role-admin	perm-perm_view_all_tickets	2025-10-03 01:01:32.195687
role-admin-perm_edit_own_tickets	role-admin	perm-perm_edit_own_tickets	2025-10-03 01:01:32.21254
role-admin-perm_edit_department_tickets	role-admin	perm-perm_edit_department_tickets	2025-10-03 01:01:32.258119
role-admin-perm_edit_all_tickets	role-admin	perm-perm_edit_all_tickets	2025-10-03 01:01:32.274688
role-admin-perm_delete_tickets	role-admin	perm-perm_delete_tickets	2025-10-03 01:01:32.290085
role-admin-perm_assign_tickets	role-admin	perm-perm_assign_tickets	2025-10-03 01:01:32.30692
role-admin-perm_be_assigned_tickets	role-admin	perm-perm_be_assigned_tickets	2025-10-03 01:01:32.323723
role-admin-perm_change_ticket_status	role-admin	perm-perm_change_ticket_status	2025-10-03 01:01:32.340956
role-admin-perm_change_ticket_priority	role-admin	perm-perm_change_ticket_priority	2025-10-03 01:01:32.35777
role-admin-perm_add_ticket_comments	role-admin	perm-perm_add_ticket_comments	2025-10-03 01:01:32.374721
role-admin-perm_view_departments	role-admin	perm-perm_view_departments	2025-10-03 01:01:32.391135
role-admin-perm_create_departments	role-admin	perm-perm_create_departments	2025-10-03 01:01:32.407158
role-admin-perm_edit_departments	role-admin	perm-perm_edit_departments	2025-10-03 01:01:32.423916
role-admin-perm_delete_departments	role-admin	perm-perm_delete_departments	2025-10-03 01:01:32.441665
role-admin-perm_manage_departments	role-admin	perm-perm_manage_departments	2025-10-03 01:01:32.459135
role-admin-perm_view_basic_reports	role-admin	perm-perm_view_basic_reports	2025-10-03 01:01:32.476146
role-admin-perm_view_department_reports	role-admin	perm-perm_view_department_reports	2025-10-03 01:01:32.492829
role-admin-perm_view_all_reports	role-admin	perm-perm_view_all_reports	2025-10-03 01:01:32.510623
role-admin-perm_export_reports	role-admin	perm-perm_export_reports	2025-10-03 01:01:32.527411
role-admin-perm_create_custom_reports	role-admin	perm-perm_create_custom_reports	2025-10-03 01:01:32.544516
role-admin-perm_system_admin	role-admin	perm-perm_system_admin	2025-10-03 01:01:32.561153
role-admin-perm_manage_roles	role-admin	perm-perm_manage_roles	2025-10-03 01:01:32.577701
role-admin-perm_manage_settings	role-admin	perm-perm_manage_settings	2025-10-03 01:01:32.594349
role-admin-perm_manage_sla	role-admin	perm-perm_manage_sla	2025-10-03 01:01:32.610779
role-admin-perm_view_system_logs	role-admin	perm-perm_view_system_logs	2025-10-03 01:01:32.627374
role-admin-perm_backup_restore	role-admin	perm-perm_backup_restore	2025-10-03 01:01:32.644388
\.


--
-- Data for Name: service_orders; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.service_orders (id, ticket_id, order_number, status, ticket_number, subject, description, priority, requester_name, requester_email, requester_department, assigned_to_name, assigned_to_email, responsible_department, resolution_comment, hours_spent, equipment_removed, materials_used, sla_hours, sla_status, comments_history, sent_to_requester, sent_to_assigned, requester_email_sent_at, assigned_email_sent_at, pdf_path, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: sla_config; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.sla_config (id, category_id, priority, response_time_hours, resolution_time_hours, escalation_rules, is_active, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: sla_rules; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.sla_rules (id, name, department_id, subcategory_id, category, priority, resolution_time, escalation_rules, is_active, is_default, created_at, updated_at) FROM stdin;
sla-critical	SLA Crítico	\N	\N	\N	critical	4	[{"level":1,"hoursAfter":1,"notifyRoles":["supervisor"]},{"level":2,"hoursAfter":2,"notifyRoles":["administrador"]}]	t	f	2025-10-03 01:02:48.906	2025-10-03 01:02:48.906
sla-high	SLA Alto	\N	\N	\N	high	8	[{"level":1,"hoursAfter":4,"notifyRoles":["supervisor"]}]	t	f	2025-10-03 01:02:48.906	2025-10-03 01:02:48.906
sla-medium	SLA Médio	\N	\N	\N	medium	24	[]	t	t	2025-10-03 01:02:48.906	2025-10-03 01:02:48.906
sla-low	SLA Baixo	\N	\N	\N	low	72	[]	t	f	2025-10-03 01:02:48.906	2025-10-03 01:02:48.906
\.


--
-- Data for Name: sla_tracking; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.sla_tracking (id, ticket_id, sla_rule_id, started_at, paused_at, resumed_at, completed_at, total_paused_minutes, effective_minutes, status, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: status_config; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.status_config (id, name, value, color, "order", is_active, is_default, created_at, updated_at) FROM stdin;
d620c876-0612-4736-8b58-8956bbd427ab	Resolvido	resolved	#10b981	4	t	f	2025-10-03 01:01:32.863582	2025-10-03 01:01:32.863582
a589dd6b-0d19-49d5-a9f0-8b90902db7e9	Pausado	on_hold	#f59e0b	3	t	f	2025-10-03 01:01:32.846702	2025-10-03 13:01:10.212
26505695-dc54-48a2-81f1-5ac3d021c645	Aberto	open	#dc2626	1	t	t	2025-10-03 01:01:32.809759	2025-10-03 13:01:47.291
7e290117-2fc6-49d7-9444-c1d4bbafe30a	Em Andamento	in_progress	#3b82f6	2	t	f	2025-10-03 01:01:32.829577	2025-10-03 13:01:50.467
\.


--
-- Data for Name: subcategories; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.subcategories (id, name, description, category_id, department_id, is_active, created_at, updated_at) FROM stdin;
aa77701d-4703-40fb-b525-ca692c30f511	Computadores	Desktop e notebooks	cat-ti-hardware	dept-ti	t	2025-10-03 01:01:33.035511	2025-10-03 01:01:33.035511
b6ce4a64-09b2-4b30-8f49-4a0a39860d55	Impressoras	Impressoras e scanners	cat-ti-hardware	dept-ti	t	2025-10-03 01:01:33.054002	2025-10-03 01:01:33.054002
45834359-f21b-40d3-b0c2-736d221b6c42	Rede	Conexão e equipamentos de rede	cat-ti-hardware	dept-ti	t	2025-10-03 01:01:33.071623	2025-10-03 01:01:33.071623
08cb8991-cb53-40de-ab72-71c91c1822a9	Sistema ERP	Problemas no sistema principal	cat-ti-software	dept-ti	t	2025-10-03 01:01:33.0885	2025-10-03 01:01:33.0885
c7161784-f10a-4ffe-ab1c-f904a4bd2b18	E-mail	Problemas com correio eletrônico	cat-ti-software	dept-ti	t	2025-10-03 01:01:33.105912	2025-10-03 01:01:33.105912
2ca46911-2a4a-4c6a-b9a3-371043ca71d4	Office	Word, Excel, PowerPoint	cat-ti-software	dept-ti	t	2025-10-03 01:01:33.124224	2025-10-03 01:01:33.124224
7cb6036a-6ec2-40e3-82fc-4562d668c771	Plano de Saúde	Questões médicas e odontológicas	cat-rh-beneficios	dept-rh	t	2025-10-03 01:01:33.142533	2025-10-03 01:01:33.142533
b68ab585-d882-4e90-a4f3-62c1512c4395	Vale Refeição	Cartão e saldo alimentação	cat-rh-beneficios	dept-rh	t	2025-10-03 01:01:33.160264	2025-10-03 01:01:33.160264
b2388ac9-f3aa-4e93-b3c4-2e96cf5d4d3d	Fornecedores	Pagamento de fornecedores	cat-fin-pagamentos	dept-financeiro	t	2025-10-03 01:01:33.178606	2025-10-03 01:01:33.178606
ff4233cd-fcf0-4698-a9e6-b19030c1bf53	Salários	Folha de pagamento	cat-fin-pagamentos	dept-financeiro	t	2025-10-03 01:01:33.19612	2025-10-03 01:01:33.19612
\.


--
-- Data for Name: system_permissions; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.system_permissions (id, code, name, description, category, subcategory, created_at) FROM stdin;
perm-perm_view_users	perm_view_users	Visualizar Usuários	\N	users	\N	2025-10-03 01:01:31.427949
perm-perm_create_users	perm_create_users	Criar Usuários	\N	users	\N	2025-10-03 01:01:31.465183
perm-perm_edit_users	perm_edit_users	Editar Usuários	\N	users	\N	2025-10-03 01:01:31.481988
perm-perm_delete_users	perm_delete_users	Deletar Usuários	\N	users	\N	2025-10-03 01:01:31.498497
perm-perm_manage_user_roles	perm_manage_user_roles	Gerenciar Funções de Usuários	\N	users	\N	2025-10-03 01:01:31.515669
perm-perm_manage_user_departments	perm_manage_user_departments	Gerenciar Departamentos de Usuários	\N	users	\N	2025-10-03 01:01:31.531306
perm-perm_create_tickets	perm_create_tickets	Criar Tickets	\N	tickets	\N	2025-10-03 01:01:31.548774
perm-perm_view_own_tickets	perm_view_own_tickets	Ver Próprios Tickets	\N	tickets	\N	2025-10-03 01:01:31.56555
perm-perm_view_department_tickets	perm_view_department_tickets	Ver Tickets do Departamento	\N	tickets	\N	2025-10-03 01:01:31.582057
perm-perm_view_all_tickets	perm_view_all_tickets	Ver Todos os Tickets	\N	tickets	\N	2025-10-03 01:01:31.598475
perm-perm_edit_own_tickets	perm_edit_own_tickets	Editar Próprios Tickets	\N	tickets	\N	2025-10-03 01:01:31.614196
perm-perm_edit_department_tickets	perm_edit_department_tickets	Editar Tickets do Departamento	\N	tickets	\N	2025-10-03 01:01:31.631005
perm-perm_edit_all_tickets	perm_edit_all_tickets	Editar Todos os Tickets	\N	tickets	\N	2025-10-03 01:01:31.648176
perm-perm_delete_tickets	perm_delete_tickets	Deletar Tickets	\N	tickets	\N	2025-10-03 01:01:31.66904
perm-perm_assign_tickets	perm_assign_tickets	Atribuir Tickets	\N	tickets	\N	2025-10-03 01:01:31.685395
perm-perm_be_assigned_tickets	perm_be_assigned_tickets	Ser Responsável por Tickets	\N	tickets	\N	2025-10-03 01:01:31.702068
perm-perm_change_ticket_status	perm_change_ticket_status	Alterar Status de Tickets	\N	tickets	\N	2025-10-03 01:01:31.718987
perm-perm_change_ticket_priority	perm_change_ticket_priority	Alterar Prioridade de Tickets	\N	tickets	\N	2025-10-03 01:01:31.737429
perm-perm_add_ticket_comments	perm_add_ticket_comments	Adicionar Comentários	\N	tickets	\N	2025-10-03 01:01:31.754597
perm-perm_view_departments	perm_view_departments	Visualizar Departamentos	\N	departments	\N	2025-10-03 01:01:31.770152
perm-perm_create_departments	perm_create_departments	Criar Departamentos	\N	departments	\N	2025-10-03 01:01:31.786606
perm-perm_edit_departments	perm_edit_departments	Editar Departamentos	\N	departments	\N	2025-10-03 01:01:31.803446
perm-perm_delete_departments	perm_delete_departments	Deletar Departamentos	\N	departments	\N	2025-10-03 01:01:31.82023
perm-perm_manage_departments	perm_manage_departments	Gerenciar Departamentos	\N	departments	\N	2025-10-03 01:01:31.838895
perm-perm_view_basic_reports	perm_view_basic_reports	Ver Relatórios Básicos	\N	reports	\N	2025-10-03 01:01:31.855331
perm-perm_view_department_reports	perm_view_department_reports	Ver Relatórios do Departamento	\N	reports	\N	2025-10-03 01:01:31.871804
perm-perm_view_all_reports	perm_view_all_reports	Ver Todos os Relatórios	\N	reports	\N	2025-10-03 01:01:31.888024
perm-perm_export_reports	perm_export_reports	Exportar Relatórios	\N	reports	\N	2025-10-03 01:01:31.904527
perm-perm_create_custom_reports	perm_create_custom_reports	Criar Relatórios Personalizados	\N	reports	\N	2025-10-03 01:01:31.920985
perm-perm_system_admin	perm_system_admin	Administração do Sistema	\N	system	\N	2025-10-03 01:01:31.937647
perm-perm_manage_roles	perm_manage_roles	Gerenciar Funções	\N	system	\N	2025-10-03 01:01:31.954497
perm-perm_manage_settings	perm_manage_settings	Gerenciar Configurações	\N	system	\N	2025-10-03 01:01:31.97122
perm-perm_manage_sla	perm_manage_sla	Gerenciar SLA	\N	system	\N	2025-10-03 01:01:31.988003
perm-perm_view_system_logs	perm_view_system_logs	Visualizar Logs do Sistema	\N	system	\N	2025-10-03 01:01:32.004729
perm-perm_backup_restore	perm_backup_restore	Backup e Restauração	\N	system	\N	2025-10-03 01:01:32.02169
\.


--
-- Data for Name: system_roles; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.system_roles (id, name, description, color, is_system, created_at, updated_at) FROM stdin;
role-admin	Administrador	Acesso total ao sistema	bg-gray-100 text-gray-800	f	2025-10-03 01:01:31.358529	2025-10-03 01:01:31.358529
role-supervisor	Supervisor	Supervisão de departamento	bg-gray-100 text-gray-800	f	2025-10-03 01:01:31.376739	2025-10-03 01:01:31.376739
role-atendente	Atendente	Atendimento de tickets	bg-gray-100 text-gray-800	f	2025-10-03 01:01:31.393581	2025-10-03 01:01:31.393581
role-solicitante	Solicitante	Abertura de tickets	bg-gray-100 text-gray-800	f	2025-10-03 01:01:31.410169	2025-10-03 01:01:31.410169
\.


--
-- Data for Name: ticket_ratings; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.ticket_ratings (id, ticket_id, rating, feedback, rated_by, rated_at, created_at) FROM stdin;
\.


--
-- Data for Name: tickets; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.tickets (id, ticket_number, subject, description, status, priority, category_id, subcategory_id, tags, approval_status, approval_required_by, approval_requested_at, approved_by, approved_at, approval_comments, requester_name, requester_email, requester_phone, form_data, requester_department_id, responsible_department_id, created_by, assigned_to, created_at, updated_at, resolved_at, pause_reason, paused_at, total_paused_minutes, sla_progress_percent) FROM stdin;
238aacfa-8b78-47cf-a128-ed68dc2208b5	TK-002	Problema no sistema ERP	Sistema ERP apresentando lentidão excessiva, impossível trabalhar.	in_progress	critical	cat-ti-software	08cb8991-cb53-40de-ab72-71c91c1822a9	\N	none	\N	\N	\N	\N	\N	Maria Santos	maria.santos@empresa.com	(11) 99999-5678	\N	dept-financeiro	dept-ti	user-admin	user-admin	2025-10-03 01:01:33.286807	2025-10-03 01:01:33.286807	\N	\N	\N	0	0
860fd5ff-8d40-4b10-a05e-bea9a0dac341	TK-003	Impressora não funciona	Impressora HP do 2º andar não está imprimindo, display mostra erro.	open	medium	cat-ti-hardware	b6ce4a64-09b2-4b30-8f49-4a0a39860d55	\N	none	\N	\N	\N	\N	\N	Carlos Oliveira	carlos.oliveira@empresa.com	(11) 99999-9012	\N	dept-rh	dept-ti	user-admin	\N	2025-10-03 01:01:33.304173	2025-10-03 01:01:33.304173	\N	\N	\N	0	0
1f805a3d-68e6-4dfa-a62e-c86bbc86318f	TK-004	Dúvida sobre plano de saúde	Gostaria de incluir dependente no plano de saúde. Como proceder?	on_hold	low	cat-rh-beneficios	7cb6036a-6ec2-40e3-82fc-4562d668c771	\N	none	\N	\N	\N	\N	\N	Ana Costa	ana.costa@empresa.com	(11) 99999-3456	\N	dept-operacional	dept-rh	user-admin	\N	2025-10-03 01:01:33.323635	2025-10-03 01:01:33.323635	\N	Aguardando documentação do dependente	2025-10-03 01:01:33.258	0	0
641c1699-009f-4f4b-afef-b3c61a7145c2	TK-005	Email não recebe mensagens	Não estou recebendo emails desde ontem. Caixa de entrada vazia.	resolved	medium	cat-ti-software	c7161784-f10a-4ffe-ab1c-f904a4bd2b18	\N	none	\N	\N	\N	\N	\N	Pedro Ferreira	pedro.ferreira@empresa.com	(11) 99999-7890	\N	dept-financeiro	dept-ti	user-admin	user-admin	2025-10-03 01:01:33.340835	2025-10-03 01:01:33.340835	2025-10-03 01:01:33.258	\N	\N	0	0
c639d4e3-ed93-44e3-9613-1d8192a12c34	TK-006	Solicitação de pagamento fornecedor	Solicito urgente pagamento da empresa XYZ conforme NF 12345.	open	high	cat-fin-pagamentos	b2388ac9-f3aa-4e93-b3c4-2e96cf5d4d3d	\N	none	\N	\N	\N	\N	\N	Luiza Mendes	luiza.mendes@empresa.com	(11) 99999-4567	\N	dept-operacional	dept-financeiro	user-admin	\N	2025-10-03 01:01:33.357945	2025-10-03 01:01:33.357945	\N	\N	\N	0	0
33a31a8b-dcc1-48e9-894f-80499b88125d	TK-007	Problema na rede	Internet muito lenta, sites não carregam adequadamente.	in_progress	medium	cat-ti-hardware	45834359-f21b-40d3-b0c2-736d221b6c42	\N	none	\N	\N	\N	\N	\N	Roberto Lima	roberto.lima@empresa.com	(11) 99999-2345	\N	dept-ti	dept-ti	user-admin	user-admin	2025-10-03 01:01:33.375015	2025-10-03 01:01:33.375015	\N	\N	\N	0	0
16b00ea1-7ca7-4309-b669-6a62d5842407	TK-008	Vale refeição não funcionando	Cartão vale refeição foi recusado em vários estabelecimentos.	closed	low	cat-rh-beneficios	b68ab585-d882-4e90-a4f3-62c1512c4395	\N	none	\N	\N	\N	\N	\N	Fernanda Silva	fernanda.silva@empresa.com	(11) 99999-8901	\N	dept-rh	dept-rh	user-admin	\N	2025-10-03 01:01:33.39206	2025-10-03 01:01:33.39206	2025-10-02 01:01:33.258	\N	\N	0	0
eff53025-00cc-4fd5-8d4c-ad57b116fdde	TK-001	Computador não liga	O computador da estação 15 não está ligando após queda de energia.	open	high	cat-ti-hardware	aa77701d-4703-40fb-b525-ca692c30f511	\N	none	\N	\N	\N	\N	\N	João Silva	joao.silva@empresa.com	(11) 99999-1234	\N	dept-operacional	dept-ti	user-admin	\N	2025-10-03 01:01:33.266785	2025-10-03 13:01:59.858	\N	\N	\N	0	0
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.users (id, username, password, name, email, role, department_id, is_active, is_blocked, last_login_at, created_at, updated_at) FROM stdin;
user-admin	admin	$2b$10$iVTr2JzixajG4.sac8o1Au.4/yKTo/.gPSs5B2enfCKdMb7lQzpcK	Administrador do Sistema	admin@empresa.com	administrador	dept-ti	t	f	2025-10-05 17:43:03.242	2025-10-03 01:01:32.788531	2025-10-05 17:43:03.242
\.


--
-- Name: allowed_domains allowed_domains_domain_unique; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.allowed_domains
    ADD CONSTRAINT allowed_domains_domain_unique UNIQUE (domain);


--
-- Name: allowed_domains allowed_domains_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.allowed_domains
    ADD CONSTRAINT allowed_domains_pkey PRIMARY KEY (id);


--
-- Name: attachments attachments_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.attachments
    ADD CONSTRAINT attachments_pkey PRIMARY KEY (id);


--
-- Name: automation_rules automation_rules_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.automation_rules
    ADD CONSTRAINT automation_rules_pkey PRIMARY KEY (id);


--
-- Name: categories categories_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_pkey PRIMARY KEY (id);


--
-- Name: comments comments_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.comments
    ADD CONSTRAINT comments_pkey PRIMARY KEY (id);


--
-- Name: custom_field_values custom_field_values_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.custom_field_values
    ADD CONSTRAINT custom_field_values_pkey PRIMARY KEY (id);


--
-- Name: custom_fields custom_fields_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.custom_fields
    ADD CONSTRAINT custom_fields_pkey PRIMARY KEY (id);


--
-- Name: departments departments_name_unique; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.departments
    ADD CONSTRAINT departments_name_unique UNIQUE (name);


--
-- Name: departments departments_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.departments
    ADD CONSTRAINT departments_pkey PRIMARY KEY (id);


--
-- Name: email_config email_config_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.email_config
    ADD CONSTRAINT email_config_pkey PRIMARY KEY (id);


--
-- Name: pause_reasons pause_reasons_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.pause_reasons
    ADD CONSTRAINT pause_reasons_pkey PRIMARY KEY (id);


--
-- Name: priority_config priority_config_name_unique; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.priority_config
    ADD CONSTRAINT priority_config_name_unique UNIQUE (name);


--
-- Name: priority_config priority_config_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.priority_config
    ADD CONSTRAINT priority_config_pkey PRIMARY KEY (id);


--
-- Name: priority_config priority_config_value_unique; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.priority_config
    ADD CONSTRAINT priority_config_value_unique UNIQUE (value);


--
-- Name: role_permissions role_permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_pkey PRIMARY KEY (id);


--
-- Name: service_orders service_orders_order_number_unique; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.service_orders
    ADD CONSTRAINT service_orders_order_number_unique UNIQUE (order_number);


--
-- Name: service_orders service_orders_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.service_orders
    ADD CONSTRAINT service_orders_pkey PRIMARY KEY (id);


--
-- Name: sla_config sla_config_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.sla_config
    ADD CONSTRAINT sla_config_pkey PRIMARY KEY (id);


--
-- Name: sla_rules sla_rules_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.sla_rules
    ADD CONSTRAINT sla_rules_pkey PRIMARY KEY (id);


--
-- Name: sla_tracking sla_tracking_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.sla_tracking
    ADD CONSTRAINT sla_tracking_pkey PRIMARY KEY (id);


--
-- Name: status_config status_config_name_unique; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.status_config
    ADD CONSTRAINT status_config_name_unique UNIQUE (name);


--
-- Name: status_config status_config_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.status_config
    ADD CONSTRAINT status_config_pkey PRIMARY KEY (id);


--
-- Name: status_config status_config_value_unique; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.status_config
    ADD CONSTRAINT status_config_value_unique UNIQUE (value);


--
-- Name: subcategories subcategories_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.subcategories
    ADD CONSTRAINT subcategories_pkey PRIMARY KEY (id);


--
-- Name: system_permissions system_permissions_code_unique; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.system_permissions
    ADD CONSTRAINT system_permissions_code_unique UNIQUE (code);


--
-- Name: system_permissions system_permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.system_permissions
    ADD CONSTRAINT system_permissions_pkey PRIMARY KEY (id);


--
-- Name: system_roles system_roles_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.system_roles
    ADD CONSTRAINT system_roles_pkey PRIMARY KEY (id);


--
-- Name: ticket_ratings ticket_ratings_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.ticket_ratings
    ADD CONSTRAINT ticket_ratings_pkey PRIMARY KEY (id);


--
-- Name: tickets tickets_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.tickets
    ADD CONSTRAINT tickets_pkey PRIMARY KEY (id);


--
-- Name: tickets tickets_ticket_number_unique; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.tickets
    ADD CONSTRAINT tickets_ticket_number_unique UNIQUE (ticket_number);


--
-- Name: users users_email_unique; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_unique UNIQUE (email);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: users users_username_unique; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_username_unique UNIQUE (username);


--
-- Name: allowed_domains allowed_domains_created_by_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.allowed_domains
    ADD CONSTRAINT allowed_domains_created_by_users_id_fk FOREIGN KEY (created_by) REFERENCES public.users(id);


--
-- Name: attachments attachments_ticket_id_tickets_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.attachments
    ADD CONSTRAINT attachments_ticket_id_tickets_id_fk FOREIGN KEY (ticket_id) REFERENCES public.tickets(id);


--
-- Name: attachments attachments_uploaded_by_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.attachments
    ADD CONSTRAINT attachments_uploaded_by_users_id_fk FOREIGN KEY (uploaded_by) REFERENCES public.users(id);


--
-- Name: automation_rules automation_rules_created_by_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.automation_rules
    ADD CONSTRAINT automation_rules_created_by_users_id_fk FOREIGN KEY (created_by) REFERENCES public.users(id);


--
-- Name: categories categories_department_id_departments_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_department_id_departments_id_fk FOREIGN KEY (department_id) REFERENCES public.departments(id);


--
-- Name: comments comments_ticket_id_tickets_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.comments
    ADD CONSTRAINT comments_ticket_id_tickets_id_fk FOREIGN KEY (ticket_id) REFERENCES public.tickets(id);


--
-- Name: comments comments_user_id_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.comments
    ADD CONSTRAINT comments_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: custom_field_values custom_field_values_custom_field_id_custom_fields_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.custom_field_values
    ADD CONSTRAINT custom_field_values_custom_field_id_custom_fields_id_fk FOREIGN KEY (custom_field_id) REFERENCES public.custom_fields(id);


--
-- Name: custom_field_values custom_field_values_ticket_id_tickets_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.custom_field_values
    ADD CONSTRAINT custom_field_values_ticket_id_tickets_id_fk FOREIGN KEY (ticket_id) REFERENCES public.tickets(id);


--
-- Name: custom_fields custom_fields_department_id_departments_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.custom_fields
    ADD CONSTRAINT custom_fields_department_id_departments_id_fk FOREIGN KEY (department_id) REFERENCES public.departments(id);


--
-- Name: custom_fields custom_fields_subcategory_id_subcategories_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.custom_fields
    ADD CONSTRAINT custom_fields_subcategory_id_subcategories_id_fk FOREIGN KEY (subcategory_id) REFERENCES public.subcategories(id) ON DELETE CASCADE;


--
-- Name: pause_reasons pause_reasons_paused_by_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.pause_reasons
    ADD CONSTRAINT pause_reasons_paused_by_users_id_fk FOREIGN KEY (paused_by) REFERENCES public.users(id);


--
-- Name: pause_reasons pause_reasons_ticket_id_tickets_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.pause_reasons
    ADD CONSTRAINT pause_reasons_ticket_id_tickets_id_fk FOREIGN KEY (ticket_id) REFERENCES public.tickets(id);


--
-- Name: role_permissions role_permissions_permission_id_system_permissions_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_permission_id_system_permissions_id_fk FOREIGN KEY (permission_id) REFERENCES public.system_permissions(id);


--
-- Name: role_permissions role_permissions_role_id_system_roles_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_role_id_system_roles_id_fk FOREIGN KEY (role_id) REFERENCES public.system_roles(id);


--
-- Name: service_orders service_orders_ticket_id_tickets_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.service_orders
    ADD CONSTRAINT service_orders_ticket_id_tickets_id_fk FOREIGN KEY (ticket_id) REFERENCES public.tickets(id);


--
-- Name: sla_config sla_config_category_id_categories_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.sla_config
    ADD CONSTRAINT sla_config_category_id_categories_id_fk FOREIGN KEY (category_id) REFERENCES public.categories(id);


--
-- Name: sla_rules sla_rules_department_id_departments_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.sla_rules
    ADD CONSTRAINT sla_rules_department_id_departments_id_fk FOREIGN KEY (department_id) REFERENCES public.departments(id);


--
-- Name: sla_rules sla_rules_subcategory_id_subcategories_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.sla_rules
    ADD CONSTRAINT sla_rules_subcategory_id_subcategories_id_fk FOREIGN KEY (subcategory_id) REFERENCES public.subcategories(id);


--
-- Name: sla_tracking sla_tracking_sla_rule_id_sla_rules_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.sla_tracking
    ADD CONSTRAINT sla_tracking_sla_rule_id_sla_rules_id_fk FOREIGN KEY (sla_rule_id) REFERENCES public.sla_rules(id);


--
-- Name: sla_tracking sla_tracking_ticket_id_tickets_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.sla_tracking
    ADD CONSTRAINT sla_tracking_ticket_id_tickets_id_fk FOREIGN KEY (ticket_id) REFERENCES public.tickets(id);


--
-- Name: subcategories subcategories_category_id_categories_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.subcategories
    ADD CONSTRAINT subcategories_category_id_categories_id_fk FOREIGN KEY (category_id) REFERENCES public.categories(id) ON DELETE CASCADE;


--
-- Name: subcategories subcategories_department_id_departments_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.subcategories
    ADD CONSTRAINT subcategories_department_id_departments_id_fk FOREIGN KEY (department_id) REFERENCES public.departments(id);


--
-- Name: ticket_ratings ticket_ratings_rated_by_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.ticket_ratings
    ADD CONSTRAINT ticket_ratings_rated_by_users_id_fk FOREIGN KEY (rated_by) REFERENCES public.users(id);


--
-- Name: ticket_ratings ticket_ratings_ticket_id_tickets_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.ticket_ratings
    ADD CONSTRAINT ticket_ratings_ticket_id_tickets_id_fk FOREIGN KEY (ticket_id) REFERENCES public.tickets(id);


--
-- Name: tickets tickets_approval_required_by_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.tickets
    ADD CONSTRAINT tickets_approval_required_by_users_id_fk FOREIGN KEY (approval_required_by) REFERENCES public.users(id);


--
-- Name: tickets tickets_approved_by_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.tickets
    ADD CONSTRAINT tickets_approved_by_users_id_fk FOREIGN KEY (approved_by) REFERENCES public.users(id);


--
-- Name: tickets tickets_assigned_to_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.tickets
    ADD CONSTRAINT tickets_assigned_to_users_id_fk FOREIGN KEY (assigned_to) REFERENCES public.users(id);


--
-- Name: tickets tickets_category_id_categories_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.tickets
    ADD CONSTRAINT tickets_category_id_categories_id_fk FOREIGN KEY (category_id) REFERENCES public.categories(id);


--
-- Name: tickets tickets_created_by_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.tickets
    ADD CONSTRAINT tickets_created_by_users_id_fk FOREIGN KEY (created_by) REFERENCES public.users(id);


--
-- Name: tickets tickets_requester_department_id_departments_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.tickets
    ADD CONSTRAINT tickets_requester_department_id_departments_id_fk FOREIGN KEY (requester_department_id) REFERENCES public.departments(id);


--
-- Name: tickets tickets_responsible_department_id_departments_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.tickets
    ADD CONSTRAINT tickets_responsible_department_id_departments_id_fk FOREIGN KEY (responsible_department_id) REFERENCES public.departments(id);


--
-- Name: tickets tickets_subcategory_id_subcategories_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.tickets
    ADD CONSTRAINT tickets_subcategory_id_subcategories_id_fk FOREIGN KEY (subcategory_id) REFERENCES public.subcategories(id);


--
-- Name: users users_department_id_departments_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_department_id_departments_id_fk FOREIGN KEY (department_id) REFERENCES public.departments(id);


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: public; Owner: cloud_admin
--

ALTER DEFAULT PRIVILEGES FOR ROLE cloud_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO neon_superuser WITH GRANT OPTION;


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: public; Owner: cloud_admin
--

ALTER DEFAULT PRIVILEGES FOR ROLE cloud_admin IN SCHEMA public GRANT ALL ON TABLES TO neon_superuser WITH GRANT OPTION;


--
-- PostgreSQL database dump complete
--

