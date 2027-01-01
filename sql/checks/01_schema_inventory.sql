-- Tables per schema (expect 10 tables across 5 schemas)
SELECT table_schema, table_name
FROM information_schema.tables
WHERE table_schema IN ('gaming','movies','tv','music','monitoring') AND table_type = 'BASE TABLE'
ORDER BY table_schema, table_name;

-- Columns
SELECT table_schema, table_name, column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema IN ('gaming','movies','tv','music','monitoring')
ORDER BY table_schema, table_name, ordinal_position;

-- Keys and constraints
SELECT conrelid::regclass AS table_name, conname, pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE connamespace::regnamespace::text IN ('gaming','movies','tv','music','monitoring')
ORDER BY 1, 2;
