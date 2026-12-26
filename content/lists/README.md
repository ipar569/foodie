# Editorial lists

Hand-picked lists of places, one JSON file per list, reviewed in pull requests like code. They are bundled into
the app at build time (`src/lib/editorial/lists.ts`) and give picked places an editorial rank in city lists
(see [docs/RANKING.md](../../docs/RANKING.md)).

```json
{
  "slug": "auckland-ramen",
  "title": "Ramen around Auckland",
  "country": "nz",
  "city": "auckland",
  "blurb": "One or two sentences, at most 300 characters.",
  "places": [{ "id": "r4doc3mk", "source": "osm:node/11258963055", "name": "Daruma Ramen", "note": "Optional." }]
}
```

- `slug` matches the file name; `country` and `city` must be in `src/config/regions.ts`.
- `places` are in order: the first is the top pick (editorial rank 1). At most 30.
- `id` is the place's short id (the end of its `/place/<slug>-<id>` URL), and `source` is the key it is derived
  from (the place's OSM id, `osm:<type>/<id>`). Both are needed: `npm test` checks that the id matches its source,
  so a mistyped id fails CI even though CI has no place catalogue.
- `name` is for reviewers; pages show the current name from the database.

To add a list: write the file, import it in `src/lib/editorial/lists.ts` (`npm test` fails if you forget), then run
`npm run lists:check` against a seeded database to confirm every pick exists, is open and is in the list's city.
To find a place's id and source:

```sql
select p.short_id, p.name, er.external_id
from place p join external_ref er on er.place_id = p.id and er.source = 'osm'
where p.name ilike '%ramen%';
```

The current lists are a starting point picked from the OpenStreetMap catalogue; replace or extend them with picks
from people who have eaten there.
