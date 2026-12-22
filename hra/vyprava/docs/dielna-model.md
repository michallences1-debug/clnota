# Porovnanie trupu v Dielni

V [náhľade](../src/inspection.js) je pôvodný čln vyznačený svetlomodrou prerušovanou čiarou. Plná oranžová čiara ukazuje vybrané rozmery. Ak sa oba tvary zhodujú, čiary ležia na sebe.

Po bočnom pohľade sa dá posúvať priečny rez prstom alebo myšou. Šípky vľavo a vpravo posunú rez o 5 cm, so Shiftom o 1 cm. Východisková poloha je 1,75 m od zrkadla. Stupnica siaha od 0 do 4,34 m po koniec dna. Šikmý predný väz siaha po 4,63 m a horná hrana zrkadla presahuje dozadu o 7 cm. Celková dĺžka trupu je 4,70 m.

Vľavo dole je šírka v hornom okraji trupu a výška od miestneho dna po hornú hranu bočnice. Obe sú bez obvodovej lišty a kanistrov. Vpravo je zväčšený priečny rez preglejkou pri pravej krajnej late. Násobok vyjadruje zväčšenie oproti priečnemu rezu naľavo. Oranžová časť nad doskou je lata, modrosivá pod ňou je ližina. Červené šrafovanie označuje presah cez hranu dna alebo vzájomné prekrytie lát.

## Výstuhy podľa plánu

V projekte `plan/cln.html` sú v stavebnom reze tri **pozdĺžne laty** zvnútra na dne. Osi sú v pôvodnom stave 250 mm naľavo, v strede a 250 mm napravo. Lata má šírku 45 mm a výšku 20 mm. Pri preklopení sa hodnoty šírky a výšky vymenia. Vonkajšie ližiny pod oboma krajnými latami majú pevný prierez 40 × 40 mm.

Pre 3D zobrazenie sú vnútorné laty dlhé 3,10 m medzi stanicami 0,60 a 3,70 m. Ližiny s menovitou dĺžkou 3,60 m sa začínajú na zrkadle. Ich presné začiatky a zakončenia sú modelovým predpokladom. Laty aj ližiny v pozdĺžnom smere sledujú zakrivenie dna.

Podľa [pôdorysu plánu](https://github.com/michallences1-debug/clnota/blob/732e6d1/plan/cln.html#L215) sa krajné laty od stanice 3,16 m k stanici 3,69 m lineárne zbiehajú na 80 % menovitého rozstupu. Pri pôvodnom rozstupe 250 mm je teda pri prove v reze 3,69 m každá krajná lata 200 mm od stredu. Rovnaké zbiehanie ližín po ich koniec v 3,60 m je predpoklad modelu. Náhľad uvádza miestny rozstup v zvolenom reze.

Pri presune rezu k prove klesá miestna šírka dna. Náhľad ukazuje najväčší presah krajnej laty alebo ližiny v zvolenom reze. Napríklad v stanici 1,75 m pri rozšírení trupu o 200 mm, rozstupe 650 mm a šírke laty 120 mm siaha lata približne 109 mm za hranu dna. V 3D sa zobrazí iba časť, ktorá leží na preglejke. Hmotnosť v samostatnom výpočte vychádza z troch menovitých lát.

## Vstupy modelu

Hodnoty použité v `boat.update(config)` aj `Inspection.show(config)` majú rovnaké jednotky.

| Parameter | Význam | Pôvodný stav | Rozsah |
|---|---|---:|---:|
| `widthExtra` | Zväčšenie celej šírky | 0 m | 0 – 0,20 m |
| `heightExtra` | Zvýšenie okraja bočnice | 0 m | 0 – 0,15 m |
| `skin` | Hrúbka preglejky dna | 9 mm | 4 – 22 mm |
| `ribHeight` | Výška laty | 20 mm | 10 – 90 mm |
| `ribWidth` | Šírka laty | 45 mm | 15 – 120 mm |
| `ribSpace` | Osová vzdialenosť lát | 250 mm | 100 – 650 mm |

[Zdrojový model](../../../model/cln-padla.obj) poskytuje 41 bodov na hrane dna a 41 na hornej hrane. Ich súradnice zodpovedajú poliam `G.C` a `G.S` v údajoch projektu. Tieto dve krivky majú rozdielne pozdĺžne súradnice, preto sa každá interpoluje samostatne. Rovnako ako vo [FYZ.cln](../../fyzika.js) sa na každom boku pridáva polovica zvolenej šírky. V posledných 1,20 m klesá tento prírastok lineárne k nule. Výška dna sa nemení.

Pri reze v 1,75 m ukazuje pôvodný model šírku 1 351 mm a výšku 437 mm. S oboma úpravami na maxime má rovnaký rez šírku 1 551 mm a výšku 587 mm. Miestna výška nezávisí od aktuálneho ponoru.

## Zobrazenie v 3D

[Herný model](../src/boat.js) stavbu prepočíta iba pri zmene rozmerov. Vonkajší povrch dna sleduje spodné hrany bočníc. Hrúbka preglejky sa pridáva smerom dovnútra. Rozstup vždy posúva aj ližiny pod krajnými latami. Ak je presah príliš veľký, celá krajná lata alebo ližina môže ostať mimo dna. Pri takom nastavení bude chýbať v 3D a uvidno ju červenou vo výkrese.

Vyššiu bočnicu ukazuje samostatný pás dreva. Výška sedenia, dĺžka pádiel, rozmery motora a objem kanistrov ostávajú zachované. Motor sedí vo výreze zrkadla v pôvodnej výške. Kanistre sa posunú o polovicu prírastku šírky a o nezávislé nastavenie `tankOffset`. Výstroj prednej paluby a strecha sa zdvihnú spolu s obrubou.

[Pohyb pádla](../src/paddle.js) zohľadňuje posunutú hranu, vyšší úchop, náklon tela, dĺžku pádla 1,381 m a dosah ruky. Pri vyššej bočnici môže byť záber plytší. Vplyv únavy a individuálnej techniky je len približný.

## Pripojenie náhľadu

```js
import { Inspection } from './inspection.js';

const drawing = new Inspection(canvas);
drawing.show(config);
drawing.inspect(1.75);
drawing.dispose();
```

Canvas používa priehľadné pozadie a svetlé čiary pre tmavú Dielňu. Odporúčaná šírka je 320 až 490 pixelov a výška 255 až 350 pixelov. Na klávesnicové ovládanie nastavte `tabindex="0"` a na ovládanie prstom `touch-action: pan-y`. Po prvom `show` reaguje na zmenu veľkosti prvku. Rozmery môžete premerať aj volaním `resize()`. Kreslí cez Canvas 2D jednorazovo po zmene, bez WebGL a bez slučky na pozadí.

Výkres a animácia sú vizualizáciou vstupov do simulácie. Samotné zobrazenie nepotvrdzuje pevnosť spojov, stabilitu ani bezpečnosť skutočného plavidla.
