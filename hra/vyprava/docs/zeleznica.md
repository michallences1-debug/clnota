# Železnica v Šali

V súbore `assets/sala/rail.json` je 171 úsekov koľají vrátane oboch hlavných koľají, odbočky na Neded a priemyselných vlečiek. Mapa zachytáva aj 210 výhybiek, 11 osí nástupíšť, štyri pešie prechody, štyri skupiny cestných priecestí, štyri zarážadlá a 40 polôh hlavných návestidiel. Na scénu sa osadzujú návestidlá do dvoch metrov od spracovanej koľaje. Svetlá návestidiel sú statické. Závory a ich výstražné svetlá reagujú na pohyb vlaku.

## Údaje a modelovanie

- Osové línie a polohy objektov pochádzajú z výrezu [Slovensko od Geofabriku](https://download.geofabrik.de/europe/slovakia.html) z 21. decembra 2026. © [Prispievatelia OpenStreetMap](https://www.openstreetmap.org/copyright). Odvodenú databázu zverejňujeme za podmienok [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
- [Výpravná budova](https://www.openstreetmap.org/way/200896398) má pôdorys a výšku 11,9 m z [INSPIRE Budovy](https://www.skgeodesy.sk/geoportal/inspire/udaje-stiahnutie/) © GKÚ Bratislava. Polohu krídel a tvar striech sme porovnali s [ortofotomozaikou SR](https://www.gku.sk/gku/produkty-sluzby/zbgis/wms.html) © GKÚ Bratislava, NLC. Oba štátne podklady používame podľa [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Úpravy údajov opisuje aj [mapa Šale](sala.md).
- Farebnosť, priečelia, strechy a drobné vybavenie sú odhadom podľa [fotografie stanice z roku 2009](https://commons.wikimedia.org/wiki/File:%C5%A0a%C4%BEa_%C5%BEelezni%C4%8Dn%C3%A1_stanica.jpg), [mestských pamätihodností](https://sala.sk/data/component_file/100/35/f96.pdf#page=25) a [profilu stanice](https://www.vlaky.net/trate/objekt/485/zeleznicna-stanica-sala/). Od aktuálneho stavu sa môžu líšiť.
- Násypy, sklony, výšky priechodov, šírky nástupíšť, presná poloha stĺpov, konštrukcia vedenia a rozmery závor sú modelované pre herný terén. Pri priecestiach sa zohľadňujú aj súbežné odbočné koľaje pod rovnakou závorou. V hraniciach pohybu chodca a auta v Šali ležia dve zo štyroch skupín priecestí. Ostatné sú súčasťou okolia smerom na Trnovec nad Váhom.

## Súprava a pohyb

Pôvodný 3D model predstavuje poschodovú elektrickú jednotku 671 + 071 + 971. Dĺžka 79,2 m a šírka 2,82 m vychádzajú z [technického listu výrobcu](https://admin.skodagroup.com/wp-content/uploads/2021/06/671slovenskoproductlist.pdf#page=2). Výšku 4,635 m a nasadenie na trati Bratislava – Nové Zámky opisujú [Ozveny ZSSK 5/2017](https://www.zssk.sk/fileadmin/Dokumenty2/ozveny/2017/ozveny_2017_05_archiv.pdf#page=19). Pre geometriu jednotlivých vozňov slúžili [rozmery vozňov](https://www.vlaky.net/zeleznice/spravy/002925-SKODA-VAGONKA-Jednotky-pro-ZSSK/), [technické údaje ŽSR](https://fpedas.uniza.sk/~gasparik/SR%201013%20zmeny%201-11.pdf#page=32) a [fotografia jednotky 671](https://commons.wikimedia.org/wiki/File:ZSSK_671.001.jpg). Fotografie slúžili len na porovnanie, v hre sa nedistribuujú.

Súprava začne jazdiť pri prvom priblížení ku koľajisku. Pri nástupištiach v Šali a Trnovci nad Váhom spomalí, zastaví a otvorí dvere na priľahlej strane. Za okrajom scény sa otočí. Podvozky sledujú oblúky a výškový profil samostatne. Zberač sa prispôsobuje výške troleja. Počas výstrahy auto pred závorou automaticky brzdí. Vozidlo, ktoré už vošlo na priecestie, môže výjazd dokončiť. Vlak v hre počká na uvoľnenie obsadeného priecestia.

Pohyb je nezávislý od skutočného cestovného poriadku. Herné rýchlosti, výstrahy a brzdenie sa nedajú použiť na odhad skutočnej železničnej prevádzky.

## Obnovenie podkladov

Na prípravu slúži Python s knižnicami NumPy, Shapely 2, pyproj a osmium. V pracovnom priečinku s výrezom `slovakia.osm.pbf` vytvorí `tools/geo/subset.py` súbor `local.jsonl`. Pred druhým krokom musí byť v projekte pripravený súbor `assets/sala/buildings.json` podľa [postupu pre mesto](sala.md). Príklad spustenia z koreňa projektu s cestou k pracovnému priečinku v premennej `CITY_WORK` je uvedený nižšie.

```sh
ROOT="$PWD"
(cd "$CITY_WORK" && nice -n 15 python "$ROOT/tools/geo/subset.py")
nice -n 15 python tools/geo/rail.py "$CITY_WORK/local.jsonl"
```

Skript premieta polohy do EPSG:32633 a používa miestne metre s osou X na východ, Z na juh a výškou Y nahor. Od východnej súradnice odčíta 714 000 m a severnú súradnicu odčíta od 5 337 000 m. Línie v poli `paths` obsahujú príznaky, postupnosť trojíc X, Z, Y v centimetroch a rozsahy mostov a priecestí podľa indexov vrcholov. Príznak 1 označuje elektrifikáciu, 2 hlavnú trať a 4 odbočnú trať. Stred stanice a priecestia sú v metroch, obrys budovy v decimetroch. Ostatné dvojice bodov sú v centimetroch.

`src/sala-bridges.js` vlastní most cez Váh aj sto metrov oboch nájazdov. `src/sala-rail.js` načítava okolité koľajisko po sektoroch a pre pohyb po moste používa spoločný profil `railDeck`. `src/rail-grade.js` sprístupňuje podvozku auta a chodcovi výšky násypov, prejazdy pod mostami a kontakt s pohybujúcou sa súpravou. Po zmene výrezu treba skontrolovať nadväznosť na most, nové značky priecestí a zhodu zastavení s nástupišťami.
