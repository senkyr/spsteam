"""Sestaví data webu SPŠteam z experimentů 2EP (experiment-sk1, experiment-sk2).

Čte:
  vyuka/trida-2ep/experiment-skN/_dashboard/config.json   projekty, dvojice, námětníci (stav po mixu)
  vyuka/trida-2ep/experiment-skN/_dashboard/recenze.json  recenze z release day
  vyuka/trida-2ep/experiment-skN/zadani*.zip              anonymizované texty námětů (zadani/Zxx.txt)
  vyuka/trida-2ep/experiment-sk1/zadani-dodatecna/*.txt   dodatečná zadání Z28, Z29
  GitHub API (gh, aktivní účet)                           releasy a soubory ke stažení

a pololetní projekty dvojic (POLOLETI, podzim 2026, skupina 2):
  Work/vyuka/predmety/vyvoj/projekty/trida-2ep/_rezie/config.json   členové týmu, skupina
  Work/.../trida-2ep/zamer/projekt-2ep-tNN/projekt-2ep-tNN.md       featury z pitche
  GitHub API: release v privátním repu sps-trutnov-eps/projekt-2ep-tNN (název, datum, poznámky)
  a jeho zrcadlo v releasu veřejného repa senkyr/spsteam (soubory ke stažení, počet stažení)

Píše public/data.js (window.SPSTEAM = {...}) a kopíruje screenshoty do public/img/.

Recenzenti se na veřejný web nedostávají jménem (JMENA_RECENZENTU), recenze označené
v datech jako závadné se vynechávají.

Spuštění:  python build.py           (pak commit + push, Render nasadí sám)
"""
import json
import re
import subprocess
import sys
import unicodedata
import urllib.request
import zipfile
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PUBLIC = ROOT / "public"
TRIDA = ROOT.parents[2] / "vyuka" / "trida-2ep"
SKUPINY = ("sk1", "sk2")
JMENA_RECENZENTU = False

# Název na webu (Jakub 15. 12. 2026: hezký název s velkým písmenem, bez překlepů, bez kódu Znn).
# Kde tým produkt pojmenoval (release, exe, screenshot), jeho jméno; jinak učesaný název zadání.
NAZVY = {
    "Z01": "Meme Tycoon", "Z02": "Piškvorky", "Z03": "Vrátný a doklady", "Z04": "Chaos City",
    "Z05": "Mechová hra", "Z06": "Fuel Radar", "Z07": "Waterflow", "Z08": "Penaltový rozstřel 3D",
    "Z09": "Mistotify", "Z10": "Minecraft 2D", "Z11": "Simulátor čištění vzduchu", "Z12": "To-do list",
    "Z13": "Drum Tycoon", "Z14": "Daily Hry Tracker",
    "Z16": "Music Player", "Z17": "Hádání kódu", "Z18": "Zvukové studio", "Z19": "Alchymistova dílna",
    "Z20": "Schránka v RAM", "Z21": "DeskBuddy", "Z22": "Rubik's Cube Solver", "Z23": "Josefův obchod",
    "Z24": "Logaritmy", "Z25": "Monitor aktivity", "Z26": "VoxelChess 3D", "Z27": "Chcete být milionářem?",
    "Z28": "Conwayova hra života", "Z29": "Zombie Survival",
}

# druh (hra/aplikace), žánr, ikona obalu
ZARAZENI = {
    "Z28": ("hra", "simulace", "🧬"), "Z29": ("hra", "akční", "🧟"), "Z20": ("aplikace", "nástroj", "📋"),
    "Z22": ("hra", "hlavolam", "🧊"), "Z19": ("hra", "logická", "⚗️"), "Z26": ("hra", "strategie", "♟️"),
    "Z18": ("aplikace", "hudba", "🎛️"), "Z27": ("hra", "kvíz", "💰"), "Z16": ("aplikace", "hudba", "🎵"),
    "Z17": ("hra", "logická", "🔢"), "Z23": ("hra", "simulace", "🔧"), "Z25": ("aplikace", "nástroj", "📊"),
    "Z21": ("aplikace", "produktivita", "🗂️"), "Z24": ("aplikace", "vzdělávání", "📐"),
    "Z01": ("hra", "tycoon", "🦈"), "Z06": ("aplikace", "nástroj", "⛽"), "Z02": ("hra", "strategie", "⭕"),
    "Z03": ("hra", "simulace", "🛂"), "Z04": ("hra", "akční", "🚓"), "Z07": ("hra", "logická", "💧"),
    "Z05": ("hra", "roguelike", "🗡️"), "Z12": ("aplikace", "produktivita", "✅"), "Z08": ("hra", "sportovní", "⚽"),
    "Z14": ("aplikace", "produktivita", "📅"), "Z09": ("aplikace", "hudba", "🎧"), "Z10": ("hra", "sandbox", "⛏️"),
    "Z11": ("hra", "tycoon", "🌿"), "Z13": ("hra", "tycoon", "🥁"),
}

