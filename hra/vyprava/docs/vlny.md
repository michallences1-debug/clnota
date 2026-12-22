# Vlny a voda v člne

[Herný model](../src/hydro.js) dopĺňa pôvodnú funkciu `FYZ.krokClna` o pohyb na nepravidelných vlnách, prelievanie cez obe bočnice a rozlievanie vody v otvorenom člne. Slúži na simuláciu v hre. Z výsledku nemožno určiť bezpečnú nosnosť skutočného člna ani podmienky na plavbu.

## Čo znamenajú údaje

| Hodnota | Význam |
|---|---|
| `s.wave`, `s.period` | Významná výška vĺn v metroch a perióda vrcholu spektra v sekundách |
| `s.draft` | Výška pokojnej hladiny nad referenčnou osou dna vrátane nabratej vody v m. Pri náklone môže byť najnižší bod trupu hlbšie. |
| `s.freeboard` | Najmenšia výška hrany nad pokojnou hladinou pri aktuálnom náklone v m |
| `s.margin` | Okamžitá výška hrany nad lokálnou vlnou v m. Záporná hodnota znamená prelievanie. |
| `s.limit` | Orientačný uhol v stupňoch, keď zostávajúci voľný bok klesne na polovicu významnej výšky vĺn. Horná hranica tabuľky je 40°. |
| `s.litres`, `s.hydro.inflow` | Voda v člne v litroch a okamžitý prítok v l/s |
| `s.hydro.heave`, `s.hydro.pitch` | Zdvih v m a pozdĺžny sklon v radiánoch. Kladné hodnoty zdvihnú čln a jeho provu. |
| `s.hydro.slope`, `s.hydro.slosh` | Rozdiel výšky vody v člne na meter šírky a posun jej ťažiska v m. Kladné hodnoty smerujú na pravobok. |
| `s.hydro.mass`, `s.hydro.moment` | Celková hmotnosť v kg a prídavný klopný moment v N·m |
| `s.hydro.groundDraft` | Odhad ponorenia najnižšieho bodu pri skúške plytčiny v m |

## Vlny a odozva trupu

