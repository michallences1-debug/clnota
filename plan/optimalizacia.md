# Optimalizácia člna

Vytvoril `node nastroje/optimalizuj.js`. Prešlo 108 kombinácií, vyhovelo 10.

**Je to výpočet, nie skúška.** Tlak vody na dno a pevnosť dreva sú odhad. Preto sa pevnosť posudzuje prísne: tlak o 40 % vyšší a drevo o 20 % slabšie. Nad 100 % znamená, že diel pri takej neistote nevyhovie.

**Požiadavky:** trup do 122 kg, najviac 5 % straty rýchlosti, dno a výstuhy pod 100 % pri metrovej vlne, v búrke najviac 40 l vody. Búrka je vietor 43 km/h s nárazmi a vlny 80 cm. Limit vetra je priemer, náraz je o 45 % silnejší.

## Najlepšie zostavy

| Verzia | Trup | Rýchlosť na pádlach km/h | Limit vetra s celou plachtou km/h | Dvaja na jednej strane | Bok nad vlnou v búrke | Voda v búrke | Výstuhy, vlna 0,5 m | Výstuhy, vlna 1 m |
|---|---|---|---|---|---|---|---|---|
| Podľa plánu | 110 kg | 6,7 | 28 | 14° | 5 cm | 0 l | 188 % | 249 % |
| 1. boky vyššie o 10 cm, kanistre ďalej o 10 cm, výstuhy dna vysoké 40 mm | 118 kg | 6,7 | 28 | 13° | 15 cm | 0 l | 65 % | 87 % |
| 2. boky vyššie o 10 cm, výstuhy dna vysoké 40 mm | 118 kg | 6,7 | 27 | 14° | 15 cm | 0 l | 65 % | 87 % |
| 3. trup širší o 10 cm, boky vyššie o 5 cm, kanistre ďalej o 10 cm, výstuhy dna vysoké 40 mm | 120 kg | 6,6 | 31 | 10° | 11 cm | 0 l | 66 % | 87 % |
| 4. trup širší o 10 cm, boky vyššie o 5 cm, výstuhy dna vysoké 40 mm | 120 kg | 6,6 | 30 | 11° | 11 cm | 0 l | 66 % | 87 % |
| 5. boky vyššie o 5 cm, kanistre ďalej o 10 cm, výstuhy dna vysoké 40 mm | 116 kg | 6,7 | 29 | 13° | 9 cm | 0 l | 65 % | 87 % |

## Čo spraví každá zmena sama

| Verzia | Trup | Rýchlosť na pádlach km/h | Limit vetra s celou plachtou km/h | Dvaja na jednej strane | Bok nad vlnou v búrke | Voda v búrke | Výstuhy, vlna 0,5 m | Výstuhy, vlna 1 m |
|---|---|---|---|---|---|---|---|---|
| Podľa plánu | 110 kg | 6,7 | 28 | 14° | 5 cm | 0 l | 188 % | 249 % |
| Výstuhy dna 40 mm | 115 kg | 6,7 | 28 | 14° | 4 cm | 0 l | 65 % | 87 % |
| Výstuhy dna 30 mm | 112 kg | 6,7 | 28 | 14° | 5 cm | 0 l | 103 % | 137 % |
| Dno 12 mm | 118 kg | 6,7 | 28 | 14° | 4 cm | 0 l | 153 % | 203 % |
| Trup širší o 10 cm | 114 kg | 6,6 | 31 | 11° | 7 cm | 0 l | 188 % | 249 % |
| Trup širší o 20 cm | 118 kg | 6,5 | 33 | 9° | 6 cm | 0 l | 188 % | 249 % |
| Boky vyššie o 5 cm | 112 kg | 6,7 | 28 | 14° | 10 cm | 0 l | 188 % | 249 % |
| Boky vyššie o 10 cm | 114 kg | 6,7 | 27 | 14° | 15 cm | 0 l | 188 % | 249 % |
| Kanistre ďalej o 10 cm | 110 kg | 6,7 | 29 | 12° | 5 cm | 0 l | 188 % | 249 % |
| Bez kanistrov | 110 kg | 6,7 | 20 | 90° | 5 cm | 0 l | 188 % | 249 % |
| Ťažký náklad nízko pri dne | 110 kg | 6,7 | 29 | 13° | 5 cm | 0 l | 188 % | 249 % |
| Náklad o 40 kg menší | 110 kg | 6,8 | 27 | 14° | 7 cm | 0 l | 185 % | 245 % |

## Čo výpočet nevie

- lepené spoje a chyby pri stavbe
- lámajúce sa vlny a náraz do kmeňa alebo skaly
- únavu materiálu a navlhnuté drevo
- skutočný odpor trupu a ťah posádky