# Pololetní projekty dvojic (podzim 2026, Jakub 17. 12. 2026): vlastní téma z pitche, bez námětu,
# recenzí a hodnocení. Repa jsou privátní, soubory ke stažení proto web nabízí ze zrcadla:
# release `ZRCADLO_REPO` s tagem `<repo>-<tag>` nese přesně ty přílohy, které Jakub ten den sebral.
# Web ukazuje jen release uvedený tady (nejnovější vydaný v den sběru); novější se na web dostane
# až novým zrcadlem a úpravou tagu.
# repo: (tag releasu, název na webu, druh, žánr, ikona, popis z pitche)
POLOLETI = {
    "projekt-2ep-t01": ("1.0.0", "Mistwatch", "hra", "survival", "🗼",
                        "Survival v nekonečné mlze: vybuduj a braň základnu kolem majáku, s lucernou vyrážej "
                        "pro suroviny a vrať se včas před dalším přílivem mlhy."),
    "projekt-2ep-t03": ("v1.0.0", "Urban Valley", "hra", "simulace", "🏙️",
                        "Open-world hra ve městě: vydělávej na brigádách a minihrách, kupuj auta, bydlení "
                        "a vzhled postavy, střídá se den a noc."),
    "projekt-2ep-t04": ("v0.1.1", "Total Krieg", "hra", "strategie", "🪖",
                        "Válčení, diplomacie a průmysl v polovině 20. století, inspirované Hearts of Iron."),
    "projekt-2ep-t10": ("v1", "Hotel Lethe", "hra", "horor", "🏨",
                        "Uteč ze strašidelného hotelu: plň úkoly, řeš hádanky a odhaluj příběh, "
                        "který se skládá postupně."),
    "projekt-2ep-t11": ("1.0", "Football Manager", "hra", "sportovní", "🏟️",
                        "Fotbalová manažerská kariéra: vyber klub, řiď sestavu, přestupy a finance "
                        "a doveď ho k úspěchu."),
    "projekt-2ep-t13": ("v1.0.0", "EverHollow", "hra", "plošinovka", "🌲",
                        "Plošinovka s pixel-artovou atmosférou: hledej klíče k dalším levelům, sbírej "
                        "mince na vybavení a poraž bosse."),
    "projekt-2ep-t14": ("v1.0.1", "EduBoard", "aplikace", "vzdělávání", "🎓",
                        "Desktopový školní informační systém: známky s váženým průměrem a rozvrh "
                        "pro učitele i studenty, data na serveru."),
}
ZRCADLO_REPO = "senkyr/spsteam"
PROJEKTY_ORG = "sps-trutnov-eps"
AGENDA_2EP = ROOT.parents[3] / "Work" / "vyuka" / "predmety" / "vyvoj" / "projekty" / "trida-2ep"

# Hry připíchnuté na začátek „Doporučujeme“ na titulní stránce, bez ohledu na hodnocení
# (Jakub 15. 12. 2026: Simulátor čištění vzduchu tam zůstává).
DOPORUCENE = ["Z11"]

# Screenshoty z release notes (GitHub user-attachments), prohlédnuté ručně.
SCREENSHOTY = {
    "Z01": ["https://github.com/user-attachments/assets/84906e51-675c-4088-a879-4b8daf94a0c9"],
    "Z06": ["https://github.com/user-attachments/assets/b9ff2dc0-def2-4367-b044-b701a9884d03"],
}

# Soubory releasu, které web nenabízí: hudba a video nejsou hra a bývají cizí dílo
# (15. 12. 2026 přibalil Music Player ke hře dvě cizí písně v MP3).
NENABIZET = re.compile(r"\.(mp3|wav|ogg|flac|m4a|aac|wma|mp4|mkv|avi|mov|webm)$", re.I)

