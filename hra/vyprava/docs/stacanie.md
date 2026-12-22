# Ako sa čln stáča

Pádlo na ľavoboku potiahne ľavý bok vpred a prova sa stočí doprava. Predák na pravoboku ju pri zábere vpred stočí doľava. Pri cúvaní sa účinok oboch záberov obráti. V bočnom vetre môže čln meniť kurz aj s uvoľneným riadením. Pri pustení riadenia ostáva uhlová rýchlosť, kým ju neutlmí voda.

## Súradnice a meranie

V [src/yaw.js](../src/yaw.js) rastie pozdĺžna súradnica `x` od zrkadla k prove a priečna súradnica `y` doprava. Stred bočného odporu je v bode `(c, 0)`. Pozdĺžna sila `X` pôsobí vpred a priečna sila `Y` doprava. Moment v N·m je `N = (x − c) Y − y X`. Kladná hodnota zväčšuje kurz meraný od severu v smere hodinových ručičiek. V súradniciach pôvodného výpočtu platí `ship.a = π/2 − yaw` a `ship.w = −turn.rate`.

Všetky polia `town.turn` sa obnovia pri premiestnení lode aj pri uviazaní v plavebnej komore.

| Pole | Jednotka | Význam |
|---|---|---|
| `rate` | rad/s | Uhlová rýchlosť. Prevod na °/s je násobenie 180/π. |
| `accel` | rad/s² | Uhlové zrýchlenie |
| `centre` | m | Pozdĺžna poloha stredu bočného odporu od zrkadla |
| `inertia` | kg·m² | Odhad účinného momentu zotrvačnosti vrátane vody |
| `paddle` | N·m | Súčet momentov všetkých ponorených pádiel vrátane oblúkových záberov |
| `wind`, `sail` | N·m | Vietor na trup a posádku, samostatne plachta |
| `water`, `damping` | N·m | Šikmý pohyb trupu a dosky, samostatne tlmenie rotácie |
| `steering` | N·m | Účinok vytočeného motora a kormidlovania mimo už započítaných záberov |
| `net` | N·m | Súčet všetkých šiestich príspevkov, zodpovedá `inertia × accel` |
| `capacity` | N·m | Veľkosť odhadovaného momentu pri plnom riadení |
| `required` | násobok plného riadenia | Odhad protiriadenia pre nulovú uhlovú rýchlosť v danej chvíli. Hodnota −0,11 znamená 11 % doľava. |

Ak veľkosť `required` presiahne 1, plný moment za daných podmienok nestačí. Výstup je obmedzený na ±9 a pri nulovej autorite sa tento limit zobrazí aj pri malom nevyrovnanom momente. Pri pádlovaní sa údaj mení počas záberu. Zahrnuje okamžitý účinok pádiel, takže môže kolísať aj pri správnom držaní priemerného kurzu.

## Sily a časový krok

- [Posádka](../src/town.js) používa rovnakú [dráhu listu](../src/paddle.js) ako animácia. Rameno siaha do polovice ponorenej časti posledných 38 cm pádla. Sila zohľadňuje fázu, smer, ponor, prácu pri vyššej rýchlosti aj voľnú ruku pri obsluhe motora. Pri pokojnej vode a rovnakej práci presne zosúladenej dvojice sa dá vyrovnať drobný rozdiel medzi sedadlami posunom centra tlaku o najviac 7,5 cm na list. Pri strate kontaktu jedného listu ostane celý jednostranný moment. Tretie pádlo je na jednej strane navyše.
- Pozdĺžna poloha stredu bočného odporu je priemer vážený ponorenou bočnou plochou z rezov trupu po 10 cm, ližín a prípadnej bočnej dosky. Mení sa s ponorom. Odhad zotrvačnosti sčíta príspevky trupu, osôb v sedadlách, nákladu, motora, kanistrov a nabratej vody. Pridaná voda okolo člna má v modeli 55 % hmotnosti zostavy a rovnaké pozdĺžne rozloženie ako ponorená bočná plocha.
- [Pôvodný výpočet projektu](../../fyzika.js) určuje zdanlivý vietor, sily na plachtu a trup, bočný odpor, posuv a náklon. [Pripojenie v simulátore](../src/vah.js) oddeľuje sily na plachtu od síl na trup a posádku. Pôsobisko plachty sa pohybuje s rahnom aj náklonom. Pri presne osovom vetre nemá ľubovoľný výber strany rahna vyvolať obrat. Prvý stupeň okolo osi je preto neutrálny a účinok plachty na stáčanie narastá plynulo po siedmy stupeň.
- Odhad kormidlovania pádlom je `110 + 60 min(9, u²)` N·m, kde `u` je rýchlosť voči vode v m/s. Pri jednotlivých záberoch posádky nahrádza prvých 110 N·m skutočný moment od listov. Pri motore má vytočenie o 35° rameno 1,87 m. Pri spiatočke sa znamienko účinku ťahu obráti. V neutráli bez pohybu motor neotáča čln na mieste.
- Pre ponor `T` v m a hustotu vody `ρ` v kg/m³ platí odhad `D₁ = (120 + 4600 T |u|) ρ/1000` a `D₂ = 4900 T ρ/1000`. Správanie riadi rovnica `I dr/dt = ΣN − D₁ r − D₂ |r| r`. V každom podkroku do 1/60 s sa rieši kvadratická rovnica s tlmením v novej rýchlosti. Samotné tlmenie tak nemôže otočiť znamienko rotácie. Nová rýchlosť nahradí pôvodné riadenie aj v príspevku k náklonu pri otáčaní.

