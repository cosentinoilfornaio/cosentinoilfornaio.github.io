"""Met à jour la liste des fichiers gardés par le service worker (sw.js).
    python3 outils/liste-cache.py
À relancer après avoir ajouté ou supprimé un fichier de l'app."""
from pathlib import Path
import re
racine = Path(__file__).resolve().parent.parent
fichiers = ["./", "index.html", "manifest.webmanifest", "css/app.css"]
fichiers += sorted(str(p.relative_to(racine)) for p in (racine / "js").rglob("*.js"))
fichiers += sorted(str(p.relative_to(racine)) for p in (racine / "fonts").glob("*.woff2"))
fichiers += sorted(str(p.relative_to(racine)) for p in (racine / "img").glob("*.png"))
sw = (racine / "sw.js").read_text()
liste = ",\n  ".join(f'"{f}"' for f in fichiers)
sw = re.sub(r"const FICHIERS = \[\n.*?\n\];", f"const FICHIERS = [\n  {liste},\n];", sw, flags=re.S)
(racine / "sw.js").write_text(sw)
print(len(fichiers), "fichiers dans le cache du service worker")