OTAZKY_HRAC = [("srozumitelna", "Srozumitelná"), ("zabavna", "Zábavná"), ("pekna", "Pěkná")]
OTAZKY_AUTOR = [("co_chtel", "Je to, co chtěl?"), ("spatne", "Co je jinak a špatně"),
                ("prekonalo", "Co překonalo očekávání"), ("pridat", "Co přidat nebo změnit")]


def slug(text):
    t = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", t.lower()).strip("-")


def gh(path):
    r = subprocess.run(["gh", "api", path], capture_output=True, text=True, encoding="utf-8")
    if r.returncode:
        print(f"  ! gh api {path}: {r.stderr.strip()}", file=sys.stderr)
        return None
    return json.loads(r.stdout)


def platforma(jmeno):
    j = jmeno.lower()
    if re.search(r"mac|osx|apple|\.app", j):
        return "macOS"
    if "linux" in j:
        return "Linux"
    if j.endswith((".exe", ".zip", ".msi")):
        return "Windows"
    return None


def nameti(sk):
    texty = {}
    for z in (TRIDA / f"experiment-{sk}").glob("zadani*.zip"):
        with zipfile.ZipFile(z) as zf:
            for n in zf.namelist():
                m = re.fullmatch(r"zadani/(Z\d+)\.txt", n)
                if m:
                    t = zf.read(n).decode("utf-8").strip()
                    texty[m.group(1)] = re.sub(r"^Zadání Z\d+\s*", "", t).strip()
    for f in (TRIDA / f"experiment-{sk}" / "zadani-dodatecna").glob("Z*.txt"):
        texty[f.stem] = f.read_text(encoding="utf-8").strip()
    return texty


def cislo(x):
    if x is None:
        return None
    try:
        return float(str(x).replace(",", "."))
    except ValueError:
        return None


def bez_kodu(text):
    """Kódy zadání (Z09) na web nepatří, hry mají jen svůj název."""
    return re.sub(r"\s*\bZ\d{2}\b[:.]?", "", str(text)).strip()


def recenze(seznam):
    vysledek = []
    for r in seznam:
        if r.get("zavadna") or not (r.get("citat") or r.get("text")):
            continue
        autor = r.get("role") == "autor"
        odp = r.get("odpovedi") or {}
        otazky = OTAZKY_AUTOR if autor and any(k in odp for k, _ in OTAZKY_AUTOR) else OTAZKY_HRAC
        polozky = [[popis, bez_kodu(odp[k])] for k, popis in otazky if str(odp.get(k) or "").strip()]
        hv = cislo(r.get("hvezdy"))
        vysledek.append({
            "role": "autor" if autor else "hrac",
            "kdo": r.get("kdo") if JMENA_RECENZENTU else None,
            "hvezdy": hv if hv is not None and 0 <= hv <= 5 else None,
            "citat": bez_kodu(r.get("citat") or ""),
            "odpovedi": polozky,
            "datum": r.get("datum"),
            "verze": r.get("verze"),
            "problem": bool(r.get("problem")),
        })
    vysledek.sort(key=lambda r: r["datum"] or "", reverse=True)
    return vysledek


def stahni_screenshot(kod, i, url):
    cil = PUBLIC / "img" / f"{kod.lower()}-{i + 1}.png"
    if not cil.exists():
        cil.parent.mkdir(parents=True, exist_ok=True)
        urllib.request.urlretrieve(url, cil)
    return f"img/{cil.name}"


def featury(repo):
    """Featury z pitche týmu (číslovaný seznam v sekci ## Featury)."""
    md = (AGENDA_2EP / "zamer" / repo / f"{repo}.md").read_text(encoding="utf-8")
    m = re.search(r"^## Featury\s*\n(.*?)(?=^## )", md, re.S | re.M)
    return [re.sub(r"\s*—\s*\*\*problém:.*$", "", x).strip() for x in
            re.findall(r"^\d+\.\s+(.+)$", m.group(1) if m else "", re.M)]


