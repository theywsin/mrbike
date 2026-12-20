exports.up = (pgm) => {
  pgm.sql(`
    CREATE TABLE commerce.customer_roles (
      user_id text PRIMARY KEY REFERENCES public."user"(id) ON DELETE CASCADE,
      role text NOT NULL CHECK (role IN ('customer', 'admin'))
    );

    CREATE TABLE commerce.addresses (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
      recipient text NOT NULL,
      phone text NOT NULL,
      province text NOT NULL,
      city text NOT NULL,
      postal_code text NOT NULL,
      street_address text NOT NULL
    );
    CREATE INDEX addresses_user_idx ON commerce.addresses(user_id);

    CREATE TABLE commerce.carts (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id text UNIQUE REFERENCES public."user"(id) ON DELETE CASCADE,
      created_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE TABLE commerce.cart_items (
      cart_id uuid REFERENCES commerce.carts(id) ON DELETE CASCADE,
      variant_id uuid REFERENCES commerce.variants(id),
      quantity integer NOT NULL CHECK (quantity > 0),
      PRIMARY KEY (cart_id, variant_id)
    );

    CREATE TABLE commerce.orders (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id text NOT NULL REFERENCES public."user"(id),
      request_key text NOT NULL,
      status text NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'paid', 'cancelled', 'expired', 'refunded')),
      shipping_address jsonb NOT NULL CHECK (jsonb_typeof(shipping_address) = 'object'),
      subtotal_irr bigint NOT NULL CHECK (subtotal_irr >= 0),
      shipping_irr bigint NOT NULL CHECK (shipping_irr >= 0),
      discount_irr bigint NOT NULL DEFAULT 0 CHECK (discount_irr BETWEEN 0 AND subtotal_irr),
      total_irr bigint GENERATED ALWAYS AS (subtotal_irr - discount_irr + shipping_irr) STORED,
      expires_at timestamptz NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE (user_id, request_key)
    );
    CREATE INDEX orders_pending_expiry_idx ON commerce.orders(expires_at) WHERE status = 'pending';

    CREATE TABLE commerce.order_items (
      order_id uuid REFERENCES commerce.orders(id),
      variant_id uuid REFERENCES commerce.variants(id),
      title text NOT NULL,
      sku text NOT NULL,
      quantity integer NOT NULL CHECK (quantity > 0),
      unit_price_irr bigint NOT NULL CHECK (unit_price_irr >= 0),
      PRIMARY KEY (order_id, variant_id)
    );

    CREATE TABLE commerce.payments (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      order_id uuid NOT NULL REFERENCES commerce.orders(id),
      provider text NOT NULL,
      authority text,
      reference text,
      amount_irr bigint NOT NULL CHECK (amount_irr >= 0),
      status text NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'paid', 'failed', 'review', 'refunded')),
      created_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE (provider, authority),
      UNIQUE (provider, reference)
    );
    CREATE INDEX payments_order_idx ON commerce.payments(order_id);
    CREATE UNIQUE INDEX payments_paid_order_idx ON commerce.payments(order_id) WHERE status = 'paid';

    CREATE TABLE commerce.shipments (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      order_id uuid NOT NULL REFERENCES commerce.orders(id),
      method text NOT NULL,
      tracking_code text,
      status text NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'shipped', 'delivered', 'returned', 'cancelled')),
      shipped_at timestamptz
    );
    CREATE INDEX shipments_order_idx ON commerce.shipments(order_id);
  `);
};

exports.down = (pgm) => {
  pgm.sql(`
    DROP TABLE commerce.shipments, commerce.payments, commerce.order_items, commerce.orders,
      commerce.cart_items, commerce.carts, commerce.addresses, commerce.customer_roles
  `);
};
