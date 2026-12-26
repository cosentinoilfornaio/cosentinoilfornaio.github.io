-- =====================================================================
--  MENÙ DEL GIORNO — Cosentino il Fornaio — base de données Supabase
-- ---------------------------------------------------------------------
--  Où le lancer : Supabase > SQL Editor > New query > coller tout > Run
--  Ré-exécutable : le relancer ne supprime aucune donnée.
--
--  ⚠️ Avant le premier lancement : remplacez l'email du premier
--     administrateur dans la section 12 (c'est le compte que vous créerez
--     ensuite dans Authentication > Users > Add user).
--
--  Le principe
--    • Chaque personne a un compte (email + mot de passe, ou empreinte /
--      Face ID) et appartient à un GROUPE. Le groupe donne des DROITS.
--    • Un menu = un forno, un jour, un service (pranzo ou cena).
--    • L'opérateur compose le menu et l'envoie ; le responsable l'approuve
--      ou le refuse ; une fois approuvé, la story peut partir sur Instagram.
--    • Toute action est notée dans le registre (journal), que personne ne
--      peut modifier ni effacer.
--
--  Sommaire
--     1. Tables
--     2. Qui est connecté ? droits et périmètre
--     3. Traçabilité : auteur des lignes et registre (audit trail)
--     4. Règles : groupes et comptes
--     5. Le parcours d'un menu : enregistrer, envoyer, approuver, refuser
--     6. Ricettario : fusionner les doublons
--     7. Story, partage, notifications
--     8. Sécurité : droits et règles RLS
--     9. Images (Supabase Storage)
--    10. Comptes : seuls les emails autorisés
--    11. Temps réel
--    12. Données de départ
-- =====================================================================


-- =====================================================================
--  1. TABLES
--  Les tables « métier » ont 4 colonnes de traçabilité, remplies par la
--  base elle-même : cree_le, cree_par, modifie_le, modifie_par.
-- =====================================================================

-- 1.a  Les forni -------------------------------------------------------------
--      L'identifiant reprend le nom du fichier Excel : SIRENE, LUNGOMARE…
create table if not exists public.boutiques (
  id           text primary key check (id ~ '^[A-Z][A-Z0-9_]*$'),
  nom          text not null check (char_length(nom) between 1 and 60),   -- « Via delle Sirene »
  adresse      text not null default '' check (char_length(adresse) <= 120),
  ordre        smallint not null default 0,          -- ordre d'affichage
  active       boolean not null default true,        -- false = n'apparaît plus pour composer
  cree_le      timestamptz,
  cree_par     text,
  modifie_le   timestamptz,
  modifie_par  text
);

-- 1.b  Les groupes d'utilisateurs et leurs droits ---------------------------
--   menu.composer        composer et envoyer le menu de ses forni
--   menu.approuver       approuver ou refuser les menus de ses forni
--   menu.partager        partager / télécharger la story d'un menu approuvé
--   plats.gerer          modifier le ricettario (noms, prix, photos, doublons)
--   journal.lire         lire le registre des activités
--   donnees.exporter     exporter en Excel
--   utilisateurs.gerer   créer les comptes, les groupes, les mots de passe
--   parametres.gerer     forni, réglages Instagram / Facebook, logo
create table if not exists public.groupes (
  id           text primary key check (id ~ '^[a-z0-9][a-z0-9-]{0,39}$'),
  nom          text not null unique check (char_length(nom) between 1 and 60),
  description  text not null default '' check (char_length(description) <= 200),
  droits       text[] not null default '{}',
  systeme      boolean not null default false,       -- les 3 groupes de base : jamais supprimés
  cree_le      timestamptz,
  cree_par     text,
  modifie_le   timestamptz,
  modifie_par  text,
  constraint droits_connus check (droits <@ array[
    'menu.composer', 'menu.approuver', 'menu.partager', 'plats.gerer',
    'journal.lire', 'donnees.exporter', 'utilisateurs.gerer', 'parametres.gerer']::text[])
);

