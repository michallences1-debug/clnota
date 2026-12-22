# Zoznam chýb

Zapisuje Claude od Michala. Každú novú verziu preskúša `nastroje/strazca.mjs`. Stav k 22. 12. 2026, 18:50, kód aee67e6, hra a14c340e3.

**Cieľ:** čo najbližšie k realite. Čo nie je zmerané na skutočnom člne, ostáva odhad.

| Č. | Chyba | Kto | Stav |
|---|---|---|---|
| 20 | Rieka pri mostoch v Šali je príliš hlboká, dno je vymyslené a plytčiny chýbajú | Claude, dáta v `mapa/dno-letecky.json` a `hra/data.js`, do hry zapojí Codex | dáta hotové, v hre ešte nie |
| 23 | Pri železničnom moste chýbajú skutočné piliere a lomový kameň okolo nich | Claude, `VAH.prekazky` s `typ: pilier`, náraz zapojí Codex | dáta hotové, v hre ešte nie |
| 24 | Drobné vlnky namáhajú laty dna viac než metrové vlny. Náraz sa ráta v jednom bode, nie na celej ploche dna | Codex | nahlásené |
| 25 | Vlny sa v hre nelámu, čln preto prežije aj to, čo by ho v skutočnosti prevrátilo | Codex aj Claude | nahlásené |
| 21 | Vlny čln nebrzdia: pádlovanie 6,6 km/h na pokojnej vode a 6,5 km/h vo vlnách 0,5 m | Codex | nahlásené |
| 22 | Na motore ide čln rovnako rýchlo aj v 35 cm vody | Codex, výpočet je v `odpor(u, hlbka)` | nahlásené |
| 17 | Čln sa ráta vodorovne, nezáleží, kto kde sedí. Vo dvojici vzadu je zrkadlo o 5 cm nižšie | výpočet hotový v `FYZ.cln`, zapojí Codex | Codex zapája |
| 18 | Motor ťahá 400 N pri každej rýchlosti, namerané je 550 až 610 N na mieste a s rýchlosťou menej | `FYZ.tahMotora`, zapojí Codex | Codex zapája |
| 19 | Kývanie má asi o 20 % vysokú zotrvačnosť, čln sa hojdá príliš lenivo | `B.zotr`, zapojí Codex | Codex zapája |
| 16 | Test `stred-view` neprejde na Windows, hľadá `/city.js` a cesta má spätnú lomku. Na hru nemá vplyv | Codex | opravené v 93abec2 |
| 13 | LED lišta neosvetlí stromy ani kríky, ich materiál nereaguje na svetlo. V noci sú preto aj bez lampy príliš svetlé | Codex | opravené, overené v noci |
| 14 | Lúč lišty je odrezaný na 180 m, pri 51 000 cd má byť 0,25 lx až v 450 m. V 150 m je v hre 0,6 lx namiesto 2,3 | Codex | opravené |
| 15 | Príkon lišty nemení svetlo: aj pri 35 W dáva plných 11 500 lm | Codex | opravené, 35 W dá 3 727 lm |
| 9 | Do člna sa v spoločnej hre zmestia len dvaja, skutočný je pre troch. Hra ho preto ráta ľahší | Codex | opravené, stred povolia obaja hráči, potom 504 kg |
| 10 | „Hrať sám“ sa ponúkne až pri výpadku servera, nedá sa zvoliť hneď | Codex | nasadené |
| 11 | Druhá karta na tom istom počítači obsadí miesto a hráč nevie prečo | Codex | nasadené |
| 12 | Test troch pohonov neprejde na Windows, rozdiel zaokrúhlenia 1e-13 N, na hru nemá vplyv | Codex | opravené, 92 z 92 testov |
| 1 | Čln v dvojici sa seká | Codex | prerobené, treba potvrdiť hraním |
| 2 | Bez servera sa nedá hrať | Codex | opravené, hlási Codex |
| 3 | Vietor, plachta ani pádlo čln nestáčali | Claude a Codex | opravené |
| 4 | Slabý náraz vody na dno | Codex | opravené, súčiniteľ 8 je odhad |
| 5 | Kormidlo bolo prisilné | Codex | opravené, kruh na motore 7 m |
| 6 | Laty dna rátané ako votknuté, dno plným prierezom | Codex aj Claude | opravené |
| 7 | Motor, plachta a pádla nešli naraz | Codex | opravené |
| 8 | Pri načítaní bola scéna čierna | Codex | opravené |

## Čo treba zmerať na skutočnom člne

Kým to nikto nezmeria, hra nemôže byť 1 : 1: odpor trupu, ťah posádky, tlak vody na dno, tuhosť dna, hĺbka Váhu, ťažisko s výbavou.