## Kontrolné výsledky

[Samostatné skúšky](../tests/yaw.test.mjs) bežia cez `node --test tests/yaw.test.mjs`. Pokojná hladina, nulový prúd a hmotnosť 504 kg platia pre nasledujúce príklady, pokiaľ pri riadku nie je uvedené inak. Čísla sú výsledky simulácie.

| Skúška | Výsledok |
|---|---|
| Stálych 27 N na ľavoboku, pevné rameno 0,78 m | 46,9° doprava za 20 s |
| Zábery zadáka s vrcholom 85 N, druhé pádlo v pokoji, dvojica s ďalšími 90 kg nákladu | 67,0° doprava za 20 s, priemerné rameno približne 1,15 m |
| Dve zosúladené pádla, 414 kg | Bez zmeny kurzu za 20 s |
| Bočný vietor 40 km/h sprava, vyvážený ťah 54 N | 32,7° proti vetru za 15 s |
| Plný motor a vytočené riadenie, priemer uhlovej rýchlosti za 10 s | Odhad polomeru 7,0 m na obe strany |
| Dve pádla s plným riadením, 414 kg | Približne 9,6 až 9,7 m podľa strany, posledné 3 s z 30 s |
| Plná plachta a bočný vietor 15 km/h sprava | Po 15 s odhad protiriadenia 11,2 % doľava |
| Rovnaká plachta po 90 s | S držaním kurzu 5,25 km/h, bez riadenia po stočení o 67° zostáva 1,75 km/h vpred |

Rozdiel medzi 46,9° a 67,0° spôsobuje predovšetkým rameno. Pri konštantných 27 N na ramene 1,15 m vyjde 67,2°. Pri plachte má zasa význam, či sa počas skúšky udržiava pôvodný uhol k vetru. Testy zahŕňajú aj 30, 60 a 240 krokov za sekundu, cúvanie, unášanie prúdom, vodu v trupe a 150 reprodukovateľných kombinácií nastavení.

## Pôvod a hranice výpočtu

Východiskom sú [výkres člna](https://github.com/michallences1-debug/clnota/blob/732e6d1/plan/cln.html), [funkcie stacanie a silaKormidla vo vetve projektu](https://github.com/michallences1-debug/clnota/blob/732e6d1/hra/fyzika.js#L107-L127) a porovnávacie úlohy [Strážcu](https://github.com/michallences1-debug/clnota/blob/732e6d1/nastroje/strazca.mjs). Odtiaľ pochádzajú najmä odhady tlmenia, rozmerov ramien, šikmého prúdenia a účinnosti riadenia. Všeobecné rozdelenie síl, zotrvačnosti, pridanej hmotnosti a tlmenia opisuje [Fossenov model dynamiky plavidla](https://www.fossen.biz/html/marineCraftModel.html).

Samostatná rovnica stáčania zanedbáva časť väzieb s priečnou rýchlosťou, premenlivé obtekanie pri odtrhnutí prúdu, lokálne prúdy v zákrutách a posuny ťažiska voči okamžitému stredu otáčania. Koeficienty aj odhadované polomery vyžadujú overenie meraním skutočného člna. Výsledky slúžia na porovnávanie scenárov v simulátore a neurčujú bezpečné podmienky plavby.
