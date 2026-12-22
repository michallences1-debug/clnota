# Detail brehov pri Šali

V pohľade z člna dopĺňa `src/foreshore.js` breh Váhu o trsy ostríc, trsť s metlinami, nízke vŕby, štrk a zriedkavé naplavené konáre. Každý koreň a oba konce konára sa opierajú o trojuholníky toho istého brehu, ktorý kreslí `src/scenery.js`. Na mokrom okraji sú kamene tmavšie. Vyššia tráva sa ohýba vo vetre.

Pôdorys vychádza z miestnych dát. Výškový profil od 0 do −2,3 m, porast, drevo a poloha jednotlivých kameňov sú modelované. Algoritmus používa sklon, výšku nad vodou a blízkosť existujúcich korún stromov. Vynecháva vodnú plochu, oddelené jazerá, pláže, rampy, móla, cesty a technické stavby. Objekty nemenia hĺbku, prúd ani kolízie lode.

Funkcia `foreshore()` vráti skupinu `root` a metódu `update(x, z, quality, t)`. Pozícia je v miestnych metroch a čas v sekundách. Pri vysokej, strednej a nízkej kvalite je dosah 120, 86 a 55 m. Jemné listy sa menia na jednoduchšie siluety po 31, 23 a 15 m. Trsy sa generujú po 18 m bunkách zo stáleho semena. Pri návrate preto zostane na brehu rovnaký porast. Celá vrstva používa najviac osem dávok inštancií. `root.userData.dispose()` uvoľní zdroje.

Podkladmi sú `assets/dunaj/join.json`, `assets/dunaj/nabrezie.json`, `assets/sala/map.json`, `assets/sala/trees.json` a vodná maska Váhu. Údaje poskytli [prispievatelia OpenStreetMap](https://www.openstreetmap.org/copyright) pod ODbL 1.0 a Ortofotomozaika SR © GKÚ Bratislava, NLC pod [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Kontrola cez `node --test tests/foreshore.test.mjs` porovná polohy s reliéfom, vodou, plážami, rampami, cestami a mólami. Overí aj zmenu kvality a návrat od ústia Dunaja.
