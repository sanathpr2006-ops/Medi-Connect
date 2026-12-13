import { LocalDataService } from './localService.js';
import { SupabaseDataService } from './supabaseService.js';
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
/**
 * Connected mode when both Supabase env vars are present; otherwise the
 * local demo store. The anon key is public by design — Row Level Security
 * is the boundary. Never add a service-role key to frontend env vars.
 */
export const dataService = supabaseUrl && supabaseAnonKey
    ? new SupabaseDataService(supabaseUrl, supabaseAnonKey)
    : new LocalDataService();
export const isDemoMode = dataService.mode === 'local';
export const DEMO_ACCOUNTS = [
    { role: 'Admin', email: 'admin@mediconnect.demo', password: 'Admin@9480' },
    { role: 'Doctor', email: 'doctor@mediconnect.demo', password: 'Doctor@9480' },
    { role: 'Patient', email: 'patient@mediconnect.demo', password: 'Patient@9480' },
];
