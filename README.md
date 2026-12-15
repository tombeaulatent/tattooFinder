# Salons tattoo (utilisé pour ma recherche d'apprentissage)

Application web locale pour trouver les salons de tatouage autour d’une ville avec contacts enrichis par scraping des sites.
Ce petit outil a été réalisé à l'aide de l'IA

## Stack

- **Front** : Vite + React + TypeScript, Leaflet (carte sombre)
- **Back** : Express + TypeScript
- **Shared** : `shared/types.ts` (types + rayons communs)
- **Données** : Nominatim (géocodage), Overpass/OSM (salons), Cheerio (emails / réseaux / effectif)

## Démarrage

```bash
npm install
npm install --prefix client
npm install --prefix server
npm run dev
```

- UI : http://localhost:5173  
- API : http://localhost:3001  

## API

`GET /api/search?city=Nice&radiusKm=15`

Paramètres optionnels : `refresh=1` pour ignorer le cache (rescrape les sites).

## Notes

- Email et nombre de tatoueurs ne sont disponibles que s’ils figurent sur la fiche OSM ou le site scrapé
- Cache JSON côté serveur (`server/data/`), TTL ~36 h
- Scraping poli : délai entre requêtes, User-Agent identifiable
