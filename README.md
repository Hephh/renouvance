# Renouvance · Comptes

Ventes, achats, frais, stock et bilan, avec un catalogue vide au départ : chaque produit s’ajoute en scannant son code-barres. Pour iPhone, pour Android et dans un navigateur.

## Scanner

Touche le bouton rond, au milieu de la barre du bas.

- **Code inconnu** : la fiche d’un nouveau produit s’ouvre, avec son code déjà rempli. Ajoute un nom et un prix, puis **Entrer en stock**.
- **Code connu** : la fiche du produit s’ouvre, avec **Vendre** et **Acheter**.
- Dans une vente ou un achat, **Scanner** choisit le produit.

Sans caméra, saisis les chiffres imprimés sous les barres ou choisis une photo. Codes lus : EAN-13, EAN-8, UPC, Code 128, Code 39, ITF et DataMatrix. La lecture se fait sur le téléphone, aucune image n’en sort. **Chercher le nom sur Open Food Facts** envoie seulement le code, et seulement quand tu le demandes.

## Fournitures

Étiquettes, sachets, cartons : ajoute-les dans **Stock**, **Fournitures**. Sur la fiche d’un produit, indique ensuite combien chaque vente en retire.

## Sauvegarder

Les comptes restent sur le téléphone. **Réglages**, **Sauvegarder mes comptes** crée un fichier lisible par toute personne qui l’ouvre : garde-le dans un endroit privé. Supprimer l’application efface ses comptes.

**Synchronisation en direct** partage les comptes entre plusieurs téléphones, par une base Firebase gratuite qui t’appartient. Tout est chiffré avant de quitter le téléphone.

## Installer sur un iPhone

Apple n’accepte que des applications signées.

- **Avec un ordinateur** : dans l’onglet Actions de GitHub, ouvre la dernière exécution « Application iPhone » et télécharge `Renouvance-iPhone`. Installe le fichier `.ipa` avec Sideloadly ou AltStore et un identifiant Apple. Avec un compte gratuit, l’installation est à renouveler tous les 7 jours.
- **Avec un compte Apple Developer** (payant) : ouvre `ios/App/App.xcodeproj` dans Xcode, choisis ton équipe, puis publie sur TestFlight.
- **Version web** : le dossier `www` est une application web complète. Mise en ligne en `https`, elle s’ajoute à l’écran d’accueil depuis Safari et fonctionne sans réseau.

## Travailler sur le code

```bash
npm ci
npm start            # http://localhost:8080
npm test             # calculs, scan avec une fausse caméra, synchronisation (Playwright et openssl)
npm run icons        # icônes et écrans d’ouverture, depuis le logo
npx cap sync         # copie www dans les projets iOS et Android
```

APK : `RENOUVANCE_KEY=chemin/renouvance-signature.p12 RENOUVANCE_CODE=… ./gradlew assembleRelease` dans `android`. Garde toujours la même clé, sinon Android refuse les mises à jour. La clé, son code et les sauvegardes de comptes ne doivent jamais entrer dans ce dépôt.

À chaque version, change le numéro dans `package.json`, `www/main.js`, `www/sw.js`, `android/app/build.gradle` et le projet Xcode.

| Fichier de `www` | Rôle |
| --- | --- |
| `ledger.js` | Contrôle les comptes, calcule stock, coûts et marges, lit les codes |
| `store.js` | Écrit les comptes et leur copie de secours |
| `sync.js`, `share.js` | Synchronisation chiffrée et ses écrans |
| `scan.js` | Caméra, photo et saisie du code |
| `main.js`, `art.js`, `style.css` | Écrans, dessins et couleurs |

Bibliothèques : [ZXing-C++](https://github.com/zxing-cpp/zxing-cpp) par [zxing-wasm](https://github.com/Sec-ant/zxing-wasm) et [Capacitor](https://capacitorjs.com). Polices Marcellus et Montserrat, licence OFL.
