-- Fase 8.3 (fix): el parseo "nombre + lugar" probaba el sufijo más largo con
-- tolerancia a typos antes que un sufijo más corto exacto:
-- "zqx cafe margaret river" → nombre "zqx" + lugar "cafe margaret river"
-- (similitud 0,75 con "margaret river").
-- Ahora: primero una pasada exacta (gana el sufijo exacto más largo); solo si
-- no hay, una pasada tolerante que elige la mejor similitud entre todos los
-- sufijos (en empate, el más largo). search_businesses no cambia.

create function private.match_locality_exact(place text, st text)
returns table (locality text, region text, centroid extensions.geography)
language sql
stable
rows 5
set search_path = ''
as $$
  select l.locality, l.region, l.centroid
  from private.localities l
  where l.name_norm = place
    and (st is null or l.region = st);
$$;

-- Typos ("margret river"): solo candidatos de 6+ caracteres y similitud ≥ 0,7.
-- Devuelve las localidades del candidato con mejor similitud y qué candidato
-- ganó (`place`), para separar el nombre.
create function private.match_locality_fuzzy(places text[], st text)
returns table (place text, locality text, region text, centroid extensions.geography)
language sql
stable
rows 5
set search_path = ''
as $$
  with ok as (
    select c.place, extensions.similarity(l.name_norm, c.place) as s,
      l.locality, l.region, l.centroid
    from unnest(places) as c(place)
    join private.localities l on l.name_norm operator(extensions.%) c.place
    where char_length(c.place) >= 6
      and (st is null or l.region = st)
      and extensions.similarity(l.name_norm, c.place) >= 0.7
  ),
  best as (
    select o.place, o.s
    from ok o
    order by o.s desc, char_length(o.place) desc
    limit 1
  )
  select o.place, o.locality, o.region, o.centroid
  from ok o
  join best b on b.place = o.place and b.s = o.s;
$$;

create or replace function private.parse_place_query(q text)
returns table (name_q text, region text, locality text, centroid extensions.geography)
language plpgsql
stable
rows 5
set search_path = ''
as $$
declare
  raw text := btrim(coalesce(q, ''));
  words text[];
  name_words text[];
  cands text[] := '{}';
  st text;
  n int;
  k int;
  rest text;
  found boolean := false;
  has_comma boolean := raw like '%,%';
begin
  if has_comma then
    -- Con coma: el lugar es lo que va después de la última coma.
    name_words := string_to_array(nullif(private.norm(regexp_replace(raw, ',[^,]*$', '')), ''), ' ');
    words := string_to_array(nullif(private.norm(substring(raw from ',([^,]*)$')), ''), ' ');
  else
    words := string_to_array(nullif(private.norm(raw), ''), ' ');
  end if;
  n := coalesce(array_length(words, 1), 0);

  -- Estado al final ("… richmond vic", "… perth western australia").
  for k in reverse least(3, n)..1 loop
    st := private.au_state(array_to_string(words[n - k + 1:n], ' '));
    if st is not null then
      words := words[1:n - k];
      n := n - k;
      exit;
    end if;
  end loop;

  if has_comma then
    rest := coalesce(array_to_string(name_words, ' '), '');
    if char_length(rest) < 2 then
      return;
    end if;
    if n > 0 then
      for name_q, region, locality, centroid in
        select rest, m.region, m.locality, m.centroid
        from private.match_locality_exact(array_to_string(words, ' '), st) m
      loop
        found := true;
        return next;
      end loop;
      if found then
        return;
      end if;
      for name_q, region, locality, centroid in
        select rest, m.region, m.locality, m.centroid
        from private.match_locality_fuzzy(array[array_to_string(words, ' ')], st) m
      loop
        found := true;
        return next;
      end loop;
      if found then
        return;
      end if;
    end if;
  else
    -- Pasada exacta: el sufijo más largo (3, 2 o 1 palabras) que sea una localidad.
    for k in reverse least(3, n - 1)..1 loop
      rest := array_to_string(words[1:n - k], ' ');
      continue when char_length(rest) < 2;
      cands := cands || array_to_string(words[n - k + 1:n], ' ');
      for name_q, region, locality, centroid in
        select rest, m.region, m.locality, m.centroid
        from private.match_locality_exact(array_to_string(words[n - k + 1:n], ' '), st) m
      loop
        found := true;
        return next;
      end loop;
      if found then
        return;
      end if;
    end loop;

    -- Pasada tolerante: la mejor similitud entre los mismos sufijos.
    for name_q, region, locality, centroid in
      select
        array_to_string(words[1:n - coalesce(array_length(string_to_array(m.place, ' '), 1), 0)], ' '),
        m.region, m.locality, m.centroid
      from private.match_locality_fuzzy(cands, st) m
    loop
      found := true;
      return next;
    end loop;
    if found then
      return;
    end if;
    rest := array_to_string(words, ' ');
  end if;

  -- Solo estado: bonus por región.
  if st is not null and char_length(coalesce(rest, '')) >= 2 then
    return query select rest, st, null::text, null::extensions.geography;
  end if;
end;
$$;

drop function private.match_locality(text, text);

revoke execute on function private.match_locality_exact(text, text) from public;
revoke execute on function private.match_locality_fuzzy(text[], text) from public;
