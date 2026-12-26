# L’atelier de Tonton · simulateur ZH-L16C

*L’atelier de Tonton* est l’appli de la chaîne YouTube [Tonton Déco](https://www.youtube.com/@tontondeco).

Simulateur pédagogique du modèle de décompression **ZH-L16C**, modèle haldanien de Bühlmann (azote + hélium), avec **facteurs de gradient** (Erik Baker).

On règle la profondeur, la durée au fond, le circuit (ouvert ou recycleur CCR à PpO₂ constante), le gaz de fond ou le diluant (air, nitrox, trimix), les gaz de déco et les GF, puis on fait défiler la plongée pour voir :

- la tension N₂ / He des 16 compartiments et leurs limites (valeur M, limite GF) ;
- le plafond propre de chaque compartiment et le tissu directeur ;
- le profil, le plafond, la TTS et le NDL instantanés ;
- le plan de paliers avec les changements de gaz ;
- la consommation simulée (SAC fond et déco) et le bilan de chaque bloc, au choix en rock bottom (temps de résolution, facteur de stress et nombre de plongeurs réglables), en règle des tiers ou en « 50 bar en surface » (avec la profondeur jusqu'où cette règle suffit) ;
- un parcours de 9 plongées types, dans l'ordre des chapitres du support, avec une question puis une explication à chaque étape (liens directs `#parcours-1` à `#parcours-9`) ;
- en CCR : setpoints bas, haut et de déco réglables, remontée sur la boucle ou en bailout (circuit ouvert) avec le calcul du gaz de secours.

▶️ **[Chaîne YouTube Tonton Déco](https://www.youtube.com/@tontondeco)** · **[Facebook : Tonton Déco](https://www.facebook.com/1568783169642517)**

Application web installable (PWA), utilisable hors ligne. Les réglages de plongée restent sur l'appareil. Seules les ouvertures en ligne et les installations sont comptées, avec [GoatCounter](https://www.goatcounter.com/help/privacy), sans cookie et sans identifier personne ; un bouton en bas de l'appli permet de ne pas être compté.

> ⚠️ **Outil pédagogique uniquement.** Ne l'utilisez pas pour planifier une plongée réelle : il ne remplace ni une formation, ni un ordinateur de plongée, ni un logiciel de planification. Il ne simule que des profils carrés (descente, fond à profondeur constante, remontée). Les résultats sont fournis sans aucune garantie.

## Modèle et conventions

- Filiation : charge des tissus selon Haldane (1908, compartiments exponentiels), calculée avec Schreiner (1971) ; limite en valeurs M linéaires introduites par Workman (US Navy, NEDU 6-65, 1965) et reformulées par Bühlmann en coefficients a/b (P amb tolérée = (Pt − a)·b, jeu ZH-L16, 1990) ; « C » = variante des coefficients pour ordinateurs ; facteurs de gradient de Baker.

- Coefficients ZH-L16C N₂ et He, compartiment 1b (N₂ 5 min, He 1,88 min).
- Surface 1,013 bar, 0,1 bar/m, vapeur d'eau 0,0627 bar, air à 79 % N₂, tissus saturés à l'air au départ.
- Équation de Schreiner sur chaque segment (exacte pour une variation linéaire de profondeur) ; au fond et aux paliers, vitesse nulle, elle se réduit exactement à Haldane. « Profil carré » désigne la forme de la plongée, pas l'équation.
- Trimix : a et b pondérés par les tensions N₂ et He de chaque compartiment.
- Plafond (Baker) : P amb tolérée = (P − GF·a) / (GF/b − GF + 1).
- Premier palier = plafond au GF Low arrondi vers le fond au multiple de 3 m, GF interpolé jusqu'au GF High en surface, paliers à la minute d'au moins 1 min chacun dès le premier palier, dernier palier à 3 m. Remontée à 10 m/min partout par défaut (tables de Bühlmann de 1986) ; vitesse réglable, avec des préréglages tirés de manuels d'ordinateurs (`VITESSES` dans `source/moteur.js`, sources dans l'appli).
- Gaz de déco pris au multiple de 3 m le plus profond où PpO₂ ≤ 1,6 bar (EAN50 21 m, EAN80 9 m, O₂ 6 m).
- Consommation : SAC × pression ambiante moyenne, pas de 5 s ; bar = litres ÷ volume (gaz parfait). Rock bottom (réserve minimale, on quitte le fond dès qu'on l'atteint) : RB (L) = n × SAC fond × F stress × [t résolution × P fond + Σ(Δt × P moy) sur la remontée au gaz de fond], avec les paliers d'un fond prolongé du temps de résolution, RB (bar) = RB (L) ÷ volume, arrondi aux 10 bar supérieurs. Gaz de déco : besoin × 1,5.
- CCR à PpO₂ constante : gaz inerte inspiré = (P amb − 0,0627) − setpoint, réparti selon le diluant (convention Subsurface). Limites prises en compte : boucle en O₂ pur quand le setpoint dépasse la pression ambiante (faible profondeur), boucle au diluant pur quand la PpO₂ du diluant dépasse le setpoint (grande profondeur). Setpoint bas en descente jusqu'à une profondeur réglable, setpoint de déco à partir d'une profondeur réglable. Non modélisés : variations réelles de PpO₂, flushs, O₂ métabolique, consommation de la boucle.
- Bailout CCR : remontée en circuit ouvert depuis la fin du fond ; besoin par gaz = n × F stress × SAC × [t résolution × P fond + Σ(Δt × P moy)], avec les paliers d'un fond prolongé du temps de résolution.
- Pas de gaz de transit, pas de suivi CNS/OTU.

## Vérification

Plans comparés palier par palier à la bibliothèque [DecoTengu](https://github.com/wrobell/decotengu) (mêmes conventions, compartiment 1b, 79 % d'azote) :

- air, 60 profils de 20 à 60 m, 10 à 40 min, GF 100/100, 50/85, 30/70 : 60 identiques ;
- trimix en circuit ouvert, 288 profils de 45 à 100 m, 0 à 3 gaz de déco : 288 identiques ;
- CCR, 306 profils de 30 à 100 m, diluants air à 10/70, setpoints 1,2 et 1,3 : 306 identiques (pression inspirée CCR ajoutée à DecoTengu, qui ne gère que le circuit ouvert).

Écart voulu depuis le 23 décembre 2026 : sur des plongées profondes et très courtes (par exemple 60 m à l'air, 2 min au fond, GF 20/80), le plafond descend encore au début de la remontée. Sur cet exemple, DecoTengu ne donne pas de plan : son contrôle signale que le plafond est dépassé. L'appli s'arrête 3 m plus près du fond, sous le plafond. Les 3 906 profils recalculés avec l'ancien et le nouveau calcul (10 à 40 min au fond, air, trimix et CCR) donnent le même plan.

Tensions CCR contrôlées en plus par une intégration numérique indépendante (setpoint bas, changement de setpoint, bailout) : écart < 1e-7 bar.

Le moteur de calcul est dans `source/moteur.js`, en un seul exemplaire (publié aussi sous le nom `engine.js`).

## Organisation du code

- `source/` : l'appli en morceaux. `page.html` donne l'ordre d'assemblage ; `moteur.js` est le calcul, `js/` l'affichage, `styles/` la mise en forme, `html/` les textes et les écrans, `images/` les images intégrées.
- `fond/` : les images du décor, communes à l'appli et à la page des vidéos (générées par IA avec ChatGPT, puis retouchées). Sous 1100 px de large, seules celles de la surface sont chargées.
- `npm run construire` assemble ces morceaux dans `site/`, avec un `index.html` d'un seul tenant : un appareil ne peut pas mélanger deux versions. `npm run apercu` produit la même page seule, sans installation ni compteur de visites.
- `npm test` contrôle tout : 654 plongées comparées à DecoTengu, plus de 3 000 plongées où le plafond ne doit jamais être dépassé (tensions recalculées à part), chaque écran ouvert dans un navigateur au format ordinateur et téléphone, usage hors ligne et mise à jour.
- À chaque envoi sur `main`, GitHub lance ces tests ; la mise en ligne n'a lieu que s'ils réussissent tous.
- Si un résultat change volontairement : `npm run figer-temoins`, puis relire les différences de `tests/temoins.json`.

## Utilisation

Ouvrir la page, puis dans Chrome sur Android : menu ⋮ › « Installer l'application ».

## Contact

[Signaler un problème ou faire une suggestion](https://github.com/tonton-deco/simulateur-zhl16c/issues) (compte GitHub nécessaire).

Une source oubliée ou mal citée ? Signalez-la avec la référence précise : elle sera vérifiée, puis créditée ou corrigée rapidement. Le signalement peut aussi se faire en commentaire sur [la chaîne YouTube Tonton Déco](https://www.youtube.com/@tontondeco).

## Licence

© 2026 tonton-deco. Distribué sous licence [Creative Commons Attribution - Pas d'utilisation commerciale - Pas de modification 4.0 International (CC BY-NC-ND 4.0)](https://creativecommons.org/licenses/by-nc-nd/4.0/deed.fr) : vous pouvez copier et partager ce travail à des fins non commerciales, sans diffuser de version modifiée, à condition de citer l'auteur. Les versions déjà publiées, jusqu'à la v184, gardent la licence CC BY-NC 4.0. Tout usage commercial demande l'accord préalable de l'auteur. Texte complet dans [LICENSE](LICENSE).

## Vidéos du support

`videos/index.html` reçoit les liens et les QR codes imprimés dans le support (`videos/#nom`) et renvoie vers YouTube. Vidéo remplacée : changer son identifiant (deux endroits). Ne jamais renommer ni retirer un nom.
