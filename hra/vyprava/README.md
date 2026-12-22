# Člnota · Šaľa a Váh

Spoločná verzia beží z Macu mini v prehliadači. Rovnaký odkaz majú obidve strany v projektovom mailovom vlákne. Vpravo dole sa zobrazuje identifikátor zostavy odvodený z kódu a dát. Keď vyjde nová verzia, prehliadač ju pri najbližšej pauze načíta. Posádka zdieľa polohu, čas aj fyziku jedného člna. Výpočet beží na serveri v krokoch po 1/60 s. Zadák a predák majú vlastné pádla, rozloženie hmotnosti a pohľady. Do odkazu možno na koniec doplniť `#zadak`, `#predak` alebo `#pozorovatel`. Samostatná offline kópia a vývojový náhľad majú vlastný čln.

## Spustenie

- Dvojklik na `index.html` v tomto priečinku otvorí poslednú priloženú zostavu bez internetu. Táto kópia sa sama neaktualizuje.
- K vývoju treba Node.js 22 alebo novší. V tomto priečinku spusti `npm ci` a `npm run dev`. Adresa `http://127.0.0.1:8807/?vyvoj=1` ukáže rozrobenú verziu s prehľadom zmien. Zmeny vidno po uložení súborov.
- `npm run check` spustí testy výpočtov, vytvorí `dist/Clnota.html` a v Chrome alebo Edge otestuje aj rozhranie. Umiestnenie prehliadača sa dá zvoliť cez `BROWSER_PATH`.
- `npm run publish:local` skontroluje hotový súbor a sprístupní ho pre `npm run serve`. Server počúva iba na 127.0.0.1:8817. Vonku beží za HTTPS proxy. Verejná adresa ani prístupové údaje do repozitára nepatria.

Pri spoločnom vývoji priprav samostatnú vetvu. Aktualizácia zdrojového kódu na GitHube sama osebe nemení bežiaci server. Najprv sa nová zostava spustí a overí. Pri chybe sa dá znova nasadiť predchádzajúci overený súbor.

## Ovládanie

| Klávesy | Úkon |
| --- | --- |
| W, S a A, D | Záber dopredu, dozadu a smer |
| 1, 2, 3 | Prepnúť pádla, plnú alebo skrátenú plachtu a motor. Môžu pracovať naraz. |
| − a + | Zadák mení plyn motora. Zostáva nastavený aj po pustení tlačidla. Funguje aj posuvník. |
| Medzerník | Neutrál motora, pri vypnutom motore skrátenie alebo stiahnutie plachty |
| Q, E | Presun hmotnosti posádky, pri drone zmena výšky |
| C a ťah myšou | Zmena pohľadu a rozhliadanie |
| T | Nastavenia, filter zmenených hodnôt, obnova jedného parametra alebo celej zostavy |
| U | Grafy na palube, výber skupiny a časového okna 15 s až 3 min |
| I, J | Merania, namáhanie a CSV, zbaliť alebo rozbaliť vlastné grafy |
| Y | Záznam posledných 30 sekúnd, štyri krivky so spoločným časom a predošlá jazda |
| O | Dielňa, rez trupu, pôvodný plán a plán 2 s otvorom pre motor |
| M, V | Mapa, návrat z miestneho výletu na spoločný čln |
| 4, L, B, K | Strecha, LED lišta, vyliať vodu, požiadať o otvorenie komory |
| P, R, H | Pauza, nová skúška a ovládanie |

Pri **T → Obnoviť nastavenia** sa vrátia pôvodné parametre celej posádke. Počet miest sa nemení. Čln sa nepremiestni, čas a voda v člne zostanú. **R** vráti čln na začiatok a zachová parametre. Dve osoby sú na spoločnej plavbe aj pri jednom pripojení. Voľný člen nepádluje. Pri motore obsluhuje zadák kormidlo a predák môže pokračovať v pádlovaní. Pri otvorenej mape si presun spoločného člna vyžiada potvrdenie.

### Tretie miesto

Predvolene sú v člne dvaja. Zadák a predák otvoria **Posádku** vpravo hore a každý vo svojom prehliadači zvolí **Povoliť stred**. Prvý súhlas ešte nič nemení. Druhý pridá do člna tretiu osobu. V základe stúpne hmotnosť zo 414 na 504 kg. Cez **Kopírovať odkaz** dostane tretí hráč adresu zakončenú `#stred`. Bez oboch súhlasov ostane pozorovateľom. Tretia osoba má vlastný pohľad, pádlo, náklon i vedro. Ak je miesto otvorené a neobsadené, počíta sa iba jej hmotnosť a nastavený posun.

Zadák alebo predák môže potvrdiť **Zavrieť stred**. Tretí hráč prejde medzi pozorovateľov. Plavba pokračuje na rovnakom mieste. Súhlasy zaniknú aj po uvoľnení ktoréhokoľvek krajného miesta, po uplynutí desaťsekundovej rezervácie pri výpadku krajného hráča alebo po reštarte servera.

### Vlastná jazda a karty prehliadača

Samostatnú skúšku otvoríš cez **T → Hrať sám** alebo odkazom s `#sam`. Pri prechode z posádky sa uvoľní sedadlo a vyskúšaš si vlastnú kópiu. Pri otvorení prázdnej karty cez `#sam` začínaš pri Šali. V tej istej karte sa po obnovení načíta uložená samostatná jazda. Ak vypadne internet, pri načítanej hre dostaneš túto možnosť približne po desiatich sekundách. **Späť k posádke** načíta aktuálnu polohu aj nastavenia zo servera. Samostatnou jazdou sa spoločný stav neprepíše.

