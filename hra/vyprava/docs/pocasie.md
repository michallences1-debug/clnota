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

So zapnutou rampou `beam` určuje `lux` celkový svetelný tok v **lúmenoch**. Pri 11 500 lm, polovičnom uhle 18° a mäkkom okraji 32 % vychádza osová svietivosť približne 51 070 cd. Svetlo zasahuje geometriu scény a hladinu, pri hmle či daždi vidno aj [rozptyl vo vzduchu](../src/weather-effects.js). Samostatné biele svetlo `whiteLight` zanecháva pri korme krátky odlesk.

Jas obrazovky, odraz vody a rozptyl sú vizuálne aproximácie. Z obrazu nemožno určovať bezpečný dosvit ani zaručenú dohľadnosť. Tvar distribúcie skutočnej rampy by si vyžadoval fotometrické údaje výrobcu.