Pôvodný výpočet `FYZ.vlny` dáva výšku a periódu podľa vetra a dĺžky rozbehu. Obe možno nastaviť aj zvlášť. Významná výška približne zodpovedá priemeru najvyššej tretiny vĺn. Jednotlivý hrebeň môže byť oveľa vyšší. Vychádzame z [výpočtu NOAA NDBC](https://www.ndbc.noaa.gov/faq/wavecalc.shtml).

- Štrnásť zložiek s rôznymi smermi a frekvenciami približuje [spektrum JONSWAP](https://www.orcina.com/wp-content/uploads/Wave-Spectra-Used-in-OrcaFlex.pdf). Súčet polovíc štvorcov amplitúd je `Hs² / 16`. Pri veľmi strmých alebo plytkých vlnách sa vstupná výška pre výpočet obmedzí na menšiu z hodnôt `0,55 × hĺbka` a `0,12 × g × T² / (2π)`. Sú to herné obmedzenia.
- Pre každú frekvenciu riešime [disperzný vzťah pre konečnú hĺbku](https://web.mit.edu/13.012/www/handouts/Free-Surface%20Waves_note.pdf#page=10) `ω² = g k tanh(k d)`. Fázy postupujú podľa rýchlosti člna voči vode a smeru šírenia. Pri plavbe proti vlnám čln stretáva hrebene častejšie.
- Z lokálnych výšok pozdĺž oboch bokov sa vypočíta priemerný zdvih a priečny aj pozdĺžny sklon vody. Odozvu trupu vo zvislom smere a okolo priečnej osi približujú tlmené oscilátory. Priečny náklon rieši pôvodný integrátor s upraveným vratným momentom.
- Hladina rieky vo svete, ponor a vlna sú samostatné hodnoty. Zvýšenie rieky samo osebe nemení voľný bok plávajúcej lode.

## Prelievanie a stabilita

Prítok sa sčíta po krátkych úsekoch bokov. Pri výške vody `h` nad hranou a dĺžke úseku `L` je odhad `Q = (2/3) × 0,6 × L × √(2g) × h^1,5` v m³/s. [Vzťah prepadového prietoku USBR](https://www.usbr.gov/tsc/techreferences/mands/wmm/chap02_09.html) tu slúži ako priblíženie pre pohybujúcu sa hranu. Zohľadníme vyvýšenú provu, náklon člna a okamžitý miestny hrebeň.

Dodatočný ponor vychádza z priečnych rezov skutočného výkresu `D.cln.tvar`. Po otočení rezov sa v horizontálnych vrstvách po 1 mm sčítava objem a priečny objemový moment. Pre každý celý stupeň sa výsledok uloží do pamäte a pri ďalších krokoch sa hľadá iba prírastok potrebný na vytlačenie objemu nabratej vody. Rovnaký výpočet zahŕňa bočné kanistre, ak sú namontované. Pôvodná suchá krivka sa nemení.

Vo vnútri odhadujeme voľnú plochu dna 2,8 × 1 m vo výške 5 cm nad spodkom trupu. Na naklonenej podlahe voda vytvorí lichobežníkový alebo trojuholníkový prierez. Pohyb vody k nižšiemu boku má vlastnú zotrvačnosť. Frekvenciu prepočítavame podľa aktuálnej mokrej šírky a hĺbky z [prvého priečneho módu nádrže](https://ntrs.nasa.gov/api/citations/19670006555/downloads/19670006555.pdf#page=24). Do náklonu vstupuje posun ťažiska vody, zmena vztlaku a náraz prítoku. Hmotnosť vody zodpovedá nastavenej hustote.

Pôvodný integrátor používa pri každom kroku hmotnosť aj s vodou. Odpor sa približne mení s pomerom hmotností umocneným na 0,76. Odčerpanie alebo vyliatie vedrom priamo odčíta litre, preto sa tá istá voda nikdy neodpočíta dvakrát. Pri zaplnení odhadnutého vnútorného objemu alebo náklone 40° sa skúška skončí. Geometria po ponorení hrany zostáva iba približná. Rozmery priestoru pre voľnú vodu, tlmenie, zaťaženie pri náraze a rozptyl smerov neboli merané na lodi.

## Integrácia a testy

`hydroReset(s)` začne suchú skúšku. `hydroStep(s, dt, elapsed, emit)` nasleduje po pohybovom kroku s časmi v sekundách. `hydroReadout(s)` prepočíta údaje bez posunu času. Pri uložení sa zachová celé `s.hydro` vrátane fáz. Vykreslenie používa rovnaké hodnoty ako výpočet.

`renderWaves(s, out)` vráti 14 zložiek s dvojicou čísel vlnového vektora v rad/m pozdĺž svetových osí X a Z, fázou pri člne v radiánoch a amplitúdou v metroch. Pre posun `(dx, dz)` od člna dá zložka `v` príspevok `v.w * cos(v.z - v.x * dx - v.y * dz)`. Smer vetra vychádza zo zemepisného severu a zohľadňuje miestnu konvergenciu mapovej siete `s.convergence`. Čítanie nemení čas ani fyzikálny stav.

```sh
node --test tests/hydro.test.mjs tests/town.test.mjs
```

Testy porovnávajú ponor, voľný bok a moment pri 100 l vody s novým úplným výpočtom `FYZ.cln` pre pevný náklad rovnakej hmotnosti a výšky. Overujú aj variant bez kanistrov, hustotu 1 027 kg/m³, obidva boky, prelievanie, zotrvačnosť vody pri zmene náklonu, rozptyl vĺn, vylievanie, obnovenie hry a zastavenie mimo rozsahu krivky.