def poznamky_privatniho(telo):
    """Poznámky releasu z privátního repa bez odkazů do něj (návštěvník je neotevře)."""
    telo = re.sub(r"<img[^>]*>", "", telo or "").replace("\r\n", "\n").lstrip("﻿")
    radky = [r for r in telo.split("\n")
             if not re.search(r"Full Changelog|github\.com/" + PROJEKTY_ORG + "/", r)]
    # Nadpis, pod kterým po vyřazení odkazů nic nezbylo (generované „What's Changed“), taky pryč.
    def uroven(radek):
        m = re.match(r"^\s*(#{1,6})\s", radek)
        return len(m.group(1)) if m else 0

    ponechat = []
    for i, r in enumerate(radky):
        if uroven(r):
            dalsi = next((x for x in radky[i + 1:] if x.strip()), None)
            if dalsi is None or 0 < uroven(dalsi) <= uroven(r):
                continue
        ponechat.append(r)
    return "\n".join(ponechat).strip()


def pololetni(tymy):
    """Pololetní projekty dvojic: data z agendy a privátních releasů, soubory ze zrcadla."""
    cfg = json.loads((AGENDA_2EP / "_rezie" / "config.json").read_text(encoding="utf-8"))
    studenti = cfg["studenti"]
    tym_repa = {t["repo"]: t for t in cfg["tymy"].values()}
    hry = []
    for repo, (tag, nazev, druh, zanr, ikona, popis) in POLOLETI.items():
        print(f"pololetí {repo} {tag}", file=sys.stderr)
        loginy = tym_repa[repo]["clenove"]
        skupiny = {studenti[x]["skupina"] for x in loginy}
        if len(skupiny) != 1:
            raise SystemExit(f"{repo}: členové jsou v různých skupinách {skupiny}")
        cislo_sk = int(skupiny.pop()[-1])
        clenove = [studenti[x]["prijmeni"] for x in loginy]
        # Dvojice, která už na webu je z experimentu, zůstává týž tým.
        tym_id = next((t["id"] for t in tymy.values()
                       if t["skupina"] == cislo_sk and sorted(t["clenove"]) == sorted(clenove)), None)
        if not tym_id:
            nazev_tymu = " + ".join(clenove)
            tym_id = slug(nazev_tymu)
            tymy[tym_id] = {"id": tym_id, "nazev": nazev_tymu, "clenove": clenove, "skupina": cislo_sk}
        zdroj = gh(f"repos/{PROJEKTY_ORG}/{repo}/releases/tags/{tag}")
        zrcadlo = gh(f"repos/{ZRCADLO_REPO}/releases/tags/{repo}-{tag}")
        if not zdroj or not zrcadlo or not zrcadlo["assets"]:
            raise SystemExit(f"{repo}: chybí release {tag} nebo jeho zrcadlo {ZRCADLO_REPO}@{repo}-{tag}")
        soubory = [{"jmeno": a["name"], "velikost": a["size"], "url": a["browser_download_url"],
                    "platforma": platforma(a["name"]), "stazeni": a.get("download_count", 0)}
                   for a in zrcadlo["assets"] if not NENABIZET.search(a["name"])]
        release = {"tag": zdroj["tag_name"], "jmeno": zdroj.get("name") or zdroj["tag_name"],
                   "datum": zdroj.get("published_at"), "url": None,
                   "poznamky": poznamky_privatniho(zdroj.get("body")), "soubory": soubory}
        info = gh(f"repos/{PROJEKTY_ORG}/{repo}") or {}
        hry.append({
            "id": slug(nazev), "kod": repo, "typ": "projekt", "skupina": cislo_sk, "nazev": nazev,
            "zadani": "", "druh": druh, "zanr": zanr, "ikona": ikona,
            "tym": tym_id, "namet": None, "namet_text": "", "featury": featury(repo),
            "tech": info.get("language") or "", "repo": None, "popis": popis,
            "release": release, "releasy": [release],
            "platformy": sorted({s["platforma"] for s in soubory if s["platforma"]}),
            "stazeni": sum(s["stazeni"] for s in soubory),
            "recenze": [], "hodnoceni": None, "pocet_hodnoceni": 0, "screenshoty": [],
        })
    return hry


