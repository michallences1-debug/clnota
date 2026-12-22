# Zvuk pri plavbe

Hra pri prvom spustení mlčí. Kláves **N** alebo tlačidlo reproduktora zvuk zapne a ďalším stlačením vypne. Pri ďalšom spustení sa použije uložená voľba hráča. Pri odchode z karty sa hlasitosť plynule stiahne a spracovanie zvuku sa pozastaví.

Všetky zdroje vznikajú priamo v `src/audio.js` prostredníctvom Web Audio API. Hra za behu nesťahuje žiadne nahrávky. Vrstva účinkov počíta polohu každého listu pádla, zadného motora a vedra vzhľadom na pravú os kamery. Pri zmene pohľadu sa zmení rozloženie zvuku v stereu. Útlm vzdialenosti je zámerne miernejší pri pohľade zhora.

## Čo ovplyvňuje zvuk

- **Pádla.** Vykreslený list musí dosiahnuť vodu. Ponor nad 12 mm spúšťa čľupnutie, pri poklese na 3 mm odznie vytiahnutie. Rozdiel oboch prahov bráni opakovaným nárazom na rozkolísanej hladine. V priebehu ťahu sa mení šum podľa ponoru a okamžitej sily v newtonoch. Každý člen má vlastný priebeh. Počas ovládania motora má zadák pádlo odložené.
- **Motor.** Základom je syntetický jednovalcový dvojtakt. Výška tónu vychádza z polohy plynu. Hlasitosť, farbu a pokles otáčok pri zaťažení ovplyvňuje ťah motora a smer pohybu vzhľadom na vodu. Pri rovnakom plyne znie rozbeh pod záťažou inak než ustálená plavba. Ide o zvukový odhad, hra nemá meranú krivku otáčok motora.
- **Voda.** Vlnu za člnom určuje rýchlosť trupu voči vode. Čln unášaný prúdom pôsobí tichšie než čln s rovnakou rýchlosťou voči brehu pod vlastným pohonom. Zvuk úderov do dna trupu sleduje relatívny pohyb hladiny. Nad plytčinou závisí trenie od rezervy pod dnom. Breh, plytčina a pevná prekážka majú odlišný priebeh nárazu.
- **Voda v člne.** Prítok cez bok využíva okamžitý prietok v litroch za sekundu a stranu náklonu. Pri prelievaní vody po podlahe rozhoduje objem, poloha vody a rýchlosť zmeny jej sklonu. Každé vedro má vlastný cyklus v trvaní 0,86 sekundy simulácie. Nabranie, naklonenie vedra a dopad vody znejú v rozdielnych okamihoch.
- **Počasie.** Vietor sa riadi zdanlivou rýchlosťou aj smerom vzhľadom na čln. Napnutá a skrátená plachta vlajú slabšie. Dážď má súvislé stereo pozadie a jednotlivé kvapky. V aute a pod strieškou majú tlmenejšiu farbu.

Pri prehrávaní bez modelu pádiel sa ponor približuje z fázy záberu. Presná strana nárazu do brehu sa odhaduje zo smeru pohybu trupu. Na úsekoch bez meranej hĺbky je aj zvuk plytčiny závislý od odhadov simulácie.

## Kontrola bez reproduktorov

Z koreňa projektu možno spustiť obe kontroly samostatne.

```sh
node --test tests/audio.test.mjs
node tools/audio-check.mjs
```

Prvá kontrola overuje udalosti a zmeny parametrov v pamäti. Druhá potrebuje lokálny Chrome alebo Chromium a projektovú závislosť `playwright-core`. Pri neštandardnom umiestnení prehliadača sa dá cesta určiť cez `BROWSER_PATH`.

Druhá kontrola spustí 17 sekúnd modelu člna pri Šali zo skutočných vstupov do simulácie. Polohu poslucháča odvodzuje od sedadla zadáka. Na skúšku vylievania vloží do člna osem litrov vody. Počas samostatného úseku záťažovej skúšky zámerne súbežne vyvolá dážď, silný vietor, prítok, nárazy a trúbenie. Kontrola používa stlmený prehliadač bez siete a WebGL. Zvuk sa počíta výhradne do pamäte v `OfflineAudioContext` pri 48 a 44,1 kHz. Nespúšťa sa herný server a žiadny zvukový súbor sa nezapisuje.

Výpis uvádza absolútnu špičku vzorky a efektívnu úroveň ľavého a pravého kanála v dBFS. Hodnota 1 predstavuje plný digitálny rozsah. Kontrola vyžaduje nulový výstup pri štarte a po stlmení, špičku pod 0,861, prevahu správnej strany aspoň o 4 dB pri samostatnom zábere a ticho po doznení oboch vytiahnutých listov. Čísla overujú signál v prehrávači, hlasitosť konkrétnych reproduktorov od nich závisí len čiastočne.
