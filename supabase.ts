import { createClient } from '@supabase/supabase-js';

// ====================================================================================
// CONFIGURATION: HARDCODE YOUR KEYS HERE TO BYPASS THE SETTINGS UI
// ====================================================================================

// 1. Paste your 'anon' public key here (Found in Supabase -> Project Settings -> API)
// It is safe to put this in client-side code as it is protected by RLS.
const HARDCODED_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFmZnp2cm5iemFiY29rcXFyd2J2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTUzNTc2NjgsImV4cCI6MjA3MDkzMzY2OH0.PCSnC5E7sG7FvasHy_9DdwiN61xW0GzFROLzZ0bTVnc'; 

// 2. Your specific URL
const PROVIDED_URL = 'https://qffzvrnbzabcokqqrwbv.supabase.co';

// ====================================================================================

// Helper to safely access env vars (Fixes the "process is not defined" crash)
const getEnv = (key: string) => {
  try {
    // @ts-ignore
    if (typeof process !== 'undefined' && process.env && process.env[key]) {
      // @ts-ignore
      return process.env[key];
    }
  } catch (e) {}

  try {
    // @ts-ignore
    if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env[key]) {
      // @ts-ignore
      return import.meta.env[key];
    }
  } catch (e) {}
  
  return '';
};

// Logic: Env Var > Hardcoded > Provided Default
const supabaseUrl = getEnv('VITE_SUPABASE_URL') || PROVIDED_URL;

// Logic: Env Var > Hardcoded > LocalStorage > Default
const storedKey = typeof window !== 'undefined' ? localStorage.getItem('sharpedge_supabase_key') : '';
const supabaseAnonKey = getEnv('VITE_SUPABASE_ANON_KEY') || HARDCODED_ANON_KEY || storedKey || '';

// Create a single supabase client for interacting with your database
// We use a dummy token if missing to prevent the app from crashing immediately on load
export const supabase = createClient(
    supabaseUrl, 
    supabaseAnonKey || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.e30.needed' 
);

export const isSupabaseConfigured = () => {
    return supabaseUrl.length > 0 && supabaseAnonKey.length > 20;
};

export const setSupabaseKey = (key: string) => {
    localStorage.setItem('sharpedge_supabase_key', key);
    window.location.reload(); // Reload to re-initialize the client
};

export const getSupabaseUrl = () => supabaseUrl;