def main():
    hry, tymy = [], {}
    for sk in SKUPINY:
        cfg = json.loads((TRIDA / f"experiment-{sk}/_dashboard/config.json").read_text(encoding="utf-8"))
        rec = json.loads((TRIDA / f"experiment-{sk}/_dashboard/recenze.json").read_text(encoding="utf-8"))
        stav = json.loads((TRIDA / f"experiment-{sk}/release-day/stav.json").read_text(encoding="utf-8"))
        texty = nameti(sk)
        cislo_sk = int(sk[-1])
        for nazev_tymu, clenove in cfg["dvojice"]:
            tymy[slug(nazev_tymu)] = {"id": slug(nazev_tymu), "nazev": nazev_tymu, "clenove": clenove,
                                     "skupina": cislo_sk}
        for kod, zadani, namet, tym, repo_cfg, tech in cfg["projekty"]:
            url = (stav["projekty"].get(kod) or {}).get("url") or ""
            m = re.match(r"https://github.com/([^/]+/[^/]+)/", url)
            repo = m.group(1) if m else repo_cfg
            print(f"{kod} {repo}", file=sys.stderr)
            info = gh(f"repos/{repo}") or {}
            releasy = []
            for r in gh(f"repos/{repo}/releases?per_page=30") or []:
                if r.get("draft"):
                    continue
                soubory = [{"jmeno": a["name"], "velikost": a["size"], "url": a["browser_download_url"],
                            "platforma": platforma(a["name"]), "stazeni": a.get("download_count", 0)}
                           for a in r["assets"] if not NENABIZET.search(a["name"])]
                telo = re.sub(r"<img[^>]*>", "", r.get("body") or "").replace("\r\n", "\n").lstrip("﻿").strip()
                releasy.append({"tag": r["tag_name"], "jmeno": r.get("name") or r["tag_name"],
                                "datum": r.get("published_at"), "url": r["html_url"], "poznamky": telo,
                                "soubory": soubory})
            releasy.sort(key=lambda r: r["datum"] or "", reverse=True)
            s_soubory = [r for r in releasy if r["soubory"]]
            hlavni = s_soubory[0] if s_soubory else (releasy[0] if releasy else None)
            tech = tech.replace("?", "").strip().rstrip(",") or info.get("language") or ""
            druh, zanr, ikona = ZARAZENI.get(kod, ("hra", "ostatní", "🎮"))
            rv = recenze(rec.get(kod, {}).get("recenze", []))
            hv = [r["hvezdy"] for r in rv if r["hvezdy"] is not None]
            nazev = NAZVY[kod]
            hry.append({
                "id": slug(nazev), "kod": kod, "typ": "experiment", "skupina": cislo_sk, "nazev": nazev,
                "zadani": zadani[:1].upper() + zadani[1:], "druh": druh, "zanr": zanr, "ikona": ikona,
                "tym": slug(tym), "namet": namet, "namet_text": texty.get(kod, ""),
                "tech": tech, "repo": repo, "popis": info.get("description") or "",
                "release": hlavni, "releasy": releasy,
                "platformy": sorted({s["platforma"] for s in (hlavni or {}).get("soubory", []) if s["platforma"]}),
                "stazeni": sum(s["stazeni"] for r in releasy for s in r["soubory"]),
                "recenze": rv,
                "hodnoceni": round(sum(hv) / len(hv), 2) if hv else None,
                "pocet_hodnoceni": len(hv),
                "screenshoty": [stahni_screenshot(kod, i, u) for i, u in enumerate(SCREENSHOTY.get(kod, []))],
            })
    hry += pololetni(tymy)
    duplicity = {h["id"] for h in hry if sum(x["id"] == h["id"] for x in hry) > 1}
    if duplicity:
        raise SystemExit(f"stejné id u více projektů: {duplicity}")
    podle_kodu = {h["kod"]: h["id"] for h in hry}
    data = {"vygenerovano": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "doporucene": [podle_kodu[k] for k in DOPORUCENE],
            "hry": hry, "tymy": list(tymy.values())}
    PUBLIC.mkdir(exist_ok=True)
    (PUBLIC / "data.js").write_text("window.SPSTEAM = " + json.dumps(data, ensure_ascii=False, indent=1) + ";\n",
                                    encoding="utf-8", newline="\n")
    print(f"{len(hry)} her ({sum(h['typ'] == 'projekt' for h in hry)} pololetních), {len(tymy)} týmů, {sum(len(h['recenze']) for h in hry)} recenzí -> public/data.js",
          file=sys.stderr)


if __name__ == "__main__":
    main()
