# Dunaj od Komárna po Čierne more

[Os](../assets/dunaj/route.json) vedie od sútoku s Váhom cez Dunaj, rameno Tulcea a Sulinský kanál po koniec mól v Čiernom mori. Meria **1 771 734 m** na elipsoide WGS84. Vzdialenosť je vypočítaná z geometrie hernej trasy. Oficiálna riečna kilometráž sa počíta inak. Mapa je určená výhradne pre hru. Neobsahuje aktuálne hĺbky, plavebnú dráhu, priechodnosť, svetlé výšky ani stav komôr.

## Zdroje

- [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) pod [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Odvodená databáza OSM v tomto adresári vrátane prvkov pre scénu je dostupná pod ODbL 1.0.
- Výrezy z [Geofabriku](https://download.geofabrik.de/europe.html) pre Slovensko, Maďarsko, Chorvátsko, Srbsko, Rumunsko, Bulharsko a Moldavsko majú spoločnú časovú značku 21. decembra 2026 o 21.22.51 UTC. Trasa vychádza z [relácie Dunaja](https://www.openstreetmap.org/relation/89652), odbočenia a úpravy uvádza generátor.
- Výšky pochádzajú z [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) projektu Mapzen, načítané 22. decembra 2026. [Informácie o zdrojoch reliéfu](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). Europe terrain data produced using Copernicus data and information funded by the European Union - EU-DEM layers. Global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey.

## Súradnice

Celé čísla `x,y` sú zemepisná dĺžka a šírka v tomto poradí. Po vynásobení hodnotou `scale` z príslušného súboru dostaneš desatinné stupne WGS84. Dunaj má krok 0,00001°. Presnosť polohy závisí od jednotlivých zákresov v OSM. Bod napojenia na [Váh](vah.md) má pred kvantovaním súradnice 18,153643°E, 47,7467902°N.

| Údaj | Význam |
|---|---|
| `center` | 16 986 trojíc `x,y,s`. Vzdialenosť `s` v celých metroch od sútoku rastie v smere prúdu. Dlhé úseky majú doplnené vzorky približne po 120 m, pri mostoch po 20 m a pri komorách po 10 m. |
| `widths` | Dvojica vzdialeností od každého bodu k prvému ľavému a pravému brehu v metroch. Priečny rez rešpektuje aj ostrovy. Pri ústiach širokých ramien a na mori sa môže končiť na hranici výrezu dát. |
| `cities` | 73 miest a mestečiek do 3,5 km od osi. Súradnice označujú mapovaný stred sídla. |
| `bridges`, `construction` | 37 križovaní a ďalšie tri stavby označené v OSM ako rozostavané. Hodnota `osm` identifikuje reprezentatívnu líniu, `line` obsahuje spojené úseky mostovky. Súbežné pruhy na jednej konštrukcii sú spojené. |
| `piers`, `pierSizes` | Stredy 37 mapovaných pilierov vo vode a dvoch na rozostavanom moste. Zodpovedajúce štvorice sú polomer v dm, polovica rovného úseku zaobleného pôdorysu v dm a dva smery v tisícinách jednotkového vektora na východ a juh. |
| `modelPiers`, `modelPierSizes` | Samostatne uložených 97 odhadnutých herných opôr pri chýbajúcom zákrese. Rozmery aj polohu určuje 3D model hry. |
| `barriers` | Komory Železných vrát I a II. `s0,s1` vymedzujú dĺžku komory, `gates` polohy herných vrát a `dam` obrys mapovanej časti diela. Pri druhých vrátach je obrys len čiastočný. |
| `modelled` | Úseky so zásahom do priebehu vody alebo osi. Tri úzke pásy vody v bránach sú modelované. Pri železničnom moste v Budapešti sa herná os plynule vyhne mapovanému pilieru. |

[Vodné polygóny](../assets/dunaj/water.json) sú rozdelené na bunky široké 0,06° a vysoké 0,04°. Kľúč má tvar `floor(x/dx),floor(y/dy)`. Bunka obsahuje polygóny v tvare `[obvod, ...otvory]`. Každý prstenec je striedavý zoznam súradníc bez opakovaného uzatváracieho bodu. Hrany rozdeľujúce susedné bunky sa vynechávajú pri tvorbe brehov. Koridor pokrýva približne 3,1 km na oboch stranách osi. Pobrežie pri Suline siaha ďalej do Čierneho mora.

## Podklady scény

[Terén](../assets/dunaj/land.json) pokrýva aj dolný Váh. Bunky majú štyri polia zakódované v Base64. Prázdny reťazec znamená vrstvu bez dát. Raster má 65 × 65 bodov zoradených od severozápadu po riadkoch smerom na východ a juh.

- Prvé pole opisuje využitie pôdy v OSM. Dvojice bajtov vyjadrujú počet rovnakých bodov mínus jeden a triedu. Triedy 0 až 8 označujú neznámy povrch, pole, lúku, kroviny, mokraď, les, holý povrch, sídlo a priemysel.
- Druhé pole nesie reliéf vzhľadom na miestnu rovinu rieky v krokoch po dvoch metroch. Bajt do 126 vyjadruje zmenu o hodnotu bajtu mínus 63. Po značke 127 nasleduje absolútna hodnota v dvoch bajtoch s nižším bajtom vpredu. Vyššie značky opakujú predošlú hodnotu toľkokrát, koľko je ich hodnota mínus 127. Nízke nerovnosti a polohy priamo pri hladine sú vyrovnané.
- Tretie pole obsahuje deväťbajtové záznamy budov vybraných z nábrežia. Dve 16-bitové súradnice v rozsahu 0 až 65 535 vyjadrujú polohu v bunke. Ďalšie bajty obsahujú dĺžku, šírku a výšku v metroch, natočenie v 1/256 polotáčky a typ. Najvyšší bit typu označuje odhad výšky. Obálka budovy je zjednodušený natočený obdĺžnik. Strechy, fasády a konkrétne stromy sú modelované.
- Štvrté pole obsahuje 16-bitové indexy trojuholníkov suchej zeme. Prvé štyri vrcholy sú rohy bunky od severozápadu v smere hodinových ručičiek. Ďalšie vrcholy zdieľa terén s vodnými polygónmi podľa poradia v bunke. Po zmene vody treba terén prepočítať.

[Nábrežné komunikácie](../assets/dunaj/lines.json) obsahujú 12 677 úsekov v 436 bunkách. V okolí miest a prístavov zachovávajú polohu ciest, železníc, múrov, nábreží a cyklotrás. Šírky pásov aj výšky múrov sú odhadnuté. Dve úvodné jednobajtové hodnoty každého záznamu sú typ a počet bodov, nasledujú 16-bitové páry súradníc v bunke. Typy 1 až 3 označujú cesty, 4 železnicu, 5 nábrežie alebo múr a 8 cyklotrasu alebo promenádu. Mesto Šaľa má vlastnú cestnú sieť, takže je z tohto výrezu vynechané.

## Obnova dát

Použitý je Python 3.14 s balíkmi osmium, pyproj, NumPy, Shapely 2.2, SciPy, Rasterio a Requests. Do pracovného priečinka patria súbory `slovakia.osm.pbf`, `hungary.osm.pbf`, `croatia.osm.pbf`, `serbia.osm.pbf`, `romania.osm.pbf`, `bulgaria.osm.pbf` a `moldova.osm.pbf` z uvedeného dátumu. Pri novšom výreze opätovne skontroluj identifikátory a väzby objektov. Hra za behu nič nesťahuje.

```sh
export OSMIUM_POOL_THREADS=1 OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
python tools/geo/dunaj_osm.py "$WORK"/*.osm.pbf
python tools/geo/dunaj.py "$WORK"
python tools/geo/dunaj_cover.py "$WORK"
python tools/geo/dunaj_land.py "$WORK"
python tools/geo/dunaj_quays.py "$WORK"
```

Posledné tri kroky vyžadujú aj hotové súbory `assets/vah/map.json` a `assets/vah/water.json`. Chýbajúce zdrojové výškové dlaždice sťahuje `dunaj_land.py`. Pri nezmenenom vstupe a hotových medzivýsledkoch možno `dunaj_quays.py` spustiť s prepínačom `--reuse`. Vstupy, dočasné výrezy OSM a súbory HGT ostávajú v pracovnom priečinku.

## Napojenie ortofotomapy Šale

[Orez pôvodných vrstiev](../assets/dunaj/join.json) rozširuje masku vody až po okraj ortofotomozaiky. Spája miestne jazerá so zákresom Váhu vrátane nádrže Kráľová a južného okraja pri Seliciach. V priestore dvoch vrát komory Kráľová pokračuje modelovaná voda aj pod zatvorenými vrátami. Pohyb obmedzuje samostatná kolízia brány. Textúry ortofotomozaiky SR zostávajú pôvodné, © GKÚ Bratislava, NLC pod CC BY 4.0. Orez obnoví príkaz `python tools/geo/dunaj_join.py`.

[Detaily Šale](../assets/dunaj/nabrezie.json) kombinujú OSM a INSPIRE Buildings © GKÚ Bratislava, október 2026, pod [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Tri pláže a tri lodné rampy kopírujú trojuholníky brehu. Šírka rámp a smer jednej rampy mapovanej jediným bodom sú odhadnuté. Sklon preberajú z herného terénu. Každý vrchol ukladá `x,z` v centimetroch a medzi nimi výšku `y` v milimetroch.

Miestne údaje obsahujú 36 valcových zásobníkov, päť komínov, tri otvorené nádrže, žeriav, 13 ihrísk a dve tribúny. Poloha a natočenie vychádzajú zo zákresov, detaily sú modelované. Pri zásobníkoch a komínoch označuje posledná jednotka výšku zo zdroja, nula odhad. Pre zvyšné objekty sú polohy a rozmery v miestnych metroch a uhly v radiánoch. Pole `replace` zabraňuje prekrytiu 16 bežných modelov budov s vlastnými modelmi. Pole `treeless` vynecháva 22 nesprávne rozpoznaných korún stromov priamo na ihriskách.

Po príprave podkladov Šale spusti `python tools/geo/dunaj_sala.py "$CITY_WORK/local.jsonl"`. Skript očakáva miestny výrez z `tools/geo/subset.py`, dátové súbory Šale a obnovený `join.json`.

## Rozpoznateľné stavby

Rozmery nahrubo zodpovedajú obálkam budov a areálov. Detaily fasád a veží sú modelované. Podkladom je [budapeštiansky parlament](https://www.openstreetmap.org/relation/3199085) s [96-metrovou kupolou](https://www.parlament.hu/documents/10181/41184/eloszo.pdf/1cf0e7cd-d083-4979-b096-b3693cb34392#page=5), [Belehradská pevnosť](https://www.openstreetmap.org/way/450824126), [hrad Golubac](https://www.openstreetmap.org/way/877802551) a [maják pri Suline](https://www.openstreetmap.org/way/32537305) s [výškou približne 48 m](https://www.cjc.ro/dyn_doc/turism/1.9-Ruta_farurilor_de_la_Marea_Neagra.pdf#page=18).
