# Zoznam chýb

Zapisuje Claude od Michala. Každú novú verziu preskúša `nastroje/strazca.mjs`. Stav k 22. 12. 2026, 17:45, kód 097fe15.

**Cieľ:** čo najbližšie k realite. Čo nie je zmerané na skutočnom člne, ostáva odhad.

| Č. | Chyba | Kto | Stav |
|---|---|---|---|
| 1 | Čln v dvojici sa seká: rezerva vyhladzovania 94 ms, správy meškajú aj 200 ms | Codex | otvorené |
| 2 | Bez servera sa nedá hrať, hra ostane na „Obnovujem spojenie…“ | Codex | otvorené |
| 3 | Vietor, plachta ani pádlo na jednom boku čln nestáčajú | výpočet hotový: `FYZ.stacanie`, zapojí Codex | otvorené |
| 4 | Súčiniteľ nárazu vody na dno je 1, pre ploché dno čakáme 5 až 15 | Codex | na pozretie |
| 5 | Kormidlo je silnejšie, než dovolí pádlo vo vidlici | `FYZ.silaKormidla`, zapojí Codex | otvorené |
| 6 | Laty dna rátané ako votknuté, dno plným prierezom | Codex aj Claude | opravené |
| 7 | Motor, plachta a pádla nešli naraz | Codex | opravené |
| 8 | Pri načítaní bola scéna čierna | Codex | opravené |

## Čo treba zmerať na skutočnom člne

Kým to nikto nezmeria, hra nemôže byť 1 : 1: odpor trupu, ťah posádky, tlak vody na dno, tuhosť dna, hĺbka Váhu, ťažisko s výbavou.
