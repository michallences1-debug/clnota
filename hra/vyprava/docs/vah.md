# Váh od Kráľovej po Dunaj

[Mapa pre hru](../assets/vah/map.json) pokrýva 64 093,1 m od nádrže nad haťou Kráľová po sútok v Komárne. Hra aj mapa Šale používajú rovnaké svetové metre. Poloha brehov zodpovedá zákresu v OSM. Údaje neobsahujú živú hladinu, hĺbku, prejazdnú výšku mostov ani prevádzkový stav komôr. Mapa je určená výhradne pre hru.

**Zdroj geometrie** tvorí [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), výrez [Slovenska od Geofabriku](https://download.geofabrik.de/europe/slovakia.html) z 21. decembra 2026. Odvodená databáza v `assets/vah/map.json` je dostupná pod ODbL 1.0. Os vychádza z [relácie Váhu](https://www.openstreetmap.org/relation/3509398). Plavebné komory na oboch stupňoch opisuje aj [Slovenský plavebný kongres, strany 7–9](https://www.plavebnykongres.sk/jweb/attachments/article/21/plavba_SPK_27092012_Brozura.pdf#page=7).

## Súradnice a vzdialenosti

Po prepočte do EPSG:32633 platí `x = easting − 714000` a `z = 5337000 − northing`. Kladné X smeruje na východ, Z na juh. Začiatok je v bode (−4207,9 m, −5213,6 m). Koniec (22385,1 m, 44024,8 m) leží na spoločnom uzle Váhu a Dunaja s dĺžkou 18,153643° a šírkou 47,7467902°.

- Čiary aj prstence sú sploštené polia celých decimetrov `[x0,z0,x1,z1,…]`. Každé číslo sa násobí `scale` = 0,1. Prstence sa uzatvoria spojením posledného bodu s prvým.
- Samostatné hodnoty `x`, `z`, `s`, `length`, `stations` a `widths` sú už v metroch. Vzdialenosť `s` rastie od začiatku mapy po prúde. Oficiálna riečna kilometráž sa počíta inak.
- Rozlíšenie uložených súradníc je 10 cm. Skutočná polohová presnosť sa líši podľa podkladu OSM.

| Pole | Obsah |
|---|---|
| `osmCenter` | 227 pôvodných bodov spojených tokov vrátane úseku nádrže |
| `center` | 4 275 bodov osi hlavného toku v rozstupe približne 15 m |
| `stations[i]` | Vzdialenosť v metroch po osi k bodu `center[2*i]`, `center[2*i+1]` |
| `widths[2*i]`, `widths[2*i+1]` | Kolmá vzdialenosť od tohto bodu k ľavému a pravému brehu pri pohľade po prúde. Na ostrove sa meranie končí na prvej hrane vody. |
| `rivers` | Tri polygóny hlavnej vody vrátane nádrže a komory Kráľová. Každý polygón má tvar `[obvod,...otvory]`. Otvory zostanú súšou. |
| `water` | 76 polygónov všetkej mapovanej vody vrátane `rivers`, ramien a jazier v okolí |
| `cities` | 22 sídel a miestnych častí do 1,3 km od pôvodnej osi. Každé má `name, x, z, s`. |

Na dolnom toku sú pôvodné body OSM miestami vzdialené stovky metrov. Generátor v každom priečnom reze vyberá súvislý úsek vody obsahujúci pôvodnú os a približuje ju k stredu medzi brehmi. Posuny vyhladí pozdĺž toku. Na začiatku pri Šali, pri komorách, v širokých sútokoch a na konci zachováva smer pôvodného zákresu. Pri Šali má prednosť podrobnejší miestny model prúdenia. Na nadviazanie stačí vyhľadať najbližší úsek `center` k aktuálnemu svetovému bodu.

## Mosty, komory a prekážky

Položky `crossings` obsahujú `id, kind, name, way, x, z, s, line`. Pole `way` je identifikátor objektu OSM. Bod určuje kríženie s osou toku, `line` pôdorys stavby alebo dráhu kompy. Súbežné chodníky na jednom moste netvoria ďalšie prekážky.

| s v metroch | id | kind | Miesto |
|---:|---|---|---|
| 918,2 | kralova | dam | Vodné dielo Kráľová |
| 2 099,3 | obchvat | work | Most obchvatu Šale vedený v OSM ako rozostavaný |
| 6 378,2 | sala | road | Šaľa – Veča, I/75 |
| 8 666,5 | sala-rail | rail | Železničný most Šaľa, druhá koľaj v `track` |
| 19 690,5 | selice | dam | Vodné dielo Selice, ďalší múr v `wall` |
| 23 100,5 | vlcany | ferry | Kompa Vlčany |
| 40 109,6 | kolarovo | road | Kolárovo, II/563 |
| 60 849,9 | komarno-rail | rail | Železničný most Komárno |
| 62 081,8 | komarno | road | Komárno, Novozámocká cesta |

Hlavná os pretína obe hate. Pri Kráľovej je medzi okrajmi vody 14,83 m konštrukcie. Pri Seliciach je v zákrese voda súvislá aj pod haťou. V oboch prípadoch musí hra riešiť prechod cez komoru alebo prenesenie člna.

`locks` spája s príslušnou haťou rovnaké `id`. Obsahuje názov, bod stredu `x, z, s`, os prívodného kanála, komory a výjazdu v `line` a dvojicu horných a dolných vrát `gates` v poradí po prúde. Pri Kráľovej má každá brána aj čiaru. Medzery vo vodnej ploche v oboch bránach majú spolu 12,13 m. Pri Seliciach OSM uvádza pre každú bránu bod. Samostatné polia čiar `levees`, `groynes` a `piers` zachytávajú 128 úsekov hrádzí a násypov, 7 výhonov a 4 móla.

## Pobrežie

Budovy a cesty pokrývajú pás do 380 m od riečnej plochy, pri širokých sútokoch a v nádrži najviac 1 030 m od pôvodnej osi. Celý pôdorys budovy zostane zachovaný aj na okraji pásu. V prekrývajúcom sa území Šale použite podrobnejšie mestské dáta, aby sa objekty nekreslili dvakrát.

- `build` obsahuje 5 127 pôdorysov v tvare `[výškaDm,účel,obvod,...otvory]`. Dva majú výšku priamo v OSM, pri 490 vychádza z počtu podlaží po 3,1 m. Pri ďalších 4 635 je odhadnutá podľa plochy a účelu. Počty sú v `heightSource`.
- `roads` obsahuje 1 951 úsekov v tvare `[trieda,indexNázvu,príznaky,čiara]`. Názov je v `names[indexNázvu]`. Prvý bit označuje most, druhý tunel. Triedy ciest aj účely budov sú zhodné s [mapou Šale](../tools/geo/pack.py).
- `green` má 608 plôch v tvare `[typ,obvod,...otvory]`. Typy sú 0 les, 1 kroviny, 2 tráva alebo lúka, 3 pole, 4 park alebo záhrada, 5 mokraď a 6 sady alebo vinohrady.

## Opätovné zostavenie

Generátor potrebuje Python 3.11 alebo novší, balíky `osmium`, `numpy`, `pyproj` a `shapely>=2.1`. Z koreňa projektu spustite nasledujúci príkaz so vstupným súborom mimo repozitára.

```sh
python3 tools/geo/vah.py /data/slovakia.osm.pbf --cache /tmp/clnota-vah.jsonl
```

Parameter `--cache` je voliteľný. Výsledok sa uloží do `assets/vah/map.json`. Cieľ možno zmeniť cez `--out`. Pri novšom výreze sa môžu zmeniť identifikátory ciest a polohy objektov. Generátor preveruje spojitosť osi, napojenie na Dunaj, obe strany každého priečneho rezu, priebeh cez vodu aj priesečníky s prekážkami.
