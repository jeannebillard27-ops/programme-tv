# Programme TV

Guide TV personnel : 7 jours passés, aujourd'hui et 7 jours à venir.

- `scripts/update.mjs` récupère les programmes chaque heure et les chiffre avec le secret `MOT_DE_PASSE`.
- `site/` contient la page web, qui déchiffre les programmes dans le navigateur.
- La branche `donnees` conserve les programmes chiffrés (30 jours) et l'historique des vérifications.

Données : [XML TV Fr](https://xmltvfr.fr).
