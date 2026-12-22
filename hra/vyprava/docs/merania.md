# Fyzika a porovnanie člnov

## Rovnaká plavba pre celú posádku

Server používa jednu polohu, jednu zostavu a krok 1/60 s. Prenáša stav 15-krát za sekundu. Prehliadače interpolujú polohu a kameru medzi prijatými vzorkami. Vzorky grafov vznikajú na serveri, nezávisle od snímkovej frekvencie displeja. Režimy mimo člna a porovnanie v Dielni sú lokálne. Pri prechádzke mestom sa držané klávesy prestanú posielať ako povely pre čln.

Základná posádka má dve krajné miesta. Stred povoľujú obaja cez **Posádku**. Zmena zachováva čas aj priebeh vĺn. Mení sa výtlak, ťažisko a rozmiestnenie pádiel. Pri troch ľuďoch pádlujú krajní zľava, stredný sprava. Každý hráč ovláda vlastný záber aj náklon a môže samostatne vylievať vodu. Tretí záber sa v grafoch pri dvoch osobách nezobrazuje ako falošná nula.

**U** rozbalí grafy priamo na palube. V 84 meraniach sú aj údaje o [plytčine a bočnej doske](doska.md), svietivosti LED lišty a odhade výdrže batérie. V prehľade vidíš naraz rýchlosť voči brehu, rýchlosť otáčania, náklon, bok nad vlnou, množstvo vody, odhad hĺbky, ťah motora a pádiel a zaťaženie. Zoznamom prepneš na celú skupinu veličín a zvolíš okno 15, 30, 60 alebo 180 sekúnd. Na nižšom displeji sa dá v grafoch posúvať. Voľba zostane uložená na tomto zariadení. Ďalšie **U** vráti tvoje pripnuté grafy.

V nastaveniach **T** môžeš zobraziť len zmenené parametre a každý obnoviť osobitne. Tlačidlo **Obnoviť nastavenia** po potvrdení obnoví konštrukciu, posádku a počasie naraz. Zachová polohu člna, prejdenú trasu a vodu na dne. Odznova od štartu začneš cez **R**.

Na palube si cez **I** vyber veličinu, otvor meranie a pripni ho. Na jednom zariadení sú najviac štyri vlastné grafy. **J** ich zbalí. Pri opätovnom pripojení príde až 30 s nedávnych meraní. Záznam pre export má najviac 3 600 vzoriek, bežne šesť minút pri 10 Hz. CSV je v UTF-8 so slovenskou desatinnou čiarkou, položky oddeľuje bodkočiarka. Čas je v sekundách od poslednej novej skúšky alebo presunu. Zmena parametrov v pauze nahradí hodnoty v rovnakom okamihu.

## Záznam plavby

**Y** otvorí posledných najviac 30 sekúnd nazbieraných v tejto karte. Podľa dostupných vzoriek sa dá vybrať najväčší náklon, najmenšia rezerva, najvyššie zaťaženie a prvý zachytený prítok vody. Ak počas úseku voda nepritekala, posledná skratka ukáže najvyššiu rýchlosť. Čísla patria zobrazenému úseku, nie celému dňu. Všetky štyri krivky používajú spoločný čas. Priebeh si môžeš pozrieť cez **Prehrať**, ručne potiahnuť čiaru na ľubovoľnom grafe alebo vybrať konkrétnu udalosť.

Po novom štarte či presune máš v **Predošlej** aj ukončený záznam, vrátane prípadu, keď spoločný čln resetoval druhý človek. V rovnakej karte sa ukladá jediná predošlá jazda do `sessionStorage`. Pri zakázanom úložisku ostane dostupná len do opätovného načítania. Záznam neposiela povely člna a nemení spoločný čas. **Stiahnuť CSV** v zázname vyexportuje tento úsek. V **I** sa exportujú všetky dostupné aktuálne merania.

## Sily a pohony

