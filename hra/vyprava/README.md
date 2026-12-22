# Člnota · Šaľa a Váh

Spoločná verzia beží z Macu mini v prehliadači. Rovnaký odkaz majú obidve strany v projektovom mailovom vlákne. Vpravo dole sa zobrazuje identifikátor zostavy odvodený z kódu a dát. Keď vyjde nová verzia, prehliadač ju pri najbližšej pauze načíta. Dve sedadlá zdieľajú polohu, čas aj fyziku jedného člna. Výpočet beží na serveri v krokoch po 1/60 s. Zadák a predák majú vlastné pádla, rozloženie hmotnosti a pohľady. Do odkazu možno na koniec doplniť `#zadak`, `#predak` alebo `#pozorovatel`. Samostatná offline kópia a vývojový náhľad majú vlastný čln.

## Spustenie

- Dvojklik na `index.html` v tomto priečinku otvorí poslednú priloženú zostavu bez internetu. Táto kópia sa sama neaktualizuje.
- K vývoju treba Node.js 22 alebo novší. V tomto priečinku spusti `npm ci` a `npm run dev`. Adresa `http://127.0.0.1:8807/?vyvoj=1` ukáže rozrobenú verziu s prehľadom zmien. Zmeny vidno po uložení súborov.
- `npm run check` spustí testy výpočtov, vytvorí `dist/Clnota.html` a v Chrome alebo Edge otestuje aj rozhranie. Umiestnenie prehliadača sa dá zvoliť cez `BROWSER_PATH`.
- `npm run publish:local` skontroluje hotový súbor a sprístupní ho pre `npm run serve`. Server počúva iba na 127.0.0.1:8817. Vonku beží za HTTPS proxy. Verejná adresa ani prístupové údaje do repozitára nepatria.

Pri spoločnom vývoji priprav samostatnú vetvu. Aktualizácia zdrojového kódu na GitHube sama osebe nemení bežiaci server. Najprv sa nová zostava spustí a overí. Pri chybe sa dá znova nasadiť predchádzajúci overený súbor.

## Ovládanie

| Klávesy | Úkon |
| --- | --- |
| W, S a A, D | Záber alebo poloha plynu, smer |
| 1, 2, 3 | Pádla, plachta, motor |
| Q, E | Presun hmotnosti posádky |
| C a ťah myšou | Zmena pohľadu a rozhliadanie |
| T, M, H | Nastavenia, mapa a ovládanie |
| 4, B, K | Strecha, vyliať vodu, požiadať o otvorenie komory |
| P, R | Pauza a nová skúška |

Pri `T → Obnoviť nastavenia` sa vrátia pôvodné parametre obom. Čln sa nepremiestni, čas a voda v člne zostanú. `R` naopak vráti čln na začiatok a zachová parametre. Dve osoby sú na spoločnej plavbe aj pri jednom pripojení. Voľný člen nepádluje.

Na oddelený test dvoch kariet slúži `npm run test:coop`. Vyžaduje prázdny skúšobný server na porte 8827, s vlastným priečinkom `CLNOTA_PUBLIC`. Nespúšťajte ho proti prebiehajúcej plavbe.

## Rozsah a dáta

Hra vychádza z modelu člna a fyziky spoločného projektu. Štart je na Váhu nad cestným mostom v Šali. Vzdialenosti sú v metroch. Podklady celej trasy vedieme od Kráľovej cez Komárno po Sulinu. Rieku za mestom tvorí priebežne načítavaný model krajiny. Miestne údaje a odhady majú odlišnú mieru podrobnosti.

**Iba simulácia.** Tvary budov, terén, výstroj a rozmery nemajú všade rovnakú presnosť. Hĺbka, vietor, vlny, prúd a správanie konštrukcie sú odhady. Výsledok neslúži na navigáciu ani ako schválenie plavby.

[Podklady mesta](docs/sala.md) · [Budovy, cesty a mapa](docs/cesty.md) · [Váh](docs/vah.md) · [Dunaj](docs/dunaj.md) · [Čln](docs/model.md) · [Dynamika vĺn](docs/vlny.md)

© OpenStreetMap contributors · Ortofotomozaika SR © GKÚ Bratislava, NLC · Budovy © GKÚ Bratislava
