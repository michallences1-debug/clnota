# Optimalizácia člna

Vytvoril `node nastroje/optimalizuj.js`. Prešlo 144 kombinácií, vyhovelo 10.

**Je to výpočet, nie skúška.** Tlak vody na dno a pevnosť dreva sú odhad. Preto sa pevnosť posudzuje prísne: tlak je horná hranica, asi 1,5 až 2-krát nad nezávislým odhadom, a drevo sa berie o 20 % slabšie. Laty sa rátajú ako voľne podopreté pri laviciach a dno ako päťvrstvová preglejka ohýbaná naprieč vláknam. Nad 100 % znamená, že diel pri takej prísnosti nevyhovie.

**Požiadavky:** trup do 122 kg, najviac 5 % straty rýchlosti, dno a výstuhy pod 100 % pri metrovej vlne, v búrke najviac 40 l vody. Búrka je vietor 43 km/h s nárazmi a vlny 80 cm. Každá verzia prejde 15 plavieb: päť smerov a tri rôzne poradia vĺn, počíta sa najhoršia. Limit vetra je priemer, náraz je o 45 % silnejší.

## Najlepšie zostavy

| Verzia | Trup | Rýchlosť na pádlach km/h | Limit vetra s celou plachtou km/h | Dvaja na jednej strane | Bok nad vlnou v búrke | Voda v búrke | Laty dna, vlna 0,5 m | Laty dna, vlna 1 m | Dosky dna, vlna 1 m |
|---|---|---|---|---|---|---|---|---|---|
| Podľa plánu | 110 kg | 6,2 | 28 | 14° | -5 cm | 7 l | 201 % | 266 % | 92 % |
| 1. trup širší o 10 cm, kanistre ďalej o 10 cm, laty dna 45 × 40 mm | 118 kg | 6,2 | 32 | 10° | -4 cm | 4 l | 70 % | 93 % | 93 % |
| 2. trup širší o 10 cm, laty dna 45 × 40 mm | 118 kg | 6,2 | 31 | 11° | -4 cm | 4 l | 70 % | 93 % | 93 % |
| 3. trup širší o 10 cm, boky vyššie o 5 cm, kanistre ďalej o 10 cm, laty dna 45 × 40 mm | 120 kg | 6,2 | 31 | 10° | -4 cm | 1 l | 70 % | 93 % | 93 % |
| 4. kanistre ďalej o 10 cm, laty dna 45 × 40 mm | 115 kg | 6,2 | 29 | 12° | -5 cm | 8 l | 70 % | 93 % | 93 % |
| 5. trup širší o 10 cm, boky vyššie o 5 cm, laty dna 45 × 40 mm | 120 kg | 6,2 | 31 | 11° | -4 cm | 1 l | 70 % | 93 % | 93 % |

## Čo spraví každá zmena sama

| Verzia | Trup | Rýchlosť na pádlach km/h | Limit vetra s celou plachtou km/h | Dvaja na jednej strane | Bok nad vlnou v búrke | Voda v búrke | Laty dna, vlna 0,5 m | Laty dna, vlna 1 m | Dosky dna, vlna 1 m |
|---|---|---|---|---|---|---|---|---|---|
| Podľa plánu | 110 kg | 6,2 | 28 | 14° | -5 cm | 7 l | 201 % | 266 % | 92 % |
| Laty otočené na výšku, 20 × 45 | 110 kg | 6,2 | 28 | 14° | -5 cm | 7 l | 117 % | 155 % | 92 % |
| Laty 45 × 30 | 112 kg | 6,2 | 28 | 14° | -5 cm | 8 l | 111 % | 147 % | 93 % |
| Laty 45 × 40 | 115 kg | 6,2 | 28 | 14° | -5 cm | 8 l | 70 % | 93 % | 93 % |
| Trojvrstvová preglejka na dne | 110 kg | 6,2 | 28 | 14° | -5 cm | 7 l | 201 % | 266 % | 289 % |
| Dno 12 mm | 118 kg | 6,2 | 28 | 14° | -5 cm | 8 l | 164 % | 217 % | 52 % |
| Trup širší o 10 cm | 114 kg | 6,2 | 31 | 11° | -3 cm | 4 l | 201 % | 267 % | 93 % |
| Trup širší o 20 cm | 118 kg | 6,2 | 33 | 9° | -2 cm | 2 l | 201 % | 267 % | 93 % |
| Boky vyššie o 5 cm | 112 kg | 6,2 | 28 | 14° | -5 cm | 2 l | 201 % | 267 % | 93 % |
| Boky vyššie o 10 cm | 114 kg | 6,2 | 27 | 14° | -5 cm | 2 l | 201 % | 267 % | 93 % |
| Kanistre ďalej o 10 cm | 110 kg | 6,2 | 29 | 12° | -5 cm | 7 l | 201 % | 266 % | 92 % |
| Bez kanistrov | 110 kg | 6,2 | 20 | 90° | -5 cm | 7 l | 201 % | 266 % | 92 % |
| Ťažký náklad nízko pri dne | 110 kg | 6,2 | 29 | 13° | -5 cm | 7 l | 201 % | 266 % | 92 % |
| Náklad o 40 kg menší | 110 kg | 6,4 | 27 | 14° | -3 cm | 2 l | 198 % | 263 % | 91 % |

## Čo výpočet nevie

- lepené spoje a chyby pri stavbe
- lámajúce sa vlny a náraz do kmeňa alebo skaly
- únavu materiálu a navlhnuté drevo
- presný odpor trupu a ťah posádky: odpor je z trenia podľa ITTC-57 a odhadu vĺn, čln nikto neťahal na váhe
