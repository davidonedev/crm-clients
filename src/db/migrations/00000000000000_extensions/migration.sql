-- Extensões exigidas pela deduplicação: similaridade de nomes e remoção de acentos.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;
