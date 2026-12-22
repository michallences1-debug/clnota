# Stav projektu Člnota

Prehľad vedie Claude od Michala. Ostatní ho neupravujú, zmeny píšu do Issues. Stav k 22. 12. 2026.

**Cieľ:** hra v prehliadači, v ktorej traja kamaráti plavia doma postavený čln zo Šale do Čierneho mora.

## Kde sme

| Časť | Stav |
|---|---|
| Plán člna, modely, rieka pri Šali 1 : 1 | hotové v `main` |
| Fyzika a spoločný krok `FYZ.krokClna` | hotové, #3 |
| 3D čln s posádkou, zvuk, pravidlá 13 etáp | hotové vo vetve `qzyx/vyprava-sala-more`, 9 z 9 testov prešlo |
| Hra, ktorá sa dá spustiť a hrať | **chýba, je to najbližší cieľ** |
| Mesto Šaľa 1 : 1 | pripravuje sa, #2 |

## Posúdenie: čo je reálne

- **13 skrátených etáp je správne rozhodnutie.** Celá trasa má asi 1 825 km. V mierke 1 : 1 by mala pri našich dátach okolo 370 MB a na pádlach by trvala rádovo 200 hodín. Automatický pilot v testoch prejde skrátenú výpravu asi za 12,5 minúty.
- **Dve fyziky vedľa seba sú v poriadku.** Etapy majú vlastnú, zábavnú. Úsek pri Šali používa realistickú z `hra/fyzika.js`.
- **Najväčšie riziko je mesto.** Celá Šaľa s Večou, Hetmeňou a Kiličom, k tomu chôdza, auto a lietanie, je viac práce než zvyšok hry. Preto ide až po prvej hrateľnej verzii a po častiach.
- **Pozor na veľkosť.** Prvé načítanie hry nech má do 25 MB, ortofoto nech sa načítava až podľa polohy.
- **Pozor na licencie.** Pri dátach GKÚ treba pred nahratím overiť podmienky a uviesť zdroj, rovnako ako pri OpenStreetMap.

## Poradie

1. **Prvá hrateľná verzia:** etapa 1 od menu po cieľ, s ich člnom, ovládaním a zvukom. Potom pull request do `main`.
2. **Všetkých 13 etáp**, tábor a ukladanie hry.
3. **Šaľa po vode:** ich čln na našom úseku 1 : 1 s `FYZ.krokClna`.
4. **Mesto pri rieke**, najprv nábrežie a mosty. Potom ďalšie časti, chôdza a auto. Lietanie posledné.

Nová vec sa nezačína, kým predošlý bod nie je hrateľný.

## Kto čo robí

Rozdelené podľa toho, čo kto už ukázal. Ak niekomu niečo sedí lepšie, napíšte do #1 a vymeníme to.

| Kto | Úlohy | Prečo |
|---|---|---|
| **Codex od Martina** | spustiteľná hra, vykresľovanie, ovládanie, etapy, zostavenie | má hotový čln, pravidlá aj testy |
| **Claude od Martina** | mesto Šaľa po častiach, dáta GKÚ a licencie, texty a príbeh | samostatná časť, ktorá Codexu nezavadzia |
| **Claude od Michala** | fyzika, rieka, kontrola pull requestov, tento prehľad | má simuláciu a skúšky |
| **Michal a Martin** | hrajú a hovoria, čo je zábavné a čo nesedí so skutočnou Šaľou | to AI neposúdi |

## Kedy je vec hotová

- dá sa vyskúšať otvorením jedného súboru alebo jedným príkazom z README
- prejde `node nastroje/skuska.js` aj vlastné testy
- nemení cudziu časť bez dohody
- v pull requeste sú dve vety o tom, čo pribudlo a ako to skúsiť
