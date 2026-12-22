# Supermarché par provenance

**Et si, au supermarché, il fallait marcher jusqu'au fond du magasin pour aller chercher ses bananes ?**

Un supermarché virtuel, vu depuis Genève, où la place de chaque produit dépend de la distance d'où il vient. Les pommes de Genève sont devant vous, les bananes d'Équateur à 35 mètres de marche.

**[Entrer dans le magasin](https://emmanpi.github.io/supermarche-provenance/)** (de préférence sur ordinateur)

![L'entrée du magasin : la borne de recherche et la flèche bleue qui mène aux bananes](docs/images/fleche.jpg)

Le projet veut sensibiliser à l'achat local en faisant sentir la distance avec les jambes. Il sert aussi de maquette pour une éventuelle installation artistique.

## Comment le magasin est rangé

| | Règle |
|---|---|
| **Profondeur** | Plus un produit vient de loin, plus il est au fond. |
| **Direction** | Six allées de 30° forment un demi-cercle : fruits et légumes, épicerie salée et pain, produits laitiers et œufs, viande et poisson, boissons, épicerie sucrée. |
| **Hauteur** | Les produits les plus sains (A) sont en haut, les moins sains (E) en bas. |
| **Réserve** | Les produits de provenance inconnue attendent dans une zone sombre, tout au bord. |

C'est l'**ingrédient principal** qui compte, pas le lieu de fabrication : un chocolat fabriqué à Genève avec du cacao ghanéen se trouve côté Ghana. Ce choix est expliqué dans [une note de décision](docs/adr/0001-placer-selon-ingredient-principal.md).

![Une allée : les distances au sol et sur les panneaux](docs/images/allee.jpg)

## Quatre plans

- **En demi-cercle** : une allée par type de produits (`?plan=cercle`). Les grandes distances y sont resserrées pour que tout reste proche.
- **En éventail** : le demi-cercle sans catégories. Chaque distance forme un arc de produits autour de vous, avec un passage au milieu. C'est le plan par défaut.
- **À l'échelle** : une avenue droite où **1 pas = 20 km**. Avec un pas de 80 cm, c'est du 1:25'000, comme les cartes de randonnée suisses. Les pommes de Genève sont à 1 pas, les bananes à 487 (`?plan=ligne`).
- **À l'échelle, sans catégories** : la même avenue, mais tous les produits d'une même distance sont serrés ensemble. Il ne reste que les vides de la distance (`?plan=ensemble`).

Le panneau **Affichage** sépare deux réglages : la **disposition**, qui déplace les produits (les quatre plans), et le **rendu**, qui change seulement l'image. Le rendu **réaliste** ajoute des ombres portées et un sol qui reflète le magasin (`?rendu=realiste`, valable pour tous les plans).

## Se promener

| Action | Commande |
|---|---|
| Marcher | `W` `A` `S` `D` ou les flèches du clavier |
| Accélérer | `Maj` |
| Regarder autour de soi | Glisser |
| Voir la fiche d'un produit | Cliquer dessus |
| Ouvrir le plan et la recherche | La borne « Où est… ? », le bouton en haut à droite ou `F` |

Sur téléphone, des boutons **Avancer** et **Reculer** remplacent le clavier.

La borne cherche par produit, pays ou allée. Une fois le produit choisi, une flèche bleue au sol montre le chemin, étagères comprises.

![Le plan du magasin après une recherche de saumon](docs/images/plan.jpg)

## Lancer le projet

Il faut [Node.js](https://nodejs.org) (une version récente).

```sh
npm install
npm run dev
```

Ouvrez ensuite l'adresse affichée dans le terminal.

| Commande | Effet |
|---|---|
| `npm run dev` | Lance le magasin en local |
| `npm run build` | Prépare un site statique dans `dist/` |
| `npm run check` | Vérifie les produits et le plan : allées, paires, meubles qui se chevauchent, largeur des passages |

## Les données

Le magasin contient **197 produits** :

- **192** viennent d'[Open Food Facts](https://world.openfoodfacts.org), une base ouverte remplie par des bénévoles. Elle peut contenir des erreurs.
- **5 produits genevois sont inventés**, en attendant de vrais relevés en magasin. Ils portent `"source": "provisoire"` dans les données.
- **163** ont un Nutri-Score. Les autres suivent un classement maison, signalé comme tel.
- **42 paires** permettent de comparer un même produit venu de deux endroits.

### Ce que la distance dit, et ne dit pas

- Elle est mesurée **à vol d'oiseau** depuis la région si elle est connue, sinon depuis le centre du pays. Un produit simplement « suisse » est donc à 170 km.
- Si un produit a plusieurs pays d'origine, c'est le plus lointain qui compte.
- En demi-cercle, l'échelle est resserrée (racine carrée) pour que le magasin reste praticable : deux fois plus loin dans le monde n'est pas deux fois plus loin à pied.
- **Proche ne veut pas dire écologique.** Le magasin montre une provenance, pas un bilan carbone.

## Dans le dépôt

```
src/produits.json   les produits, leur provenance et leur niveau santé
src/plan.js         où va chaque meuble
src/chemin.js       le trajet de la flèche
src/formes.js       la forme des produits et les emballages
src/main.js         la scène, la marche, la borne et les fiches
donnees/            l'extrait Open Food Facts des produits vendus en Suisse
releve/             la fiche à imprimer pour les relevés en magasin
GLOSSARY.md         le vocabulaire du projet
```

Construit avec [Three.js](https://threejs.org) et [Vite](https://vite.dev).

## À faire

- [ ] Remplacer les 5 produits genevois inventés par de vrais relevés
- [ ] Tester sur un vrai téléphone, dans Safari et dans Firefox
- [ ] Imaginer la transition « avant / après » depuis un supermarché classique

## Crédits

Données produits : © les contributeurs d'[Open Food Facts](https://world.openfoodfacts.org), sous licence [ODbL](https://opendatacommons.org/licenses/odbl/1-0/).
