INSERT INTO customers (full_name, email)
SELECT
    'Alex Johnson' AS full_name,
    'alex@example.com' AS email
WHERE NOT EXISTS (
    SELECT 1
    FROM customers
    WHERE LOWER(BTRIM(email)) = LOWER('alex@example.com')
);

INSERT INTO customers (full_name, email)
SELECT
    'Sarah Williams' AS full_name,
    'sarah@example.com' AS email
WHERE NOT EXISTS (
    SELECT 1
    FROM customers
    WHERE LOWER(BTRIM(email)) = LOWER('sarah@example.com')
);

INSERT INTO
    events (
        name,
        venue,
        starts_at,
        capacity,
        seats_remaining,
        status
    )
SELECT
    'Tech Innovation Summit' AS event_name,
    'Yaounde Conference Centre' AS venue,
    '2027-02-15 09:00:00+01' AS starts_at,
    100 AS capacity,
    100 AS seats_remaining,
    'on_sale' AS event_status
WHERE NOT EXISTS (
    SELECT 1
    FROM events
    WHERE
        name = 'Tech Innovation Summit'
        AND venue = 'Yaounde Conference Centre'
);

INSERT INTO
    events (
        name,
        venue,
        starts_at,
        capacity,
        seats_remaining,
        status
    )
SELECT
    'Future Developers Conference' AS event_name,
    'Douala Grand Mall' AS venue,
    '2027-03-20 10:00:00+01' AS starts_at,
    50 AS capacity,
    50 AS seats_remaining,
    'on_sale' AS event_status
WHERE NOT EXISTS (
    SELECT 1
    FROM events
    WHERE
        name = 'Future Developers Conference'
        AND venue = 'Douala Grand Mall'
);
