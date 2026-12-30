// Generado con Supabase (generate_typescript_types). No editar a mano.
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      business_checks: {
        Row: {
          business_id: string
          checked_at: string
          id: string
          result: string
          source: string
          user_id: string | null
        }
        Insert: {
          business_id: string
          checked_at?: string
          id?: string
          result: string
          source: string
          user_id?: string | null
        }
        Update: {
          business_id?: string
          checked_at?: string
          id?: string
          result?: string
          source?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "business_checks_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_checks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      businesses: {
        Row: {
          address: string | null
          category: string | null
          created_at: string
          fsq_date_refreshed: string | null
          fsq_place_id: string | null
          id: string
          last_verified_at: string | null
          locality: string | null
          location: unknown
          name: string
          open_status: string
          refreshed_at: string | null
          region: string | null
          slug: string
          source: string
          status: string
        }
        Insert: {
          address?: string | null
          category?: string | null
          created_at?: string
          fsq_date_refreshed?: string | null
          fsq_place_id?: string | null
          id?: string
          last_verified_at?: string | null
          locality?: string | null
          location?: unknown
          name: string
          open_status?: string
          refreshed_at?: string | null
          region?: string | null
          slug: string
          source: string
          status?: string
        }
        Update: {
          address?: string | null
          category?: string | null
          created_at?: string
          fsq_date_refreshed?: string | null
          fsq_place_id?: string | null
          id?: string
          last_verified_at?: string | null
          locality?: string | null
          location?: unknown
          name?: string
          open_status?: string
          refreshed_at?: string | null
          region?: string | null
          slug?: string
          source?: string
          status?: string
        }
        Relationships: []
      }
      listings: {
        Row: {
          category: string
          contact: string
          created_at: string
          description: string
          expires_at: string
          id: string
          lat: number
          lng: number
          locality: string | null
          moderation_reason: string | null
          owner_id: string
          region: string
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          category: string
          contact: string
          created_at?: string
          description: string
          expires_at?: string
          id?: string
          lat: number
          lng: number
          locality?: string | null
          moderation_reason?: string | null
          owner_id: string
          region: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          category?: string
          contact?: string
          created_at?: string
          description?: string
          expires_at?: string
          id?: string
          lat?: number
          lng?: number
          locality?: string | null
          moderation_reason?: string | null
          owner_id?: string
          region?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "listings_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          id: string
          role: string
        }
        Insert: {
          created_at?: string
          id: string
          role?: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: string
        }
        Relationships: []
      }
      reports: {
        Row: {
          counts_for_hide: boolean
          created_at: string
          details: string | null
          id: string
          listing_id: string | null
          reason: string
          reporter_id: string | null
          resolved_at: string | null
          review_id: string | null
          status: string
        }
        Insert: {
          counts_for_hide?: boolean
          created_at?: string
          details?: string | null
          id?: string
          listing_id?: string | null
          reason: string
          reporter_id?: string | null
          resolved_at?: string | null
          review_id?: string | null
          status?: string
        }
        Update: {
          counts_for_hide?: boolean
          created_at?: string
          details?: string | null
          id?: string
          listing_id?: string | null
          reason?: string
          reporter_id?: string | null
          resolved_at?: string | null
          review_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "reviews"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          accommodation_cost_week: number | null
          accommodation_deducted: boolean | null
          accommodation_provided: boolean | null
          author_id: string
          business_id: string
          cash_no_receipt: boolean
          comment: string | null
          counts_88_days: string
          created_at: string
          employment_basis: string | null
          employment_type: string
          got_payslip: boolean
          hourly_rate: number | null
          id: string
          job_type: string | null
          moderation_reason: string | null
          paid_on_time: boolean | null
          pay_type: string
          payslip: string | null
          period_month: number | null
          period_year: number | null
          piece_rate: number | null
          piece_unit: string | null
          quarter: string | null
          rating_accommodation: number | null
          rating_conditions: number | null
          rating_pay: number | null
          rating_treatment: number | null
          role: string
          status: string
          super_paid: string | null
          tags: string[]
          trial_length: string | null
          unpaid_trial: boolean
          updated_at: string
          weekly_hours: number | null
        }
        Insert: {
          accommodation_cost_week?: number | null
          accommodation_deducted?: boolean | null
          accommodation_provided?: boolean | null
          author_id?: string
          business_id: string
          cash_no_receipt: boolean
          comment?: string | null
          counts_88_days: string
          created_at?: string
          employment_basis?: string | null
          employment_type: string
          got_payslip: boolean
          hourly_rate?: number | null
          id?: string
          job_type?: string | null
          moderation_reason?: string | null
          paid_on_time?: boolean | null
          pay_type: string
          payslip?: string | null
          period_month?: number | null
          period_year?: number | null
          piece_rate?: number | null
          piece_unit?: string | null
          quarter?: never
          rating_accommodation?: number | null
          rating_conditions?: number | null
          rating_pay?: number | null
          rating_treatment?: number | null
          role: string
          status?: string
          super_paid?: string | null
          tags?: string[]
          trial_length?: string | null
          unpaid_trial: boolean
          updated_at?: string
          weekly_hours?: number | null
        }
        Update: {
          accommodation_cost_week?: number | null
          accommodation_deducted?: boolean | null
          accommodation_provided?: boolean | null
          author_id?: string
          business_id?: string
          cash_no_receipt?: boolean
          comment?: string | null
          counts_88_days?: string
          created_at?: string
          employment_basis?: string | null
          employment_type?: string
          got_payslip?: boolean
          hourly_rate?: number | null
          id?: string
          job_type?: string | null
          moderation_reason?: string | null
          paid_on_time?: boolean | null
          pay_type?: string
          payslip?: string | null
          period_month?: number | null
          period_year?: number | null
          piece_rate?: number | null
          piece_unit?: string | null
          quarter?: never
          rating_accommodation?: number | null
          rating_conditions?: number | null
          rating_pay?: number | null
          rating_treatment?: number | null
          role?: string
          status?: string
          super_paid?: string | null
          tags?: string[]
          trial_length?: string | null
          unpaid_trial?: boolean
          updated_at?: string
          weekly_hours?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "reviews_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      business_review_stats: {
        Row: {
          accommodation_answered: number | null
          accommodation_deducted_count: number | null
          accommodation_yes: number | null
          avg_accommodation: number | null
          avg_accommodation_cost: number | null
          avg_conditions: number | null
          avg_hourly: number | null
          avg_pay: number | null
          avg_treatment: number | null
          business_id: string | null
          counts_88_applicable: number | null
          counts_88_yes: number | null
          hourly_count: number | null
          last_review_at: string | null
          min_hourly_casual: number | null
          min_hourly_other: number | null
          paid_on_time_answered: number | null
          paid_on_time_yes: number | null
          payslip_count: number | null
          review_count: number | null
          super_answered: number | null
          super_yes: number | null
          total_count: number | null
          unpaid_trial_count: number | null
          windowed: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "reviews_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      business_duplicate_nearby: {
        Args: {
          min_similarity?: number
          p_lat: number
          p_lng: number
          p_name: string
          radius_m?: number
        }
        Returns: boolean
      }
      businesses_in_bbox: {
        Args: {
          category_patterns?: string[]
          counts_88?: boolean
          max_lat: number
          max_lng: number
          max_results?: number
          min_lat: number
          min_lng: number
          only_reviewed?: boolean
          q?: string
        }
        Returns: {
          avg_conditions: number
          avg_pay: number
          avg_treatment: number
          category: string
          lat: number
          lng: number
          locality: string
          name: string
          region: string
          review_count: number
          slug: string
        }[]
      }
      expire_reports: { Args: { max_age?: string }; Returns: number }
      region_facts: {
        Args: { p_lat: number; p_lng: number; p_radius_m: number; p_tz: string }
        Returns: {
          cash_no_receipt: number
          counts_88: number
          payslip: number
          reports: number
        }[]
      }
      search_businesses: {
        Args: { max_results?: number; q: string }
        Returns: {
          category: string
          locality: string
          name: string
          region: string
          slug: string
        }[]
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
