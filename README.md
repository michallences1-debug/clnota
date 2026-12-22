# Čln na Váh

Preglejkový čln pre troch, 4,70 × 1,35 m. Pohon: pádla, plachta 6,1 m² a voliteľne motor do 5 koní. Repozitár obsahuje stavebný plán a podklady na hru.

**Všetko je vypočítané, nie odskúšané.**

## Čo je kde

| Súbor | Obsah |
|---|---|
| `plan/cln.html` | Hlavný plán: 3D model, výkresy, rezací plán, postup, materiál. Otvor v prehliadači. |
| `plan/cln-v2.html` | **Vylepšený plán:** vyššie boky, laty dna 45 × 40, zrkadlo s výrezom pre motor, bez plachtenia, len strecha so sieťkou, vaňa okolo motora a výbava do búrky. Vytvára ho `nastroje/uprav-plan.js` |
| `plan/plachty.html` | Plachta, stožiar, laty, bočnice. Len k prvej verzii, vo verzii 2 plachta nie je |
| `plan/nakupny-zoznam.csv` | Nákup na trup, pôvodná a úsporná verzia (kópia z 22. 12. 2026) |
| `model/cln-padla.obj` | Čln s pádlami |
| `model/cln-plachta.obj` | Čln s postavenou plachtou |
| `model/cln-strecha.obj` | Čln s plachtou ako strechou a sieťkou proti komárom (objekt `sietka`) |
| `model/cln-data.json` | Hmotnosti, rozmery, stabilita a limity vetra |
| `hra/index.html` | **Tu sa to spúšťa.** Simulátor, či loď vydrží: skutočných 10 km Váhu v mierke 1 : 1, päť druhov podmienok, pádla, motor, plachta a strecha. Otvor dvojklikom, internet netreba. |
| `hra/vyprava/` | Zdroj 3D člna, posádky, zvuku a etáp |
| `hra/vyprava.js` | Čln, posádka a zvuk zabalené z `hra/vyprava/`, vytvára ho skript |
| `hra/fyzika.js` | Výpočty prúdu, vetra, vĺn a stability bez grafiky |
| `mapa/vah-sala.json` | Brehy, mosty, cesty, budovy, stromy a hrádze v metroch |
| `mapa/vah-sala-vyska.png` | 16-bitová výšková mapa, 5 m na bod |
| `nastroje/zabal.js` | Zabalí `hra/vyprava/` do hry, netreba npm ani server |
| `mapa/pumpy.html` | Mapa benzínok popri trase zo Šale po Čierne more, ku každému kilometru najbližšia. Údaje sú v `mapa/pumpy.json`, © OpenStreetMap contributors, ODbL 1.0, stav z 22. 12. 2026. Podklad mapy potrebuje internet |
| `plan/extremy.md` | Čln v najhoršom počasí na každom úseku až po more a výbava, s ktorou to na rieke prežil |
| `nastroje/extremy/` | Výpočet k tomu. Spúšťa sa z priečinka `hra/vyprava` Maťovej vetvy |
| `plan/optimalizacia.md` | Čo na člne zmeniť a o koľko to pomôže |
| `nastroje/optimalizuj.js` | Prejde kombinácie úprav člna a vyberie najlepšie |
| `CHYBY.md` | Zoznam chýb a kto ich rieši |
| `nastroje/strazca.mjs` | Preskúša spoločný simulátor a vypíše, čo nesedí |
| `nastroje/skuska.js` | Rýchla skúška pred zlúčením zmien |
| `nastroje/export-model.js` | Znova vytvorí `model/` z plánu |
| `nastroje/priprav-vah.js` | Znova vytvorí `mapa/` a `hra/data.js` z OpenStreetMap |

## Spolupráca

Aktuálny stav, poradie prác a kto čo robí je v [STAV.md](STAV.md).

Robíme naraz viacerí, každý vo svojej vetve, a spájame to cez pull requesty do `main`. Pravidlá pre ľudí aj AI sú v [AGENTS.md](AGENTS.md).

```
git clone https://github.com/michallences1-debug/clnota.git
```

## Rieka

Úsek má 10 km. Začína 300 m pod hrádzou Kráľová, ide cez Dlhú nad Váhom a Šaľu a končí asi 2,5 km za železničným mostom.

