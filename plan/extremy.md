# Najhoršie podmienky na každom úseku

Vytvoril `node nastroje/extremy/sprava.mjs`. **Je to výpočet, nie skúška na vode.** Hra počíta s odhadmi a nepozná lámajúce sa vlny.

## Výsledok

- Čln podľa plánu verzie 2 bez búrkovej výbavy sa na rieke potopil v 97 zo 416 búrok, z toho 83-krát pri vlnách zozadu. Vtedy šla voda hlavne cez výrez pre motor.
- S vaňou okolo motora, búrkovou plachtou, nízkym sedením a nákladom na dne sa na rieke potopil v 0 zo 416.
- Keď plachta prepúšťa polovicu vody, výrez tesní len na 70 %, traja majú po 100 kg, náklad je o 20 kg ťažší a vylieva sa polovičným tempom, potopí sa v 35 zo 416, z toho 30-krát zadkom.
- Rovnako zlé podmienky, ale výrez tesní na 95 % vďaka pevnej vani: 7 zo 416.
- Búrku na mori pri Suline čln neznesie. Hra tam navyše preceňuje šance, lebo vlny sa v nej nelámu.

## Aké podmienky sme použili

| Úsek | Náraz vetra | Stály vietor | Výška vĺn | Perióda | Kde |
|---|---|---|---|---|---|
| Šaľa – Selice | 108 km/h | 72 km/h | 0,35 m | 1,8 s | km 9 trasy v hre, vietor od 165° |
| Selice – Komárno | 108 km/h | 72 km/h | 0,49 m | 2,2 s | km 64 trasy v hre, vietor od 120° |
| Komárno – Vacov | 119 km/h | 79 km/h | 0,75 m | 2,9 s | km 86 trasy v hre, vietor od 240° |
| Budapešť | 137 km/h | 91 km/h | 0,87 m | 3,0 s | km 153 trasy v hre, vietor od 195° |
| Budapešť – Moháč | 119 km/h | 79 km/h | 0,74 m | 2,8 s | km 236 trasy v hre, vietor od 345° |
| Moháč – Belehrad | 119 km/h | 79 km/h | 0,74 m | 2,9 s | km 628 trasy v hre, vietor od 330° |
| Belehrad – Golubac | 130 km/h | 87 km/h | 1,07 m | 3,5 s | km 755 trasy v hre, vietor od 255° |
| Tiesňava Železné vráta | 130 km/h | 87 km/h | 0,99 m | 3,4 s | km 857 trasy v hre, vietor od 210° |
| Medzi priehradami | 108 km/h | 72 km/h | 0,74 m | 2,9 s | km 951 trasy v hre, vietor od 135° |
| Dolný Dunaj po Silistru | 119 km/h | 79 km/h | 0,96 m | 3,4 s | km 996 trasy v hre, vietor od 120° |
| Silistra – Tulcea | 137 km/h | 91 km/h | 1,19 m | 3,7 s | km 1733 trasy v hre, vietor od 285° |
| Sulinský kanál | 137 km/h | 91 km/h | 0,57 m | 2,3 s | km 1757 trasy v hre, vietor od 45° |
| Železné vráta, vlny 2 m | 130 km/h | 87 km/h | 2 m | 4,6 s | podľa výpovede vodákov |
| More pri Suline | 137 km/h | 91 km/h | 3 a 5,5 m | 5,5 a 6,8 s | ústie |

