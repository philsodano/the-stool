import type { TownDataset } from "@/lib/types";
import { newarkDataset } from "./newark";

/**
 * Every launched (or coming-soon) college town. Adding a town = adding a dataset here
 * (for the local fallback) or inserting rows in Supabase via the admin dashboard.
 */
export const allTownDatasets: TownDataset[] = [newarkDataset];

export const DEFAULT_TOWN_SLUG = "newark-de";
