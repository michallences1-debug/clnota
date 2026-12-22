# Ponor pod doskou, motorom a ližinami

Hĺbkomer používa najnižší bod celej nasadenej výbavy. Samotné zachytenie sklopnej dosky o dno nespôsobí náraz trupu. Na plytčine sa doska vychýli dozadu, zmenší sa jej účinok proti bočnému znosu a posunie sa pôsobisko odporu.

## Rozmery

Zdrojom sú [bokorys člna](https://github.com/michallences1-debug/clnota/blob/732e6d1/plan/cln.html#L151), [detail dosky](https://github.com/michallences1-debug/clnota/blob/732e6d1/plan/plachty.html#L76), [priečny rez](https://github.com/michallences1-debug/clnota/blob/732e6d1/plan/plachty.html#L149), [silueta motora](https://github.com/michallences1-debug/clnota/blob/732e6d1/plan/cln.html#L139) a miestne OBJ v `model/`. Súradnice X sa merajú od zrkadla k prove a výšky od najnižšieho bodu dna.

- Doska má výšku 1 000 mm, šírku 340 mm hore a 300 mm dole a dve vrstvy preglejky po 12 mm. Čap M12 je vo výške 400 mm pri X = 1 980 mm. Stred hrúbky je 715 mm od osi podľa OBJ, pri rozšírení trupu sa posunie o polovicu prírastku. Spodok zvislej dosky je 480 mm pod dnom.
- Motor má podľa kresby spodok nohy 150 mm pod dnom a vrtuľu od +20 po −130 mm. Hrúbku nohy odhadujeme. Pri nasadenom motore počítame s ponorenou nohou aj pri vypnutom motore. Model nemá samostatné vyklápanie motora.
- Dve 40 mm ližiny pod krajnými latami kopírujú zakrivenie dna. Šírka a rozstup zohľadňujú rez z dielne. Ak ležia mimo pôdorysu dna, odrezaná časť nevstupuje do ponoru.
- Pri náklone sa porovnajú obidva boky, dno, ližiny a spodné hrany nasadených kanistrov. Samostatne sa počíta vytočená noha motora a kruh záberu vrtule.

Pri 504 kg v pokoji vychádza ponor trupu 15,26 cm. Ližiny siahajú do 19,26 cm, zavesený motor do 30,26 cm a zvislá doska do 63,26 cm. Odmontovanie dielu mení aj zaťaženie. Tieto čísla patria rovnakej hmotnosti.

## Pohyb a odpor

`src/board.js` používa rovnaké ponorenie, zvislý pohyb, priečny náklon, pozdĺžny sklon a os otáčania ako 3D model. Uhol dosky sa hľadá podľa najnižšieho rohu. Pri malom vychýlení môže jeden roh ešte klesať. Ak sa dostane pod dno rieky, hľadáme prípustnú polohu na stúpajúcej časti oblúka. Hĺbka je miestny údaj v polohe člna. Predpokladáme vodorovné dno pod celým člnom. Bez údaja o hĺbke zostáva rezerva neznáma.

Pri celej aj skrátenej plachte sa doska spúšťa na záveternej strane podľa zdanlivého vetra. Prah 0,25 pre pomer bočnej sily plachty k dynamickému tlaku krát ploche a nastaveniu lana vychádza z [indikácie v pláne](https://github.com/michallences1-debug/clnota/blob/732e6d1/plan/plachty.html#L131). Hranica 0,22 pri zdvíhaní obmedzuje kmitanie. Na zmenu strany počítame 0,5 s na zdvih a približne 0,95 s na spustenie. Ide o odhady. Pri kontakte je reakcia okamžitá a v hlbšej vode sa doska vracia postupne.

Z bočnej sily FYZ sa oddelí príspevok dosky. Podiel zachovaného účinku odhadujeme ako pomer aktuálneho ponoru dosky k ponoru pri voľnom spustení, obmedzený na 0 až 1, krát kosínus vychýlenia. Pôsobisko sa posúva dozadu približne podľa stredu ponorenej časti. Zmena sa premietne do znosu, stáčania aj zobrazených síl. V sile na začiatku integračného kroku platí poloha z jeho začiatku, po kontakte je zmena v ďalšom kroku. Toto zjednodušenie nemá meranú krivku vztlaku ani model opotrebenia.

**Obmedzenie čapu.** Vychýlenie dozadu predpokladá voľný pohyb čapu v oboch smeroch jazdy. Pri veľkom vychýlení a kanistroch pri trupe sa dráha dosky môže križovať s objemom zadného kanistra. `tankConflict` označuje tento geometrický prekryv. Model pokračuje podľa odhadu s voľným čapom. Plán neurčuje dorazy, pevnosť uloženia, uvoľnenie viazania ani pohyb kanistra pri náraze. Simulácia teda nevie potvrdiť, či doska v skutočnosti ustúpi alebo sa poškodí.

## Údaje pre prístroje

V `s.hydro` je `hardDraft` ponor pevných dielov v metroch, `hardPart` označuje najhlbší z nich (`hull`, `runner`, `motor`, `tank`). `groundDraft` zahŕňa aj dosku. Podľa neho sa zobrazí rezerva pod člnom. O zastavení na plytčine rozhoduje `hardDraft`.

| Pole v `s.hydro.board` | Význam |
| --- | --- |
| `side` | −1 ľavobok, +1 pravobok, 0 odložená |
| `angle` | Radiány od zvislice, pri úplnom zdvihu π/2 |
| `draft`, `freeDraft` | Aktuálny ponor a ponor pri zvislom spustení v m |
| `clearance`, `requiredClearance` | Hĺbka mínus príslušný ponor v m, pri odložení alebo neznámej hĺbke `null` |
| `contact`, `tankConflict` | Kontakt s dnom a možný stret so zadným kanistrom |
| `effect`, `station` | Zachovaný podiel účinku 0 až 1 a pôsobisko v m od zrkadla |

## Opakovateľná skúška

`node --test tests/doska.test.mjs` použije vodu bez prúdu a vĺn, vietor 15 km/h sprava bez nárazov, štart s 1 m/s a priečnu plytčinu 0,45 m od vzdialenosti 0,22 po 1,20 m v inak metrovom bazéne. Po 1 s pri kroku 1/60 s vychádza nasledujúci stav.

| Plachta | Voľne potrebný ponor | Vychýlenie | Pod doskou | Pod motorom | Účinok dosky |
| --- | ---: | ---: | ---: | ---: | ---: |
| Celá | 68,08 cm | 53,25° | 0 cm | 13,92 cm | 39,55 % |
| Skrátená | 67,09 cm | 52,29° | 0 cm | 13,82 cm | 41,03 % |

V oboch prípadoch sa zaznamená dotyk dosky, možný prekryv s kanistrom a prejazd bez nárazu trupom. Po návrate do hĺbky sa odpor obnoví. Test kontroluje aj zmenu strany vetra, zaplavenie, presnú projekciu 3D vrcholov bez vykresľovania a odstránenie zvyšného záberu pri odchode človeka zo sólo posádky.
