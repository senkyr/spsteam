# SPŠteam

Statický „mini-Steam“ s projekty z experimentu 2.EP (dvojice vyvíjejí hry a aplikace podle námětů spolužáků,
skupiny 1 a 2, listopad a prosinec 2026). Běží na https://spsteam.onrender.com/.

- `public/` je celý web: `index.html`, `app.js` (hash routování: `#/`, `#/obchod`, `#/hra/<id>`, `#/tymy`, `#/tym/<id>`),
  `style.css` (tmavé téma výchozí, světlé přepínačem), `data.js` (generovaný) a `img/` (screenshoty).
- `build.py` vygeneruje `public/data.js` ze složek `vyuka/trida-2ep/experiment-skN/` ve školním stromu
  (dvojice, námětníci, recenze, texty námětů) a z GitHub API (releasy). U každé hry nabízí nejnovější release se soubory.
  Recenzenti jsou na webu bez jmen, závadné recenze se vynechávají.

## Pololetní projekty dvojic

Vedle her z experimentu web ukazuje i pololetní projekty dvojic 2.EP (podzim 2026, zatím skupina 2) s vlastním tématem
z pitche, bez námětu, recenzí a hodnocení (`typ: "projekt"` v datech; sekce „Pololetní projekty dvojic“ na titulce,
filtr „Projekt“ v katalogu, štítek u karty). Dvojice, která už na webu je z experimentu, dostane projekt ke svému týmu.

Repa `sps-trutnov-eps/projekt-2ep-tNN` jsou privátní, takže web na ně neodkazuje a soubory ke stažení nabízí ze
**zrcadla**: release `<repo>-<tag>` ve veřejném repu `senkyr/spsteam` s přílohami původního releasu (`main.exe`
z t11 přejmenovaný na `Football-Manager.exe`). Název, datum a poznámky releasu bere build z privátního repa (bez řádků
s odkazy do něj a bez nadpisů, pod kterými tím nic nezbude), featury z pitche týmu v agendě (`Work/…/projekty/trida-2ep/zamer/`). Který release web ukazuje,
drží tabulka `POLOLETI` v `build.py` (17. 12. 2026 nejnovější vydaný). Novější release se na web dostane jen tak,
že se k němu nahraje zrcadlo a v `POLOLETI` se přepíše tag; chybějící zrcadlo build shodí.

```bash
gh release create projekt-2ep-tNN-<tag> -R senkyr/spsteam --title "<název> <tag>" --notes "…" <soubory>
```

## Aktualizace

```bash
python build.py
git add -A && git commit -m "Aktualizace dat"
git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push   # repo nemá vlastní přihlášení, push jde přes gh (účet senkyr)
```

Na web se nic nedostane samo: nové releasy a recenze se objeví až po buildu a nasazení, a to je záměr (Jakub 15. 12. 2026,
aby se tam nic nevloudilo bez jeho vědomí). Před pushem proto projdi, co build změnil (verze, nové recenze), a nasazení
spusť v dashboardu Renderu (static site `spsteam`, publish directory `public`, bez build commandu): Manual Deploy →
Deploy latest commit. Auto-deploy „On Commit“ je v nastavení zapnutý, ale push nenasadí. Nasazeno je, když
`https://spsteam.onrender.com/data.js` nese nové `vygenerovano`.

Build nenabízí hudbu a video z releasů (`NENABIZET` v `build.py`) a recenze označené v datech jako závadné vynechá.

Názvy her, druh, žánr a ikonu obalu drží tabulky `NAZVY` a `ZARAZENI` v `build.py`. Nový projekt bez záznamu v `NAZVY`
build shodí, aby se na web nedostal kód zadání místo názvu.
