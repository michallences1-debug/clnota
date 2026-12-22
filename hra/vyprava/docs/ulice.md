# Ulice a život v Šali

V miestnej projekcii EPSG:32633 počítame vo svetových metroch. X smeruje na východ, Z na juh a Y nahor. Začiatok je E 714 000 m, N 5 337 000 m. Dátové súbory používajú zaokrúhlenie na decimeter, pokiaľ pri položke nie je uvedená iná jednotka.

## Budovy

`src/sala-houses.js` spracúva 5 252 pôdorysov z vrstvy INSPIRE vrátane okrajov mesta a 977 doplnkových pôdorysov z OpenStreetMap. Samostatné modely pamiatok, stanice, tribún a priemyselných nádrží nahradia zodpovedajúce všeobecné budovy. Pôdorysy zachovávajú aj otvory vnútorných nádvorí.

Z 6 229 pôdorysov má 5 103 odhad farby strechy z ortofotomozaiky. Na 158 miestach je v údajoch zadaný počet podlaží a na 23 tvar strechy. Chýbajúce vlastnosti odhadujeme podľa účelu, pomeru strán, plochy a výšky budovy. Výklady 101 prevádzok nesú všeobecné slovenské označenia podľa druhu služby. Presný vzhľad fasád, otvorov, balkónov a rozloženie dverí sú modelované.

Vo väčšej vzdialenosti sa kreslia iba základné plochy so vzorom okien. Vo vzdialenosti ulice pribúdajú rímsy, parapety, ostenia, dvere s kľučkami, zvončeky, zábradlia, vysunuté balkóny a zariadenia striech. Najbližšie detaily vznikajú po štvorcoch so stranou 54 m a pri vzdialení sa uvoľňujú. Osvetlenie okien a predajní reaguje na deň a noc.

## Pohyb

`src/sala-roads.js` kreslí vozovky, križovatky, vodorovné značenie, dlažbu, obrubníky a mobiliár. Súčasné dáta obsahujú 40 zastávkových bodov, 68 polôh lavičiek, 150 línií oplotenia a zvodidiel, 123 parkovacích plôch a dve svetelne riadené križovatky. Presná šírka chodníkov, parkovacie státia, vzhľad prístreškov, doplnkové lampy a dĺžky signálnych fáz sú odhady.

`src/sala-traffic.js` vedie 245 áut po 24 smerových trasách. Rozmiestnenie 717 zaparkovaných vozidiel sa pri každom vstupe znovu vypočíta s rovnakým semenom. Dopravné prúdy dodržiavajú jednosmerky a reagujú na stav semaforov, koľajových závor, blízkosť hráča a predpokladanú dráhu ostatných vozidiel v križovatke. Voľný priestor sa kontroluje natočenými obdĺžnikmi aj podľa výšky. Vozidlo na moste preto neblokuje pohyb pod ním. Pri okraji trasy sa auto presunie na jej začiatok.

`src/sala-people.js` animuje 321 postáv na 277 peších a 12 cyklistických úsekoch a na deviatich rybárskych stanovištiach. Trasy vznikajú orezaním chodníkov a cyklotrás podľa budov, vozoviek, stromov, zábradlí, samostatných sôch a rieky. Poloha chodidiel a pedálov sa viaže na prejdenú vzdialenosť. Viditeľných je najviac 56 najbližších postáv. V noci počet okoloidúcich klesá.

Doprava a postavy sú miestnou simuláciou. Nezodpovedajú živým údajom o doprave, aktuálnemu obsadeniu parkovísk ani konkrétnym osobám.

## Dáta

Oba súbory vznikajú cez `tools/geo/streets.py` po spracovaní základných [údajov mesta](sala.md) a prepojení terénu s vodou v `tools/geo/dunaj_join.py`. Skript očakáva zdrojový priečinok s `local.jsonl` a pracovnými ortofotosnímkami. Potrebuje Python, NumPy, Pillow, PyProj a Shapely. Na spustenie hry stačia pribalené výstupy.

- `assets/sala/roofs.json` obsahuje farby RGB ako celé čísla v poradí `buildings.json.build` a potom `map.json.build`. Nula znamená chýbajúcu vzorku.
- `assets/sala/streets.json` používa rovnaké indexy pri `levels` a `shops`. Indexy v `routes` a `links` patria pôvodným čiaram v `map.json.roads`. Jeden úsek trasy je trojica indexu cesty, prvého a posledného vrcholu v smere jazdy.
- `paths` obsahuje typ 0 pre chodcu, 1 pre cyklistu a 2 pre rybára, výšku povrchu v milimetroch a za sebou uložené súradnice X, Z v decimetroch. Pri rybárovi úsek určuje pozíciu a smer k vode. Uhly státí v `stalls` sú v miliradiánoch.

Spracované vektory pochádzajú od [prispievateľov OpenStreetMap](https://www.openstreetmap.org/copyright) pod [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Pôdorysy, výšky a kontrola prekážok využívajú [INSPIRE Budovy](https://www.skgeodesy.sk/geoportal/inspire/udaje-stiahnutie/) © GKÚ Bratislava. Odhady farby a porastu využívajú Ortofotomozaiku SR © GKÚ Bratislava, NLC. Tieto štátne dáta sú pod [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Autori povrchových materiálov sú uvedení v [prehľade textúr](cesty.md#materiály).

Automatické kontroly spustí `node --test tests/streets.test.mjs tests/town.test.mjs`.
