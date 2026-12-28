create table if not exists public.mascotas (
  codigo text primary key check (codigo ~ '^[A-Z2-9]{8}$'),
  datos jsonb not null check (octet_length(datos::text) < 400000),
  actualizado timestamptz default now()
);
alter table public.mascotas enable row level security;
drop policy if exists "admins gestionan mascotas" on public.mascotas;
create policy "admins gestionan mascotas" on public.mascotas for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- Ficha pública: una mascota por código y solo los campos permitidos
create or replace function public.get_mascota(p_codigo text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select (select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb)
          from jsonb_each(m.datos) e
          where e.key = any (array['nombre','foto','fotos','peso','nacimiento','s_personas','s_perros','s_gatos','s_miedo','perdida','especie','raza','sexo','edad','color','tamano','chip','senas','caracter','indicacion','ciudad','tel','emergencia','pubMed','pubNom'])
             or (m.datos ? 'pubMed' and e.key = any (array['especial','alergias','enfermedades','medicamentos','vet','vetTel']))
             or (m.datos ? 'pubNom' and e.key = 'dueno'))
  from public.mascotas m where m.codigo = upper(p_codigo);
$$;
revoke all on function public.get_mascota(text) from public;
grant execute on function public.get_mascota(text) to anon, authenticated;
