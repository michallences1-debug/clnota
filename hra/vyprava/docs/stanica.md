# Šaľa · železničná stanica a autobusové nástupištia

`src/sala-station.js` vytvára výpravnú budovu, prístrešok pri koľajach a tri zastrešené ostrovčeky v predstaničnom priestore. `src/sala-rail.js` rieši nástupištia medzi koľajami a ich napojenie na dva pešie priechody.

## Umiestnenie podľa mapy

- Budova má v miestnej sústave mesta stred X = −1 119,983 m, Z = 371,651 m a výšku 11,9 m. Vychádza z obrysu v `assets/sala/rail.json`. Pôvod údajov a prevod z EPSG:32633 uvádza [dokumentácia železnice](zeleznica.md). Obrys a výška pochádzajú z [INSPIRE Budovy](https://www.skgeodesy.sk/geoportal/inspire/udaje-stiahnutie/) © GKÚ Bratislava, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Pozdĺžna os modelu smeruje popri koľajach na Trnovec nad Váhom. Umiestnenie nábehov určuje spoločný uzol každej zo štyroch línií nástupíšť s [prvým](https://www.openstreetmap.org/way/1474568393) a [druhým](https://www.openstreetmap.org/way/1474568394) priechodom. Dosky priechodov sú vo výške 306 mm nad terénom, 4 mm pod úrovňou koľajníc v hre.
- Trojicu ostrovčekov sme zjednodušili podľa [plochy autobusovej stanice](https://www.openstreetmap.org/way/1320184996), [južného](https://www.openstreetmap.org/way/1327352990), [stredného](https://www.openstreetmap.org/way/1327352987) a [severného](https://www.openstreetmap.org/way/1327352989) nástupišťa a [pešieho](https://www.openstreetmap.org/way/1327096350) [prepojenia](https://www.openstreetmap.org/way/1327096351). Na strednom ostrovčeku uvádzal výrez z 21. decembra 2026 číslo 6 dvakrát. Číslo 4 na západnom konci vychádza z [bodu zastavenia autobusu](https://www.openstreetmap.org/node/12282725359). Číslovanie zohľadňuje smer nástupu.
- Priestorové údaje OpenStreetMap pochádzajú zo [slovenského výrezu Geofabrik](https://download.geofabrik.de/europe/slovakia.html). © [Prispievatelia OpenStreetMap](https://www.openstreetmap.org/copyright), odvodené údaje pod licenciou [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

## Podoba podľa fotografií

Modré členenie svetlej fasády, oplechovanie a dvojjazyčný nápis **Šaľa / Vágsellye** vychádzajú zo [záberu priečelia](https://www.nitrak.sk/clanky/5513/sala-riesi-kriticku-situaciu-na-zeleznicnej-stanici-zastupcovia-zeleznic-prislubili-riesenia-zasiahnut-ma-aj-sbs) a [pohľadu z koľajiska po obnove](https://kumat.sk/implementation/zst-sala-eng). Pre staničnú verandu, zábradlie, lavičky a tvar starších lámp poslúžili [záber od západu](https://archiv.vlaky.net/upload/galeria/000838/299365.jpg) a [pohľad na priechod](https://archiv.vlaky.net/upload/galeria/000838/081462.jpg) z [galérie VLAKY.NET](https://www.vlaky.net/trate/objekt/485/zeleznicna-stanica-sala/).

Rozmiestnenie prístreškov, oceľové podpery v tvare Y, drevený podhľad, vodiace pásy a zebry vychádzajú z [fotogalérie imhd.sk z roku 2024](https://imhd.sk/transport/galeria/u/19388/%C5%A0a%C4%BEa-a-jej-nov%C3%A1-autobusov%C3%A1-stanica). Mestské fotografie ukazujú [čísla na stĺpoch a obklad](https://www.sala.sk/clanok/cestujuci-uz-maju-k-dispozicii-nove-nastupiste) aj [svietiaci názov mesta](https://sala.sk/clanok/cast-parkovisk-na-stanici-je-k-dispozicii). Všetky nápisy a povrchy sú vymodelované programovo. Fotografie slúžili na vizuálne porovnanie.

## Čo je odhad

Rozmery stĺpov, presahy striech, polohy lámp, sklon nábehov, rozstupy okien, farby a intenzita osvetlenia sú odvodené pre hernú scénu. Železničné nástupištia majú modelovanú výšku 503 mm. Nábehy a obrubníky sú vizuálne detaily. Herný pohyb chodca naďalej používa spoločný terén mesta. Tabule nemajú živý cestovný poriadok.

Budova a terminál majú spolu jednu nepriehľadnú sieť a zdieľajú nočné osvetlenie mesta. Priechody sú súčasťou už kreslených sektorov trate. Príkaz `node --test tests/stanica.test.mjs` preverí počet geometrických dávok, pokrytie ôsmich bodov nástupu, viditeľnosť obojstranných tabúľ, priechodnosť jazdných pruhov a stredného chodníka a výškovú nadväznosť priechodov na všetkých ôsmich stykoch s nástupišťami.
