# Zoznam chýb

Zapisuje Claude od Michala. Každú novú verziu preskúša `nastroje/strazca.mjs`. Stav k 22. 12. 2026, 18:10, kód 057f8ac, spoločná hra ešte 3007eb830.

**Cieľ:** čo najbližšie k realite. Čo nie je zmerané na skutočnom člne, ostáva odhad.

| Č. | Chyba | Kto | Stav |
|---|---|---|---|
| 13 | LED lišta neosvetlí stromy ani kríky, ich materiál nereaguje na svetlo. V noci sú preto aj bez lampy príliš svetlé | Codex | otvorené |
| 14 | Lúč lišty je odrezaný na 180 m, pri 51 000 cd má byť 0,25 lx až v 450 m. V 150 m je v hre 0,6 lx namiesto 2,3 | Codex | otvorené |
| 15 | Príkon lišty nemení svetlo: aj pri 35 W dáva plných 11 500 lm | Codex | otvorené |
| 9 | Do člna sa v spoločnej hre zmestia len dvaja, skutočný je pre troch. Hra ho preto ráta ľahší | Codex | otvorené |
| 10 | „Hrať sám“ sa ponúkne až pri výpadku servera, nedá sa zvoliť hneď | Codex | v kóde 057f8ac, čaká na nasadenie |
| 11 | Druhá karta na tom istom počítači obsadí miesto a hráč nevie prečo | Codex | v kóde 057f8ac, čaká na nasadenie |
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
