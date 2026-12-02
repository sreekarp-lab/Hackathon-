CREATE TABLE public.profiles (
 id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 name text NOT NULL DEFAULT 'Your space' CHECK (char_length(btrim(name)) BETWEEN 1 AND 70),
 chronotype text NOT NULL DEFAULT 'Balanced' CHECK (chronotype IN ('Morning Peak', 'Balanced', 'Night Owl')),
 lunch_time text NOT NULL DEFAULT '13:00' CHECK (lunch_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
 medication_time text NOT NULL DEFAULT '09:00' CHECK (medication_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
 CHECK (lunch_time <= '23:15'),
 CHECK (medication_time <= '23:50'),
 CHECK (substring(lunch_time, 1, 2)::int * 60 + substring(lunch_time, 4, 2)::int + 45 <= substring(medication_time, 1, 2)::int * 60 + substring(medication_time, 4, 2)::int OR substring(medication_time, 1, 2)::int * 60 + substring(medication_time, 4, 2)::int + 10 <= substring(lunch_time, 1, 2)::int * 60 + substring(lunch_time, 4, 2)::int)
);
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own profile" ON public.profiles FOR SELECT TO authenticated USING ((select auth.uid()) = id);
CREATE POLICY "Update own profile" ON public.profiles FOR UPDATE TO authenticated USING ((select auth.uid()) = id) WITH CHECK ((select auth.uid()) = id);
CREATE FUNCTION public.create_signup_profile() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
 INSERT INTO public.profiles(id, name, chronotype, lunch_time, medication_time)
 VALUES (NEW.id, coalesce(nullif(btrim(NEW.raw_user_meta_data ->> 'name'), ''), 'Your space'), coalesce(NEW.raw_user_meta_data ->> 'chronotype', 'Balanced'), coalesce(NEW.raw_user_meta_data ->> 'lunch_time', '13:00'), coalesce(NEW.raw_user_meta_data ->> 'medication_time', '09:00'));
 RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.create_signup_profile() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER create_velmore_profile AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.create_signup_profile();