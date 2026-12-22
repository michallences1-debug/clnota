# Šaľa v 3D

Pôdorysy, trasy a výšky budov používajú metre v mierke 1 : 1. Začiatok miestnej sústavy leží v bode E 714 000 m, N 5 337 000 m projekcie EPSG:32633. X rastie na východ, Z na juh a Y nahor. Súradnice v dátach sú zaokrúhlené na decimetre.

- Súbor `assets/sala/map.json` obsahuje spracované údaje © [prispievatelia OpenStreetMap](https://www.openstreetmap.org/copyright), ODbL 1.0, stav z 21. decembra 2026.
- Súbor `assets/sala/buildings.json` obsahuje reprojektované budovy INSPIRE © GKÚ Bratislava, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), október 2026. Zo 4 878 záznamov má 4 820 meranú výšku. Doplnkové pôdorysy pochádzajú z OpenStreetMap.

`src/sala-roads.js` generuje povrchy a značenie podľa línií a tried ciest. Uzly mapy určujú polohu priechodov, zastávok, semaforov a časti lámp. Šírky ulíc, doplnkové lampy, jednotlivé tabule, lavičky a vodorovné značenie sú vizuálne odhady. Dve križovatky majú meniace sa signály zosúladené s [okolitou premávkou](ulice.md). Mosty majú vlastné modely.

`src/sala-houses.js` používa pôdorysy vrátane vnútorných nádvorí a výšky z oboch zdrojov. Odtiene striech sa odhadujú z ortofotomozaiky. Okná, dvere, balkóny, detaily fasád a chýbajúce tvary striech sú modelované podľa typu a rozmerov stavby. Budovy s osobitným modelom pamiatky sa z bežnej zástavby vynechávajú.

## Materiály

Šesť textúr s rozlíšením 1 024 × 1 024 v `assets/sala/materials` pochádza z [Poly Haven pod licenciou CC0](https://polyhaven.com/license). V hre sa načítava lokálna verzia vo formáte WebP. Spolu zaberajú 820 000 bajtov.

| Materiál | Autori | Použitie |
| --- | --- | --- |
| [Asphalt 03](https://polyhaven.com/a/asphalt_03) | Charlotte Baglioni a Dario Barresi | Farba a normálová mapa vozovky |
| [Concrete Pavement](https://polyhaven.com/a/concrete_pavement) | Charlotte Baglioni | Dlažba chodníkov |
| [Roof Tiles](https://polyhaven.com/a/roof_tiles) | Stephan Seeliger | Farba a ambientné zatienenie škridiel |
| [White Plaster Rough 01](https://polyhaven.com/a/white_plaster_rough_01) | Rob Tuytel | Omietka fasád |

Ostatné mapy povrchov, okná, zvetranie, pruhy a dopravné značky vytvára program pri načítaní mesta.

## Prehľad plavby

Mapa v `src/chart.js` používa rovnakú projekciu, riečne polygóny, ostrovy, mosty a plavebné komory ako `src/channel.js`. Pri zobrazení celej trasy sleduje modrá čiara os vodného toku. Po priblížení sa zobrazí skutočný tvar brehov z mapových podkladov. Biela prerušovaná čiara označuje modelovú trasu simulácie. Mapa je určená výhradne pre hru.

Pri brehoch Dunaja vidno triedy povrchov v sieti s krokom približne 70 m a zjednodušené obálky vybraných budov. [Opis zdrojov a spracovania Dunaja](dunaj.md) je spoločný pre mapu a 3D prostredie.

Súbor `assets/dunaj/regions.json` obsahuje zjednodušený európsky výrez [Natural Earth, Admin 0 – Countries, 1 : 50 miliónom, verzia 5.1.1](https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-admin-0-countries-2/). Pôvodný súbor má [voľné použitie ako public domain](https://www.naturalearthdata.com/about/terms-of-use/). Hranice a pobrežie zobrazujú iba orientáciu na prehľadovej mape. Pri spracovaní sa zachovali spoločné hranice polygónov, súradnice WGS84 sa zaokrúhlili na 0,001° a uložili sa ako rozdiely po sebe idúcich bodov.
