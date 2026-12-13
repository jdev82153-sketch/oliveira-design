
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.https://nueobnbloeisvtokjvlg.supabase.co
const supabaseAnonKey = import.meta.env.sb_publishable_uhnJRJZanyznLybvfIo31Q_V3UuVWIH

export const supabase = createClient(
  supabaseUrl,
  supabaseAnonKey
)

