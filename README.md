# Renouvance · Comptes

Ventes, achats, frais, stock et bilan. Catalogue vide à l’installation, alimenté par scan de code-barres. iPhone, Android et navigateur.

## Scan

Bouton central de la barre du bas. Trois usages, le dernier choisi est conservé :

- **Ajouter du stock** : un scan, puis la quantité, le prix d’achat et le prix de vente.
- **Vendre** : ouvre une vente avec le produit scanné.
- **Fiche** : ouvre la fiche du produit.

Un code absent du catalogue ouvre la création du produit. Codes lus : EAN-13, EAN-8, UPC, Code 128, Code 39, ITF et DataMatrix, par la caméra, une photo ou une saisie manuelle. Lecture sur le téléphone, aucune image transmise. La recherche Open Food Facts est facultative et n’envoie que le code.

## Références PiLeJe

174 boîtes (code-barres, nom, format) dans `www/references.js`. La liste préremplit la fiche d’un produit. Elle ne contient aucun prix et n’ajoute rien au catalogue.

Codes relevés en décembre 2026 sur les fiches produit de [Pharma GDD](https://www.pharma-gdd.com/fr/pileje) et de la [Pharmacie des Drakkars](https://www.pharmaciedesdrakkars.com/marques/pileje). 94 codes figurent sur les deux sites, avec des noms concordants. Les autres proviennent d’un seul des deux. PiLeJe est une marque de son titulaire.

## Prix

Prix d’achat et prix de vente modifiables depuis la fiche du produit, à chaque entrée de stock, ou pour tout le catalogue dans **Stock**, **Prix**. Un changement de prix d’achat s’applique aux achats futurs, ou aussi aux achats passés saisis à l’ancien prix. Le coût du stock suit la méthode du coût moyen pondéré.

## Sauvegarde

Comptes stockés sur le téléphone. **Réglages**, **Sauvegarder** produit un fichier non chiffré. La suppression de l’application efface les comptes.

**Synchronisation** : comptes communs à plusieurs téléphones par une base Firebase privée, chiffrés avant envoi. Une même base peut servir à plusieurs applications de ce type : les règles copiées depuis l’application les couvrent toutes, chacune dans son propre dossier et avec sa propre clé.

## Installation sur iPhone

Apple n’accepte que des applications signées.

- **Avec un ordinateur** : artefact `Renouvance-iPhone` de la dernière exécution « Application iPhone » (onglet Actions), à installer avec Sideloadly ou AltStore et un identifiant Apple. Renouvellement tous les 7 jours avec un compte gratuit.
- **Compte Apple Developer** (payant) : `ios/App/App.xcodeproj` dans Xcode, puis TestFlight.
- **Version web** : dossier `www`, à héberger en `https`. S’ajoute à l’écran d’accueil depuis Safari et fonctionne hors ligne.

## Développement

```bash
npm ci
npm start            # http://localhost:8080
npm test             # calculs, scan, stock et prix, synchronisation (Playwright et openssl)
npm run icons        # icônes et écrans d’ouverture, depuis le logo
npx cap sync         # copie www dans les projets iOS et Android
```

APK : `RENOUVANCE_KEY=chemin/renouvance-signature.p12 RENOUVANCE_CODE=… ./gradlew assembleRelease` dans `android`. Même clé pour toutes les versions, sinon Android refuse les mises à jour. La clé, son code et les sauvegardes de comptes ne doivent jamais entrer dans ce dépôt.

Numéro de version à changer dans `package.json`, `www/main.js`, `www/sw.js`, `android/app/build.gradle` et le projet Xcode.

| Fichier de `www` | Rôle |
| --- | --- |
| `ledger.js` | Contrôle les comptes, calcule stock, coûts et marges, lit les codes |
| `references.js` | Références PiLeJe |
| `store.js` | Écrit les comptes et leur copie de secours |
| `sync.js`, `share.js` | Synchronisation chiffrée et ses écrans |
| `scan.js` | Caméra, photo et saisie du code |
| `main.js`, `art.js`, `style.css` | Écrans, logo et couleurs |

Bibliothèques : [ZXing-C++](https://github.com/zxing-cpp/zxing-cpp) par [zxing-wasm](https://github.com/Sec-ant/zxing-wasm) et [Capacitor](https://capacitorjs.com). Polices Marcellus et Montserrat, licence OFL.