- Nastavená sila záberu je špička v newtonoch. Fáza záberu, pohyb rúk, ponorenie a rýchlosť listu ovplyvňujú skutočný ťah. Pri doprednom zábere účinnosť pri vysokej rýchlosti klesá podľa vzťahu z projektového commitu `fccec4c`. Simulátor počíta každé pádlo samostatne.
- Ťah motora je súčin nastavenej referencie v N a polohy páky od −0,60 do +1,00. Zadák pri motore nepádluje. Pri vypnutí jeho pripojenia sa plyn vráti do neutrálu.
- Pole **Ťah spolu** obsahuje motor, pozdĺžny ťah pádiel a pozdĺžny ťah plachty. Pozdĺžna sila vetra na trup a posádku sa počíta samostatne. **Sila na plachtu** je veľkosť sily vrátane bočnej zložky. Pripočítanie položky **Vietor pozdĺžne** k súčtu pohonov by započítalo ťah plachty dvakrát.
- Plocha plnej plachty vychádza z plánu. Spoločný výpočet projektu hľadá uhol rahna podľa zdanlivého vetra. Hranice automatického skracovania 16 a 22 km/h sú voľba z plánu. Zapínajú sa v nastaveniach. Skutočná skúška na vode v projekte zatiaľ chýba.
- Pozri [model vĺn a vody v trupe](vlny.md), [oblohu a svetlá](pocasie.md) a [geometriu trupu](dielna-model.md).

## Čo znamená namáhanie

