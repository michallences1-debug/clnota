# Čln na Váh

Preglejkový čln pre troch, 4,70 × 1,35 m. Pohon: pádla, plachta 6,1 m² a voliteľne motor do 5 koní. Repozitár obsahuje stavebný plán a podklady na hru.

**Všetko je vypočítané, nie odskúšané.**

## Čo je kde

| Súbor | Obsah |
|---|---|
| `plan/cln.html` | Hlavný plán: 3D model, výkresy, rezací plán, postup, materiál. Otvor v prehliadači. |
| `plan/plachty.html` | Plachta, stožiar, laty, bočnice |
| `plan/nakupny-zoznam.csv` | Nákup na trup, pôvodná a úsporná verzia (kópia z 22. 12. 2026) |
| `model/cln-padla.obj` | Čln s pádlami |
| `model/cln-plachta.obj` | Čln s postavenou plachtou |
| `model/cln-strecha.obj` | Čln s plachtou ako strechou |
| `model/cln-data.json` | Hmotnosti, rozmery, stabilita a limity vetra |
| `nastroje/export-model.js` | Znova vytvorí `model/` z plánu |

## Pre hru

- Modely sú v metroch, os Y hore, prova smeruje na +X. Y = 0 je najnižší bod dna, plný čln má hladinu asi v Y = 0,15.
- OBJ otvorí Blender, Unity, Godot aj Unreal. Súbor `cln.mtl` s farbami nechaj vedľa modelov.
- Posádka v modeloch nie je. Miesta na sedenie sú v `sedadla_x_od_zrkadla`.
- Model je zjednodušený, z jednostranných plôch a bez UV. V engine zapni obojstranný materiál alebo ho použi ako predlohu v Blenderi.
- `stabilita` je moment v N·m, ktorý čln vracia späť pri danom náklone. Človek s 90 kg na okraji (0,5 m od stredu) ho nakláňa momentom asi 441 N·m.
- Voda sa cez bok preleje pri náklone 28° s kanistrami a 25° bez nich.

Nápady na mechaniky priamo z plánu: vyvažovanie posádky, zmenšovanie plachty nad 16 km/h, prenáška okolo hrádze, plachta ako strecha na noc.

## Zmena modelu

Tvar je v `plan/cln.html` v konštante `G`. Po úprave spusti:

```
node nastroje/export-model.js
```