- Vietor: najsilnejšie nárazy, ktoré sme našli v okolí. [Budapešť 137 km/h](https://xpatloop.com/channels/2025/07/weather-record-strongest-wind-speeds-ever-in-hungary-on-monday.html), [Železné vráta nad 30 m/s](https://meetingorganizer.copernicus.org/EGU24/EGU24-21913.html), [Sulina 35 až 38 m/s](https://nhess.copernicus.org/preprints/3/3449/2015/nhessd-3-3449-2015.pdf). Na Slovensku 94 až 108 km/h podľa správ s údajmi SHMÚ. Niektoré hodnoty sú z výpisu vyhľadávača, nie z pôvodnej tabuľky. Pre Srbsko a dolný Dunaj sme použili podobné hodnoty ako odhad.
- Stály vietor je náraz delený 1,5, to je odhad.
- Vlny: z vetra a rozbehu po skutočnej hladine na trase, každých 500 až 1 500 m a z 24 smerov.
- [Dvojmetrové vlny](https://wwf.panda.org/wwf_news/?22657%2FThe-rough-side-of-the-beautiful-blue-Danube=) spomína článok o plavbe vodákov. More: [5 až 6 m](https://www.mdpi.com/2673-4834/6/4/158).

## Čln podľa plánu, vylieva sa vedrom

| Úsek | Provou, vlečná kotva | Provou, pádlujú | Bokom | Zadkom |
|---|---|---|---|---|
| Šaľa – Selice | prežil, 13 l | prežil, 10 l | prežil, 0 l | prežil, 117 l |
| Selice – Komárno | prežil, 63 l | prežil, 26 l | prežil, 0 l | potopený 6 z 8, najskôr po 3,7 min |
| Komárno – Vacov | prežil, 187 l | prežil, 91 l | prežil, 159 l | potopený 7 z 8, najskôr po 1,3 min |
| Budapešť | potopený 4 z 8, najskôr po 6,5 min | prežil, 50 l | prežil, 24 l | potopený 8 z 8, najskôr po 1,4 min |
| Budapešť – Moháč | potopený 1 z 8, najskôr po 8,9 min | prežil, 91 l | prežil, 36 l | potopený 6 z 8, najskôr po 1,0 min |
| Moháč – Belehrad | potopený 1 z 8, najskôr po 9,3 min | prežil, 86 l | prežil, 8 l | potopený 6 z 8, najskôr po 1,0 min |
| Belehrad – Golubac | prežil, 85 l | prežil, 166 l | prežil, 16 l | potopený 7 z 8, najskôr po 4,5 min |
| Tiesňava Železné vráta | prežil, 182 l | prežil, 76 l | prežil, 27 l | potopený 8 z 8, najskôr po 3,1 min |
| Medzi priehradami | prežil, 58 l | prežil, 33 l | prežil, 0 l | potopený 7 z 8, najskôr po 1,6 min |
| Dolný Dunaj po Silistru | prežil, 49 l | prežil, 129 l | prežil, 22 l | potopený 5 z 8, najskôr po 4,6 min |
| Silistra – Tulcea | prežil, 49 l | prežil, 161 l | prežil, 18 l | potopený 7 z 8, najskôr po 2,6 min |
| Sulinský kanál | potopený 1 z 8, najskôr po 8,5 min | potopený 2 z 8, najskôr po 6,5 min | prežil, 57 l | potopený 8 z 8, najskôr po 2,4 min |
| Železné vráta, vlny 2 m | potopený 5 z 8, najskôr po 6,4 min | prežil, 53 l | prežil, 45 l | potopený 8 z 8, najskôr po 1,5 min |
| More pri Suline, 3 m | potopený 8 z 8, najskôr po 1,7 min | potopený 1 z 8, najskôr po 1,1 min | potopený 5 z 8, najskôr po 4,3 min | potopený 8 z 8, najskôr po 1,3 min |
| More pri Suline, 5,5 m | potopený 8 z 8, najskôr po 0,8 min | potopený 8 z 8, najskôr po 0,7 min | potopený 8 z 8, najskôr po 0,8 min | potopený 8 z 8, najskôr po 1,2 min |

## Čln s búrkovou výbavou

| Úsek | Provou, vlečná kotva | Provou, pádlujú | Bokom | Zadkom |
|---|---|---|---|---|
| Šaľa – Selice | prežil, 3 l | prežil, 3 l | prežil, 0 l | prežil, 11 l |
| Selice – Komárno | prežil, 11 l | prežil, 13 l | prežil, 0 l | prežil, 23 l |
| Komárno – Vacov | prežil, 16 l | prežil, 12 l | prežil, 14 l | prežil, 43 l |
| Budapešť | prežil, 29 l | prežil, 10 l | prežil, 5 l | prežil, 31 l |
| Budapešť – Moháč | prežil, 23 l | prežil, 11 l | prežil, 3 l | prežil, 60 l |
| Moháč – Belehrad | prežil, 21 l | prežil, 19 l | prežil, 5 l | prežil, 53 l |
| Belehrad – Golubac | prežil, 14 l | prežil, 9 l | prežil, 4 l | prežil, 40 l |
| Tiesňava Železné vráta | prežil, 16 l | prežil, 18 l | prežil, 8 l | prežil, 31 l |
| Medzi priehradami | prežil, 11 l | prežil, 8 l | prežil, 0 l | prežil, 32 l |
| Dolný Dunaj po Silistru | prežil, 10 l | prežil, 20 l | prežil, 3 l | prežil, 31 l |
| Silistra – Tulcea | prežil, 11 l | prežil, 21 l | prežil, 2 l | prežil, 25 l |
| Sulinský kanál | prežil, 19 l | prežil, 25 l | prežil, 6 l | prežil, 55 l |
| Železné vráta, vlny 2 m | prežil, 23 l | prežil, 12 l | prežil, 9 l | prežil, 46 l |
| More pri Suline, 3 m | potopený 2 z 8, najskôr po 3,6 min | prežil, 55 l | potopený 1 z 8, najskôr po 5,2 min | prežil, 91 l |
| More pri Suline, 5,5 m | potopený 6 z 8, najskôr po 0,8 min | potopený 2 z 8, najskôr po 5,3 min | potopený 2 z 8, najskôr po 1,1 min | potopený 3 z 8, najskôr po 1,2 min |

Číslo v litroch je najviac vody v člne naraz. Každé políčko je osem 10-minútových búrok s iným poradím vĺn. Vlny prvú minútu rastú.

## Čo sme predpokladali

- plachta zastaví 80 % vody cez boky, vaňa 90 % vody cez výrez, vylieva sa 30 l za minútu
- výbava váži 8 kg navyše
- vlečná kotva drží provu do vĺn a cúvanie pod 1,8 km/h, kotvu hra nepozná, správanie je zadané
- pri 2 m vlnách je výsledok neistý, skutočné vlny sa v tiesňave lámu

## Čo výpočet neukáže

- lámajúcu sa vlnu, ktorá čln prevráti bokom. Preto nikdy nestáť bokom, aj keď tabuľka hovorí „prežil“. Vietor ho tam naklonil o 25 až 35°, hranica výpočtu je 40°.
- náraz do kmeňa, piliera alebo lode, vlny od lodí a studenú vodu
- protiprúd pri povodni: v najsilnejšom prúde sa vlny lámu skôr, čln ich tu dostal ako hladké
- či posádka vydrží vylievať a pádlovať
