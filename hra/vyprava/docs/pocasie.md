# Počasie a hladina

[Stage.weather](../src/stage3d.js) volá scéna po nastavení člna, kamery a aktuálnej výšky rieky. Vrátená hodnota tmy v rozsahu 0 až 1 riadi aj pouličné svetlá a osvetlenie mostov.

## Denný cyklus

[Obloha](../src/sky.js) a [osvetlenie](../src/weather.js) vychádzajú z letného slnovratu pri Šali, približne 48,15° severnej šírky a 17,87° východnej dĺžky. Čas je miestny letný. Hodnota `config.hour` predvolene znamená 14. hodinu. Pri `dayCycle` pribudne jedna hodina za 3 600 sekúnd simulácie. Poloha Mesiaca predstavuje letnú noc blízko splnu. Dátum, zmena časového pásma po trase a presná astronomická fáza sa nesimulujú.

Premenné `clouds`, `rain` a `fog` v rozsahu 0 až 1 menia priame aj rozptýlené svetlo, farbu horizontu a dohľadnosť. Kvapky sa pohybujú v smere prízemného vetra. Na vode pri člne po nich vznikajú drobné kruhy. V suchu sa geometria dažďa nevykresľuje.

## Hladina

Zdrojom veľkých vĺn je [renderWaves](../src/hydro.js). Fáza 14 zložiek pri člne zohľadňuje pohyb, výšku, periódu, smer aj hĺbku. Každý vrchol dostane súčet `A × cos(φ − kx × Δx − kz × Δz)`. Sklon pre odlesky vychádza z derivácie tej istej funkcie. V strede je rozostup vrcholov približne 12 cm. Počet trojuholníkov vody je 25 088 pri nízkej kvalite, 43 808 pri strednej a 70 688 pri vysokej. Pri vzďaľovaní sa krátke vlny postupne filtrujú, aby sa na redšej sieti nemihali. Jemné čerenie, kruhy dažďa a brázda pohonu upravujú vzhľad povrchu bez zásahov do výpočtu síl na trup.

Výpočty do grafickej karty vstupujú voči stredu siete hladiny. Posuny kamery, odrazovej matice, lampy a fáz sa odčítajú v dvojitej presnosti už v CPU. Tak zostane použiteľný centimetrový detail aj pri ústí Dunaja.

Na vysokej kvalite sa odraz počíta zrkadlovou kamerou s orezaním ponorených objektov v každej snímke. Stredná využíva rovnaký obraz na dve snímky. Nízka kvalita nahrádza druhú kameru farbou oblohy podľa smeru odrazu a zachováva vlny, slnečné a mesačné odlesky aj osvetlenie LED rampou.

## Skúška osvetlenia

V **T → Svetlá a batéria** nastavíš umiestnenie, príkon, šírku kužeľa a sklon. Kláves **L** prepína svetlo. V grafoch **U → Elektrina** sa menia aj svetelný tok `lumens` v lm, osová svietivosť v cd, osvetlenosť kolmej plochy pri 100 m v lx a zostávajúci čas pri aktuálnom odbere. Hodnoty v nastaveniach pri vypnutej lište sú predpoveďou po zapnutí. Čas nepočíta so stratami v kabeláži ani s poklesom kapacity článkov počas vybíjania.

[Model svetlometu](../src/optics.js) predpokladá lineárny rast svetelného toku do 108 W a strop 11 500 lm. Vyšší príkon stále odoberá energiu. Rozloženie intenzity je súmerné, s mäkkým okrajom cez posledných 32 % polovičného uhla. Pri šírke 36° vychádza osová svietivosť približne 51 070 cd. Vzťah [E = I / r² pre kolmú plochu](https://www.nist.gov/pml/sensor-science/optical-radiation/realization-candela) dáva v osi bez útlmu vzduchom 5,11 lx pri 100 m, 1,58 lx pri 180 m a 0,82 lx pri 250 m. Zmena šírky lúča zachováva jeho celkový svetelný tok.

Svetlo dopadá na hladinu, breh aj koruny stromov. Pri hmle či daždi vidno aj [rozptyl vo vzduchu](../src/weather-effects.js). Samostatné biele svetlo `whiteLight` zanecháva pri korme krátky odlesk.

Jas obrazovky, odraz vody a rozptyl sú vizuálne aproximácie. Z obrazu nemožno určovať bezpečný dosvit ani zaručenú dohľadnosť. Tvar distribúcie skutočnej lišty by si vyžadoval fotometrické údaje výrobcu.