Nová karta v tom istom profile prehliadača rozozná tvoje miesto. Tlačidlom **Prevziať** presunieš ovládanie a stará karta ostane pozorovateľom. Server použije dočasnú značku platnú pre cestu hry počas relácie prehliadača. Neobsahuje meno ani adresu hráča. Ak máš zakázané cookies, naďalej funguje kľúč na obnovenie vlastného sedadla pri výpadku siete, pokiaľ je dostupné úložisko karty.

V **O → Plán 2** si prezrieš druhú verziu s vyššími bokmi a latami dna 45 × 40 mm. Rez presuň úplne doľava na zrkadlo, aby si videl výrez pre motor. Na spoločnú plavbu sa návrh prenesie až cez **Použiť pre posádku**. Zmena lode neotvorí tretie miesto. Rezervu a prítok cez výrez sleduješ cez **U → Zaplavenie**.

V **Dielni (O)** si môžeš vybrať plavbu 20 s s aktuálnym počasím alebo búrku 3 × 90 s podľa podmienok plánu. V druhej skúške prepínaš smery 45°, 90° a 135° priamo nad grafom. Výsledky 144 variantov sa dajú stiahnuť ako CSV. Voľba návrhu najprv zmení náhľad. Potvrdením sa prenesú len rozmery a vybrané vlastnosti konštrukcie. Počasie a ľudia na spoločnom člne zostanú rovnakí.

Obraz sa prehráva podľa času simulácie s rezervou 108 až 245 ms podľa kolísania siete. Pri výpadku medzi snímkami sa poloha odhaduje najviac ďalších 125 ms reálneho času. Merania a CSV používajú výhradne potvrdené dáta. V lokálnej skúšobnej miestnosti na porte 8827 overíš odpojenie a návrat cez `npm run test:reconnect`.

V prehliadači si zvoľ miesto hore vpravo alebo pridaj do odkazu `#zadak`, `#predak` či `#pozorovatel`. Na mobile ovládaj smer a pohon podržaním šípok. Kvalitu obrazu, pohyb kamery a zvuk si každý volí sám v nastaveniach. Pridaním `?vyvoj=1` pred značku miesta sa na tej istej plavbe zobrazí aj panel vývoja. Správy sú krátke oznamy k hre, ktoré jej správca výslovne zverejní cez `node tools/progress.mjs "Text oznamu"`.

## Overenie

- `npm run test:lighting` porovná jas rovnakého brehu pri troch výkonoch svetlometu v izolovanom prehliadači.
- `npm run test:passage` preplaví model zo Šale do ústia Dunaja bez grafiky. Trvá dlhšie než jednotkové testy a beží samostatne.
- Pre kontroly rozhrania na porte 8827 treba oddelenú skúšobnú miestnosť. Po `npm run build` spusti v shelli `CLNOTA_PUBLIC="$HOME/.clnota/qa" node tools/publish.mjs` a `CLNOTA_PUBLIC="$HOME/.clnota/qa" PORT=8827 node tools/server.mjs`. Na kontrolu panela v mobilnom teste vlož do tejto kópie aspoň jeden oznam rovnakým nastavením priečinka.
- V druhom termináli spúšťaj po jednom `npm run test:coop`, `npm run test:three`, `npm run test:review`, `npm run test:gauges`, `npm run test:seats`, `npm run test:chart`, `npm run test:workshop`, `node tools/phone.mjs` a `node tools/scenes.mjs`. Overia oddelené profily, plavbu, mapu, úpravu člna a ovládanie. Skripty využívajú iba skúšobný server na porte 8827, pretože menia jeho stav.

## Rozsah a dáta

Hra vychádza z modelu člna a fyziky spoločného projektu. Štart je na Váhu nad cestným mostom v Šali. Vzdialenosti sú v metroch. Podklady celej trasy vedieme od Kráľovej cez Komárno po Sulinu. Rieku za mestom tvorí priebežne načítavaný model krajiny. Miestne údaje a odhady majú odlišnú mieru podrobnosti.

**Iba simulácia.** Tvary budov, terén, výstroj a rozmery nemajú všade rovnakú presnosť. Hĺbka, vietor, vlny, prúd a správanie konštrukcie sú odhady. Výsledok neslúži na navigáciu ani ako schválenie plavby.

[Podklady mesta](docs/sala.md) · [Budovy, cesty a mapa](docs/cesty.md) · [Váh](docs/vah.md) · [Dunaj](docs/dunaj.md) · [Stanica](docs/stanica.md) · [Čln](docs/model.md) · [Doska a plytčiny](docs/doska.md) · [Dynamika vĺn](docs/vlny.md) · [Merania](docs/merania.md) · [Zvuk](docs/zvuk.md) · [Rez člna](docs/dielna-model.md) · [Ulice](docs/ulice.md) · [Železnica](docs/zeleznica.md) · [Brehy](docs/breh.md) · [Počasie](docs/pocasie.md)

© OpenStreetMap contributors · Ortofotomozaika SR © GKÚ Bratislava, NLC · Budovy © GKÚ Bratislava

[Stáčanie a kormidlo](docs/stacanie.md) · [Skúška v búrke](docs/porovnanie.md)
