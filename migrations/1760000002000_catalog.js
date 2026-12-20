exports.up = (pgm) => {
  pgm.sql(`
    CREATE TABLE commerce.categories (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      parent_id uuid REFERENCES commerce.categories(id),
      slug text NOT NULL UNIQUE,
      name text NOT NULL,
      CHECK (id <> parent_id)
    );

    CREATE TABLE commerce.brands (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      slug text NOT NULL UNIQUE,
      name text NOT NULL
    );

    CREATE TABLE commerce.products (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      source text NOT NULL,
      source_id text NOT NULL,
      category_id uuid NOT NULL REFERENCES commerce.categories(id),
      brand_id uuid REFERENCES commerce.brands(id),
      slug text NOT NULL UNIQUE,
      title text NOT NULL,
      description text NOT NULL DEFAULT '',
      specs jsonb NOT NULL DEFAULT '{}',
      active boolean NOT NULL DEFAULT true,
      created_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE (source, source_id),
      CHECK (jsonb_typeof(specs) = 'object')
    );
    CREATE INDEX products_category_idx ON commerce.products(category_id);
    CREATE INDEX products_brand_idx ON commerce.products(brand_id);

    CREATE TABLE commerce.variants (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      product_id uuid NOT NULL REFERENCES commerce.products(id),
      source_id text NOT NULL,
      sku text NOT NULL UNIQUE,
      attributes jsonb NOT NULL DEFAULT '{}',
      price_irr bigint NOT NULL CHECK (price_irr >= 0),
      compare_at_irr bigint CHECK (compare_at_irr > price_irr),
      active boolean NOT NULL DEFAULT true,
      UNIQUE (product_id, source_id),
      CHECK (jsonb_typeof(attributes) = 'object')
    );

    CREATE TABLE commerce.inventory (
      variant_id uuid PRIMARY KEY REFERENCES commerce.variants(id),
      on_hand integer NOT NULL CHECK (on_hand >= 0),
      reserved integer NOT NULL DEFAULT 0 CHECK (reserved BETWEEN 0 AND on_hand)
    );

    CREATE TABLE commerce.product_media (
      product_id uuid REFERENCES commerce.products(id) ON DELETE CASCADE,
      position integer CHECK (position >= 0),
      storage_key text NOT NULL,
      alt_text text NOT NULL DEFAULT '',
      PRIMARY KEY (product_id, position)
    );

    CREATE TABLE commerce.product_redirects (
      old_path text PRIMARY KEY,
      product_id uuid NOT NULL REFERENCES commerce.products(id) ON DELETE CASCADE,
      CHECK (old_path LIKE '/%' AND old_path NOT LIKE '//%')
    );
  `);
};

exports.down = (pgm) => {
  pgm.sql(`
    DROP TABLE commerce.product_redirects, commerce.product_media, commerce.inventory,
      commerce.variants, commerce.products, commerce.brands, commerce.categories
  `);
};
