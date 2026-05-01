# Démarrage du backend LID

## 1. Installer Node.js (une seule fois)

Télécharge et installe Node.js depuis : https://nodejs.org
→ Clique sur le bouton vert **"LTS"** (version recommandée)
→ Lance l'installeur et suis les étapes

## 2. Installer les dépendances (une seule fois)

Ouvre le **Terminal** (Cmd+Espace → tape "Terminal" → Entrée)

Puis colle cette commande :

```
cd "/Users/user/Downloads/accompagnement LID/client" && npm install
```

## 3. Lancer le serveur

À chaque fois que tu veux utiliser les pages, lance :

```
cd "/Users/user/Downloads/accompagnement LID/client" && node server.js
```

Tu verras s'afficher :

```
✓ LID Backend démarré → http://localhost:3000
```

## 4. Accéder aux pages

Ouvre ton navigateur et va sur :

- http://localhost:3000/L1_LID_planning_7j.html
- http://localhost:3000/L1_LID_planning_3week.html
- http://localhost:3000/L1_LID_planning_5week.html
- http://localhost:3000/L3_fiche_niche.html
- http://localhost:3000/L3_tunnel_vente.html
- http://localhost:3000/L4_50_hooks.html
- http://localhost:3000/L5_tableau_kpi-3.html

## Important

- Les pages doivent être ouvertes via http://localhost:3000/...
  (et non en double-cliquant sur le fichier .html directement)
- Le serveur doit rester ouvert dans le Terminal pendant l'utilisation
- Pour arrêter le serveur : Ctrl+C dans le Terminal
