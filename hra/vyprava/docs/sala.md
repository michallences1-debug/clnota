# Šaľa v mierke 1 : 1

Súradnice boli prevedené do UTM 33N. Východiskom je E 714 000 m, N 5 337 000 m. Os X ide na východ, Z na juh a Y nahor. Mierka vzdialeností je metrická. Na hranici mesta a mimo zastavaného územia sa podrobnosť znižuje. Pôdorysy a cesty nie sú fotografické modely fasád.

- Priestorové údaje a vodné plochy © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Vektorové vrstvy odvodené z OSM sprístupňujeme ako databázy za rovnakých podmienok. Sú uložené spolu so zdrojovým kódom.
- [INSPIRE Budovy](https://www.skgeodesy.sk/geoportal/inspire/udaje-stiahnutie/) © GKÚ Bratislava. Výrez, zjednodušenie, prepočet súradníc a výšok. V hraniciach mesta sme spracovali 4 849 pôdorysov, z toho 4 820 s výškou z dát. Ďalšie objekty a typy využitia sú z OSM. Neznáme výšky a vzhľad fasád sú modelované.
- [Ortofotomozaika SR](https://www.gku.sk/gku/produkty-sluzby/zbgis/wms.html) © GKÚ Bratislava, NLC. Orez, prevzorkovanie, rozdelenie na dlaždice a prevod do WebP. Podmienky pre štátne dáta sú na [stránke GKÚ](https://www.gku.sk/gku/produkty-sluzby/na-stiahnutie/zbgis.html) a v [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- [Poly Haven](https://polyhaven.com/license), CC0. Na oblohu a vegetáciu sa použili spracované materiály Farm Field Pure Sky, Kloofendal 48d Partly Cloudy Pure Sky, Bark Willow, Dry River Pebbles, Grass Ground, Tree Small 02, Island Tree 01 a Shrub 02. Zmenená mierka, výrezy, atlasy a kompresia.

Model vegetácie používa orientačné polohy korún a generované kríky. Mosty a významné stavby sú ručne zostavené z geometrie. Živé dopravné údaje ani batymetria z meraní nie sú k dispozícii.

Spracovanie dát je v `tools/geo`. `subset.py` vyberá objekty z OSM, `extract_bu.py` číta budovy, `ortho.py` pripravuje dlaždice, `meta.py` obsahuje prevody, `waters.py` spracúva plochy a `pack.py` zostaví podklady pre mesto. Na bežné spustenie stačí kompletný priečinok `assets`.
