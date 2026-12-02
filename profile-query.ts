import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { profileSchema } from "./profile";

export const personalProfileQuery = queryOptions({
  queryKey: ["personal-profile"],
  queryFn: async () => {
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError || !auth.user) throw new Error("Please sign in again.");
    const { data, error } = await supabase.from("profiles").select("id, name, chronotype, lunch_time, medication_time").eq("id", auth.user.id).single();
    if (error || !data) throw new Error("Your profile could not be loaded. Please try again.");
    return profileSchema.parse({ id: data.id, name: data.name, email: auth.user.email, chronotype: data.chronotype, lunchTime: data.lunch_time, medicationTime: data.medication_time });
  },
});