-- 1.c  Les personnes qui ont un compte --------------------------------------
--      L'email est celui du compte de connexion (en minuscules).
create table if not exists public.utilisateurs (
  email              text primary key check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  nom                text not null check (char_length(nom) between 1 and 80),
  groupe             text not null references public.groupes (id) on update cascade,
  boutiques          text[],                     -- forni de la personne ; vide = tous
  actif              boolean not null default true,      -- false = accès coupé (l'historique reste)
  doit_changer_mdp   boolean not null default false,     -- mot de passe provisoire à changer
  derniere_connexion timestamptz,
  cree_le            timestamptz,
  cree_par           text,
  modifie_le         timestamptz,
  modifie_par        text
);

-- 1.d  Le ricettario : tous les plats déjà proposés -------------------------
create table if not exists public.plats (
  id             uuid primary key default gen_random_uuid(),
  nom            text not null check (char_length(nom) between 1 and 120),
  categorie      text not null check (categorie in ('primo', 'secondo', 'contorno')),
  type           text check (type in ('terra', 'mare')),           -- vide pour les contorni
  prix           numeric(7, 2) check (prix >= 0 and prix < 1000),  -- prix habituel (proposé)
  photo          text,                                             -- chemin dans le stockage
  utilisations   integer not null default 0,     -- nombre de menus approuvés qui le contiennent
  dernier_usage  date,
  actif          boolean not null default true,  -- false = n'est plus proposé
  cree_le        timestamptz,
  cree_par       text,
  modifie_le     timestamptz,
  modifie_par    text
);

create unique index if not exists plats_nom_unique on public.plats (lower(nom));

-- 1.e  Les menus --------------------------------------------------------------
--   brouillon   en cours de composition
--   en_attente  envoyé, attend le responsable
--   approuve    validé : la story peut partir
--   refuse      refusé avec un motif : l'opérateur corrige et renvoie
--   remplace    ancienne version d'un menu corrigé après approbation
create table if not exists public.menus (
  id           uuid primary key default gen_random_uuid(),
  boutique     text not null references public.boutiques (id) on update cascade,
  jour         date not null,
  service      text not null check (service in ('pranzo', 'cena')),
  version      smallint not null default 1 check (version >= 1),
  statut       text not null default 'brouillon'
               check (statut in ('brouillon', 'en_attente', 'approuve', 'refuse', 'remplace')),
  note         text check (char_length(note) <= 300),      -- mot de l'opérateur au responsable
  motif        text check (char_length(motif) <= 500),     -- motif du refus
  photo        text,          -- photo facultative du jour (chemin dans le stockage)
  story        text,          -- image de la story (chemin dans le stockage)
  envoye_le    timestamptz,
  envoye_par   text,
  decide_le    timestamptz,
  decide_par   text,
  origine      text not null default 'app' check (origine in ('app', 'excel')),
  cree_le      timestamptz,
  cree_par     text,
  modifie_le   timestamptz,
  modifie_par  text,
  unique (boutique, jour, service, version)
);

-- Un seul menu « ouvert » et un seul menu approuvé par forno, jour et service
create unique index if not exists menus_un_seul_ouvert on public.menus (boutique, jour, service)
  where statut in ('brouillon', 'en_attente', 'refuse');
create unique index if not exists menus_un_seul_approuve on public.menus (boutique, jour, service)
  where statut = 'approuve';
create index if not exists menus_jour_idx on public.menus (jour desc);

-- 1.f  Les plats d'un menu ------------------------------------------------------
--      Le nom est recopié : modifier le ricettario ne change pas l'historique.
create table if not exists public.lignes_menu (
  id        uuid primary key default gen_random_uuid(),
  menu      uuid not null references public.menus (id) on delete cascade,
  section   text not null check (section in ('primo_terra', 'primo_mare', 'secondo_terra', 'secondo_mare', 'contorno')),
  position  smallint not null check (position >= 1),
  plat      uuid references public.plats (id) on delete set null,
  nom       text not null check (char_length(nom) between 1 and 120),
  prix      numeric(7, 2) check (prix >= 0 and prix < 1000),
  photo     text,
  unique (menu, section, position),
  -- 3 primi di terra, 3 primi di mare, 4 secondi di terra, 4 secondi di mare, 6 contorni
  constraint position_max check (position <= case section
    when 'primo_terra' then 3 when 'primo_mare' then 3
    when 'secondo_terra' then 4 when 'secondo_mare' then 4 else 6 end)
);

create index if not exists lignes_menu_menu_idx on public.lignes_menu (menu);
create index if not exists lignes_menu_plat_idx on public.lignes_menu (plat);

-- 1.g  Partages et publications de la story ------------------------------------
--   partage         bouton « Condividi » du téléphone (on ne sait pas quelle app a été choisie)
--   telechargement  bouton « Scarica »
--   instagram / facebook : publication automatique (étape 2)
create table if not exists public.publications (
  id         uuid primary key default gen_random_uuid(),
  menu       uuid not null references public.menus (id) on delete cascade,
  reseau     text not null check (reseau in ('partage', 'telechargement', 'instagram', 'facebook')),
  mode       text not null default 'manuel' check (mode in ('manuel', 'automatique')),
  resultat   text not null default 'ok' check (resultat in ('ok', 'erreur')),
  details    text check (char_length(details) <= 1000),
  cree_le    timestamptz not null default now(),
  cree_par   text
);

create index if not exists publications_menu_idx on public.publications (menu);

-- 1.h  Réglages (Instagram, Facebook, slogan, logo…) -----------------------------
create table if not exists public.parametres (
  cle          text primary key check (cle ~ '^[a-z0-9_]+$'),
  valeur       text not null default '' check (char_length(valeur) <= 1000),
  cree_le      timestamptz,
  cree_par     text,
  modifie_le   timestamptz,
  modifie_par  text
);

-- 1.i  Téléphones abonnés aux notifications ---------------------------------------
create table if not exists public.abonnements_push (
  id         uuid primary key default gen_random_uuid(),
  email      text not null references public.utilisateurs (email) on update cascade on delete cascade,
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  appareil   text check (char_length(appareil) <= 120),
  cree_le    timestamptz not null default now()
);

-- 1.j  Le registre des activités (audit trail) ------------------------------------
--      Rempli uniquement par la base. Personne ne peut le modifier ni l'effacer.
create table if not exists public.journal (
  id           bigserial primary key,
  quand        timestamptz not null default now(),
  utilisateur  text not null,   -- email, ou « sistema » (tableau de bord Supabase, sauvegarde…)
  groupe       text,
  action       text not null,   -- creation, modification, suppression, connexion, export…
  table_cible  text,
  id_ligne     text,
  champs       text[],          -- pour une modification : les champs changés
  avant        jsonb,
  apres        jsonb,
  details      text
);

create index if not exists journal_quand_idx on public.journal (quand desc);

-- 1.k  Réglages privés (lus seulement par la base, jamais par l'application) -------
--   url_fonctions         https://<projet>.supabase.co/functions/v1
--   secret_notifications  le même secret que NOTIF_SECRET dans les fonctions Supabase
create table if not exists public.config_privee (
  cle     text primary key,
  valeur  text not null default ''
);

comment on table public.boutiques        is 'I forni (modificabili da chi gestisce le impostazioni).';
comment on table public.groupes          is 'Gruppi di utenti e i loro diritti.';
comment on table public.utilisateurs     is 'Chi ha un account, in quale gruppo e per quali forni.';
comment on table public.plats            is 'Il ricettario: tutti i piatti già proposti.';
comment on table public.menus            is 'I menù del giorno, per forno, giorno e servizio.';
comment on table public.lignes_menu      is 'I piatti di ogni menù.';
comment on table public.publications     is 'Condivisioni e pubblicazioni delle storie.';
comment on table public.parametres       is 'Impostazioni: Instagram, Facebook, slogan, logo…';
comment on table public.abonnements_push is 'Telefoni iscritti alle notifiche.';
comment on table public.journal          is 'Registro delle attività (audit trail): non modificabile.';
comment on table public.config_privee    is 'Impostazioni private lette solo dal database.';


-- =====================================================================
--  2. QUI EST CONNECTÉ ?
--  Supabase met l'email de la personne connectée dans son jeton (JWT).
--  « security definer » : ces fonctions lisent les comptes même si les
--  règles RLS les protègent. Un compte désactivé n'a plus aucun droit.
-- =====================================================================

create or replace function public.mon_email()
returns text
language sql stable
set search_path = ''
as $$
  select nullif(lower(auth.jwt() ->> 'email'), '');
$$;

create or replace function public.mon_groupe()
returns text
language sql stable security definer
set search_path = ''
as $$
  select groupe from public.utilisateurs where email = public.mon_email() and actif;
$$;

-- Mes droits (l'application s'en sert pour afficher les bons écrans)
create or replace function public.mes_droits()
returns text[]
language sql stable security definer
set search_path = ''
as $$
  select coalesce((
    select g.droits from public.utilisateurs u join public.groupes g on g.id = u.groupe
    where u.email = public.mon_email() and u.actif
  ), '{}');
$$;

create or replace function public.a_le_droit(p_droit text)
returns boolean
language sql stable
set search_path = ''
as $$
  select p_droit = any (public.mes_droits());
$$;

-- Le forno b fait-il partie de mes forni ? (vide = tous les forni)
create or replace function public.dans_mon_perimetre(b text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce((
    select u.boutiques is null or cardinality(u.boutiques) = 0 or b = any (u.boutiques)
    from public.utilisateurs u
    where u.email = public.mon_email() and u.actif
  ), false);
$$;

-- Ai-je ce droit pour ce forno ?
create or replace function public.peut(p_droit text, b text)
returns boolean
language sql stable
set search_path = ''
as $$
  select public.a_le_droit(p_droit) and public.dans_mon_perimetre(b);
$$;


-- =====================================================================
--  3. TRAÇABILITÉ
-- =====================================================================

-- 3.a  Auteur et date de chaque ligne ------------------------------------------
create or replace function public.renseigner_auteur()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  qui text := coalesce(public.mon_email(), 'sistema');
begin
  if tg_op = 'INSERT' then
    new.cree_le  := now();
    new.cree_par := qui;
  else
    new.cree_le  := old.cree_le;      -- l'origine d'une ligne ne se réécrit pas
    new.cree_par := old.cree_par;
  end if;
  new.modifie_le  := now();
  new.modifie_par := qui;
  return new;
end;
$$;

-- 3.b  Registre : une ligne par création, modification, suppression ------------
--      Argument facultatif du trigger : la colonne qui identifie la ligne
--      (par défaut « id »).
create or replace function public.journaliser_changement()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  avant  jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  apres  jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  ligne  jsonb := coalesce(apres, avant);
  champs text[];
begin
  -- Import de l'historique Excel : une seule ligne de registre pour tout l'import
  if current_setting('menu.import', true) = 'oui' then
    return null;
  end if;

  if tg_op = 'UPDATE' then
    -- Les champs vraiment changés (horodatages et compteurs techniques ignorés)
    select array_agg(n.key order by n.key) into champs
    from jsonb_each(apres) as n
    where n.value is distinct from avant -> n.key
      and n.key not in ('modifie_le', 'modifie_par', 'derniere_connexion', 'utilisations', 'dernier_usage');

    if champs is null then
      return null;   -- rien d'important n'a changé : on n'encombre pas le registre
    end if;
  end if;

  insert into public.journal (utilisateur, groupe, action, table_cible, id_ligne, champs, avant, apres)
  values (
    coalesce(public.mon_email(), 'sistema'),
    public.mon_groupe(),
    case tg_op when 'INSERT' then 'creation' when 'UPDATE' then 'modification' else 'suppression' end,
    tg_table_name,
    ligne ->> coalesce(tg_argv[0], 'id'),
    champs,
    avant,
    apres
  );
  return null;
end;
$$;

-- 3.c  Le registre est inaltérable ------------------------------------------------
create or replace function public.journal_inalterable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Il registro delle attività non può essere modificato né cancellato.';
end;
$$;

drop trigger if exists journal_inalterable on public.journal;
create trigger journal_inalterable
  before update or delete on public.journal
  for each row execute function public.journal_inalterable();

drop trigger if exists journal_inalterable_vidage on public.journal;
create trigger journal_inalterable_vidage
  before truncate on public.journal
  for each statement execute function public.journal_inalterable();

-- 3.d  Événements qui ne changent pas de données -----------------------------------
--      Appelé par l'application : sb.rpc('journaliser_evenement', {...})
create or replace function public.journaliser_evenement(p_action text, p_details text default null)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if public.mon_groupe() is null then
    raise exception 'Account non autorizzato.' using errcode = '42501';
  end if;
  if p_action not in ('connexion', 'deconnexion', 'export', 'mot_de_passe', 'empreinte', 'notifications') then
    raise exception 'Azione sconosciuta: %', p_action;
  end if;

  insert into public.journal (utilisateur, groupe, action, details)
  values (public.mon_email(), public.mon_groupe(), p_action, left(p_details, 500));

  if p_action = 'connexion' then
    update public.utilisateurs set derniere_connexion = now() where email = public.mon_email();
  end if;
end;
$$;

-- 3.e  Mot de passe provisoire remplacé par la personne ----------------------------
create or replace function public.mot_de_passe_change()
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if public.mon_groupe() is null then
    raise exception 'Account non autorizzato.' using errcode = '42501';
  end if;
  update public.utilisateurs set doit_changer_mdp = false where email = public.mon_email();
  insert into public.journal (utilisateur, groupe, action, details)
  values (public.mon_email(), public.mon_groupe(), 'mot_de_passe', 'Password scelta dalla persona');
end;
$$;

-- 3.f  Branchement sur les tables -----------------------------------------------------
--      (les triggers BEFORE s'exécutent par ordre alphabétique de nom :
--       les contrôles de la section 4 passent avant « renseigner_auteur »)
do $$
declare
  t record;
begin
  for t in select * from (values
      ('boutiques', 'id'), ('groupes', 'id'), ('utilisateurs', 'email'), ('plats', 'id'),
      ('menus', 'id'), ('parametres', 'cle')) as x(nom, cle)
  loop
    execute format('drop trigger if exists renseigner_auteur on public.%I', t.nom);
    execute format('create trigger renseigner_auteur before insert or update on public.%I
                    for each row execute function public.renseigner_auteur()', t.nom);
    execute format('drop trigger if exists journaliser on public.%I', t.nom);
    execute format('create trigger journaliser after insert or update or delete on public.%I
                    for each row execute function public.journaliser_changement(%L)', t.nom, t.cle);
  end loop;
end;
$$;

-- Publications : l'auteur est noté à la création ; le registre les garde aussi
create or replace function public.auteur_publication()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.cree_le  := now();
  new.cree_par := coalesce(public.mon_email(), 'sistema');
  return new;
end;
$$;

drop trigger if exists auteur_publication on public.publications;
create trigger auteur_publication before insert on public.publications
  for each row execute function public.auteur_publication();
drop trigger if exists journaliser on public.publications;
create trigger journaliser after insert on public.publications
  for each row execute function public.journaliser_changement('id');


-- =====================================================================
--  4. RÈGLES : GROUPES ET COMPTES
-- =====================================================================

-- Il doit toujours rester au moins une personne active qui gère les comptes
-- (sinon plus personne ne pourrait rien régler).
create or replace function public.verifier_admin_restant()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  -- Depuis le tableau de bord Supabase (sans compte connecté), pas de contrôle
  if public.mon_email() is null then
    return null;
  end if;
  if not exists (
    select 1 from public.utilisateurs u join public.groupes g on g.id = u.groupe
    where u.actif and 'utilisateurs.gerer' = any (g.droits)
  ) then
    raise exception 'Deve restare almeno una persona attiva che gestisce gli utenti.';
  end if;
  return null;
end;
$$;

-- 4.a  Groupes --------------------------------------------------------------------------
create or replace function public.controle_groupe()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Seuls les 3 groupes de départ (créés par ce script) sont « système »
  if tg_op = 'INSERT' then
    if public.mon_email() is not null then
      new.systeme := false;
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    if old.systeme then
      raise exception 'Il gruppo «%» è di base e non si può eliminare.', old.nom;
    end if;
    if exists (select 1 from public.utilisateurs where groupe = old.id) then
      raise exception 'Il gruppo «%» ha ancora degli utenti: spostali in un altro gruppo prima di eliminarlo.', old.nom;
    end if;
    return old;
  end if;

  -- Modification
  if new.id <> old.id then
    raise exception 'Il codice di un gruppo non si modifica.';
  end if;
  if public.mon_email() is not null then
    new.systeme := old.systeme;
  end if;
  if old.id = 'amministratore'
     and not (new.droits @> array['utilisateurs.gerer', 'parametres.gerer']) then
    raise exception 'Il gruppo Amministratore deve poter gestire utenti e impostazioni.';
  end if;
  return new;
end;
$$;

drop trigger if exists controle_groupe on public.groupes;
create trigger controle_groupe before insert or update or delete on public.groupes
  for each row execute function public.controle_groupe();

drop trigger if exists verifier_admin_restant on public.groupes;
create trigger verifier_admin_restant after update on public.groupes
  for each row execute function public.verifier_admin_restant();

-- 4.b  Comptes -----------------------------------------------------------------------------
--      L'email ne change pas ; on ne se désactive pas soi-même ; les forni
--      indiqués doivent exister ; jamais de suppression (on désactive).
create or replace function public.controle_compte()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  b text;
begin
  if tg_op = 'DELETE' then
    raise exception 'Un account non si elimina: disattivalo (lo storico resta nel registro).';
  end if;
  if tg_op = 'UPDATE' and new.email <> old.email then
    raise exception 'L''email di un account non si modifica: crea un nuovo utente.';
  end if;
  if tg_op = 'UPDATE' and old.email = public.mon_email() and not new.actif then
    raise exception 'Non puoi disattivare il tuo stesso account.';
  end if;

  new.nom := trim(new.nom);
  if new.boutiques is not null and cardinality(new.boutiques) = 0 then
    new.boutiques := null;     -- vide = tous les forni
  end if;
  foreach b in array coalesce(new.boutiques, '{}') loop
    if not exists (select 1 from public.boutiques where id = b) then
      raise exception 'Forno sconosciuto: %', b;
    end if;
  end loop;
  return new;
end;
$$;

drop trigger if exists controle_compte on public.utilisateurs;
create trigger controle_compte before insert or update or delete on public.utilisateurs
  for each row execute function public.controle_compte();

drop trigger if exists verifier_admin_restant on public.utilisateurs;
create trigger verifier_admin_restant after update on public.utilisateurs
  for each row execute function public.verifier_admin_restant();

-- 4.c  Ricettario : nom propre (espaces en trop retirés) ------------------------------------
create or replace function public.nettoyer_plat()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.nom := regexp_replace(trim(new.nom), '\s+', ' ', 'g');
  if new.categorie = 'contorno' then
    new.type := null;
  end if;
  return new;
end;
$$;

drop trigger if exists nettoyer_plat on public.plats;
create trigger nettoyer_plat before insert or update on public.plats
  for each row execute function public.nettoyer_plat();


-- =====================================================================
--  5. LE PARCOURS D'UN MENU
--  Les menus ne s'écrivent que par ces fonctions (jamais directement) :
--  chacune vérifie le droit, le forno et l'étape du menu.
--    enregistrer_menu   composer / corriger (brouillon, ou en attente)
--    envoyer_menu       brouillon → en attente (le responsable est prévenu)
--    approuver_menu     en attente → approuvé (la story peut partir)
--    refuser_menu       en attente → refusé, avec un motif
--    corriger_menu      menu approuvé → nouvelle version à composer
--    supprimer_menu     efface un brouillon ou un menu refusé
-- =====================================================================

-- Le contenu d'un menu, pour le registre (avant / après)
create or replace function public.contenu_menu(p_menu uuid)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('section', section, 'position', position,
                                               'nom', nom, 'prix', prix, 'photo', photo)
                            order by section, position), '[]'::jsonb)
  from public.lignes_menu where menu = p_menu;
$$;

-- 5.a  Enregistrer (créer ou corriger) un menu ---------------------------------------------
--   p_menu = { id?, boutique, jour, service, note?, photo?,
--              lignes: [{ section, position, nom, prix?, photo? }, …] }
--   Sans id : reprend le menu ouvert de ce forno / jour / service s'il existe,
--   sinon en crée un (nouvelle version si un menu approuvé existe déjà).
create or replace function public.enregistrer_menu(p_menu jsonb)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id       uuid := nullif(p_menu ->> 'id', '')::uuid;
  v_boutique text := p_menu ->> 'boutique';
  v_jour     date := nullif(p_menu ->> 'jour', '')::date;
  v_service  text := p_menu ->> 'service';
  v_menu     public.menus;
  v_avant    jsonb;
  v_ligne    jsonb;
  v_nom      text;
  v_section  text;
  v_plat     uuid;
  v_prix     numeric;
begin
  if v_id is not null then
    select * into v_menu from public.menus where id = v_id for update;
    if not found then
      raise exception 'Menù non trovato.';
    end if;
    v_boutique := v_menu.boutique;
  end if;

  if not public.peut('menu.composer', v_boutique) then
    raise exception 'Operazione non permessa per il tuo profilo.' using errcode = '42501';
  end if;

  if v_id is null then
    if v_jour is null or v_service not in ('pranzo', 'cena')
       or not exists (select 1 from public.boutiques where id = v_boutique and active) then
      raise exception 'Indica forno, giorno e servizio.';
    end if;
    select * into v_menu from public.menus
     where boutique = v_boutique and jour = v_jour and service = v_service
       and statut in ('brouillon', 'en_attente', 'refuse')
     for update;
    if not found then
      insert into public.menus (boutique, jour, service, version)
      values (v_boutique, v_jour, v_service,
              coalesce((select max(version) from public.menus
                        where boutique = v_boutique and jour = v_jour and service = v_service), 0) + 1)
      returning * into v_menu;
    end if;
  elsif v_menu.statut in ('approuve', 'remplace') then
    raise exception 'Questo menù è già approvato: usa «Correggi» per crearne una nuova versione.';
  end if;

  v_avant := public.contenu_menu(v_menu.id);
  delete from public.lignes_menu where menu = v_menu.id;

  for v_ligne in select * from jsonb_array_elements(coalesce(p_menu -> 'lignes', '[]'::jsonb)) loop
    v_nom := regexp_replace(trim(coalesce(v_ligne ->> 'nom', '')), '\s+', ' ', 'g');
    continue when v_nom = '';
    v_section := v_ligne ->> 'section';
    v_prix := nullif(v_ligne ->> 'prix', '')::numeric;

    -- Le plat dans le ricettario (ajouté s'il est nouveau)
    select id into v_plat from public.plats where lower(nom) = lower(v_nom);
    if v_plat is null then
      insert into public.plats (nom, categorie, type, prix)
      values (v_nom, split_part(v_section, '_', 1), nullif(split_part(v_section, '_', 2), ''), v_prix)
      returning id into v_plat;
    end if;

    insert into public.lignes_menu (menu, section, position, plat, nom, prix, photo)
    values (v_menu.id, v_section, (v_ligne ->> 'position')::smallint, v_plat, v_nom, v_prix,
            nullif(v_ligne ->> 'photo', ''));
  end loop;

  update public.menus
     set note  = nullif(trim(coalesce(p_menu ->> 'note', '')), ''),
         photo = nullif(p_menu ->> 'photo', '')
   where id = v_menu.id;

  -- Le contenu avant / après dans le registre
  if v_avant is distinct from public.contenu_menu(v_menu.id) then
    insert into public.journal (utilisateur, groupe, action, table_cible, id_ligne, champs, avant, apres, details)
    values (public.mon_email(), public.mon_groupe(), 'modification', 'lignes_menu', v_menu.id::text,
            array['piatti'], jsonb_build_object('piatti', v_avant),
            jsonb_build_object('piatti', public.contenu_menu(v_menu.id)),
            format('%s · %s · %s', v_menu.boutique, to_char(v_menu.jour, 'DD/MM/YYYY'), v_menu.service));
  end if;

  return v_menu.id;
end;
$$;

-- 5.b  Envoyer au responsable ------------------------------------------------------------------
create or replace function public.envoyer_menu(p_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_menu public.menus;
begin
  select * into v_menu from public.menus where id = p_id for update;
  if not found or not public.peut('menu.composer', v_menu.boutique) then
    raise exception 'Menù non trovato o fuori dai tuoi forni.' using errcode = '42501';
  end if;
  if v_menu.statut not in ('brouillon', 'refuse') then
    raise exception 'Questo menù è già stato inviato.';
  end if;
  if not exists (select 1 from public.lignes_menu where menu = p_id) then
    raise exception 'Il menù è vuoto: aggiungi almeno un piatto.';
  end if;

  update public.menus
     set statut = 'en_attente', envoye_le = now(), envoye_par = public.mon_email(), motif = null
   where id = p_id;
end;
$$;

-- 5.c  Approuver -----------------------------------------------------------------------------------
--   p_story : chemin de l'image de la story déjà envoyée dans le stockage (facultatif)
--   Un responsable peut approuver directement un menu qu'il a composé lui-même.
create or replace function public.approuver_menu(p_id uuid, p_story text default null)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_menu   public.menus;
  v_ancien uuid;
begin
  select * into v_menu from public.menus where id = p_id for update;
  if not found or not public.peut('menu.approuver', v_menu.boutique) then
    raise exception 'Menù non trovato o fuori dai tuoi forni.' using errcode = '42501';
  end if;
  if v_menu.statut not in ('en_attente', 'brouillon') then
    raise exception 'Questo menù non è in attesa di approvazione.';
  end if;
  if not exists (select 1 from public.lignes_menu where menu = p_id) then
    raise exception 'Il menù è vuoto.';
  end if;

  -- L'ancienne version approuvée (s'il y en a une) est remplacée
  update public.menus set statut = 'remplace'
   where boutique = v_menu.boutique and jour = v_menu.jour and service = v_menu.service
     and statut = 'approuve'
  returning id into v_ancien;

  update public.menus
     set statut     = 'approuve',
         decide_le  = now(),
         decide_par = public.mon_email(),
         envoye_le  = coalesce(envoye_le, now()),
         envoye_par = coalesce(envoye_par, public.mon_email()),
         story      = coalesce(nullif(p_story, ''), story),
         motif      = null
   where id = p_id;

  -- Statistiques du ricettario (une seule fois par forno / jour / service)
  if v_ancien is null then
    update public.plats p
       set utilisations  = p.utilisations + 1,
           dernier_usage = greatest(p.dernier_usage, v_menu.jour)
     where p.id in (select plat from public.lignes_menu where menu = p_id and plat is not null);
  end if;
end;
$$;

-- 5.d  Refuser (motif obligatoire : l'opérateur le verra) -------------------------------------------
create or replace function public.refuser_menu(p_id uuid, p_motif text)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_menu public.menus;
begin
  select * into v_menu from public.menus where id = p_id for update;
  if not found or not public.peut('menu.approuver', v_menu.boutique) then
    raise exception 'Menù non trovato o fuori dai tuoi forni.' using errcode = '42501';
  end if;
  if v_menu.statut <> 'en_attente' then
    raise exception 'Questo menù non è in attesa di approvazione.';
  end if;
  if coalesce(trim(p_motif), '') = '' then
    raise exception 'Indica il motivo del rifiuto.';
  end if;

  update public.menus
     set statut = 'refuse', motif = left(trim(p_motif), 500),
         decide_le = now(), decide_par = public.mon_email()
   where id = p_id;
end;
$$;

-- 5.e  Corriger un menu déjà approuvé : nouvelle version, à approuver à son tour ---------------------
create or replace function public.corriger_menu(p_id uuid)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_menu    public.menus;
  v_nouveau uuid;
begin
  select * into v_menu from public.menus where id = p_id;
  if not found or not public.peut('menu.composer', v_menu.boutique) then
    raise exception 'Menù non trovato o fuori dai tuoi forni.' using errcode = '42501';
  end if;
  if v_menu.statut <> 'approuve' then
    raise exception 'Si correggono solo i menù approvati.';
  end if;

  -- Une correction est déjà en cours ? On la reprend.
  select id into v_nouveau from public.menus
   where boutique = v_menu.boutique and jour = v_menu.jour and service = v_menu.service
     and statut in ('brouillon', 'en_attente', 'refuse');
  if v_nouveau is not null then
    return v_nouveau;
  end if;

  insert into public.menus (boutique, jour, service, version, note, photo)
  values (v_menu.boutique, v_menu.jour, v_menu.service,
          (select max(version) from public.menus
            where boutique = v_menu.boutique and jour = v_menu.jour and service = v_menu.service) + 1,
          v_menu.note, v_menu.photo)
  returning id into v_nouveau;

  insert into public.lignes_menu (menu, section, position, plat, nom, prix, photo)
  select v_nouveau, section, position, plat, nom, prix, photo
  from public.lignes_menu where menu = p_id;

  return v_nouveau;
end;
$$;

-- 5.f  Effacer un brouillon ou un menu refusé ----------------------------------------------------------
create or replace function public.supprimer_menu(p_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_menu public.menus;
begin
  select * into v_menu from public.menus where id = p_id for update;
  if not found or not public.peut('menu.composer', v_menu.boutique) then
    raise exception 'Menù non trovato o fuori dai tuoi forni.' using errcode = '42501';
  end if;
  if v_menu.statut not in ('brouillon', 'refuse') then
    raise exception 'Si eliminano solo le bozze e i menù rifiutati.';
  end if;

  -- Le contenu effacé reste lisible dans le registre
  insert into public.journal (utilisateur, groupe, action, table_cible, id_ligne, champs, avant, details)
  values (public.mon_email(), public.mon_groupe(), 'suppression', 'lignes_menu', p_id::text,
          array['piatti'], jsonb_build_object('piatti', public.contenu_menu(p_id)),
          format('%s · %s · %s', v_menu.boutique, to_char(v_menu.jour, 'DD/MM/YYYY'), v_menu.service));

  delete from public.menus where id = p_id;
end;
$$;


-- =====================================================================
--  6. RICETTARIO : FUSIONNER LES DOUBLONS
--  « Parmigiana di melenzane » + « Parmigiana di melanzane » → un seul
--  plat. Les menus passés gardent leur texte d'origine ; seul le lien
--  vers le ricettario change. Réservé au droit plats.gerer.
-- =====================================================================

create or replace function public.fusionner_plats(p_garder uuid, p_doublons uuid[])
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_garde public.plats;
begin
  if not public.a_le_droit('plats.gerer') then
    raise exception 'Operazione non permessa per il tuo profilo.' using errcode = '42501';
  end if;
  select * into v_garde from public.plats where id = p_garder;
  if not found then
    raise exception 'Piatto non trovato.';
  end if;
  p_doublons := array_remove(p_doublons, p_garder);
  if coalesce(cardinality(p_doublons), 0) = 0 then
    raise exception 'Scegli almeno un doppione da unire.';
  end if;

  update public.lignes_menu set plat = p_garder where plat = any (p_doublons);

  update public.plats
     set utilisations  = v_garde.utilisations + coalesce((select sum(utilisations) from public.plats where id = any (p_doublons)), 0),
         dernier_usage = greatest(v_garde.dernier_usage, (select max(dernier_usage) from public.plats where id = any (p_doublons))),
         prix          = coalesce(v_garde.prix, (select max(prix) from public.plats where id = any (p_doublons))),
         photo         = coalesce(v_garde.photo, (select max(photo) from public.plats where id = any (p_doublons)))
   where id = p_garder;

  delete from public.plats where id = any (p_doublons);   -- chaque suppression est notée au registre
end;
$$;


-- =====================================================================
--  7. STORY, PARTAGE, NOTIFICATIONS
-- =====================================================================

-- 7.a  Nouvelle image de story pour un menu approuvé (si on la régénère)
create or replace function public.definir_story(p_id uuid, p_story text)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_menu public.menus;
begin
  select * into v_menu from public.menus where id = p_id;
  if not found or not (public.peut('menu.approuver', v_menu.boutique) or public.peut('menu.partager', v_menu.boutique)) then
    raise exception 'Menù non trovato o fuori dai tuoi forni.' using errcode = '42501';
  end if;
  if v_menu.statut <> 'approuve' then
    raise exception 'La storia si crea solo per un menù approvato.';
  end if;
  update public.menus set story = nullif(p_story, '') where id = p_id;
end;
$$;

-- 7.b  Noter un partage (bouton Condividi) ou un téléchargement (Scarica)
create or replace function public.noter_publication(p_menu uuid, p_reseau text, p_details text default null)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_menu public.menus;
begin
  select * into v_menu from public.menus where id = p_menu;
  if not found or not public.peut('menu.partager', v_menu.boutique) then
    raise exception 'Operazione non permessa per il tuo profilo.' using errcode = '42501';
  end if;
  if v_menu.statut <> 'approuve' then
    raise exception 'Si condividono solo i menù approvati.';
  end if;
  if p_reseau not in ('partage', 'telechargement') then
    raise exception 'Tipo di condivisione sconosciuto.';
  end if;
  insert into public.publications (menu, reseau, mode, resultat, details)
  values (p_menu, p_reseau, 'manuel', 'ok', left(p_details, 1000));
end;
$$;

-- 7.c  Ce téléphone reçoit les notifications ------------------------------------------------------
create or replace function public.abonner_notifications(p_endpoint text, p_p256dh text, p_auth text, p_appareil text default null)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if public.mon_groupe() is null then
    raise exception 'Account non autorizzato.' using errcode = '42501';
  end if;
  if p_endpoint !~ '^https://' then
    raise exception 'Indirizzo di notifica non valido.';
  end if;
  insert into public.abonnements_push (email, endpoint, p256dh, auth, appareil)
  values (public.mon_email(), p_endpoint, p_p256dh, p_auth, left(p_appareil, 120))
  on conflict (endpoint) do update
    set email = excluded.email, p256dh = excluded.p256dh, auth = excluded.auth,
        appareil = excluded.appareil, cree_le = now();
  insert into public.journal (utilisateur, groupe, action, details)
  values (public.mon_email(), public.mon_groupe(), 'notifications', 'Notifiche attivate: ' || coalesce(left(p_appareil, 120), 'telefono'));
end;
$$;

create or replace function public.desabonner_notifications(p_endpoint text)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  delete from public.abonnements_push where endpoint = p_endpoint and email = public.mon_email();
  if found then
    insert into public.journal (utilisateur, groupe, action, details)
    values (public.mon_email(), public.mon_groupe(), 'notifications', 'Notifiche disattivate su questo telefono');
  end if;
end;
$$;

-- 7.d  Prévenir les bonnes personnes quand un menu change d'étape -------------------------------
--      La base appelle la fonction Supabase « notifiche » (extension pg_net).
--      Sans pg_net ou sans réglage (config_privee), rien ne bloque : le menu
--      avance normalement, seule la notification ne part pas.
create or replace function public.annoncer_menu()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_evenement text;
  v_url       text;
  v_secret    text;
begin
  if new.statut is not distinct from old.statut then
    return null;
  end if;
  v_evenement := case new.statut
    when 'en_attente' then 'menu_envoye'
    when 'approuve'   then 'menu_approuve'
    when 'refuse'     then 'menu_refuse' end;
  if v_evenement is null then
    return null;
  end if;

  select valeur into v_url    from public.config_privee where cle = 'url_fonctions';
  select valeur into v_secret from public.config_privee where cle = 'secret_notifications';
  if coalesce(v_url, '') = '' or not exists (select 1 from pg_catalog.pg_extension where extname = 'pg_net') then
    return null;
  end if;

  begin
    execute 'select net.http_post(url := $1, body := $2, headers := $3)'
      using rtrim(v_url, '/') || '/notifiche',
            jsonb_build_object('evenement', v_evenement, 'menu', new.id),
            jsonb_build_object('Content-Type', 'application/json', 'x-secret', coalesce(v_secret, ''));

    -- Étape 2 : publication automatique sur Instagram et Facebook
    if v_evenement = 'menu_approuve'
       and (select valeur from public.parametres where cle = 'publication_automatique') = 'oui' then
      execute 'select net.http_post(url := $1, body := $2, headers := $3)'
        using rtrim(v_url, '/') || '/pubblica-storia',
              jsonb_build_object('menu', new.id),
              jsonb_build_object('Content-Type', 'application/json', 'x-secret', coalesce(v_secret, ''));
    end if;
  exception when others then
    raise warning 'Notifica non inviata: %', sqlerrm;
  end;
  return null;
end;
$$;

drop trigger if exists annoncer on public.menus;
create trigger annoncer after update of statut on public.menus
  for each row execute function public.annoncer_menu();

do $$
begin
  begin
    create extension if not exists pg_net with schema extensions;   -- schéma conseillé par Supabase
  exception when others then
    create extension if not exists pg_net;
  end;
exception when others then
  raise notice 'Extension pg_net indisponible : les notifications ne partiront pas (%).', sqlerrm;
end;
$$;


-- 7.e  Import de l'historique Excel depuis l'app ---------------------------------------------
--      Le fichier supabase/storico.json (outils/importer_excel.py) contient le même historique
--      que storico-excel.sql. L'app l'envoie ici (Altro › Impostazioni › « Importa lo storico »).
--      Ré-exécutable : rien n'est ajouté deux fois. Une seule ligne dans le registre.
create or replace function public.importer_storico(p_donnees jsonb)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_plats  integer;
  v_menus  integer;
  v_lignes integer;
begin
  if public.mon_email() is not null and not public.a_le_droit('parametres.gerer') then
    raise exception 'Solo chi gestisce le impostazioni può importare lo storico.' using errcode = '42501';
  end if;
  if jsonb_typeof(p_donnees -> 'plats') is distinct from 'array' or jsonb_typeof(p_donnees -> 'menus') is distinct from 'array' then
    raise exception 'File dello storico non valido.' using errcode = '22023';
  end if;
  perform set_config('menu.import', 'oui', true);    -- pas une ligne de registre par menu

  -- [id, nom, catégorie, type, utilisations, dernier usage]
  insert into public.plats (id, nom, categorie, type, utilisations, dernier_usage)
  select (p ->> 0)::uuid, p ->> 1, p ->> 2, nullif(p ->> 3, ''), coalesce((p ->> 4)::integer, 0), (p ->> 5)::date
  from jsonb_array_elements(p_donnees -> 'plats') p
  on conflict do nothing;
  get diagnostics v_plats = row_count;

  -- [id, forno, jour, service, envoyé le, lignes]
  insert into public.menus (id, boutique, jour, service, version, statut, envoye_le, envoye_par, decide_le, decide_par, origine)
  select (m ->> 0)::uuid, m ->> 1, (m ->> 2)::date, m ->> 3, 1, 'approuve',
         (m ->> 4)::timestamptz, 'excel', (m ->> 4)::timestamptz, 'excel', 'excel'
  from jsonb_array_elements(p_donnees -> 'menus') m
  where exists (select 1 from public.boutiques b where b.id = m ->> 1)
  on conflict do nothing;
  get diagnostics v_menus = row_count;

  -- lignes : [section, position, n° du plat dans la liste « plats »]
  insert into public.lignes_menu (menu, section, position, plat, nom)
  select (m ->> 0)::uuid, l ->> 0, (l ->> 1)::smallint, pl.id, n.nom
  from jsonb_array_elements(p_donnees -> 'menus') m
  cross join lateral jsonb_array_elements(m -> 5) l
  cross join lateral (select p_donnees -> 'plats' -> ((l ->> 2)::integer) ->> 1 as nom) n
  left join public.plats pl on lower(pl.nom) = lower(n.nom)
  where exists (select 1 from public.menus mm where mm.id = (m ->> 0)::uuid)
  on conflict do nothing;
  get diagnostics v_lignes = row_count;

  -- Statistiques du ricettario recalculées sur tous les menus approuvés
  update public.plats p set utilisations = s.n, dernier_usage = s.d
  from (select l.plat, count(*) as n, max(m.jour) as d
        from public.lignes_menu l join public.menus m on m.id = l.menu
        where m.statut = 'approuve' and l.plat is not null group by l.plat) s
  where s.plat = p.id;

  if v_menus > 0 or v_plats > 0 then
    insert into public.journal (utilisateur, groupe, action, table_cible, details)
    values (coalesce(public.mon_email(), 'sistema'), public.mon_groupe(), 'import', 'menus',
            format('Import del file Excel %s: %s menù, %s piatti', coalesce(p_donnees ->> 'fichier', ''), v_menus, v_plats));
  end if;
  return jsonb_build_object('menus', v_menus, 'plats', v_plats, 'lignes', v_lignes);
end;
$$;

-- =====================================================================
--  8. SÉCURITÉ : DROITS ET RÈGLES RLS
--  « anon » (sans compte) n'a accès à rien : l'application demande
--  toujours une connexion. Les GRANT disent quelles opérations sont
--  possibles ; les POLICY (RLS) disent sur quelles lignes.
-- =====================================================================

revoke all on public.boutiques, public.groupes, public.utilisateurs, public.plats, public.menus,
              public.lignes_menu, public.publications, public.parametres, public.abonnements_push,
              public.journal, public.config_privee
  from anon, authenticated;
revoke all on sequence public.journal_id_seq from anon, authenticated;

grant select on public.boutiques, public.groupes, public.utilisateurs, public.plats, public.menus,
                public.lignes_menu, public.publications, public.parametres, public.journal
  to authenticated;
grant insert, update on public.boutiques, public.groupes, public.parametres to authenticated;
grant delete on public.groupes to authenticated;
grant insert (email, nom, groupe, boutiques, actif), update (nom, groupe, boutiques, actif)
  on public.utilisateurs to authenticated;
grant insert (nom, categorie, type, prix, photo, actif), update (nom, categorie, type, prix, photo, actif), delete
  on public.plats to authenticated;
grant select, delete on public.abonnements_push to authenticated;
-- menus, lignes_menu, publications : écriture uniquement par les fonctions de la section 5 à 7

-- Fonctions : les fonctions internes ne s'appellent pas directement
revoke execute on function
  public.renseigner_auteur(), public.journaliser_changement(), public.journal_inalterable(),
  public.auteur_publication(), public.verifier_admin_restant(), public.controle_groupe(),
  public.controle_compte(), public.nettoyer_plat(), public.annoncer_menu(), public.contenu_menu(uuid)
  from public, anon, authenticated;

revoke execute on function
  public.journaliser_evenement(text, text), public.mot_de_passe_change(),
  public.enregistrer_menu(jsonb), public.envoyer_menu(uuid), public.approuver_menu(uuid, text),
  public.refuser_menu(uuid, text), public.corriger_menu(uuid), public.supprimer_menu(uuid),
  public.fusionner_plats(uuid, uuid[]), public.definir_story(uuid, text),
  public.noter_publication(uuid, text, text),
  public.abonner_notifications(text, text, text, text), public.desabonner_notifications(text),
  public.importer_storico(jsonb)
  from public, anon;

grant execute on function
  public.journaliser_evenement(text, text), public.mot_de_passe_change(),
  public.enregistrer_menu(jsonb), public.envoyer_menu(uuid), public.approuver_menu(uuid, text),
  public.refuser_menu(uuid, text), public.corriger_menu(uuid), public.supprimer_menu(uuid),
  public.fusionner_plats(uuid, uuid[]), public.definir_story(uuid, text),
  public.noter_publication(uuid, text, text),
  public.abonner_notifications(text, text, text, text), public.desabonner_notifications(text),
  public.importer_storico(jsonb)
  to authenticated;

revoke execute on function
  public.mon_email(), public.mon_groupe(), public.mes_droits(), public.a_le_droit(text),
  public.dans_mon_perimetre(text), public.peut(text, text)
  from public, anon;
grant execute on function
  public.mon_email(), public.mon_groupe(), public.mes_droits(), public.a_le_droit(text),
  public.dans_mon_perimetre(text), public.peut(text, text)
  to authenticated;

alter table public.boutiques        enable row level security;
alter table public.groupes          enable row level security;
alter table public.utilisateurs     enable row level security;
alter table public.plats            enable row level security;
alter table public.menus            enable row level security;
alter table public.lignes_menu      enable row level security;
alter table public.publications     enable row level security;
alter table public.parametres       enable row level security;
alter table public.abonnements_push enable row level security;
alter table public.journal          enable row level security;
alter table public.config_privee    enable row level security;   -- personne via l'API :
drop policy if exists "aucun accès depuis l'app" on public.config_privee;
create policy "aucun accès depuis l'app" on public.config_privee
  as restrictive for all to anon, authenticated using (false) with check (false);

-- 8.a  FORNI : toute l'équipe lit ; « parametres.gerer » règle --------------------------
drop policy if exists "boutiques : lecture" on public.boutiques;
create policy "boutiques : lecture" on public.boutiques
  for select to authenticated using ((select public.mon_groupe()) is not null);

drop policy if exists "boutiques : réglages" on public.boutiques;
create policy "boutiques : réglages" on public.boutiques
  for all to authenticated
  using ((select public.a_le_droit('parametres.gerer')))
  with check ((select public.a_le_droit('parametres.gerer')));

-- 8.b  GROUPES : toute l'équipe lit ; « utilisateurs.gerer » crée, modifie, supprime -----
drop policy if exists "groupes : lecture" on public.groupes;
create policy "groupes : lecture" on public.groupes
  for select to authenticated using ((select public.mon_groupe()) is not null);

drop policy if exists "groupes : gestion" on public.groupes;
create policy "groupes : gestion" on public.groupes
  for all to authenticated
  using ((select public.a_le_droit('utilisateurs.gerer')))
  with check ((select public.a_le_droit('utilisateurs.gerer')));

-- 8.c  UTILISATEURS : l'équipe voit les noms ; « utilisateurs.gerer » gère ----------------
drop policy if exists "utilisateurs : lecture" on public.utilisateurs;
create policy "utilisateurs : lecture" on public.utilisateurs
  for select to authenticated
  using (email = (select public.mon_email()) or (select public.mon_groupe()) is not null);

drop policy if exists "utilisateurs : création" on public.utilisateurs;
create policy "utilisateurs : création" on public.utilisateurs
  for insert to authenticated
  with check ((select public.a_le_droit('utilisateurs.gerer')));

drop policy if exists "utilisateurs : modification" on public.utilisateurs;
create policy "utilisateurs : modification" on public.utilisateurs
  for update to authenticated
  using ((select public.a_le_droit('utilisateurs.gerer')))
  with check ((select public.a_le_droit('utilisateurs.gerer')));

-- 8.d  RICETTARIO : l'équipe lit ; « plats.gerer » modifie (les opérateurs ajoutent
--      leurs plats nouveaux en enregistrant un menu) --------------------------------------
drop policy if exists "plats : lecture" on public.plats;
create policy "plats : lecture" on public.plats
  for select to authenticated using ((select public.mon_groupe()) is not null);

drop policy if exists "plats : gestion" on public.plats;
create policy "plats : gestion" on public.plats
  for all to authenticated
  using ((select public.a_le_droit('plats.gerer')))
  with check ((select public.a_le_droit('plats.gerer')));

-- 8.e  MENUS et leurs plats : lecture dans ses forni ---------------------------------------
drop policy if exists "menus : lecture dans ses forni" on public.menus;
create policy "menus : lecture dans ses forni" on public.menus
  for select to authenticated using (public.dans_mon_perimetre(boutique));

drop policy if exists "lignes : lecture dans ses forni" on public.lignes_menu;
create policy "lignes : lecture dans ses forni" on public.lignes_menu
  for select to authenticated
  using (exists (select 1 from public.menus m where m.id = menu and public.dans_mon_perimetre(m.boutique)));

drop policy if exists "publications : lecture dans ses forni" on public.publications;
create policy "publications : lecture dans ses forni" on public.publications
  for select to authenticated
  using (exists (select 1 from public.menus m where m.id = menu and public.dans_mon_perimetre(m.boutique)));

-- 8.f  RÉGLAGES : l'équipe lit ; « parametres.gerer » règle -----------------------------------
drop policy if exists "parametres : lecture" on public.parametres;
create policy "parametres : lecture" on public.parametres
  for select to authenticated using ((select public.mon_groupe()) is not null);

drop policy if exists "parametres : réglages" on public.parametres;
create policy "parametres : réglages" on public.parametres
  for all to authenticated
  using ((select public.a_le_droit('parametres.gerer')))
  with check ((select public.a_le_droit('parametres.gerer')));

-- 8.g  NOTIFICATIONS : chacun voit et retire seulement ses téléphones ---------------------------
drop policy if exists "abonnements : les siens" on public.abonnements_push;
create policy "abonnements : les siens" on public.abonnements_push
  for all to authenticated
  using (email = (select public.mon_email()))
  with check (email = (select public.mon_email()));

-- 8.h  REGISTRE : lecture avec le droit « journal.lire » ------------------------------------------
drop policy if exists "journal : lecture" on public.journal;
create policy "journal : lecture" on public.journal
  for select to authenticated using ((select public.a_le_droit('journal.lire')));


-- =====================================================================
--  9. IMAGES (Supabase Storage)
--  Bucket public « immagini » : les stories et les photos s'affichent
--  sans connexion (Instagram doit pouvoir lire la story en étape 2).
--    stories/<FORNO>/<menu>.jpg   envoi : qui approuve ou partage ce forno
--    foto/<FORNO>/<…>.webp        envoi : qui compose pour ce forno
--    marchio/<…>                  logo : qui gère les réglages
--  Limite : 2 Mo par fichier.
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('immagini', 'immagini', true, 2097152, array['image/jpeg', 'image/webp', 'image/png'])
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.peut_ecrire_image(p_nom text)
returns boolean
language sql stable
set search_path = ''
as $$
  select case (storage.foldername(p_nom))[1]
    when 'stories' then public.peut('menu.approuver', (storage.foldername(p_nom))[2])
                     or public.peut('menu.partager', (storage.foldername(p_nom))[2])
    when 'foto'    then public.peut('menu.composer', (storage.foldername(p_nom))[2])
                     or (public.a_le_droit('plats.gerer') and (storage.foldername(p_nom))[2] = 'ricettario')
    when 'marchio' then public.a_le_droit('parametres.gerer')
    else false
  end;
$$;

revoke execute on function public.peut_ecrire_image(text) from public, anon;
grant execute on function public.peut_ecrire_image(text) to authenticated;

drop policy if exists "immagini : lecture" on storage.objects;
create policy "immagini : lecture" on storage.objects
  for select to authenticated using (bucket_id = 'immagini');

drop policy if exists "immagini : envoi" on storage.objects;
create policy "immagini : envoi" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'immagini' and public.peut_ecrire_image(name));

drop policy if exists "immagini : remplacement" on storage.objects;
create policy "immagini : remplacement" on storage.objects
  for update to authenticated
  using (bucket_id = 'immagini' and public.peut_ecrire_image(name))
  with check (bucket_id = 'immagini' and public.peut_ecrire_image(name));

drop policy if exists "immagini : suppression" on storage.objects;
create policy "immagini : suppression" on storage.objects
  for delete to authenticated
  using (bucket_id = 'immagini' and public.peut_ecrire_image(name));

-- Envois et suppressions d'images dans le registre
do $$
begin
  drop trigger if exists journaliser on storage.objects;
  create trigger journaliser after insert or delete on storage.objects
    for each row execute function public.journaliser_changement('name');
exception when insufficient_privilege then
  raise notice 'Registro delle immagini non attivato (diritti insufficienti su storage.objects).';
end;
$$;


-- =====================================================================
--  10. COMPTES : SEULS LES EMAILS AUTORISÉS
--  Les comptes sont créés par l'administrateur (écran Utenti, fonction
--  Supabase « gestione-utenti »). Une adresse absente de la table
--  utilisateurs ne peut jamais obtenir de compte.
-- =====================================================================

create or replace function public.inscription_autorisee()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.utilisateurs where email = lower(new.email) and actif) then
    raise exception 'Indirizzo non autorizzato: chiedi all''amministratore di creare il tuo account.';
  end if;
  return new;
end;
$$;

revoke execute on function public.inscription_autorisee() from public, anon, authenticated;

drop trigger if exists inscription_autorisee on auth.users;
create trigger inscription_autorisee
  before insert on auth.users
  for each row execute function public.inscription_autorisee();

-- L'identifiant du compte de connexion d'un email (pour la fonction gestione-utenti,
-- qui utilise la clé secrète : jamais appelable depuis l'application)
create or replace function public.id_compte(p_email text)
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select id from auth.users where lower(email) = lower(p_email) limit 1;
$$;

revoke execute on function public.id_compte(text) from public, anon, authenticated;
do $$
begin
  grant execute on function public.id_compte(text) to service_role;
exception when undefined_object then null;
end;
$$;


-- =====================================================================
--  11. TEMPS RÉEL
--  Les écrans se mettent à jour tout seuls quand un menu change.
--  Les règles RLS s'appliquent aussi ici.
-- =====================================================================

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'menus'
  ) then
    alter publication supabase_realtime add table public.menus;
  end if;
exception when undefined_object then
  raise notice 'Publication supabase_realtime absente : pas de temps réel.';
end;
$$;


-- =====================================================================
--  12. DONNÉES DE DÉPART
--  « on conflict do nothing » : une ligne déjà présente n'est pas touchée
--  (les modifications faites depuis l'application sont conservées).
-- =====================================================================

insert into public.boutiques (id, nom, adresse, ordre) values
  ('SIRENE',      'Via delle Sirene',  'Via delle Sirene 55/59, Marina di Camerota', 1),
  ('LUNGOMARE',   'Lungomare Trieste', 'Lungomare Trieste 111, Marina di Camerota',  2),
  ('CARPENTIERI', 'Via Carpentieri',   'Via Carpentieri 4, Marina di Camerota',      3)
on conflict (id) do nothing;

insert into public.groupes (id, nom, description, droits, systeme) values
  ('operatore',      'Operatore',      'Compone e invia il menù del suo forno.',
   array['menu.composer', 'menu.partager'], true),
  ('responsabile',   'Responsabile',   'Approva i menù, gestisce il ricettario, legge il registro.',
   array['menu.composer', 'menu.approuver', 'menu.partager', 'plats.gerer', 'journal.lire', 'donnees.exporter'], true),
  ('amministratore', 'Amministratore', 'Tutti i diritti: utenti, gruppi, forni e impostazioni.',
   array['menu.composer', 'menu.approuver', 'menu.partager', 'plats.gerer', 'journal.lire',
         'donnees.exporter', 'utilisateurs.gerer', 'parametres.gerer'], true)
on conflict (id) do nothing;

-- ⚠️ Le premier administrateur : remplacez cet email par le vôtre, puis créez
--    le même compte dans Authentication > Users > Add user (avec un mot de passe).
--    Les autres comptes se créent ensuite depuis l'application (Utenti).
insert into public.utilisateurs (email, nom, groupe) values
  ('admin@cosentinoilfornaio.it', 'Amministratore', 'amministratore')
on conflict (email) do nothing;

insert into public.parametres (cle, valeur) values
  ('instagram',               '@cosentinoilfornaio'),
  ('facebook',                'Cosentino il Fornaio'),
  ('slogan',                  'Il buono dal Cilento'),
  ('logo',                    ''),
  ('publication_automatique', 'non'),
  ('derniere_sauvegarde',     ''),
  ('vapid_publique',          '')    -- clé PUBLIQUE des notifications (README, étape 3)
on conflict (cle) do nothing;

-- Réglages privés, lus seulement par la base et les fonctions Supabase (jamais par l'app).
-- ⚠️ À remplir : url_fonctions et vapid_privee (README, étapes 3 et 4) ; Meta à l'étape 2.
insert into public.config_privee (cle, valeur) values
  ('url_fonctions',        ''),     -- https://VOTRE-PROJET.supabase.co/functions/v1
  ('secret_notifications', ''),     -- généré ci-dessous : rien à faire
  ('vapid_privee',         ''),     -- clé PRIVÉE des notifications
  ('vapid_contact',        'mailto:info@cosentinoilfornaio.it'),
  ('meta_jeton',           ''),     -- étape 2 : publication automatique
  ('meta_page_id',         ''),
  ('meta_ig_id',           ''),
  ('meta_version',         'v25.0')
on conflict (cle) do nothing;

-- Le secret entre la base et les fonctions : tiré au hasard une fois pour toutes
update public.config_privee
   set valeur = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
 where cle = 'secret_notifications' and valeur = '';
