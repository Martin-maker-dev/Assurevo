# Déposer des documents — base + fichier (Supabase)

## Flux côté app

1. L’utilisateur dépose un fichier (PDF, CSV, XLSX, XML) sur **Déposer des documents**.
2. Le navigateur extrait le tableau (`rows` / `summary`, ou plusieurs feuilles pour XLSX).
3. Si au moins une ligne de données ou de récap existe :
   - **Upload du fichier brut** vers le bucket Storage **`document-extractions`**, chemin :
     `{user_id}/{uuid}_{nom_fichier_sécurisé}`
   - **Insert** dans la table **`document_table_extractions`** avec :
     - métadonnées (`file_name`, `file_kind`, compteurs),
     - **`payload`** (JSON : `rows`/`summary` ou `sheets`),
     - **`storage_path`** : chemin de l’objet dans le bucket (ou `null` si l’upload a échoué).

L’utilisateur doit être **connecté** (JWT). Les politiques RLS limitent tout à **son propre `user_id`** et **son dossier** dans Storage.

---

## Ce que vous devez faire dans Supabase

### 1. Table + RLS (extractions)

Dans **SQL Editor**, exécuter le fichier :

`supabase/migrations/20260317120000_document_table_extractions.sql`

(Création de `document_table_extractions`, index, RLS insert/select pour `authenticated`.)

### 2. Colonne fichier + bucket + politiques Storage

Exécuter ensuite :

`supabase/migrations/20260317130000_document_extractions_storage.sql`

Cela :

- ajoute **`storage_path`** sur `document_table_extractions` ;
- crée le bucket privé **`document-extractions`** (limite **10 Mo** par fichier) ;
- autorise chaque utilisateur à **uploader** et **lire** uniquement les objets dont le **premier segment du chemin** = son `auth.uid()`.

### 3. Vérifications rapides

| Vérification | Où |
|--------------|-----|
| Table existe | **Table Editor** → `document_table_extractions` |
| RLS activé | Table → **Policies** |
| Bucket | **Storage** → bucket `document-extractions` (non public) |
| Test upload | Déposer un fichier connecté → ligne en base + fichier visible dans Storage sous `{votre_user_id}/...` |

### 4. Si vous aviez déjà créé la table sans `storage_path`

Exécuter uniquement la migration **`20260317130000_...`** (elle fait `ADD COLUMN IF NOT EXISTS`).

### 5. Alternative manuelle (sans 2e fichier SQL)

- **Storage** → **New bucket** → id `document-extractions`, **Private**, limite 10 Mo.
- **Policies** sur ce bucket : INSERT et SELECT pour `authenticated`, condition équivalente à  
  `(storage.foldername(name))[1] = auth.uid()::text`  
  (voir le SQL de la migration pour le détail).

---

## Récupérer le fichier plus tard

Depuis le client (utilisateur connecté) :

```ts
const { data } = await supabase.storage
  .from("document-extractions")
  .createSignedUrl(storage_path, 3600);
// data.signedUrl → lien de téléchargement temporaire
```

(`storage_path` vient de la ligne dans `document_table_extractions`.)
