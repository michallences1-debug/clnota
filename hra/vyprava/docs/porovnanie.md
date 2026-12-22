# Porovnanie s plánom 32c52ae

`src/plan-check.js` opakuje [výpočet projektu Člnota](https://github.com/michallences1-debug/clnota/blob/32c52ae/nastroje/optimalizuj.js) podľa [fyziky z rovnakej revízie](https://github.com/michallences1-debug/clnota/blob/32c52ae/hra/fyzika.js).
Výsledky možno porovnať s [tabuľkou návrhov](https://github.com/michallences1-debug/clnota/blob/32c52ae/plan/optimalizacia.md). Výpočet slúži na porovnanie herných modelov. Nevypovedá o bezpečnosti skutočného plavidla.

## Použitie

```js
import {planCheck, planVariants, planRank} from './src/plan-check.js';

const original = planCheck(vah);
const modified = planCheck(vah, {ribHeight: 40});
const lowCargo = planCheck(vah, {}, {cargoHeight: .2});
const ranked = Array.from(planVariants(), p => planCheck(vah, p))
  .filter(r => r.passes).sort(planRank);
```

Stačí objekt `vah` s lokálnymi `F` (FYZ) a `D` (VAH). Funkcia nemení rozbehnutú hru. Celú sériu v používateľskom rozhraní rozdeľ po návrhoch alebo prepočítaj vo web workeri. `planConditions` a `planLimits` sprístupňujú parametre pokusu.

Druhý argument je návrh podľa `design()` z `src/config.js`. Posádka, motor, počasie a pevnostné referencie zo živého nastavenia sa do porovnania neprenášajú. Prírastok hmotnosti trupu sa započítava vždy. Tretí argument umožňuje zopakovať dva doplnkové pokusy s nákladom 84 kg alebo výškou jeho ťažiska 0,20 m. Neplatné položky sa nahradia referenčnými.

| Výstup | Význam |
| --- | --- |
| `design`, `dry`, `mass` | Posudzovaný návrh, suchý trup a celková hmotnosť na začiatku v kg |
| `draft`, `free`, `margin` | Ponor a voľný bok v pokoji, potom najmenšia výška boku nad vlnou v cm. Záporné číslo znamená preliatie. |
| `mean`, `baselineSpeed` | Ustálená rýchlosť na pádlach a rýchlosť pôvodného návrhu v km/h |
| `wind` | Modelová hranica priemerného vetra s celou plachtou v km/h |
| `heel`, `angle` | Statický náklon pri posune dvoch ľudí o 45 cm a najväčší náklon v búrke v stupňoch. Hodnota `heel = 90` označuje chýbajúcu rovnováhu do 40°. |
| `water`, `loss`, `runs` | Najväčšie množstvo vody v litroch, prvý dôvod ukončenia alebo prázdny reťazec a výsledky všetkých smerov |
| `pressure50`, `pressure100` | Odhad porovnávacieho tlaku v kPa s rezervou pri vlne 0,5 a 1 m |
| `rib50`, `rib100`, `bottom50`, `bottom100` | Pomery napätia k referencii pre latu a dno. Hodnota 1 znamená 100 %. |
| `passes`, `violations`, `score` | Splnenie filtrov, zoznam prekročení a body na zoradenie |

## Kalibrácia a odhady

- Východisko má 504 kg. Trup váži 110 kg, traja ľudia po 90 kg a náklad 124 kg. Ťažiská sú postupne 0,24 m, 0,56 m a 0,41 m nad dnom. Rozmery úprav menia hmotnosť podľa odhadov 550 kg/m³ preglejky, 450 kg/m³ smreka a 20 % prídavku na spoje.
- Pri rýchlosti na pádlach sa hľadá rovnováha odporu so stálym ťahom 81 N v pokojnej vode. Vietor sa vyhodnocuje zvlášť s plachtou 6,1 m², nárazom až o 45 % silnejším a 400 m rozbehom vĺn.
- Každá jazda v búrke trvá najviac 90 s na pádlach bez plachty. Vietor 12 m/s s nárazmi a päť zložiek vĺn s významnou výškou 0,8 m a periódou 3,2 s pôsobia pod uhlami 45°, 90° alebo 135°. Čln drží smer. Výpočet obnovuje vlny pri 40 Hz, pohyb pri 80 Hz. Nad 12 l vody posádka vylieva 0,9 l/s. Hmotnosť vody pre krivku stability sa zaokrúhľuje po 30 l. Jazda končí pri náklone nad 65° alebo pri viac ako 420 l v člne.
- Pre porovnanie pevnosti sa pri rýchlosti 1,8 m/s vezme väčšia z hodnôt `1,5 ρ g ponor` a `500 (2,4 m^0,33 + 20) min(0,75; 0,10 + 0,52 √H) (1 + 0,06 |u|)`. Hmotnosť `m` je v kg, výška vlny `H` v m, rýchlosť `u` v m/s. Tlak v Pa sa delí číslom 0,8 na započítanie odhadovanej neistoty pevnosti. Ide o samostatný porovnávací predpis. Zmena koeficientu okamžitého nárazu vody v živom režime naň nemá vplyv.
- Lata a prilepený pás dna tvoria spoločný prierez T s rovnakým modulom pružnosti. Moment voľne podopretej laty je `qL²/8`. Pri votknutí sa používa `qL²/12`. Dno medzi latami má vlastný deliteľ 12. Východiskové rozpätie laty je 1 m, rozstup 250 mm. Pri rovnakých dyhách s vonkajšími vláknami pozdĺž člna vychádza násobiteľ napätia dna 75/26 pre päť vrstiev a 9 pre tri. Odhady referenčných napätí sú 20 MPa pre dyhu a 22 MPa pre smrek.
- Osem kontrolných bodov na okraji aj pri širšom trupe zachováva pôvodné priečne súradnice podľa zdrojového výpočtu. Spoje, poškodenie dreva, únava, lámanie vĺn a nárazy na pevné predmety sa tu nesimulujú. Výsledky nemožno priamo porovnávať s krátkym meraním živého člna v inom počasí.

## Overenie

Spusti `node --test tests/plan-check.test.mjs`. Test porovná pôvodný návrh, 13 jednotlivých úprav, počet vyhovujúcich návrhov a prvú päťku pri zaokrúhlení zhodnom s plánom. Kontroluje aj ukončenie jazdy pri extrémnom zaťažení.

Z 144 možností prejde 10. Filter povoľuje suchý trup do 122 kg, minimálne 95 % pôvodnej rýchlosti, najviac 100 % oboch referenčných napätí pri metrovej vlne a najviac 40 l vody bez ukončenia jazdy. Body sa rovnajú `wind + max(-30, margin) - 0,5 (dry - 110)`. Najvyššie vychádza návrh s bokmi zvýšenými o 10 cm, kanistrami vysunutými o 10 cm, latami 45 × 40 mm a dnom 9 mm. Poradie vyjadruje zvolené váhy, ktoré môže iný spôsob hodnotenia zmeniť.

## Skúška v prehliadači

V Dielni otvor **Búrka · 3 × 90 s**. Vyber jeden zo smerov nad grafom a veličinu v rozbaľovacom zozname. Prerušovaná čiara je pôvodný plán, súvislá tvoj návrh. Tabuľka používa najhoršiu hodnotu každej veličiny samostatne zo všetkých troch smerov. Zmena smeru grafu teda nemení tabuľku.

**Porovnať 144 variantov** zobrazí päť najvyššie hodnotených návrhov spomedzi tých, čo splnili modelové podmienky. Súbor CSV obsahuje aj ostatné výsledky a dôvody vyradenia. Tlačidlo **Výsledky** stiahne obe aktuálne zostavy ako JSON. Pri `planCheck(vah, proposal, {trace:true})` obsahuje každý prvok `runs` aj časový rad `sample` so stĺpcami čas v sekundách, náklon v stupňoch, výška boku nad vlnou v centimetroch, objem vody v litroch a vietor v km/h. Vzorky sa ukladajú každú desatinu sekundy aj pri ukončení pokusu.
