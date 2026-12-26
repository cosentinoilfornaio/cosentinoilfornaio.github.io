"""Transforme le fichier Excel « Menù_Giornaliero.xlsx » pour Supabase.

    python3 outils/importer_excel.py Menù_Giornaliero.xlsx supabase/storico-excel.sql

Deux fichiers, au contenu identique, au choix pour l'import :
  • supabase/storico-excel.sql : à lancer dans Supabase > SQL Editor ;
  • supabase/storico.json      : importé depuis l'app (Altro › Impostazioni ›
                                 « Importa lo storico »), par la fonction de la base
                                 importer_storico().

Le script produit :
  • le ricettario (un plat par nom, majuscules et espaces ignorés),
  • les menus passés, déjà « approuvés », avec leurs plats,
  • une seule ligne dans le registre pour tout l'import.

Nettoyage (le fichier d'origine n'est jamais modifié) :
  • espaces en trop retirés ;
  • un plat recopié dans plusieurs cases d'une même catégorie n'est gardé qu'une fois ;
  • même forno + même jour + même service saisi plusieurs fois : on garde la saisie
    la plus complète (à égalité, la plus récente) ;
  • « terra » et « mare » saisis à l'envers (plats de mer dans les colonnes « t »,
    de terre dans les colonnes « m », ex. Via delle Sirene du 19 au 30/08/2024) :
    les deux colonnes sont remises dans le bon sens ;
  • les variantes d'orthographe (« melenzane » / « melanzane ») ne sont PAS fusionnées
    ici : l'application les propose au responsable (Ricettario > Possibili doppioni).

Ré-exécutable : relancer le script SQL n'ajoute rien qui existe déjà.
"""
import collections
import datetime
import json
import re
import sys
import uuid
from pathlib import Path

from openpyxl import load_workbook

ESPACE_NOMS = uuid.UUID("6f1c2a3e-5b7d-4c11-9a2e-0c05e1a1f0d0")
FORNI = {"SIRENE": "SIRENE", "LUNGOMARE": "LUNGOMARE", "CARPENTIERI": "CARPENTIERI"}
SERVIZI = {"PRANZO": "pranzo", "CENA": "cena"}
SECTIONS = [  # (section de l'application, colonnes du fichier)
    ("primo_terra", ["PRIMO 1t", "PRIMO 2t", "PRIMO 3t"]),
    ("primo_mare", ["PRIMO 1m", "PRIMO 2m", "PRIMO 3m"]),
    ("secondo_terra", ["SECONDO 1t", "SECONDO 2t", "SECONDO 3t", "SECONDO 4t"]),
    ("secondo_mare", ["SECONDO 1m", "SECONDO 2m", "SECONDO 3m", "SECONDO 4m"]),
    ("contorno", [f"CONTORNO {i}" for i in range(1, 7)]),
]


# Mots qui signalent un plat de mer (pour repérer les colonnes terra / mare inversées)
MER = re.compile(r"calamar|polp|seppi|spada|pesce|gamber|cozz|vongol|alic[ie]|tonn|salmon|baccal|frittur|\bmare\b|scamp|"
                 r"merluzz|orata|branzin|totan|acciug|surimi|scoglio|pescator", re.I)


def part_de_mer(noms):
    return sum(bool(MER.search(n)) for n in noms) / len(noms)


def terra_mare_inverses(plats):
    """Les plats de mer sont-ils nettement dans les colonnes « terra » (et l'inverse) ?"""
    terra = plats.get("primo_terra", []) + plats.get("secondo_terra", [])
    mare = plats.get("primo_mare", []) + plats.get("secondo_mare", [])
    return len(terra) >= 3 and len(mare) >= 3 and part_de_mer(terra) >= 0.7 and part_de_mer(mare) <= 0.3


def propre(texte):
    return re.sub(r"\s+", " ", str(texte)).strip() if texte is not None else ""


def sql(texte):
    return "null" if texte is None else "'" + str(texte).replace("'", "''") + "'"


