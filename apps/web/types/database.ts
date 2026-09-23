/**
 * Minimal Database types for Supabase client.
 * Replace with generated types: supabase gen types typescript --local
 */
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserRole = "customer" | "merchant" | "driver" | "admin";

export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          role: UserRole;
          phone: string | null;
          full_name: string | null;
          email: string | null;
          avatar_url: string | null;
          locale: string;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["users"]["Row"]> & { id: string };
        Update: Partial<Database["public"]["Tables"]["users"]["Row"]>;
      };
      customer_addresses: {
        Row: {
          id: string;
          user_id: string;
          label: string;
          address_line: string;
          city: string | null;
          location: unknown;
          is_default: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          label: string;
          address_line: string;
          city?: string;
          location: unknown;
          is_default?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["customer_addresses"]["Insert"]>;
      };
      merchants: {
        Row: {
          id: string;
          owner_user_id: string;
          business_name: string;
          business_name_ar: string | null;
          city: string;
          status: string;
          service_radius_km: number;
          delivery_fee_sar: number;
          logo_url: string | null;
          is_subscription_active: boolean;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
      };
      merchant_products: {
        Row: {
          id: string;
          merchant_id: string;
          is_available: boolean;
          stock_qty: number | null;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
      };
      categories: {
        Row: {
          id: string;
          slug: string;
          name_ar: string;
          name_en: string;
          is_active: boolean;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
      };
      orders: {
        Row: {
          id: string;
          order_number: string;
          customer_id: string;
          merchant_id: string;
          status: string;
          total_sar: number;
          created_at: string;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
      };
    };
    Views: Record<string, never>;
    Functions: {
      get_nearby_merchants: {
        Args: { user_lat: number; user_lng: number; max_results?: number };
        Returns: {
          id: string;
          business_name: string;
          city: string;
          service_radius_km: number;
          delivery_fee_sar: number;
          distance_km: number;
          logo_url: string | null;
        }[];
      };
      resolve_login_email_by_phone: {
        Args: { p_phone: string };
        Returns: string | null;
      };
      is_merchant_open: {
        Args: { p_merchant_id: string };
        Returns: boolean;
      };
      transfer_delivery_atomic: {
        Args: {
          p_order_id: string;
          p_new_driver_id: string;
          p_expected_delivery_id: string;
          p_expected_current_driver_id: string;
          p_history_note?: string | null;
        };
        Returns: {
          delivery_id: string;
          order_id: string;
          previous_driver_id: string;
          new_driver_id: string;
        }[];
      };
    };
    Enums: Record<string, never>;
  };
}