- **Skutočné, z OpenStreetMap:** tok, brehy, ostrovy, mosty, cesty, trate, pôdorysy budov, lesy a zakreslené hrádze.
- **Z leteckých snímok (`mapa/dno-letecky.json`):** poloha plytčín a deviatich prekážok, ktoré je na hladine vidno: spenená voda za pilierom železničného mosta, zvírená voda na km 8,72 a 9,53 a dva popadané stromy. Čo presne je pod spenenou vodou, zo snímky nevidno. Snímky sú z jedného dňa a hĺbka plytčín je odhad z farby vody.
- **Kameň pri železničnom moste (`typ: pilier`):** Váh podomlel piliere a ŽSR od roku 2025 zasypáva výmole lomovým kameňom ([TASR](https://www.teraz.sk/spravy/spustili-komplexnu-sanaciu-zeleznicn/908060-clanok.html), [Pravda](https://www.pravda.sk/spravy/ekonomika/clanok/769118-storocny-most-pri-sali-ohrozuje-vlakovu-dopravu-projektant-hladal-riesenie-v-zahranici-oprava-bude-stat-15-milionov)). Štyri piliere v koryte sme zamerali zo snímky. Ako vysoko kameň siaha, nevieme. Snímka je z roku 2023, teda spred opravy.
- **Dno:** dolný Váh je zanesený pieskom a hlinitým pieskom ([Slovenský plavebný kongres, 2013](https://www.plavebnykongres.sk/jweb/attachments/article/11/spravodajca_SPK_17_2013.pdf)), preto inde kamene nedávame.
- **Z textu na webe:** pri nízkej vode asi 1,25 m nad cestným a 1,0 m pod železničným mostom. Stránka plavidla.sk už nefunguje, údaj je len z výpisu vyhľadávača a prietok pri ňom nepoznáme.
- **Odhadnuté:** ostatná hĺbka, výška brehov, hrádzí a väčšiny budov, piliere cestného mosta, sklon hladiny. Verejné meranie dna Váhu sme nenašli. Na navigáciu sa to použiť nedá.
- Súradnice: X východ, Y hore, Z juh. Nula je stred Šale, Y = 0 je hladina pri prietoku 150 m³/s. Čln má rovnakú mierku.
- Výšková mapa: čierna je −10 m, biela +20 m. Prvý bod leží na `x0`, `z0` z `vah-sala.json`.

## Simulácia

- **Prúd:** prietok sa v každom reze rozdelí podľa hĺbky (Manningov vzťah), hladina podľa neho stúpa a klesá. Prietok 150 m³/s ako bežný stav sedí s ročným priemerom v Šali 152,7 m³/s, ktorý uvádza [posúdenie cesty R7](https://www.enviroportal.sk/eia/dokument/319083?uid=f2e8df15c9f7ab4b3b6b4ad84aab4deab7cd3ade) podľa SHMÚ za rok 2017.
- **Vietor:** pôsobí na trup, posádku a plachtu, počíta sa zdanlivý vietor aj nárazy. Vlny vychádzajú z dĺžky rozbehu po vode.
- **Náklon:** počíta sa z tvaru trupu a kanistrov. Od tabuľky stability v pláne sa líši najviac o 2 %, ťažisko nákladu je podľa nej doladené.
- **Vlny a voda v člne:** nepravidelné vlny zdvíhajú a nakláňajú čln, cez nízky bok preteká voda, tá sa prelieva a zhoršuje stabilitu. Lámajúce sa vlny sa nepočítajú.
- **Pevnosť:** ohyb dosiek dna, výstuh a stožiara. Tlak na dno je odhad, rádovo ako v pravidlách pre malé člny. Neposudzuje lepené spoje.
- **Sklon člna:** ráta sa zo skutočných miest ľudí, motora a výbavy, preto záleží na tom, kto kde sedí.
- **Odpor vody:** trenie podľa ITTC-57, víry za zrkadlom a vlny, v plytkej vode viac. Vlnová časť je odhad.
- **Motor:** 550 N na mieste podľa [merania časopisu YACHT](https://www.yacht.de/en/equipment/motors/engine-test-5-hp-outboards-always-enough-thrust-for-all-conditions/), s rýchlosťou klesá. Pokles je výpočet.
- **Odhadnuté:** ťah posádky 27 N na človeka, odpor plachty, tlak vĺn na dno.

Zhoda s plánom znamená zhodu dvoch výpočtov, nie skúšku na vode.

## Pre hru

- Modely sú v metroch, os Y hore, prova smeruje na +X. Y = 0 je najnižší bod dna, plný čln má hladinu asi v Y = 0,15.
- OBJ otvorí Blender, Unity, Godot aj Unreal. Súbor `cln.mtl` s farbami nechaj vedľa modelov.
- Posádka v OBJ modeloch nie je, je v `hra/vyprava/modely/clnota.glb`. Miesta na sedenie sú v `sedadla_x_od_zrkadla`.
- Model je zjednodušený, z jednostranných plôch a bez UV. V engine zapni obojstranný materiál alebo ho použi ako predlohu v Blenderi.
- `stabilita` je moment v N·m, ktorý čln vracia späť pri danom náklone. Človek s 90 kg na okraji (0,5 m od stredu) ho nakláňa momentom asi 441 N·m.
- Voda sa cez bok preleje pri náklone 28° s kanistrami a 25° bez nich.


## Zmena modelu

Tvar je v `plan/cln.html` v konštante `G`. Po úprave spusti:

```
node nastroje/export-model.js
```

## Licencie

Údaje v `mapa/` a `hra/data.js`: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), licencia ODbL 1.0. V hre musí byť tento zdroj uvedený. Plytčiny a prekážky sú odvodené z [Ortofotomozaiky SR](https://www.skgeodesy.sk/geoportal/zbgis/ortofotomozaika/), © GKÚ Bratislava, NLC, licencia CC BY 4.0. Knižnica `hra/three.js` (r180) má licenciu MIT.