def main(source, destination):
    feuille = load_workbook(source, data_only=True, read_only=True)["Menù"]
    lignes = feuille.iter_rows(values_only=True)
    entetes = [propre(x) for x in next(lignes)]
    rapport = collections.Counter()
    inverses = []

    # 1. Lecture et nettoyage de chaque saisie
    saisies = []
    for valeurs in lignes:
        ligne = dict(zip(entetes, valeurs))
        forno = FORNI.get(propre(ligne.get("LUOGO")).upper())
        servizio = SERVIZI.get(propre(ligne.get("TURNO")).upper())
        jour = ligne.get("DATA")
        if not any(v not in (None, "") for v in valeurs):
            continue
        if not forno or not servizio or not isinstance(jour, datetime.datetime):
            rapport["lignes ignorées (forno, service ou date manquant)"] += 1
            continue
        plats = {}
        for section, colonnes in SECTIONS:
            vus, noms = set(), []
            for col in colonnes:
                nom = propre(ligne.get(col))
                if nom and nom.lower() not in vus:
                    vus.add(nom.lower())
                    noms.append(nom)
                elif nom:
                    rapport["cases recopiées retirées"] += 1
            if noms:
                plats[section] = noms
        if not plats:
            rapport["menus vides ignorés"] += 1
            continue
        if terra_mare_inverses(plats):
            for categorie in ("primo", "secondo"):
                terra, mare = plats.pop(f"{categorie}_terra", None), plats.pop(f"{categorie}_mare", None)
                if mare: plats[f"{categorie}_terra"] = mare
                if terra: plats[f"{categorie}_mare"] = terra
            rapport["menus terra/mare inversés remis dans le bon sens"] += 1
            inverses.append(f"{forno} {servizio} {jour:%d/%m/%Y}")
        saisies.append({"forno": forno, "servizio": servizio, "jour": jour.date(),
                        "heure": propre(ligne.get("ORA")), "plats": plats,
                        "taille": sum(len(n) for n in plats.values())})

    # 2. Une seule saisie par forno / jour / service : la plus complète, puis la plus récente
    par_cle = {}
    for s in saisies:
        cle = (s["forno"], s["jour"], s["servizio"])
        if cle in par_cle:
            rapport["saisies en double écartées"] += 1
            if (s["taille"], s["heure"]) <= (par_cle[cle]["taille"], par_cle[cle]["heure"]):
                continue
        par_cle[cle] = s
    menus = sorted(par_cle.values(), key=lambda s: (s["jour"], s["forno"], s["servizio"]))

    # 3. Le ricettario : orthographe la plus fréquente, catégorie la plus fréquente
    graphies = collections.defaultdict(collections.Counter)
    sections = collections.defaultdict(collections.Counter)
    usages = collections.Counter()
    dernier = {}
    for m in menus:
        dans_ce_menu = set()
        for section, noms in m["plats"].items():
            for nom in noms:
                cle = nom.lower()
                graphies[cle][nom] += 1
                sections[cle][section] += 1
                dans_ce_menu.add(cle)
        for cle in dans_ce_menu:
            usages[cle] += 1
            dernier[cle] = max(dernier.get(cle, m["jour"]), m["jour"])
    canonique = {cle: c.most_common(1)[0][0] for cle, c in graphies.items()}

    sortie = [
        "-- =====================================================================",
        "--  HISTORIQUE DU FICHIER EXCEL « Menù_Giornaliero.xlsx »",
        "--  Généré par outils/importer_excel.py — à lancer APRÈS setup.sql",
        "--  (Supabase > SQL Editor > New query > coller tout > Run).",
        "--  Ré-exécutable : rien n'est ajouté deux fois.",
        f"--  {len(menus)} menus, {len(canonique)} plats ; " + "; ".join(f"{k} : {v}" for k, v in sorted(rapport.items())),
        "-- =====================================================================",
        "",
        "begin;",
        "set local menu.import = 'oui';   -- une seule ligne de registre pour tout l'import",
        "",
        "insert into public.plats (id, nom, categorie, type, utilisations, dernier_usage) values",
    ]
    valeurs = []
    for cle in sorted(canonique):
        section = sections[cle].most_common(1)[0][0]
        categorie, _, type_ = section.partition("_")
        valeurs.append(f"  ({sql(uuid.uuid5(ESPACE_NOMS, 'plat:' + cle))}, {sql(canonique[cle])}, {sql(categorie)}, "
                       f"{sql(type_ or None)}, {usages[cle]}, {sql(dernier[cle].isoformat())})")
    sortie.append(",\n".join(valeurs))
    # Même contenu en JSON (import depuis l'app) : [id, nom, catégorie, type, utilisations, dernier usage]
    index_plats = {}
    json_plats = []
    for cle in sorted(canonique):
        categorie, _, type_ = sections[cle].most_common(1)[0][0].partition("_")
        index_plats[cle] = len(json_plats)
        json_plats.append([str(uuid.uuid5(ESPACE_NOMS, 'plat:' + cle)), canonique[cle], categorie, type_ or None,
                           usages[cle], dernier[cle].isoformat()])
    sortie += ["on conflict do nothing;", "",
               "insert into public.menus (id, boutique, jour, service, version, statut, envoye_le, envoye_par, decide_le, decide_par, origine) values"]
    valeurs = []
    for m in menus:
        id_menu = uuid.uuid5(ESPACE_NOMS, f"menu:{m['forno']}:{m['jour']}:{m['servizio']}")
        m["id"] = id_menu
        heure = m["heure"] if re.fullmatch(r"\d{1,2}:\d{2}(:\d{2})?", m["heure"]) else "12:00:00"
        quand = f"{m['jour'].isoformat()} {heure}+01"
        valeurs.append(f"  ({sql(id_menu)}, {sql(m['forno'])}, {sql(m['jour'].isoformat())}, {sql(m['servizio'])}, 1, "
                       f"'approuve', {sql(quand)}, 'excel', {sql(quand)}, 'excel', 'excel')")
    sortie.append(",\n".join(valeurs))
    sortie += ["on conflict do nothing;", "",
               "insert into public.lignes_menu (menu, section, position, plat, nom)",
               "select v.menu::uuid, v.section, v.position::smallint, p.id, v.nom from (values"]
    valeurs = []
    for m in menus:
        for section, noms in m["plats"].items():
            for position, nom in enumerate(noms, start=1):
                valeurs.append(f"  ({sql(m['id'])}, {sql(section)}, {position}, {sql(canonique[nom.lower()])})")
    sortie.append(",\n".join(valeurs))
    sortie += [") as v(menu, section, position, nom)",
               "left join public.plats p on lower(p.nom) = lower(v.nom)",
               "on conflict do nothing;", "",
               "-- Statistiques du ricettario recalculées sur tous les menus approuvés",
               "update public.plats p set utilisations = s.n, dernier_usage = s.d",
               "from (select l.plat, count(*) as n, max(m.jour) as d",
               "      from public.lignes_menu l join public.menus m on m.id = l.menu",
               "      where m.statut = 'approuve' and l.plat is not null group by l.plat) s",
               "where s.plat = p.id;", "",
               "insert into public.journal (utilisateur, action, table_cible, details)",
               f"select 'sistema', 'import', 'menus', 'Import del file Excel Menù_Giornaliero.xlsx: {len(menus)} menù, {len(canonique)} piatti'",
               "where not exists (select 1 from public.journal where action = 'import' and table_cible = 'menus');",
               "",
               "commit;", ""]
    with open(destination, "w", encoding="utf-8") as f:
        f.write("\n".join(sortie))

    # JSON : [id, forno, jour, service, envoyé le, [[section, position, n° du plat], …]]
    json_menus = []
    for m in menus:
        heure = m["heure"] if re.fullmatch(r"\d{1,2}:\d{2}(:\d{2})?", m["heure"]) else "12:00:00"
        lignes = [[section, position, index_plats[nom.lower()]]
                  for section, noms in m["plats"].items() for position, nom in enumerate(noms, start=1)]
        json_menus.append([str(m["id"]), m["forno"], m["jour"].isoformat(), m["servizio"],
                           f"{m['jour'].isoformat()} {heure}+01", lignes])
    fichier_json = Path(destination).with_name("storico.json")
    fichier_json.write_text(json.dumps({"fichier": Path(source).name,
                                        "plats": json_plats, "menus": json_menus},
                                       ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{len(menus)} menus, {len(canonique)} plats, {sum(len(n) for m in menus for n in m['plats'].values())} lignes")
    for k, v in sorted(rapport.items()):
        print(f"  {k} : {v}")
    if inverses:
        print("  menus remis dans le bon sens (terra ↔ mare) : " + ", ".join(inverses))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