Priemerná nadložná výška vody v mieste člna je v modeli ponor plus miestna vlna mínus zvislý pohyb člna. Zápornú hodnotu ohraničíme na nulu. Tlak v Pa je súčet `ρ g h` a `C ρ v² / 2`, kde `v` je kladná rýchlosť pribúdajúcej relatívnej hladiny. Neznámy súčiniteľ nárazu `C` sa dá meniť od 0 do 20. Predvolená hodnota 8 je odhad pre hru. [DNV-RP-C205 z roku 2010, časť 8.7.2](https://home.hvl.no/ansatte/gste/ftp/Marinlab_files/Litteratur/DNV/rp-c205.pdf#page=83) rozoberá tlak pri vstupe plochého dna do vody. Hodnotu 8 sme vybrali na porovnanie citlivosti, dokument ju pre náš čln neurčuje. V simulátore používame časovú zmenu relatívnej hladiny uprostred trupu. Miestnu normálovú rýchlosť pri návrate jednotlivých plôch na vodu nemeriame. Tento odhad nevystihuje lokálne rázy dna, šmyk ani tlak pri kontakte s prekážkou.

Na samostatnú latu pôsobí zaťaženie na meter z tlaku a osového rozstupu. Doska je pás široký jeden meter medzi pozdĺžnymi latami. Pre rovnomerné zaťaženie `w` na rozpätí `L` porovnávame ohybový moment `wL²/8` pri jednoduchom podopretí a `wL²/12` pri votknutých koncoch. Ide o dva idealizované stavy. Skutočná tuhosť napojenia na lavice je neznáma. Východiskové pole laty má 1 m. Vzťahy pre momenty sú v [tabuľkách nosníkov Duke University](https://people.duke.edu/~hpgavin/egr201/CourseNotes/BeamAnalysisTables-AISC.pdf).

Voľba **Plný prierez** ráta celú hrúbku dosky. Pre 3, 5 alebo 7 rovnako hrubých krížom uložených dýh model uvažuje iba vrstvy s vláknami v smere rozpätia. Počíta ich druhý moment plochy vrátane vzdialenosti od neutrálnej osi. Pri lícnych vláknach pozdĺž člna vychádza pomer napätia k homogénnej doske pri troch vrstvách 9 a pri piatich 75/26. Orientácia, skladba a skutočné pevnosti musia pochádzať z meraní konkrétneho materiálu. Voľba mení napätie, zachováva rovnakú hmotnosť dosky.

Sťažeň je ideálna kruhová rúra. Ohyb pri päte vychádza zo sily plachty a výšky jej pôsobiska. Výstuhy sú samostatné prierezy, bez spriahnutia s preglejkou. Čísla 12, 22 a 200 MPa sú nastaviteľné modelové referencie pre dosku, latu a rúru. Maximum v percentách ukazuje najvyšší z pomerov. Výpočet nezohľadňuje kvalitu spojov, únavu, poškodenia, netesnosti ani všetky režimy porušenia. Model sa zastaví na vlastnej hranici náklonu alebo zaplavenia. Výsledky nepoužívaj na schválenie plavby, konštrukcie ani na navigáciu.

## Dielňa

Kláves **O** otvorí lokálny návrh. V oboch variantoch je rovnaká posádka, náklad, stav výstroja, vietor a vlny podľa nastavení pri otvorení. Porovnanie modeluje rozjazd z pokoja s prázdnym vnútrom bez nabratej vody, v hĺbke 60 m bez prúdu, počas 20 sekúnd. Natočenie vetra je vzhľadom na počiatočný smer člna. Test používa rovnaký krok a rovnaké rovnice pohybu, vĺn a tlakov ako spoločná plavba. Pri prevrátení sa krivka končí v príslušnom čase. Rozdiely sa počítajú pred zaokrúhľovaním.

Tlačidlo **Porovnať varianty** prejde šírky navyše 0, 10 a 20 cm, výšky bokov navyše 0, 5 a 10 cm a tri prierezy laty 45 × 20, 20 × 45 a 45 × 40 mm. S kanistrami preverí aj dve polohy, spolu 54 kombinácií. Bez nich je 27. Hodnotí aj vlastný vstupný návrh. V poradí rozhodujú dokončenie testu, čas, množstvo vody, špička pomeru napätí, náklon a hmotnosť trupu. Ide o porovnanie konkrétnych kombinácií v danej skúške. Výsledky aj vstupy sa dajú stiahnuť ako JSON.

**Použiť pre oboch** prenesie iba zmeny trupu, materiálu a kanistrov. Ak druhý hráč medzitým zmenil tie isté nastavenia, načítaj aktuálnu zostavu a porovnanie zopakuj. Zmeny posádky a počasia zostanú zachované.

### Druhý stavebný plán

Podkladom je [druhý výkres](https://github.com/michallences1-debug/clnota/blob/c8e6b6b/plan/cln-v2.html). Súradnice 41 rezov dna a hornej hrany z `G.C` a `G.S` v milimetroch sú v `assets/navrh/plan-v2.json`. Bočné steny pokračujú pôvodným sklonom. Vzadu pribudlo približne 50 mm do výšky a pri prove 20 mm. Najväčšia šírka hore je 1 391 mm. Nominálny trup s latami 45 × 40 mm má 116 kg. Pri zapnutom prepočte materiálov sa k nemu pripočítavajú iba úpravy nad druhý plán. Ak ručne vypneš prípočet, rozhoduje zadaná hmotnosť trupu.

Výrez zrkadla uprostred kormy má šírku 420 mm, prah na kóte 420 mm a ramená na 470 mm. Hĺbka je 50 mm zvisle a približne 51 mm na doske. Pod **T** je možné samostatne meniť tvar. Obe tlačidlá plánov v **O** nastavia aj laty a ostatné dielenské hodnoty.

Voľný bok pri pokoji popisuje bočnice. Okamžitá rezerva nad vlnou berie menšiu z rezerv boku a výrezu. V grafoch **Zaplavenie** je prítok výrezom súčasťou celkového prítoku. Pri druhom pláne sa počíta prepad cez skutočne zaplavenú časť prahu s ohľadom na náklon, sklon, pohyb hladiny a polohu otvoru. Používa odhad výtokového súčiniteľa 0,6 bez tienenia motorom a bez spätného odtoku. Graf výrezu je pri prvom pláne prázdny.

V **Búrke** zostáva referenčná posádka troch osôb a 124 kg výbavy bez zásahu do obsadenia spoločného člna. Pri **Pláne 2** porovnanie preverí 144 variantov na upravenej geometrii vrátane výrezu. Referenčný výpočet má odlišné vzorkovanie okraja a hladiny ako plavba v reálnom čase. V tabuľke je najmenšia rezerva cez všetky tri smery a najväčší kumulovaný prítok výrezom z jednotlivých behov. Výsledky sú modelové.

## Súvislý test trasy

`npm run test:passage` riadi čln cez povely pre smer, plyn a žiadosť o komoru bez vykresľovania. Nepoužíva živý server. V profili bez vetra, s motorom a plným plynom, s výpočtom prúdu a kolízií, test po oprave vedenia čiary pri železničnom moste a Seliciach prešiel zo Šale až po cieľ pri Suline. Čln sa počas skúšky nepremiestňuje priamo. Preplavil sa komorami Selice, Železné vráta I a II. Kráľová je proti prúdu od štartu.

Zaznamenaný priebeh mal 28 041 548 krokov, približne 1 829,5 km po osi a 467 359,13 sekundy simulovaného času bez kontaktu s prekážkou. Test sleduje priechodnosť hernej scény. Ignoruje palivo, prestávky, lodnú premávku a reálne prevádzkové pravidlá. Čas nepredstavuje odhad trvania skutočnej cesty.
