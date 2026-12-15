# SPŠteam

Statický „mini-Steam“ s projekty z experimentu 2.EP (dvojice vyvíjejí hry a aplikace podle námětů spolužáků,
skupiny 1 a 2, listopad a prosinec 2026). Běží na https://spsteam.onrender.com/.

- `public/` je celý web: `index.html`, `app.js` (hash routování: `#/`, `#/obchod`, `#/hra/<id>`, `#/tymy`, `#/tym/<id>`),
  `style.css` (tmavé téma výchozí, světlé přepínačem), `data.js` (generovaný) a `img/` (screenshoty).
- `build.py` vygeneruje `public/data.js` ze složek `vyuka/trida-2ep/experiment-skN/` ve školním stromu
  (dvojice, námětníci, recenze, texty námětů) a z GitHub API (releasy). U každé hry nabízí nejnovější release se soubory.
  Recenzenti jsou na webu bez jmen, závadné recenze se vynechávají.

## Aktualizace

```bash
python build.py
git add -A && git commit -m "Aktualizace dat"
git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push   # repo nemá vlastní přihlášení, push jde přes gh (účet senkyr)
```

Render (static site `spsteam`, publish directory `public`, bez build commandu) má auto-deploy „On Commit“, ale
15. 12. 2026 první push po založení nenasadil. Když do minuty nezačne nasazovat, spusť ho v dashboardu: Manual Deploy →
Deploy latest commit. Nasazeno je, když `https://spsteam.onrender.com/data.js` nese nové `vygenerovano`.

Názvy her, druh, žánr a ikonu obalu drží tabulky `NAZVY` a `ZARAZENI` v `build.py`. Nový projekt bez záznamu v `NAZVY`
build shodí, aby se na web nedostal kód zadání místo názvu.
