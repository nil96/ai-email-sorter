import { createBrowserClient } from '@supabase/ssr'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

// Create a function to get a new client instance for client-side use with SSR support
export const createClientComponentClient = () => 
  createBrowserClient(supabaseUrl, supabaseAnonKey)

export type Database = {
  public: {
    Tables: {
      users: {
        Row: {
          id: string
          email: string
          name: string | null
          avatar_url: string | null
          created_at: string
        }
        Insert: {
          id?: string
          email: string
          name?: string | null
          avatar_url?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          email?: string
          name?: string | null
          avatar_url?: string | null
          created_at?: string
        }
      }
      categories: {
        Row: {
          id: string
          user_id: string
          name: string
          description: string
          embedding: number[] | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          name: string
          description: string
          embedding?: number[] | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          name?: string
          description?: string
          embedding?: number[] | null
          created_at?: string
        }
      }
      emails: {
        Row: {
          id: string
          user_id: string
          category_id: string | null
          gmail_id: string
          subject: string
          sender: string
          content: string
          ai_summary: string | null
          embedding: number[] | null
          created_at: string
          processed_at: string | null
        }
        Insert: {
          id?: string
          user_id: string
          category_id?: string | null
          gmail_id: string
          subject: string
          sender: string
          content: string
          ai_summary?: string | null
          embedding?: number[] | null
          created_at?: string
          processed_at?: string | null
        }
        Update: {
          id?: string
          user_id?: string
          category_id?: string | null
          gmail_id?: string
          subject?: string
          sender?: string
          content?: string
          ai_summary?: string | null
          embedding?: number[] | null
          created_at?: string
          processed_at?: string | null
        }
      }
    }
  }
}