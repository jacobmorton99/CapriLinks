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
    PostgrestVersion: "14.5"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      activated_services: {
        Row: {
          activated_at: string | null
          business_ai_profile_id: string
          created_at: string
          id: string
          location_id: string
          organization_id: string
          paused_at: string | null
          profile_revision_id: string
          service_type: Database["public"]["Enums"]["activated_service_type"]
          settings: Json
          status: Database["public"]["Enums"]["activated_service_status"]
          subscription_id: string | null
          updated_at: string
        }
        Insert: {
          activated_at?: string | null
          business_ai_profile_id: string
          created_at?: string
          id?: string
          location_id: string
          organization_id: string
          paused_at?: string | null
          profile_revision_id: string
          service_type: Database["public"]["Enums"]["activated_service_type"]
          settings?: Json
          status?: Database["public"]["Enums"]["activated_service_status"]
          subscription_id?: string | null
          updated_at?: string
        }
        Update: {
          activated_at?: string | null
          business_ai_profile_id?: string
          created_at?: string
          id?: string
          location_id?: string
          organization_id?: string
          paused_at?: string | null
          profile_revision_id?: string
          service_type?: Database["public"]["Enums"]["activated_service_type"]
          settings?: Json
          status?: Database["public"]["Enums"]["activated_service_status"]
          subscription_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "activated_services_business_ai_profile_id_fkey"
            columns: ["business_ai_profile_id"]
            isOneToOne: false
            referencedRelation: "business_ai_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activated_services_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activated_services_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activated_services_profile_revision_id_fkey"
            columns: ["profile_revision_id"]
            isOneToOne: false
            referencedRelation: "business_ai_profile_revisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activated_services_profile_tenant_fk"
            columns: [
              "business_ai_profile_id",
              "organization_id",
              "location_id",
            ]
            isOneToOne: false
            referencedRelation: "business_ai_profiles"
            referencedColumns: ["id", "organization_id", "location_id"]
          },
          {
            foreignKeyName: "activated_services_revision_tenant_fk"
            columns: [
              "profile_revision_id",
              "business_ai_profile_id",
              "organization_id",
              "location_id",
            ]
            isOneToOne: false
            referencedRelation: "business_ai_profile_revisions"
            referencedColumns: [
              "id",
              "business_ai_profile_id",
              "organization_id",
              "location_id",
            ]
          },
          {
            foreignKeyName: "activated_services_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activated_services_subscription_tenant_fk"
            columns: ["subscription_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id", "organization_id"]
          },
        ]
      }
      ai_knowledge_sources: {
        Row: {
          approved_for_ai: boolean
          content: Json
          created_at: string
          health: Database["public"]["Enums"]["ai_knowledge_health"]
          id: string
          last_reviewed_at: string | null
          location_id: string
          metadata: Json
          organization_id: string
          origin: Database["public"]["Enums"]["ai_knowledge_source_origin"]
          priority: number
          profile_revision_id: string | null
          source_reference: string | null
          source_type: Database["public"]["Enums"]["ai_knowledge_source_type"]
          status: Database["public"]["Enums"]["ai_knowledge_source_status"]
          summary: string | null
          title: string
          updated_at: string
        }
        Insert: {
          approved_for_ai?: boolean
          content?: Json
          created_at?: string
          health?: Database["public"]["Enums"]["ai_knowledge_health"]
          id?: string
          last_reviewed_at?: string | null
          location_id: string
          metadata?: Json
          organization_id: string
          origin?: Database["public"]["Enums"]["ai_knowledge_source_origin"]
          priority?: number
          profile_revision_id?: string | null
          source_reference?: string | null
          source_type: Database["public"]["Enums"]["ai_knowledge_source_type"]
          status?: Database["public"]["Enums"]["ai_knowledge_source_status"]
          summary?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          approved_for_ai?: boolean
          content?: Json
          created_at?: string
          health?: Database["public"]["Enums"]["ai_knowledge_health"]
          id?: string
          last_reviewed_at?: string | null
          location_id?: string
          metadata?: Json
          organization_id?: string
          origin?: Database["public"]["Enums"]["ai_knowledge_source_origin"]
          priority?: number
          profile_revision_id?: string | null
          source_reference?: string | null
          source_type?: Database["public"]["Enums"]["ai_knowledge_source_type"]
          status?: Database["public"]["Enums"]["ai_knowledge_source_status"]
          summary?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_knowledge_sources_location_tenant_fk"
            columns: ["location_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id", "organization_id"]
          },
          {
            foreignKeyName: "ai_knowledge_sources_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_knowledge_sources_profile_revision_id_fkey"
            columns: ["profile_revision_id"]
            isOneToOne: false
            referencedRelation: "business_ai_profile_revisions"
            referencedColumns: ["id"]
          },
        ]
      }
      alert_events: {
        Row: {
          alert_key: string
          context: Json
          created_at: string
          description: string
          id: string
          resolved_at: string | null
          resolved_by: string | null
          severity: string
          title: string
        }
        Insert: {
          alert_key: string
          context?: Json
          created_at?: string
          description: string
          id?: string
          resolved_at?: string | null
          resolved_by?: string | null
          severity: string
          title: string
        }
        Update: {
          alert_key?: string
          context?: Json
          created_at?: string
          description?: string
          id?: string
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          title?: string
        }
        Relationships: []
      }
      billing_events: {
        Row: {
          actor_user_id: string | null
          created_at: string
          event_type: string
          id: string
          metadata: Json
          new_status: Database["public"]["Enums"]["subscription_status"] | null
          organization_id: string
          previous_status: Database["public"]["Enums"]["subscription_status"] | null
          subscription_id: string | null
        }
        Insert: {
          actor_user_id?: string | null
          created_at?: string
          event_type: string
          id?: string
          metadata?: Json
          new_status?: Database["public"]["Enums"]["subscription_status"] | null
          organization_id: string
          previous_status?: Database["public"]["Enums"]["subscription_status"] | null
          subscription_id?: string | null
        }
        Update: {
          actor_user_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          metadata?: Json
          new_status?: Database["public"]["Enums"]["subscription_status"] | null
          organization_id?: string
          previous_status?: Database["public"]["Enums"]["subscription_status"] | null
          subscription_id?: string | null
        }
        Relationships: []
      }
      billing_plans: {
        Row: {
          activation_fee_cents: number
          billing_interval: string
          created_at: string
          entitlements_template: Json
          id: string
          is_active: boolean
          location_limit: number | null
          name: string
          package: Database["public"]["Enums"]["activated_service_type"]
          plan_code: string
          recurring_price_cents: number
          scope: Database["public"]["Enums"]["subscription_scope"]
          seat_limit: number | null
          sort_order: number
          updated_at: string
        }
        Insert: {
          activation_fee_cents?: number
          billing_interval: string
          created_at?: string
          entitlements_template?: Json
          id?: string
          is_active?: boolean
          location_limit?: number | null
          name: string
          package: Database["public"]["Enums"]["activated_service_type"]
          plan_code: string
          recurring_price_cents?: number
          scope: Database["public"]["Enums"]["subscription_scope"]
          seat_limit?: number | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          activation_fee_cents?: number
          billing_interval?: string
          created_at?: string
          entitlements_template?: Json
          id?: string
          is_active?: boolean
          location_limit?: number | null
          name?: string
          package?: Database["public"]["Enums"]["activated_service_type"]
          plan_code?: string
          recurring_price_cents?: number
          scope?: Database["public"]["Enums"]["subscription_scope"]
          seat_limit?: number | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      api_keys: {
        Row: {
          created_at: string
          created_by: string | null
          expires_at: string | null
          id: string
          key_prefix: string
          last_used_at: string | null
          location_id: string | null
          name: string
          organization_id: string | null
          revoked_at: string | null
          scopes: string[]
          secret_hash: string
          status: Database["public"]["Enums"]["api_key_status"]
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          key_prefix: string
          last_used_at?: string | null
          location_id?: string | null
          name: string
          organization_id?: string | null
          revoked_at?: string | null
          scopes?: string[]
          secret_hash: string
          status?: Database["public"]["Enums"]["api_key_status"]
        }
        Update: {
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          key_prefix?: string
          last_used_at?: string | null
          location_id?: string | null
          name?: string
          organization_id?: string | null
          revoked_at?: string | null
          scopes?: string[]
          secret_hash?: string
          status?: Database["public"]["Enums"]["api_key_status"]
        }
        Relationships: [
          {
            foreignKeyName: "api_keys_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "api_keys_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_user_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
          ip_address: unknown
          location_id: string | null
          metadata: Json
          organization_id: string | null
          user_agent: string | null
        }
        Insert: {
          action: string
          actor_user_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
          ip_address?: unknown
          location_id?: string | null
          metadata?: Json
          organization_id?: string | null
          user_agent?: string | null
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          ip_address?: unknown
          location_id?: string | null
          metadata?: Json
          organization_id?: string | null
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_logs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_activation_approvals: {
        Row: {
          approved_at: string
          approved_by: string
          business_ai_profile_id: string
          configuration_hash: string
          configuration_snapshot: Json
          id: string
          location_id: string
          managed_activation_id: string
          organization_id: string
          phone_routing_setup_id: string
          profile_revision_id: string
          statement_version: string
          target_subscription_id: string
        }
        Insert: {
          approved_at?: string
          approved_by: string
          business_ai_profile_id: string
          configuration_hash: string
          configuration_snapshot: Json
          id?: string
          location_id: string
          managed_activation_id: string
          organization_id: string
          phone_routing_setup_id: string
          profile_revision_id: string
          statement_version: string
          target_subscription_id: string
        }
        Update: {
          approved_at?: string
          approved_by?: string
          business_ai_profile_id?: string
          configuration_hash?: string
          configuration_snapshot?: Json
          id?: string
          location_id?: string
          managed_activation_id?: string
          organization_id?: string
          phone_routing_setup_id?: string
          profile_revision_id?: string
          statement_version?: string
          target_subscription_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_activation_approvals_managed_activation_id_fkey"
            columns: ["managed_activation_id"]
            isOneToOne: false
            referencedRelation: "managed_activations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_activation_approvals_revision_tenant_fk"
            columns: [
              "profile_revision_id",
              "business_ai_profile_id",
              "organization_id",
              "location_id",
            ]
            isOneToOne: false
            referencedRelation: "business_ai_profile_revisions"
            referencedColumns: [
              "id",
              "business_ai_profile_id",
              "organization_id",
              "location_id",
            ]
          },
          {
            foreignKeyName: "customer_activation_approvals_subscription_tenant_fk"
            columns: ["target_subscription_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id", "organization_id"]
          },
          {
            foreignKeyName: "customer_activation_approvals_phone_setup_tenant_fk"
            columns: [
              "phone_routing_setup_id",
              "organization_id",
              "location_id",
            ]
            isOneToOne: false
            referencedRelation: "phone_routing_setups"
            referencedColumns: ["id", "organization_id", "location_id"]
          },
        ]
      }
      business_ai_profile_revisions: {
        Row: {
          ai_prescreen: Json | null
          approved_at: string | null
          approved_by: string | null
          business_ai_profile_id: string
          business_information: Json
          change_summary: string | null
          communication_rules: Json
          created_at: string
          created_by: string | null
          crm_rules: Json
          escalation_rules: Json
          faqs: Json
          greeting: string | null
          hours: Json
          id: string
          knowledge_sources: Json
          lead_qualification_rules: Json
          location_id: string
          organization_id: string
          policies: Json
          primary_goal: string | null
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          scheduling_rules: Json
          service_areas: Json
          services: Json
          staff_directory: Json
          status: Database["public"]["Enums"]["profile_revision_status"]
          submitted_at: string | null
          submitted_by: string | null
          updated_at: string
          version_number: number
          workflow_rules: Json
        }
        Insert: {
          ai_prescreen?: Json | null
          approved_at?: string | null
          approved_by?: string | null
          business_ai_profile_id: string
          business_information?: Json
          change_summary?: string | null
          communication_rules?: Json
          created_at?: string
          created_by?: string | null
          crm_rules?: Json
          escalation_rules?: Json
          faqs?: Json
          greeting?: string | null
          hours?: Json
          id?: string
          knowledge_sources?: Json
          lead_qualification_rules?: Json
          location_id: string
          organization_id: string
          policies?: Json
          primary_goal?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          scheduling_rules?: Json
          service_areas?: Json
          services?: Json
          staff_directory?: Json
          status?: Database["public"]["Enums"]["profile_revision_status"]
          submitted_at?: string | null
          submitted_by?: string | null
          updated_at?: string
          version_number: number
          workflow_rules?: Json
        }
        Update: {
          ai_prescreen?: Json | null
          approved_at?: string | null
          approved_by?: string | null
          business_ai_profile_id?: string
          business_information?: Json
          change_summary?: string | null
          communication_rules?: Json
          created_at?: string
          created_by?: string | null
          crm_rules?: Json
          escalation_rules?: Json
          faqs?: Json
          greeting?: string | null
          hours?: Json
          id?: string
          knowledge_sources?: Json
          lead_qualification_rules?: Json
          location_id?: string
          organization_id?: string
          policies?: Json
          primary_goal?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          scheduling_rules?: Json
          service_areas?: Json
          services?: Json
          staff_directory?: Json
          status?: Database["public"]["Enums"]["profile_revision_status"]
          submitted_at?: string | null
          submitted_by?: string | null
          updated_at?: string
          version_number?: number
          workflow_rules?: Json
        }
        Relationships: [
          {
            foreignKeyName: "business_ai_profile_revisions_business_ai_profile_id_fkey"
            columns: ["business_ai_profile_id"]
            isOneToOne: false
            referencedRelation: "business_ai_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_ai_profile_revisions_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_ai_profile_revisions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_revisions_profile_tenant_fk"
            columns: [
              "business_ai_profile_id",
              "organization_id",
              "location_id",
            ]
            isOneToOne: false
            referencedRelation: "business_ai_profiles"
            referencedColumns: ["id", "organization_id", "location_id"]
          },
        ]
      }
      business_ai_profiles: {
        Row: {
          approved_revision_id: string | null
          business_name: string
          created_at: string
          current_revision_id: string | null
          id: string
          location_id: string
          organization_id: string
          profile_health: Database["public"]["Enums"]["profile_health_status"]
          profile_strength: number
          status: Database["public"]["Enums"]["profile_status"]
          updated_at: string
          working_revision_id: string | null
        }
        Insert: {
          approved_revision_id?: string | null
          business_name: string
          created_at?: string
          current_revision_id?: string | null
          id?: string
          location_id: string
          organization_id: string
          profile_health?: Database["public"]["Enums"]["profile_health_status"]
          profile_strength?: number
          status?: Database["public"]["Enums"]["profile_status"]
          updated_at?: string
          working_revision_id?: string | null
        }
        Update: {
          approved_revision_id?: string | null
          business_name?: string
          created_at?: string
          current_revision_id?: string | null
          id?: string
          location_id?: string
          organization_id?: string
          profile_health?: Database["public"]["Enums"]["profile_health_status"]
          profile_strength?: number
          status?: Database["public"]["Enums"]["profile_status"]
          updated_at?: string
          working_revision_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "business_ai_profiles_approved_revision_fk"
            columns: ["approved_revision_id"]
            isOneToOne: false
            referencedRelation: "business_ai_profile_revisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_ai_profiles_current_revision_fk"
            columns: ["current_revision_id"]
            isOneToOne: false
            referencedRelation: "business_ai_profile_revisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_ai_profiles_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: true
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_ai_profiles_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_ai_profiles_working_revision_id_fkey"
            columns: ["working_revision_id"]
            isOneToOne: false
            referencedRelation: "business_ai_profile_revisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_location_tenant_fk"
            columns: ["location_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id", "organization_id"]
          },
        ]
      }
      communication_assets: {
        Row: {
          byte_size: number | null
          checksum_sha256: string | null
          communication_endpoint_id: string | null
          created_at: string
          id: string
          location_id: string
          media_type: string
          metadata: Json
          organization_id: string
          provider_asset_id: string | null
          provider_key: string | null
          retention_expires_at: string | null
          scan_status: string
          status: Database["public"]["Enums"]["communication_asset_status"]
          storage_bucket: string | null
          storage_path: string | null
          updated_at: string
        }
        Insert: {
          byte_size?: number | null
          checksum_sha256?: string | null
          communication_endpoint_id?: string | null
          created_at?: string
          id?: string
          location_id: string
          media_type: string
          metadata?: Json
          organization_id: string
          provider_asset_id?: string | null
          provider_key?: string | null
          retention_expires_at?: string | null
          scan_status?: string
          status?: Database["public"]["Enums"]["communication_asset_status"]
          storage_bucket?: string | null
          storage_path?: string | null
          updated_at?: string
        }
        Update: {
          byte_size?: number | null
          checksum_sha256?: string | null
          communication_endpoint_id?: string | null
          created_at?: string
          id?: string
          location_id?: string
          media_type?: string
          metadata?: Json
          organization_id?: string
          provider_asset_id?: string | null
          provider_key?: string | null
          retention_expires_at?: string | null
          scan_status?: string
          status?: Database["public"]["Enums"]["communication_asset_status"]
          storage_bucket?: string | null
          storage_path?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "communication_assets_endpoint_tenant_fk"
            columns: [
              "communication_endpoint_id",
              "organization_id",
              "location_id",
            ]
            isOneToOne: false
            referencedRelation: "communication_endpoints"
            referencedColumns: ["id", "organization_id", "location_id"]
          },
          {
            foreignKeyName: "communication_assets_location_tenant_fk"
            columns: ["location_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id", "organization_id"]
          },
          {
            foreignKeyName: "communication_assets_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      call_intake_records: {
        Row: {
          call_session_id: string
          callback_number: string | null
          caller_name: string | null
          conversation_id: string | null
          created_at: string
          id: string
          location_id: string
          organization_id: string
          profile_revision_id: string | null
          reason_for_call: string | null
          role_id: string
          role_lab_run_id: string | null
          service_location: string | null
          service_requested: string | null
          status: string
          structured_data: Json
          summary: string | null
          transcript: string
          updated_at: string
          urgency: string | null
        }
        Insert: {
          call_session_id: string
          callback_number?: string | null
          caller_name?: string | null
          conversation_id?: string | null
          created_at?: string
          id?: string
          location_id: string
          organization_id: string
          profile_revision_id?: string | null
          reason_for_call?: string | null
          role_id?: string
          role_lab_run_id?: string | null
          service_location?: string | null
          service_requested?: string | null
          status?: string
          structured_data?: Json
          summary?: string | null
          transcript: string
          updated_at?: string
          urgency?: string | null
        }
        Update: {
          call_session_id?: string
          callback_number?: string | null
          caller_name?: string | null
          conversation_id?: string | null
          created_at?: string
          id?: string
          location_id?: string
          organization_id?: string
          profile_revision_id?: string | null
          reason_for_call?: string | null
          role_id?: string
          role_lab_run_id?: string | null
          service_location?: string | null
          service_requested?: string | null
          status?: string
          structured_data?: Json
          summary?: string | null
          transcript?: string
          updated_at?: string
          urgency?: string | null
        }
        Relationships: []
      }
      call_sessions: {
        Row: {
          agent_id: string | null
          assistant_config_fingerprint: string | null
          assistant_request_latency_ms: number | null
          business_ai_profile_id: string | null
          call_type: Database["public"]["Enums"]["call_session_type"] | null
          communication_endpoint_id: string
          contact_id: string | null
          conversation_id: string | null
          correlation_id: string
          created_at: string
          deployment_version: string | null
          effective_capabilities: Json
          ended_at: string | null
          from_address: string
          id: string
          intake_data: Json
          location_id: string
          model: string | null
          organization_id: string
          owner_team: string | null
          package_id: string | null
          profile_revision_id: string | null
          prompt_version: string | null
          provider_call_id: string
          provider_key: string
          role_id: string | null
          role_lab_run_id: string | null
          runtime_component: string | null
          started_at: string
          status: Database["public"]["Enums"]["call_session_status"]
          summary: string | null
          to_address: string
          transcript: string | null
          transfer_destination: string | null
          updated_at: string
          webhook_authenticated: boolean
        }
        Insert: {
          agent_id?: string | null
          assistant_config_fingerprint?: string | null
          assistant_request_latency_ms?: number | null
          business_ai_profile_id?: string | null
          call_type?: Database["public"]["Enums"]["call_session_type"] | null
          communication_endpoint_id: string
          contact_id?: string | null
          conversation_id?: string | null
          correlation_id?: string
          created_at?: string
          deployment_version?: string | null
          effective_capabilities?: Json
          ended_at?: string | null
          from_address: string
          id?: string
          intake_data?: Json
          location_id: string
          model?: string | null
          organization_id: string
          owner_team?: string | null
          package_id?: string | null
          profile_revision_id?: string | null
          prompt_version?: string | null
          provider_call_id: string
          provider_key: string
          role_id?: string | null
          role_lab_run_id?: string | null
          runtime_component?: string | null
          started_at?: string
          status?: Database["public"]["Enums"]["call_session_status"]
          summary?: string | null
          to_address: string
          transcript?: string | null
          transfer_destination?: string | null
          updated_at?: string
          webhook_authenticated?: boolean
        }
        Update: {
          agent_id?: string | null
          assistant_config_fingerprint?: string | null
          assistant_request_latency_ms?: number | null
          business_ai_profile_id?: string | null
          call_type?: Database["public"]["Enums"]["call_session_type"] | null
          communication_endpoint_id?: string
          contact_id?: string | null
          conversation_id?: string | null
          correlation_id?: string
          created_at?: string
          deployment_version?: string | null
          effective_capabilities?: Json
          ended_at?: string | null
          from_address?: string
          id?: string
          intake_data?: Json
          location_id?: string
          model?: string | null
          organization_id?: string
          owner_team?: string | null
          package_id?: string | null
          profile_revision_id?: string | null
          prompt_version?: string | null
          provider_call_id?: string
          provider_key?: string
          role_id?: string | null
          role_lab_run_id?: string | null
          runtime_component?: string | null
          started_at?: string
          status?: Database["public"]["Enums"]["call_session_status"]
          summary?: string | null
          to_address?: string
          transcript?: string | null
          transfer_destination?: string | null
          updated_at?: string
          webhook_authenticated?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "call_sessions_business_ai_profile_id_fkey"
            columns: ["business_ai_profile_id"]
            isOneToOne: false
            referencedRelation: "business_ai_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "call_sessions_communication_endpoint_id_fkey"
            columns: ["communication_endpoint_id"]
            isOneToOne: false
            referencedRelation: "communication_endpoints"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "call_sessions_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "call_sessions_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "call_sessions_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "call_sessions_location_tenant_fk"
            columns: ["location_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id", "organization_id"]
          },
          {
            foreignKeyName: "call_sessions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "call_sessions_profile_revision_id_fkey"
            columns: ["profile_revision_id"]
            isOneToOne: false
            referencedRelation: "business_ai_profile_revisions"
            referencedColumns: ["id"]
          },
        ]
      }
      communication_consents: {
        Row: {
          channel: Database["public"]["Enums"]["conversation_channel"]
          contact_channel_identity_id: string
          contact_id: string
          created_at: string
          effective_at: string
          evidence: Json
          expires_at: string | null
          id: string
          location_id: string
          organization_id: string
          purpose: Database["public"]["Enums"]["communication_consent_purpose"]
          source: string
          status: Database["public"]["Enums"]["communication_consent_status"]
          superseded_at: string | null
        }
        Insert: {
          channel: Database["public"]["Enums"]["conversation_channel"]
          contact_channel_identity_id: string
          contact_id: string
          created_at?: string
          effective_at?: string
          evidence?: Json
          expires_at?: string | null
          id?: string
          location_id: string
          organization_id: string
          purpose: Database["public"]["Enums"]["communication_consent_purpose"]
          source: string
          status: Database["public"]["Enums"]["communication_consent_status"]
          superseded_at?: string | null
        }
        Update: {
          channel?: Database["public"]["Enums"]["conversation_channel"]
          contact_channel_identity_id?: string
          contact_id?: string
          created_at?: string
          effective_at?: string
          evidence?: Json
          expires_at?: string | null
          id?: string
          location_id?: string
          organization_id?: string
          purpose?: Database["public"]["Enums"]["communication_consent_purpose"]
          source?: string
          status?: Database["public"]["Enums"]["communication_consent_status"]
          superseded_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "communication_consents_contact_tenant_fk"
            columns: ["contact_id", "organization_id", "location_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id", "organization_id", "location_id"]
          },
          {
            foreignKeyName: "communication_consents_identity_channel_fk"
            columns: [
              "contact_channel_identity_id",
              "contact_id",
              "organization_id",
              "location_id",
              "channel",
            ]
            isOneToOne: false
            referencedRelation: "contact_channel_identities"
            referencedColumns: [
              "id",
              "contact_id",
              "organization_id",
              "location_id",
              "channel",
            ]
          },
          {
            foreignKeyName: "communication_consents_identity_tenant_fk"
            columns: [
              "contact_channel_identity_id",
              "organization_id",
              "location_id",
            ]
            isOneToOne: false
            referencedRelation: "contact_channel_identities"
            referencedColumns: ["id", "organization_id", "location_id"]
          },
          {
            foreignKeyName: "communication_consents_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      communication_endpoints: {
        Row: {
          activated_service_id: string
          capabilities: Json
          channel: Database["public"]["Enums"]["conversation_channel"]
          created_at: string
          display_name: string | null
          external_reference: string | null
          id: string
          integration_connection_id: string
          location_id: string
          normalized_address: string
          organization_id: string
          provider_account_reference: string | null
          provider_key: string
          status: Database["public"]["Enums"]["communication_endpoint_status"]
          updated_at: string
        }
        Insert: {
          activated_service_id: string
          capabilities?: Json
          channel: Database["public"]["Enums"]["conversation_channel"]
          created_at?: string
          display_name?: string | null
          external_reference?: string | null
          id?: string
          integration_connection_id: string
          location_id: string
          normalized_address: string
          organization_id: string
          provider_account_reference?: string | null
          provider_key: string
          status?: Database["public"]["Enums"]["communication_endpoint_status"]
          updated_at?: string
        }
        Update: {
          activated_service_id?: string
          capabilities?: Json
          channel?: Database["public"]["Enums"]["conversation_channel"]
          created_at?: string
          display_name?: string | null
          external_reference?: string | null
          id?: string
          integration_connection_id?: string
          location_id?: string
          normalized_address?: string
          organization_id?: string
          provider_account_reference?: string | null
          provider_key?: string
          status?: Database["public"]["Enums"]["communication_endpoint_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "communication_endpoints_connection_tenant_provider_fk"
            columns: [
              "integration_connection_id",
              "organization_id",
              "location_id",
              "provider_key",
            ]
            isOneToOne: false
            referencedRelation: "integration_connections"
            referencedColumns: [
              "id",
              "organization_id",
              "location_id",
              "provider_key",
            ]
          },
          {
            foreignKeyName: "communication_endpoints_location_tenant_fk"
            columns: ["location_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id", "organization_id"]
          },
          {
            foreignKeyName: "communication_endpoints_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communication_endpoints_service_tenant_fk"
            columns: ["activated_service_id", "organization_id", "location_id"]
            isOneToOne: false
            referencedRelation: "activated_services"
            referencedColumns: ["id", "organization_id", "location_id"]
          },
        ]
      }
      communication_outbox: {
        Row: {
          aggregate_id: string
          aggregate_type: string
          attempt_count: number
          available_at: string
          created_at: string
          event_type: string
          id: string
          idempotency_key: string
          last_error: string | null
          location_id: string
          locked_at: string | null
          locked_by: string | null
          max_attempts: number
          organization_id: string
          payload: Json
          processed_at: string | null
          status: Database["public"]["Enums"]["communication_outbox_status"]
          updated_at: string
        }
        Insert: {
          aggregate_id: string
          aggregate_type: string
          attempt_count?: number
          available_at?: string
          created_at?: string
          event_type: string
          id?: string
          idempotency_key: string
          last_error?: string | null
          location_id: string
          locked_at?: string | null
          locked_by?: string | null
          max_attempts?: number
          organization_id: string
          payload?: Json
          processed_at?: string | null
          status?: Database["public"]["Enums"]["communication_outbox_status"]
          updated_at?: string
        }
        Update: {
          aggregate_id?: string
          aggregate_type?: string
          attempt_count?: number
          available_at?: string
          created_at?: string
          event_type?: string
          id?: string
          idempotency_key?: string
          last_error?: string | null
          location_id?: string
          locked_at?: string | null
          locked_by?: string | null
          max_attempts?: number
          organization_id?: string
          payload?: Json
          processed_at?: string | null
          status?: Database["public"]["Enums"]["communication_outbox_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "communication_outbox_location_tenant_fk"
            columns: ["location_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id", "organization_id"]
          },
          {
            foreignKeyName: "communication_outbox_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_addresses: {
        Row: {
          address_type: Database["public"]["Enums"]["communication_address_type"]
          contact_id: string
          created_at: string
          display_address: string | null
          id: string
          location_id: string
          metadata: Json
          normalized_address: string
          organization_id: string
          updated_at: string
          verified_at: string | null
        }
        Insert: {
          address_type: Database["public"]["Enums"]["communication_address_type"]
          contact_id: string
          created_at?: string
          display_address?: string | null
          id?: string
          location_id: string
          metadata?: Json
          normalized_address: string
          organization_id: string
          updated_at?: string
          verified_at?: string | null
        }
        Update: {
          address_type?: Database["public"]["Enums"]["communication_address_type"]
          contact_id?: string
          created_at?: string
          display_address?: string | null
          id?: string
          location_id?: string
          metadata?: Json
          normalized_address?: string
          organization_id?: string
          updated_at?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contact_addresses_contact_tenant_fk"
            columns: ["contact_id", "organization_id", "location_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id", "organization_id", "location_id"]
          },
          {
            foreignKeyName: "contact_addresses_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_channel_identities: {
        Row: {
          channel: Database["public"]["Enums"]["conversation_channel"]
          contact_address_id: string
          contact_id: string
          created_at: string
          display_address: string | null
          id: string
          is_primary: boolean
          location_id: string
          metadata: Json
          normalized_address: string
          organization_id: string
          updated_at: string
          verified_at: string | null
        }
        Insert: {
          channel: Database["public"]["Enums"]["conversation_channel"]
          contact_address_id: string
          contact_id: string
          created_at?: string
          display_address?: string | null
          id?: string
          is_primary?: boolean
          location_id: string
          metadata?: Json
          normalized_address: string
          organization_id: string
          updated_at?: string
          verified_at?: string | null
        }
        Update: {
          channel?: Database["public"]["Enums"]["conversation_channel"]
          contact_address_id?: string
          contact_id?: string
          created_at?: string
          display_address?: string | null
          id?: string
          is_primary?: boolean
          location_id?: string
          metadata?: Json
          normalized_address?: string
          organization_id?: string
          updated_at?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contact_channel_identities_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_identities_address_tenant_contact_fk"
            columns: [
              "contact_address_id",
              "contact_id",
              "organization_id",
              "location_id",
            ]
            isOneToOne: false
            referencedRelation: "contact_addresses"
            referencedColumns: [
              "id",
              "contact_id",
              "organization_id",
              "location_id",
            ]
          },
          {
            foreignKeyName: "contact_identities_contact_tenant_fk"
            columns: ["contact_id", "organization_id", "location_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id", "organization_id", "location_id"]
          },
        ]
      }
      contacts: {
        Row: {
          created_at: string
          display_name: string | null
          id: string
          location_id: string
          metadata: Json
          organization_id: string
          status: Database["public"]["Enums"]["contact_status"]
          timezone: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          display_name?: string | null
          id?: string
          location_id: string
          metadata?: Json
          organization_id: string
          status?: Database["public"]["Enums"]["contact_status"]
          timezone?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          id?: string
          location_id?: string
          metadata?: Json
          organization_id?: string
          status?: Database["public"]["Enums"]["contact_status"]
          timezone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contacts_location_tenant_fk"
            columns: ["location_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id", "organization_id"]
          },
          {
            foreignKeyName: "contacts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_assignments: {
        Row: {
          assigned_by: string | null
          assigned_user_id: string
          conversation_id: string
          created_at: string
          ended_at: string | null
          id: string
          location_id: string
          organization_id: string
          reason: string | null
          started_at: string
        }
        Insert: {
          assigned_by?: string | null
          assigned_user_id: string
          conversation_id: string
          created_at?: string
          ended_at?: string | null
          id?: string
          location_id: string
          organization_id: string
          reason?: string | null
          started_at?: string
        }
        Update: {
          assigned_by?: string | null
          assigned_user_id?: string
          conversation_id?: string
          created_at?: string
          ended_at?: string | null
          id?: string
          location_id?: string
          organization_id?: string
          reason?: string | null
          started_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_assignments_conversation_tenant_fk"
            columns: ["conversation_id", "organization_id", "location_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id", "organization_id", "location_id"]
          },
          {
            foreignKeyName: "conversation_assignments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          activated_service_id: string | null
          assigned_to: string | null
          business_ai_profile_id: string | null
          channel: Database["public"]["Enums"]["conversation_channel"]
          closed_at: string | null
          communication_endpoint_id: string | null
          contact_id: string
          created_at: string
          customer_email: string | null
          customer_name: string
          customer_phone: string | null
          external_thread_id: string | null
          first_message_at: string | null
          id: string
          last_activity_at: string
          location_id: string
          organization_id: string
          status: Database["public"]["Enums"]["conversation_status"]
          summary: string | null
          thread_key: string
          thread_metadata: Json
          unread_count: number
          updated_at: string
        }
        Insert: {
          activated_service_id?: string | null
          assigned_to?: string | null
          business_ai_profile_id?: string | null
          channel: Database["public"]["Enums"]["conversation_channel"]
          closed_at?: string | null
          communication_endpoint_id?: string | null
          contact_id: string
          created_at?: string
          customer_email?: string | null
          customer_name: string
          customer_phone?: string | null
          external_thread_id?: string | null
          first_message_at?: string | null
          id?: string
          last_activity_at?: string
          location_id: string
          organization_id: string
          status?: Database["public"]["Enums"]["conversation_status"]
          summary?: string | null
          thread_key: string
          thread_metadata?: Json
          unread_count?: number
          updated_at?: string
        }
        Update: {
          activated_service_id?: string | null
          assigned_to?: string | null
          business_ai_profile_id?: string | null
          channel?: Database["public"]["Enums"]["conversation_channel"]
          closed_at?: string | null
          communication_endpoint_id?: string | null
          contact_id?: string
          created_at?: string
          customer_email?: string | null
          customer_name?: string
          customer_phone?: string | null
          external_thread_id?: string | null
          first_message_at?: string | null
          id?: string
          last_activity_at?: string
          location_id?: string
          organization_id?: string
          status?: Database["public"]["Enums"]["conversation_status"]
          summary?: string | null
          thread_key?: string
          thread_metadata?: Json
          unread_count?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_activated_service_id_fkey"
            columns: ["activated_service_id"]
            isOneToOne: false
            referencedRelation: "activated_services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_business_ai_profile_id_fkey"
            columns: ["business_ai_profile_id"]
            isOneToOne: false
            referencedRelation: "business_ai_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_contact_tenant_fk"
            columns: ["contact_id", "organization_id", "location_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id", "organization_id", "location_id"]
          },
          {
            foreignKeyName: "conversations_endpoint_channel_fk"
            columns: [
              "communication_endpoint_id",
              "organization_id",
              "location_id",
              "channel",
            ]
            isOneToOne: false
            referencedRelation: "communication_endpoints"
            referencedColumns: [
              "id",
              "organization_id",
              "location_id",
              "channel",
            ]
          },
          {
            foreignKeyName: "conversations_endpoint_tenant_fk"
            columns: [
              "communication_endpoint_id",
              "organization_id",
              "location_id",
            ]
            isOneToOne: false
            referencedRelation: "communication_endpoints"
            referencedColumns: ["id", "organization_id", "location_id"]
          },
          {
            foreignKeyName: "conversations_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_onboarding_setups: {
        Row: {
          business_ai_profile_id: string
          completed_at: string
          location_id: string
          organization_id: string
          profile_revision_id: string
          selected_package: string
          user_id: string
        }
        Insert: {
          business_ai_profile_id: string
          completed_at?: string
          location_id: string
          organization_id: string
          profile_revision_id: string
          selected_package: string
          user_id: string
        }
        Update: {
          business_ai_profile_id?: string
          completed_at?: string
          location_id?: string
          organization_id?: string
          profile_revision_id?: string
          selected_package?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_onboarding_setups_business_ai_profile_id_fkey"
            columns: ["business_ai_profile_id"]
            isOneToOne: true
            referencedRelation: "business_ai_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_onboarding_setups_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: true
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_onboarding_setups_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_onboarding_setups_profile_revision_id_fkey"
            columns: ["profile_revision_id"]
            isOneToOne: true
            referencedRelation: "business_ai_profile_revisions"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_attempts: {
        Row: {
          attempt_number: number
          communication_endpoint_id: string
          created_at: string
          delivered_at: string | null
          error_category: string | null
          error_code: string | null
          error_detail: string | null
          failed_at: string | null
          id: string
          location_id: string
          message_id: string
          next_retry_at: string | null
          organization_id: string
          provider_key: string
          provider_message_id: string | null
          sent_at: string | null
          status: Database["public"]["Enums"]["delivery_attempt_status"]
          submitted_at: string | null
          updated_at: string
        }
        Insert: {
          attempt_number: number
          communication_endpoint_id: string
          created_at?: string
          delivered_at?: string | null
          error_category?: string | null
          error_code?: string | null
          error_detail?: string | null
          failed_at?: string | null
          id?: string
          location_id: string
          message_id: string
          next_retry_at?: string | null
          organization_id: string
          provider_key: string
          provider_message_id?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["delivery_attempt_status"]
          submitted_at?: string | null
          updated_at?: string
        }
        Update: {
          attempt_number?: number
          communication_endpoint_id?: string
          created_at?: string
          delivered_at?: string | null
          error_category?: string | null
          error_code?: string | null
          error_detail?: string | null
          failed_at?: string | null
          id?: string
          location_id?: string
          message_id?: string
          next_retry_at?: string | null
          organization_id?: string
          provider_key?: string
          provider_message_id?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["delivery_attempt_status"]
          submitted_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "delivery_attempts_endpoint_tenant_fk"
            columns: [
              "communication_endpoint_id",
              "organization_id",
              "location_id",
            ]
            isOneToOne: false
            referencedRelation: "communication_endpoints"
            referencedColumns: ["id", "organization_id", "location_id"]
          },
          {
            foreignKeyName: "delivery_attempts_message_tenant_fk"
            columns: ["message_id", "organization_id", "location_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id", "organization_id", "location_id"]
          },
          {
            foreignKeyName: "delivery_attempts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      email_deliveries: {
        Row: {
          attempt_number: number
          attempted_at: string
          error_code: string | null
          error_message: string | null
          id: string
          outbox_id: string
          provider_message_id: string | null
          provider_name: string | null
          response_metadata: Json | null
          status: Database["public"]["Enums"]["email_delivery_status"]
        }
        Insert: {
          attempt_number: number
          attempted_at?: string
          error_code?: string | null
          error_message?: string | null
          id?: string
          outbox_id: string
          provider_message_id?: string | null
          provider_name?: string | null
          response_metadata?: Json | null
          status: Database["public"]["Enums"]["email_delivery_status"]
        }
        Update: {
          attempt_number?: number
          attempted_at?: string
          error_code?: string | null
          error_message?: string | null
          id?: string
          outbox_id?: string
          provider_message_id?: string | null
          provider_name?: string | null
          response_metadata?: Json | null
          status?: Database["public"]["Enums"]["email_delivery_status"]
        }
        Relationships: [
          {
            foreignKeyName: "email_deliveries_outbox_id_fkey"
            columns: ["outbox_id"]
            isOneToOne: false
            referencedRelation: "email_outbox"
            referencedColumns: ["id"]
          },
        ]
      }
      email_events: {
        Row: {
          delivery_id: string | null
          event_data: Json
          event_type: Database["public"]["Enums"]["email_event_type"]
          id: string
          occurred_at: string
          outbox_id: string | null
          provider_message_id: string | null
          provider_name: string
          received_at: string
        }
        Insert: {
          delivery_id?: string | null
          event_data?: Json
          event_type: Database["public"]["Enums"]["email_event_type"]
          id?: string
          occurred_at: string
          outbox_id?: string | null
          provider_message_id?: string | null
          provider_name: string
          received_at?: string
        }
        Update: {
          delivery_id?: string | null
          event_data?: Json
          event_type?: Database["public"]["Enums"]["email_event_type"]
          id?: string
          occurred_at?: string
          outbox_id?: string | null
          provider_message_id?: string | null
          provider_name?: string
          received_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_events_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "email_deliveries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_events_outbox_id_fkey"
            columns: ["outbox_id"]
            isOneToOne: false
            referencedRelation: "email_outbox"
            referencedColumns: ["id"]
          },
        ]
      }
      email_outbox: {
        Row: {
          actor_user_id: string | null
          attempt_count: number
          created_at: string
          dead_lettered_at: string | null
          email_type: Database["public"]["Enums"]["email_type"]
          failure_classification: Database["public"]["Enums"]["email_failure_classification"] | null
          id: string
          idempotency_key: string
          last_attempted_at: string | null
          last_error: string | null
          lease_token: string | null
          leased_until: string | null
          location_id: string | null
          max_attempts: number
          metadata: Json
          next_attempt_at: string
          organization_id: string | null
          recipient_email: string
          recipient_name: string | null
          reply_to: string | null
          sent_at: string | null
          status: Database["public"]["Enums"]["email_outbox_status"]
          template_key: string
          template_variables: Json
          updated_at: string
        }
        Insert: {
          actor_user_id?: string | null
          attempt_count?: number
          created_at?: string
          dead_lettered_at?: string | null
          email_type: Database["public"]["Enums"]["email_type"]
          failure_classification?: Database["public"]["Enums"]["email_failure_classification"] | null
          id?: string
          idempotency_key: string
          last_attempted_at?: string | null
          last_error?: string | null
          lease_token?: string | null
          leased_until?: string | null
          location_id?: string | null
          max_attempts?: number
          metadata?: Json
          next_attempt_at?: string
          organization_id?: string | null
          recipient_email: string
          recipient_name?: string | null
          reply_to?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["email_outbox_status"]
          template_key: string
          template_variables?: Json
          updated_at?: string
        }
        Update: {
          actor_user_id?: string | null
          attempt_count?: number
          created_at?: string
          dead_lettered_at?: string | null
          email_type?: Database["public"]["Enums"]["email_type"]
          failure_classification?: Database["public"]["Enums"]["email_failure_classification"] | null
          id?: string
          idempotency_key?: string
          last_attempted_at?: string | null
          last_error?: string | null
          lease_token?: string | null
          leased_until?: string | null
          location_id?: string | null
          max_attempts?: number
          metadata?: Json
          next_attempt_at?: string
          organization_id?: string | null
          recipient_email?: string
          recipient_name?: string | null
          reply_to?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["email_outbox_status"]
          template_key?: string
          template_variables?: Json
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_outbox_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_outbox_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      email_suppressions: {
        Row: {
          created_at: string
          email_address: string
          id: string
          notes: string | null
          reason: Database["public"]["Enums"]["email_suppression_reason"]
          source_event_id: string | null
        }
        Insert: {
          created_at?: string
          email_address: string
          id?: string
          notes?: string | null
          reason: Database["public"]["Enums"]["email_suppression_reason"]
          source_event_id?: string | null
        }
        Update: {
          created_at?: string
          email_address?: string
          id?: string
          notes?: string | null
          reason?: Database["public"]["Enums"]["email_suppression_reason"]
          source_event_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "email_suppressions_source_event_id_fkey"
            columns: ["source_event_id"]
            isOneToOne: false
            referencedRelation: "email_events"
            referencedColumns: ["id"]
          },
        ]
      }
      email_templates: {
        Row: {
          created_at: string
          email_type: Database["public"]["Enums"]["email_type"]
          html_body_template: string
          id: string
          is_active: boolean
          subject_template: string
          template_key: string
          text_body_template: string
          updated_at: string
          version: number
        }
        Insert: {
          created_at?: string
          email_type: Database["public"]["Enums"]["email_type"]
          html_body_template: string
          id?: string
          is_active?: boolean
          subject_template: string
          template_key: string
          text_body_template: string
          updated_at?: string
          version?: number
        }
        Update: {
          created_at?: string
          email_type?: Database["public"]["Enums"]["email_type"]
          html_body_template?: string
          id?: string
          is_active?: boolean
          subject_template?: string
          template_key?: string
          text_body_template?: string
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      feature_flags: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          display_name: string
          enabled: boolean
          environment: Database["public"]["Enums"]["feature_flag_environment"]
          id: string
          key: string
          location_id: string | null
          organization_id: string | null
          rules: Json
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          display_name: string
          enabled?: boolean
          environment?: Database["public"]["Enums"]["feature_flag_environment"]
          id?: string
          key: string
          location_id?: string | null
          organization_id?: string | null
          rules?: Json
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          display_name?: string
          enabled?: boolean
          environment?: Database["public"]["Enums"]["feature_flag_environment"]
          id?: string
          key?: string
          location_id?: string | null
          organization_id?: string | null
          rules?: Json
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "feature_flags_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feature_flags_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      health_check_snapshots: {
        Row: {
          check_name: string
          checked_at: string
          details: Json
          id: string
          message: string | null
          status: Database["public"]["Enums"]["health_status"]
        }
        Insert: {
          check_name: string
          checked_at?: string
          details?: Json
          id?: string
          message?: string | null
          status: Database["public"]["Enums"]["health_status"]
        }
        Update: {
          check_name?: string
          checked_at?: string
          details?: Json
          id?: string
          message?: string | null
          status?: Database["public"]["Enums"]["health_status"]
        }
        Relationships: []
      }
      integration_connections: {
        Row: {
          configuration: Json
          connection_status: Database["public"]["Enums"]["integration_connection_status"]
          created_at: string
          display_name: string
          external_account_reference: string | null
          health_status: Database["public"]["Enums"]["health_status"]
          id: string
          last_sync_at: string | null
          last_test_at: string | null
          location_id: string | null
          organization_id: string | null
          provider_key: string
          purpose: string
          secret_reference: string | null
          updated_at: string
        }
        Insert: {
          configuration?: Json
          connection_status?: Database["public"]["Enums"]["integration_connection_status"]
          created_at?: string
          display_name: string
          external_account_reference?: string | null
          health_status?: Database["public"]["Enums"]["health_status"]
          id?: string
          last_sync_at?: string | null
          last_test_at?: string | null
          location_id?: string | null
          organization_id?: string | null
          provider_key: string
          purpose: string
          secret_reference?: string | null
          updated_at?: string
        }
        Update: {
          configuration?: Json
          connection_status?: Database["public"]["Enums"]["integration_connection_status"]
          created_at?: string
          display_name?: string
          external_account_reference?: string | null
          health_status?: Database["public"]["Enums"]["health_status"]
          id?: string
          last_sync_at?: string | null
          last_test_at?: string | null
          location_id?: string | null
          organization_id?: string | null
          provider_key?: string
          purpose?: string
          secret_reference?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "integration_connections_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "integration_connections_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_line_items: {
        Row: {
          created_at: string
          description: string
          id: string
          invoice_id: string
          line_type: string
          metadata: Json
          quantity: number
          total_cents: number
          unit_amount_cents: number
        }
        Insert: {
          created_at?: string
          description: string
          id?: string
          invoice_id: string
          line_type: string
          metadata?: Json
          quantity?: number
          total_cents?: number
          unit_amount_cents?: number
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          invoice_id?: string
          line_type?: string
          metadata?: Json
          quantity?: number
          total_cents?: number
          unit_amount_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoice_line_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          amount_cents: number
          created_at: string
          currency: string
          due_date: string | null
          id: string
          invoice_number: string
          invoice_type: string
          metadata: Json
          organization_id: string
          paid_at: string | null
          period_end: string | null
          period_start: string | null
          provider_invoice_id: string | null
          status: string
          subscription_id: string | null
          updated_at: string
        }
        Insert: {
          amount_cents?: number
          created_at?: string
          currency?: string
          due_date?: string | null
          id?: string
          invoice_number: string
          invoice_type: string
          metadata?: Json
          organization_id: string
          paid_at?: string | null
          period_end?: string | null
          period_start?: string | null
          provider_invoice_id?: string | null
          status?: string
          subscription_id?: string | null
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          currency?: string
          due_date?: string | null
          id?: string
          invoice_number?: string
          invoice_type?: string
          metadata?: Json
          organization_id?: string
          paid_at?: string | null
          period_end?: string | null
          period_start?: string | null
          provider_invoice_id?: string | null
          status?: string
          subscription_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          assigned_to: string | null
          business_ai_profile_id: string | null
          conversation_id: string | null
          created_at: string
          estimated_value: number | null
          id: string
          location_id: string
          name: string
          next_step: string | null
          organization_id: string
          source: string
          stage: Database["public"]["Enums"]["lead_stage"]
          updated_at: string
        }
        Insert: {
          assigned_to?: string | null
          business_ai_profile_id?: string | null
          conversation_id?: string | null
          created_at?: string
          estimated_value?: number | null
          id?: string
          location_id: string
          name: string
          next_step?: string | null
          organization_id: string
          source: string
          stage?: Database["public"]["Enums"]["lead_stage"]
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          business_ai_profile_id?: string | null
          conversation_id?: string | null
          created_at?: string
          estimated_value?: number | null
          id?: string
          location_id?: string
          name?: string
          next_step?: string | null
          organization_id?: string
          source?: string
          stage?: Database["public"]["Enums"]["lead_stage"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "leads_business_ai_profile_id_fkey"
            columns: ["business_ai_profile_id"]
            isOneToOne: false
            referencedRelation: "business_ai_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_conversation_tenant_fk"
            columns: ["conversation_id", "organization_id", "location_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id", "organization_id", "location_id"]
          },
          {
            foreignKeyName: "leads_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_location_tenant_fk"
            columns: ["location_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id", "organization_id"]
          },
          {
            foreignKeyName: "leads_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_profile_tenant_fk"
            columns: [
              "business_ai_profile_id",
              "organization_id",
              "location_id",
            ]
            isOneToOne: false
            referencedRelation: "business_ai_profiles"
            referencedColumns: ["id", "organization_id", "location_id"]
          },
        ]
      }
      location_memberships: {
        Row: {
          created_at: string
          id: string
          location_id: string
          organization_id: string
          role: Database["public"]["Enums"]["organization_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          location_id: string
          organization_id: string
          role?: Database["public"]["Enums"]["organization_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          location_id?: string
          organization_id?: string
          role?: Database["public"]["Enums"]["organization_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "location_memberships_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "location_memberships_location_tenant_fk"
            columns: ["location_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id", "organization_id"]
          },
          {
            foreignKeyName: "location_memberships_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      locations: {
        Row: {
          address_line_1: string | null
          address_line_2: string | null
          city: string | null
          country: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          organization_id: string
          phone: string | null
          postal_code: string | null
          region: string | null
          timezone: string
          updated_at: string
        }
        Insert: {
          address_line_1?: string | null
          address_line_2?: string | null
          city?: string | null
          country?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          organization_id: string
          phone?: string | null
          postal_code?: string | null
          region?: string | null
          timezone?: string
          updated_at?: string
        }
        Update: {
          address_line_1?: string | null
          address_line_2?: string | null
          city?: string | null
          country?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          organization_id?: string
          phone?: string | null
          postal_code?: string | null
          region?: string | null
          timezone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "locations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      managed_activations: {
        Row: {
          active_profile_revision_id: string | null
          business_ai_profile_id: string
          checklist: Json
          confidence_score: number | null
          created_at: string
          go_live_at: string | null
          id: string
          location_id: string
          notes: string | null
          organization_id: string
          owner_user_id: string | null
          profile_health_score: number | null
          profile_revision_id: string
          status: Database["public"]["Enums"]["activation_status"]
          target_subscription_id: string | null
          updated_at: string
        }
        Insert: {
          active_profile_revision_id?: string | null
          business_ai_profile_id: string
          checklist?: Json
          confidence_score?: number | null
          created_at?: string
          go_live_at?: string | null
          id?: string
          location_id: string
          notes?: string | null
          organization_id: string
          owner_user_id?: string | null
          profile_health_score?: number | null
          profile_revision_id: string
          status?: Database["public"]["Enums"]["activation_status"]
          target_subscription_id?: string | null
          updated_at?: string
        }
        Update: {
          active_profile_revision_id?: string | null
          business_ai_profile_id?: string
          checklist?: Json
          confidence_score?: number | null
          created_at?: string
          go_live_at?: string | null
          id?: string
          location_id?: string
          notes?: string | null
          organization_id?: string
          owner_user_id?: string | null
          profile_health_score?: number | null
          profile_revision_id?: string
          status?: Database["public"]["Enums"]["activation_status"]
          target_subscription_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "managed_activations_active_profile_revision_id_fkey"
            columns: ["active_profile_revision_id"]
            isOneToOne: false
            referencedRelation: "business_ai_profile_revisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "managed_activations_active_revision_tenant_fk"
            columns: [
              "active_profile_revision_id",
              "business_ai_profile_id",
              "organization_id",
              "location_id",
            ]
            isOneToOne: false
            referencedRelation: "business_ai_profile_revisions"
            referencedColumns: [
              "id",
              "business_ai_profile_id",
              "organization_id",
              "location_id",
            ]
          },
          {
            foreignKeyName: "managed_activations_business_ai_profile_id_fkey"
            columns: ["business_ai_profile_id"]
            isOneToOne: false
            referencedRelation: "business_ai_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "managed_activations_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "managed_activations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "managed_activations_profile_revision_id_fkey"
            columns: ["profile_revision_id"]
            isOneToOne: false
            referencedRelation: "business_ai_profile_revisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "managed_activations_profile_tenant_fk"
            columns: [
              "business_ai_profile_id",
              "organization_id",
              "location_id",
            ]
            isOneToOne: false
            referencedRelation: "business_ai_profiles"
            referencedColumns: ["id", "organization_id", "location_id"]
          },
          {
            foreignKeyName: "managed_activations_revision_tenant_fk"
            columns: [
              "profile_revision_id",
              "business_ai_profile_id",
              "organization_id",
              "location_id",
            ]
            isOneToOne: false
            referencedRelation: "business_ai_profile_revisions"
            referencedColumns: [
              "id",
              "business_ai_profile_id",
              "organization_id",
              "location_id",
            ]
          },
          {
            foreignKeyName: "managed_activations_target_subscription_id_fkey"
            columns: ["target_subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      message_parts: {
        Row: {
          communication_asset_id: string | null
          content: string | null
          content_language: string | null
          created_at: string
          id: string
          location_id: string
          message_id: string
          metadata: Json
          organization_id: string
          part_type: Database["public"]["Enums"]["message_part_type"]
          sequence_number: number
        }
        Insert: {
          communication_asset_id?: string | null
          content?: string | null
          content_language?: string | null
          created_at?: string
          id?: string
          location_id: string
          message_id: string
          metadata?: Json
          organization_id: string
          part_type: Database["public"]["Enums"]["message_part_type"]
          sequence_number: number
        }
        Update: {
          communication_asset_id?: string | null
          content?: string | null
          content_language?: string | null
          created_at?: string
          id?: string
          location_id?: string
          message_id?: string
          metadata?: Json
          organization_id?: string
          part_type?: Database["public"]["Enums"]["message_part_type"]
          sequence_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "message_parts_asset_tenant_fk"
            columns: [
              "communication_asset_id",
              "organization_id",
              "location_id",
            ]
            isOneToOne: false
            referencedRelation: "communication_assets"
            referencedColumns: ["id", "organization_id", "location_id"]
          },
          {
            foreignKeyName: "message_parts_message_tenant_fk"
            columns: ["message_id", "organization_id", "location_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id", "organization_id", "location_id"]
          },
          {
            foreignKeyName: "message_parts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          actor_metadata: Json
          actor_reference: string | null
          actor_type: Database["public"]["Enums"]["communication_actor_type"]
          body: string | null
          business_ai_profile_id: string | null
          channel: Database["public"]["Enums"]["conversation_channel"]
          communication_endpoint_id: string | null
          consent_purpose: Database["public"]["Enums"]["communication_consent_purpose"]
          contact_channel_identity_id: string
          contact_id: string
          conversation_id: string
          created_at: string
          direction: Database["public"]["Enums"]["message_direction"]
          id: string
          location_id: string
          metadata: Json
          occurred_at: string
          organization_id: string
          profile_revision_id: string | null
          provider_event_id: string | null
          sender_type: Database["public"]["Enums"]["message_sender_type"]
          sender_user_id: string | null
          status: Database["public"]["Enums"]["message_status"]
        }
        Insert: {
          actor_metadata?: Json
          actor_reference?: string | null
          actor_type: Database["public"]["Enums"]["communication_actor_type"]
          body?: string | null
          business_ai_profile_id?: string | null
          channel: Database["public"]["Enums"]["conversation_channel"]
          communication_endpoint_id?: string | null
          consent_purpose?: Database["public"]["Enums"]["communication_consent_purpose"]
          contact_channel_identity_id: string
          contact_id: string
          conversation_id: string
          created_at?: string
          direction: Database["public"]["Enums"]["message_direction"]
          id?: string
          location_id: string
          metadata?: Json
          occurred_at?: string
          organization_id: string
          profile_revision_id?: string | null
          provider_event_id?: string | null
          sender_type: Database["public"]["Enums"]["message_sender_type"]
          sender_user_id?: string | null
          status: Database["public"]["Enums"]["message_status"]
        }
        Update: {
          actor_metadata?: Json
          actor_reference?: string | null
          actor_type?: Database["public"]["Enums"]["communication_actor_type"]
          body?: string | null
          business_ai_profile_id?: string | null
          channel?: Database["public"]["Enums"]["conversation_channel"]
          communication_endpoint_id?: string | null
          consent_purpose?: Database["public"]["Enums"]["communication_consent_purpose"]
          contact_channel_identity_id?: string
          contact_id?: string
          conversation_id?: string
          created_at?: string
          direction?: Database["public"]["Enums"]["message_direction"]
          id?: string
          location_id?: string
          metadata?: Json
          occurred_at?: string
          organization_id?: string
          profile_revision_id?: string | null
          provider_event_id?: string | null
          sender_type?: Database["public"]["Enums"]["message_sender_type"]
          sender_user_id?: string | null
          status?: Database["public"]["Enums"]["message_status"]
        }
        Relationships: [
          {
            foreignKeyName: "messages_contact_tenant_fk"
            columns: ["contact_id", "organization_id", "location_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id", "organization_id", "location_id"]
          },
          {
            foreignKeyName: "messages_conversation_channel_fk"
            columns: [
              "conversation_id",
              "contact_id",
              "organization_id",
              "location_id",
              "channel",
            ]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: [
              "id",
              "contact_id",
              "organization_id",
              "location_id",
              "channel",
            ]
          },
          {
            foreignKeyName: "messages_conversation_tenant_fk"
            columns: ["conversation_id", "organization_id", "location_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id", "organization_id", "location_id"]
          },
          {
            foreignKeyName: "messages_endpoint_channel_fk"
            columns: [
              "communication_endpoint_id",
              "organization_id",
              "location_id",
              "channel",
            ]
            isOneToOne: false
            referencedRelation: "communication_endpoints"
            referencedColumns: [
              "id",
              "organization_id",
              "location_id",
              "channel",
            ]
          },
          {
            foreignKeyName: "messages_endpoint_tenant_fk"
            columns: [
              "communication_endpoint_id",
              "organization_id",
              "location_id",
            ]
            isOneToOne: false
            referencedRelation: "communication_endpoints"
            referencedColumns: ["id", "organization_id", "location_id"]
          },
          {
            foreignKeyName: "messages_identity_channel_fk"
            columns: [
              "contact_channel_identity_id",
              "contact_id",
              "organization_id",
              "location_id",
              "channel",
            ]
            isOneToOne: false
            referencedRelation: "contact_channel_identities"
            referencedColumns: [
              "id",
              "contact_id",
              "organization_id",
              "location_id",
              "channel",
            ]
          },
          {
            foreignKeyName: "messages_identity_tenant_fk"
            columns: [
              "contact_channel_identity_id",
              "organization_id",
              "location_id",
            ]
            isOneToOne: false
            referencedRelation: "contact_channel_identities"
            referencedColumns: ["id", "organization_id", "location_id"]
          },
          {
            foreignKeyName: "messages_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_profile_tenant_fk"
            columns: [
              "business_ai_profile_id",
              "organization_id",
              "location_id",
            ]
            isOneToOne: false
            referencedRelation: "business_ai_profiles"
            referencedColumns: ["id", "organization_id", "location_id"]
          },
          {
            foreignKeyName: "messages_provider_event_tenant_fk"
            columns: ["provider_event_id", "organization_id", "location_id"]
            isOneToOne: false
            referencedRelation: "provider_events"
            referencedColumns: ["id", "organization_id", "location_id"]
          },
          {
            foreignKeyName: "messages_revision_tenant_fk"
            columns: [
              "profile_revision_id",
              "business_ai_profile_id",
              "organization_id",
              "location_id",
            ]
            isOneToOne: false
            referencedRelation: "business_ai_profile_revisions"
            referencedColumns: [
              "id",
              "business_ai_profile_id",
              "organization_id",
              "location_id",
            ]
          },
        ]
      }
      notifications: {
        Row: {
          action_url: string | null
          business_ai_profile_id: string | null
          created_at: string
          deduplication_key: string | null
          detail: string
          id: string
          location_id: string
          metadata: Json
          organization_id: string
          recipient_user_id: string | null
          requires_review: boolean
          reviewed_at: string | null
          title: string
          type: Database["public"]["Enums"]["notification_type"]
        }
        Insert: {
          action_url?: string | null
          business_ai_profile_id?: string | null
          created_at?: string
          deduplication_key?: string | null
          detail: string
          id?: string
          location_id: string
          metadata?: Json
          organization_id: string
          recipient_user_id?: string | null
          requires_review?: boolean
          reviewed_at?: string | null
          title: string
          type: Database["public"]["Enums"]["notification_type"]
        }
        Update: {
          action_url?: string | null
          business_ai_profile_id?: string | null
          created_at?: string
          deduplication_key?: string | null
          detail?: string
          id?: string
          location_id?: string
          metadata?: Json
          organization_id?: string
          recipient_user_id?: string | null
          requires_review?: boolean
          reviewed_at?: string | null
          title?: string
          type?: Database["public"]["Enums"]["notification_type"]
        }
        Relationships: [
          {
            foreignKeyName: "notifications_business_ai_profile_id_fkey"
            columns: ["business_ai_profile_id"]
            isOneToOne: false
            referencedRelation: "business_ai_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      observability_events: {
        Row: {
          context: Json
          created_at: string
          event_type: string
          id: string
          location_id: string | null
          message: string
          organization_id: string | null
          severity: string
          source: string
          trace_id: string | null
        }
        Insert: {
          context?: Json
          created_at?: string
          event_type: string
          id?: string
          location_id?: string | null
          message: string
          organization_id?: string | null
          severity: string
          source: string
          trace_id?: string | null
        }
        Update: {
          context?: Json
          created_at?: string
          event_type?: string
          id?: string
          location_id?: string | null
          message?: string
          organization_id?: string | null
          severity?: string
          source?: string
          trace_id?: string | null
        }
        Relationships: []
      }
      payment_methods: {
        Row: {
          created_at: string
          display_brand: string | null
          display_last_four: string | null
          expiry_month: number | null
          expiry_year: number | null
          id: string
          is_default: boolean
          metadata: Json
          organization_id: string
          provider: string
          provider_customer_id: string | null
          provider_payment_method_id: string | null
          type: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          display_brand?: string | null
          display_last_four?: string | null
          expiry_month?: number | null
          expiry_year?: number | null
          id?: string
          is_default?: boolean
          metadata?: Json
          organization_id: string
          provider: string
          provider_customer_id?: string | null
          provider_payment_method_id?: string | null
          type: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_brand?: string | null
          display_last_four?: string | null
          expiry_month?: number | null
          expiry_year?: number | null
          id?: string
          is_default?: boolean
          metadata?: Json
          organization_id?: string
          provider?: string
          provider_customer_id?: string | null
          provider_payment_method_id?: string | null
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_methods_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_changes: {
        Row: {
          change_type: string
          created_at: string
          effective_at: string
          from_plan_id: string | null
          id: string
          metadata: Json
          organization_id: string
          requested_by: string | null
          subscription_id: string
          to_plan_id: string | null
        }
        Insert: {
          change_type: string
          created_at?: string
          effective_at: string
          from_plan_id?: string | null
          id?: string
          metadata?: Json
          organization_id: string
          requested_by?: string | null
          subscription_id: string
          to_plan_id?: string | null
        }
        Update: {
          change_type?: string
          created_at?: string
          effective_at?: string
          from_plan_id?: string | null
          id?: string
          metadata?: Json
          organization_id?: string
          requested_by?: string | null
          subscription_id?: string
          to_plan_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "plan_changes_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_invitation_locations: {
        Row: {
          created_at: string
          invitation_id: string
          location_id: string
          organization_id: string
        }
        Insert: {
          created_at?: string
          invitation_id: string
          location_id: string
          organization_id: string
        }
        Update: {
          created_at?: string
          invitation_id?: string
          location_id?: string
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "invitation_locations_invitation_org_fk"
            columns: ["invitation_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "organization_invitations"
            referencedColumns: ["id", "organization_id"]
          },
          {
            foreignKeyName: "invitation_locations_location_org_fk"
            columns: ["location_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id", "organization_id"]
          },
        ]
      }
      organization_invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string
          organization_id: string
          revoked_at: string | null
          revoked_by: string | null
          role: Database["public"]["Enums"]["organization_role"]
          status: Database["public"]["Enums"]["organization_invitation_status"]
          token_hash: string
          updated_at: string
        }
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email: string
          expires_at: string
          id?: string
          invited_by: string
          organization_id: string
          revoked_at?: string | null
          revoked_by?: string | null
          role: Database["public"]["Enums"]["organization_role"]
          status?: Database["public"]["Enums"]["organization_invitation_status"]
          token_hash: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string
          organization_id?: string
          revoked_at?: string | null
          revoked_by?: string | null
          role?: Database["public"]["Enums"]["organization_role"]
          status?: Database["public"]["Enums"]["organization_invitation_status"]
          token_hash?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_invitations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_memberships: {
        Row: {
          created_at: string
          id: string
          invited_by: string | null
          organization_id: string
          role: Database["public"]["Enums"]["organization_role"]
          status: Database["public"]["Enums"]["membership_status"]
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          invited_by?: string | null
          organization_id: string
          role?: Database["public"]["Enums"]["organization_role"]
          status?: Database["public"]["Enums"]["membership_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          invited_by?: string | null
          organization_id?: string
          role?: Database["public"]["Enums"]["organization_role"]
          status?: Database["public"]["Enums"]["membership_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_memberships_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          billing_email: string | null
          created_at: string
          created_by: string | null
          id: string
          legal_name: string | null
          name: string
          updated_at: string
          website_url: string | null
        }
        Insert: {
          billing_email?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          legal_name?: string | null
          name: string
          updated_at?: string
          website_url?: string | null
        }
        Update: {
          billing_email?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          legal_name?: string | null
          name?: string
          updated_at?: string
          website_url?: string | null
        }
        Relationships: []
      }
      phone_routing_setups: {
        Row: {
          created_at: string
          created_by: string | null
          customer_notes: string | null
          destination_endpoint_id: string | null
          environment_type: string
          forwarding_method: string
          id: string
          instruction_snapshot: Json
          instruction_source_url: string | null
          instruction_version: string | null
          location_id: string
          organization_id: string
          provider_name: string | null
          provider_slug: string | null
          rollback_instructions: string | null
          status: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          customer_notes?: string | null
          destination_endpoint_id?: string | null
          environment_type: string
          forwarding_method?: string
          id?: string
          instruction_snapshot?: Json
          instruction_source_url?: string | null
          instruction_version?: string | null
          location_id: string
          organization_id: string
          provider_name?: string | null
          provider_slug?: string | null
          rollback_instructions?: string | null
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          customer_notes?: string | null
          destination_endpoint_id?: string | null
          environment_type?: string
          forwarding_method?: string
          id?: string
          instruction_snapshot?: Json
          instruction_source_url?: string | null
          instruction_version?: string | null
          location_id?: string
          organization_id?: string
          provider_name?: string | null
          provider_slug?: string | null
          rollback_instructions?: string | null
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "phone_routing_setups_endpoint_tenant_fk"
            columns: ["destination_endpoint_id", "organization_id", "location_id"]
            isOneToOne: false
            referencedRelation: "communication_endpoints"
            referencedColumns: ["id", "organization_id", "location_id"]
          },
          {
            foreignKeyName: "phone_routing_setups_location_tenant_fk"
            columns: ["location_id", "organization_id"]
            isOneToOne: true
            referencedRelation: "locations"
            referencedColumns: ["id", "organization_id"]
          },
          {
            foreignKeyName: "phone_routing_setups_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      phone_routing_verifications: {
        Row: {
          created_at: string
          evidence: Json
          id: string
          location_id: string
          notes: string | null
          organization_id: string
          phone_routing_setup_id: string
          scenario: string
          status: string
          updated_at: string
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          created_at?: string
          evidence?: Json
          id?: string
          location_id: string
          notes?: string | null
          organization_id: string
          phone_routing_setup_id: string
          scenario: string
          status?: string
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          created_at?: string
          evidence?: Json
          id?: string
          location_id?: string
          notes?: string | null
          organization_id?: string
          phone_routing_setup_id?: string
          scenario?: string
          status?: string
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "phone_routing_verifications_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phone_routing_verifications_setup_tenant_fk"
            columns: ["phone_routing_setup_id", "organization_id", "location_id"]
            isOneToOne: false
            referencedRelation: "phone_routing_setups"
            referencedColumns: ["id", "organization_id", "location_id"]
          },
        ]
      }
      profile_fact_evidence: {
        Row: {
          created_at: string
          evidence_ref: Json
          id: string
          provenance_id: string
        }
        Insert: {
          created_at?: string
          evidence_ref: Json
          id?: string
          provenance_id: string
        }
        Update: {
          created_at?: string
          evidence_ref?: Json
          id?: string
          provenance_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_fact_evidence_provenance_id_fkey"
            columns: ["provenance_id"]
            isOneToOne: false
            referencedRelation: "profile_fact_provenance"
            referencedColumns: ["id"]
          }
        ]
      }
      profile_fact_provenance: {
        Row: {
          confidence: string | null
          confirmed_at: string | null
          confirmed_by: string | null
          created_at: string
          created_by: string | null
          field_name: string
          id: string
          item_id: string
          revision_id: string
          source: Database["public"]["Enums"]["profile_fact_source"]
          verification_state: Database["public"]["Enums"]["profile_fact_verification_state"]
        }
        Insert: {
          confidence?: string | null
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          created_by?: string | null
          field_name: string
          id?: string
          item_id: string
          revision_id: string
          source: Database["public"]["Enums"]["profile_fact_source"]
          verification_state?: Database["public"]["Enums"]["profile_fact_verification_state"]
        }
        Update: {
          confidence?: string | null
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          created_by?: string | null
          field_name?: string
          id?: string
          item_id?: string
          revision_id?: string
          source?: Database["public"]["Enums"]["profile_fact_source"]
          verification_state?: Database["public"]["Enums"]["profile_fact_verification_state"]
        }
        Relationships: [
          {
            foreignKeyName: "profile_fact_provenance_revision_id_fkey"
            columns: ["revision_id"]
            isOneToOne: false
            referencedRelation: "business_ai_profile_revisions"
            referencedColumns: ["id"]
          }
        ]
      }
      provider_events: {
        Row: {
          attempt_count: number
          available_at: string
          communication_endpoint_id: string | null
          created_at: string
          event_category: string
          event_type: string
          external_event_id: string
          id: string
          last_error: string | null
          location_id: string | null
          locked_at: string | null
          locked_by: string | null
          organization_id: string | null
          payload: Json
          payload_digest: string
          processed_at: string | null
          provider_account_reference: string
          provider_key: string
          received_at: string
          status: Database["public"]["Enums"]["provider_event_status"]
        }
        Insert: {
          attempt_count?: number
          available_at?: string
          communication_endpoint_id?: string | null
          created_at?: string
          event_category?: string
          event_type: string
          external_event_id: string
          id?: string
          last_error?: string | null
          location_id?: string | null
          locked_at?: string | null
          locked_by?: string | null
          organization_id?: string | null
          payload?: Json
          payload_digest: string
          processed_at?: string | null
          provider_account_reference: string
          provider_key: string
          received_at?: string
          status?: Database["public"]["Enums"]["provider_event_status"]
        }
        Update: {
          attempt_count?: number
          available_at?: string
          communication_endpoint_id?: string | null
          created_at?: string
          event_category?: string
          event_type?: string
          external_event_id?: string
          id?: string
          last_error?: string | null
          location_id?: string | null
          locked_at?: string | null
          locked_by?: string | null
          organization_id?: string | null
          payload?: Json
          payload_digest?: string
          processed_at?: string | null
          provider_account_reference?: string
          provider_key?: string
          received_at?: string
          status?: Database["public"]["Enums"]["provider_event_status"]
        }
        Relationships: [
          {
            foreignKeyName: "provider_events_endpoint_tenant_fk"
            columns: [
              "communication_endpoint_id",
              "organization_id",
              "location_id",
            ]
            isOneToOne: false
            referencedRelation: "communication_endpoints"
            referencedColumns: ["id", "organization_id", "location_id"]
          },
          {
            foreignKeyName: "provider_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      reliability_events: {
        Row: {
          agent_id: string | null
          business_ai_profile_id: string | null
          correlation_id: string | null
          created_at: string
          customer_impact: string | null
          deployment_version: string | null
          details: Json
          detected_at: string
          event_type: string
          failure_category: string | null
          id: string
          integration_connection_id: string | null
          location_id: string | null
          model: string | null
          organization_id: string | null
          owner_team: string | null
          package_id: string | null
          profile_revision_id: string | null
          prompt_version: string | null
          recovery_status: string | null
          resolved_at: string | null
          role_id: string | null
          run_id: string | null
          runtime_component: string | null
          severity: Database["public"]["Enums"]["reliability_severity"]
          status: Database["public"]["Enums"]["reliability_event_status"]
          summary: string
          tool_name: string | null
          updated_at: string
        }
        Insert: {
          agent_id?: string | null
          business_ai_profile_id?: string | null
          correlation_id?: string | null
          created_at?: string
          customer_impact?: string | null
          deployment_version?: string | null
          details?: Json
          detected_at?: string
          event_type: string
          failure_category?: string | null
          id?: string
          integration_connection_id?: string | null
          location_id?: string | null
          model?: string | null
          organization_id?: string | null
          owner_team?: string | null
          package_id?: string | null
          profile_revision_id?: string | null
          prompt_version?: string | null
          recovery_status?: string | null
          resolved_at?: string | null
          role_id?: string | null
          run_id?: string | null
          runtime_component?: string | null
          severity?: Database["public"]["Enums"]["reliability_severity"]
          status?: Database["public"]["Enums"]["reliability_event_status"]
          summary: string
          tool_name?: string | null
          updated_at?: string
        }
        Update: {
          agent_id?: string | null
          business_ai_profile_id?: string | null
          correlation_id?: string | null
          created_at?: string
          customer_impact?: string | null
          deployment_version?: string | null
          details?: Json
          detected_at?: string
          event_type?: string
          failure_category?: string | null
          id?: string
          integration_connection_id?: string | null
          location_id?: string | null
          model?: string | null
          organization_id?: string | null
          owner_team?: string | null
          package_id?: string | null
          profile_revision_id?: string | null
          prompt_version?: string | null
          recovery_status?: string | null
          resolved_at?: string | null
          role_id?: string | null
          run_id?: string | null
          runtime_component?: string | null
          severity?: Database["public"]["Enums"]["reliability_severity"]
          status?: Database["public"]["Enums"]["reliability_event_status"]
          summary?: string
          tool_name?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reliability_events_business_ai_profile_id_fkey"
            columns: ["business_ai_profile_id"]
            isOneToOne: false
            referencedRelation: "business_ai_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reliability_events_integration_connection_id_fkey"
            columns: ["integration_connection_id"]
            isOneToOne: false
            referencedRelation: "integration_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reliability_events_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reliability_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reliability_events_profile_revision_id_fkey"
            columns: ["profile_revision_id"]
            isOneToOne: false
            referencedRelation: "business_ai_profile_revisions"
            referencedColumns: ["id"]
          },
        ]
      }
      reliability_reviews: {
        Row: {
          assigned_to: string | null
          business_ai_profile_id: string | null
          created_at: string
          id: string
          location_id: string | null
          organization_id: string
          priority: Database["public"]["Enums"]["task_priority"]
          profile_revision_id: string | null
          status: Database["public"]["Enums"]["task_status"]
          summary: string | null
          title: string
          updated_at: string
        }
        Insert: {
          assigned_to?: string | null
          business_ai_profile_id?: string | null
          created_at?: string
          id?: string
          location_id?: string | null
          organization_id: string
          priority?: Database["public"]["Enums"]["task_priority"]
          profile_revision_id?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          summary?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          business_ai_profile_id?: string | null
          created_at?: string
          id?: string
          location_id?: string | null
          organization_id?: string
          priority?: Database["public"]["Enums"]["task_priority"]
          profile_revision_id?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          summary?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reliability_reviews_business_ai_profile_id_fkey"
            columns: ["business_ai_profile_id"]
            isOneToOne: false
            referencedRelation: "business_ai_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reliability_reviews_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reliability_reviews_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reliability_reviews_profile_revision_id_fkey"
            columns: ["profile_revision_id"]
            isOneToOne: false
            referencedRelation: "business_ai_profile_revisions"
            referencedColumns: ["id"]
          },
        ]
      }
      role_lab_events: {
        Row: {
          created_at: string
          detail: string | null
          event_type: string
          evidence: Json
          id: string
          occurred_at: string
          run_id: string
          sequence_number: number
          status: string
          title: string
        }
        Insert: {
          created_at?: string
          detail?: string | null
          event_type: string
          evidence?: Json
          id?: string
          occurred_at?: string
          run_id: string
          sequence_number: number
          status: string
          title: string
        }
        Update: {
          created_at?: string
          detail?: string | null
          event_type?: string
          evidence?: Json
          id?: string
          occurred_at?: string
          run_id?: string
          sequence_number?: number
          status?: string
          title?: string
        }
        Relationships: []
      }
      role_lab_runs: {
        Row: {
          actual_result: Json
          agent_id: string | null
          call_session_id: string | null
          completed_at: string | null
          conversation_id: string | null
          correlation_id: string
          created_at: string
          created_by: string | null
          deployment_version: string | null
          entitlement_evidence: Json
          expected_result: Json
          expires_at: string | null
          failure_category: string | null
          failure_summary: string | null
          id: string
          location_id: string
          mode: string
          model: string | null
          organization_id: string
          owner_team: string
          package_id: string
          profile_revision_id: string | null
          prompt_version: string | null
          provider_status: Json
          reviewed_by: string | null
          reviewer_decision: string | null
          reviewer_notes: string | null
          role_id: string
          runtime_component: string
          scenario: string
          started_at: string | null
          status: string
          tool_name: string | null
          updated_at: string
        }
        Insert: {
          actual_result?: Json
          agent_id?: string | null
          call_session_id?: string | null
          completed_at?: string | null
          conversation_id?: string | null
          correlation_id?: string
          created_at?: string
          created_by?: string | null
          deployment_version?: string | null
          entitlement_evidence?: Json
          expected_result?: Json
          expires_at?: string | null
          failure_category?: string | null
          failure_summary?: string | null
          id?: string
          location_id: string
          mode: string
          model?: string | null
          organization_id: string
          owner_team: string
          package_id: string
          profile_revision_id?: string | null
          prompt_version?: string | null
          provider_status?: Json
          reviewed_by?: string | null
          reviewer_decision?: string | null
          reviewer_notes?: string | null
          role_id: string
          runtime_component: string
          scenario: string
          started_at?: string | null
          status?: string
          tool_name?: string | null
          updated_at?: string
        }
        Update: {
          actual_result?: Json
          agent_id?: string | null
          call_session_id?: string | null
          completed_at?: string | null
          conversation_id?: string | null
          correlation_id?: string
          created_at?: string
          created_by?: string | null
          deployment_version?: string | null
          entitlement_evidence?: Json
          expected_result?: Json
          expires_at?: string | null
          failure_category?: string | null
          failure_summary?: string | null
          id?: string
          location_id?: string
          mode?: string
          model?: string | null
          organization_id?: string
          owner_team?: string
          package_id?: string
          profile_revision_id?: string | null
          prompt_version?: string | null
          provider_status?: Json
          reviewed_by?: string | null
          reviewer_decision?: string | null
          reviewer_notes?: string | null
          role_id?: string
          runtime_component?: string
          scenario?: string
          started_at?: string | null
          status?: string
          tool_name?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          activated_at: string | null
          activation_requested_at: string | null
          billing_cycle_anchor: string | null
          billing_plan_id: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          entitlements: Json
          grace_period_ends_at: string | null
          id: string
          location_id: string | null
          organization_id: string
          payment_confirmed_at: string | null
          plan_code: string
          provider: string | null
          provider_customer_id: string | null
          provider_subscription_id: string | null
          scope: Database["public"]["Enums"]["subscription_scope"]
          status: Database["public"]["Enums"]["subscription_status"]
          suspended_at: string | null
          updated_at: string
        }
        Insert: {
          activated_at?: string | null
          activation_requested_at?: string | null
          billing_cycle_anchor?: string | null
          billing_plan_id?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          entitlements?: Json
          grace_period_ends_at?: string | null
          id?: string
          location_id?: string | null
          organization_id: string
          payment_confirmed_at?: string | null
          plan_code: string
          provider?: string | null
          provider_customer_id?: string | null
          provider_subscription_id?: string | null
          scope?: Database["public"]["Enums"]["subscription_scope"]
          status?: Database["public"]["Enums"]["subscription_status"]
          suspended_at?: string | null
          updated_at?: string
        }
        Update: {
          activated_at?: string | null
          activation_requested_at?: string | null
          billing_cycle_anchor?: string | null
          billing_plan_id?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          entitlements?: Json
          grace_period_ends_at?: string | null
          id?: string
          location_id?: string | null
          organization_id?: string
          payment_confirmed_at?: string | null
          plan_code?: string
          provider?: string | null
          provider_customer_id?: string | null
          provider_subscription_id?: string | null
          scope?: Database["public"]["Enums"]["subscription_scope"]
          status?: Database["public"]["Enums"]["subscription_status"]
          suspended_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_location_tenant_fk"
            columns: ["location_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id", "organization_id"]
          },
          {
            foreignKeyName: "subscriptions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          assigned_to: string | null
          category: string | null
          created_at: string
          description: string
          id: string
          location_id: string | null
          organization_id: string | null
          priority: Database["public"]["Enums"]["task_priority"]
          requester_user_id: string | null
          resolved_at: string | null
          status: Database["public"]["Enums"]["support_ticket_status"]
          subject: string
          updated_at: string
        }
        Insert: {
          assigned_to?: string | null
          category?: string | null
          created_at?: string
          description: string
          id?: string
          location_id?: string | null
          organization_id?: string | null
          priority?: Database["public"]["Enums"]["task_priority"]
          requester_user_id?: string | null
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["support_ticket_status"]
          subject: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          category?: string | null
          created_at?: string
          description?: string
          id?: string
          location_id?: string | null
          organization_id?: string | null
          priority?: Database["public"]["Enums"]["task_priority"]
          requester_user_id?: string | null
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["support_ticket_status"]
          subject?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_tickets_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_tickets_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          assigned_to: string | null
          business_ai_profile_id: string | null
          conversation_id: string | null
          created_at: string
          due_at: string | null
          id: string
          lead_id: string | null
          location_id: string
          organization_id: string
          owner_label: string | null
          priority: Database["public"]["Enums"]["task_priority"]
          status: Database["public"]["Enums"]["task_status"]
          title: string
          updated_at: string
        }
        Insert: {
          assigned_to?: string | null
          business_ai_profile_id?: string | null
          conversation_id?: string | null
          created_at?: string
          due_at?: string | null
          id?: string
          lead_id?: string | null
          location_id: string
          organization_id: string
          owner_label?: string | null
          priority?: Database["public"]["Enums"]["task_priority"]
          status?: Database["public"]["Enums"]["task_status"]
          title: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          business_ai_profile_id?: string | null
          conversation_id?: string | null
          created_at?: string
          due_at?: string | null
          id?: string
          lead_id?: string | null
          location_id?: string
          organization_id?: string
          owner_label?: string | null
          priority?: Database["public"]["Enums"]["task_priority"]
          status?: Database["public"]["Enums"]["task_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_business_ai_profile_id_fkey"
            columns: ["business_ai_profile_id"]
            isOneToOne: false
            referencedRelation: "business_ai_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_conversation_tenant_fk"
            columns: ["conversation_id", "organization_id", "location_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id", "organization_id", "location_id"]
          },
          {
            foreignKeyName: "tasks_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_lead_tenant_fk"
            columns: ["lead_id", "organization_id", "location_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id", "organization_id", "location_id"]
          },
          {
            foreignKeyName: "tasks_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_location_tenant_fk"
            columns: ["location_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id", "organization_id"]
          },
          {
            foreignKeyName: "tasks_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_profile_tenant_fk"
            columns: [
              "business_ai_profile_id",
              "organization_id",
              "location_id",
            ]
            isOneToOne: false
            referencedRelation: "business_ai_profiles"
            referencedColumns: ["id", "organization_id", "location_id"]
          },
        ]
      }
      user_platform_roles: {
        Row: {
          granted_at: string
          granted_by: string | null
          role: Database["public"]["Enums"]["platform_role"]
          user_id: string
        }
        Insert: {
          granted_at?: string
          granted_by?: string | null
          role: Database["public"]["Enums"]["platform_role"]
          user_id: string
        }
        Update: {
          granted_at?: string
          granted_by?: string | null
          role?: Database["public"]["Enums"]["platform_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      voice_assistant_configs: {
        Row: {
          compiled_at: string
          compiled_config: Json
          created_at: string
          fingerprint: string
          id: string
          location_id: string
          organization_id: string
          updated_at: string
        }
        Insert: {
          compiled_at?: string
          compiled_config: Json
          created_at?: string
          fingerprint: string
          id?: string
          location_id: string
          organization_id: string
          updated_at?: string
        }
        Update: {
          compiled_at?: string
          compiled_config?: Json
          created_at?: string
          fingerprint?: string
          id?: string
          location_id?: string
          organization_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "voice_assistant_configs_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: true
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "voice_assistant_configs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      website_crawl_jobs: {
        Row: {
          crawl_status: Database["public"]["Enums"]["website_crawl_status"]
          created_at: string
          error_message: string | null
          id: string
          location_id: string
          metadata: Json
          organization_id: string
          review_status: Database["public"]["Enums"]["website_crawl_review_status"]
          reviewed_at: string | null
          reviewed_by: string | null
          submitted_by: string | null
          updated_at: string
          website_url: string
        }
        Insert: {
          crawl_status?: Database["public"]["Enums"]["website_crawl_status"]
          created_at?: string
          error_message?: string | null
          id?: string
          location_id: string
          metadata?: Json
          organization_id: string
          review_status?: Database["public"]["Enums"]["website_crawl_review_status"]
          reviewed_at?: string | null
          reviewed_by?: string | null
          submitted_by?: string | null
          updated_at?: string
          website_url: string
        }
        Update: {
          crawl_status?: Database["public"]["Enums"]["website_crawl_status"]
          created_at?: string
          error_message?: string | null
          id?: string
          location_id?: string
          metadata?: Json
          organization_id?: string
          review_status?: Database["public"]["Enums"]["website_crawl_review_status"]
          reviewed_at?: string | null
          reviewed_by?: string | null
          submitted_by?: string | null
          updated_at?: string
          website_url?: string
        }
        Relationships: [
          {
            foreignKeyName: "website_crawl_jobs_location_tenant_fk"
            columns: ["location_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id", "organization_id"]
          },
          {
            foreignKeyName: "website_crawl_jobs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      website_crawl_pages: {
        Row: {
          approved_for_ai: boolean
          content_hash: string | null
          created_at: string
          extracted_text: string | null
          id: string
          job_id: string
          location_id: string
          metadata: Json
          organization_id: string
          page_status: Database["public"]["Enums"]["website_crawl_page_status"]
          page_url: string
          review_status: Database["public"]["Enums"]["website_crawl_review_status"]
          title: string | null
          updated_at: string
        }
        Insert: {
          approved_for_ai?: boolean
          content_hash?: string | null
          created_at?: string
          extracted_text?: string | null
          id?: string
          job_id: string
          location_id: string
          metadata?: Json
          organization_id: string
          page_status?: Database["public"]["Enums"]["website_crawl_page_status"]
          page_url: string
          review_status?: Database["public"]["Enums"]["website_crawl_review_status"]
          title?: string | null
          updated_at?: string
        }
        Update: {
          approved_for_ai?: boolean
          content_hash?: string | null
          created_at?: string
          extracted_text?: string | null
          id?: string
          job_id?: string
          location_id?: string
          metadata?: Json
          organization_id?: string
          page_status?: Database["public"]["Enums"]["website_crawl_page_status"]
          page_url?: string
          review_status?: Database["public"]["Enums"]["website_crawl_review_status"]
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "website_crawl_pages_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "website_crawl_jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "website_crawl_pages_location_tenant_fk"
            columns: ["location_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id", "organization_id"]
          },
          {
            foreignKeyName: "website_crawl_pages_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      webhooks: {
        Row: {
          created_at: string
          created_by: string | null
          endpoint_url: string
          event_types: string[]
          failure_count: number
          id: string
          last_delivery_at: string | null
          last_status_code: number | null
          location_id: string | null
          name: string
          organization_id: string | null
          signing_secret_hash: string
          status: Database["public"]["Enums"]["webhook_status"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          endpoint_url: string
          event_types?: string[]
          failure_count?: number
          id?: string
          last_delivery_at?: string | null
          last_status_code?: number | null
          location_id?: string | null
          name: string
          organization_id?: string | null
          signing_secret_hash: string
          status?: Database["public"]["Enums"]["webhook_status"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          endpoint_url?: string
          event_types?: string[]
          failure_count?: number
          id?: string
          last_delivery_at?: string | null
          last_status_code?: number | null
          location_id?: string | null
          name?: string
          organization_id?: string | null
          signing_secret_hash?: string
          status?: Database["public"]["Enums"]["webhook_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "webhooks_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "webhooks_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      website_funnel_events: {
        Row: {
          created_at: string
          event_name: string
          id: string
          path: string | null
          plan_slug: string | null
          session_id: string | null
          worker_role_id: string | null
        }
        Insert: {
          created_at?: string
          event_name: string
          id?: string
          path?: string | null
          plan_slug?: string | null
          session_id?: string | null
          worker_role_id?: string | null
        }
        Update: {
          created_at?: string
          event_name?: string
          id?: string
          path?: string | null
          plan_slug?: string | null
          session_id?: string | null
          worker_role_id?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_create_communication_endpoint: {
        Args: {
          endpoint_address: string
          endpoint_channel: Database["public"]["Enums"]["conversation_channel"]
          endpoint_display_name: string | null
          endpoint_mode: string
          endpoint_provider_account_reference: string | null
          endpoint_provider_key: string
          endpoint_status?: Database["public"]["Enums"]["communication_endpoint_status"]
          target_location_id: string
        }
        Returns: {
          activated_service_id: string
          capabilities: Json
          channel: Database["public"]["Enums"]["conversation_channel"]
          created_at: string
          display_name: string | null
          external_reference: string | null
          id: string
          integration_connection_id: string
          location_id: string
          normalized_address: string
          organization_id: string
          provider_account_reference: string | null
          provider_key: string
          status: Database["public"]["Enums"]["communication_endpoint_status"]
          updated_at: string
        }
      }
      admin_update_communication_endpoint_status: {
        Args: {
          new_status: Database["public"]["Enums"]["communication_endpoint_status"]
          target_endpoint_id: string
        }
        Returns: {
          activated_service_id: string
          capabilities: Json
          channel: Database["public"]["Enums"]["conversation_channel"]
          created_at: string
          display_name: string | null
          external_reference: string | null
          id: string
          integration_connection_id: string
          location_id: string
          normalized_address: string
          organization_id: string
          provider_account_reference: string | null
          provider_key: string
          status: Database["public"]["Enums"]["communication_endpoint_status"]
          updated_at: string
        }
      }
      admin_update_reliability_event: {
        Args: {
          target_event_id: string
          new_status: Database["public"]["Enums"]["reliability_event_status"]
        }
        Returns: {
          business_ai_profile_id: string | null
          created_at: string
          details: Json
          detected_at: string
          event_type: string
          id: string
          integration_connection_id: string | null
          location_id: string | null
          organization_id: string | null
          profile_revision_id: string | null
          resolved_at: string | null
          severity: Database["public"]["Enums"]["reliability_severity"]
          status: Database["public"]["Enums"]["reliability_event_status"]
          summary: string
          updated_at: string
        }
      }
      admin_update_support_ticket: {
        Args: {
          target_ticket_id: string
          new_status: Database["public"]["Enums"]["support_ticket_status"]
          resolution_notes?: string | null
        }
        Returns: {
          assigned_to: string | null
          category: string | null
          created_at: string
          description: string
          id: string
          location_id: string | null
          organization_id: string | null
          priority: Database["public"]["Enums"]["task_priority"]
          requester_user_id: string | null
          resolved_at: string | null
          status: Database["public"]["Enums"]["support_ticket_status"]
          subject: string
          updated_at: string
        }
      }
      accept_organization_invitation: {
        Args: { invitation_token: string }
        Returns: string
      }
      activate_business_ai_profile: {
        Args: { profile_id: string }
        Returns: {
          active_profile_revision_id: string | null
          business_ai_profile_id: string
          checklist: Json
          confidence_score: number | null
          created_at: string
          go_live_at: string | null
          id: string
          location_id: string
          notes: string | null
          organization_id: string
          owner_user_id: string | null
          profile_health_score: number | null
          profile_revision_id: string
          status: Database["public"]["Enums"]["activation_status"]
          target_subscription_id: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "managed_activations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      apply_sms_delivery_receipt: {
        Args: {
          delivery_status: Database["public"]["Enums"]["delivery_attempt_status"]
          error_code?: string
          error_detail?: string
          external_event_id: string
          payload_digest: string
          provider_account_reference: string
          provider_key: string
          provider_message_id: string
          sanitized_payload?: Json
        }
        Returns: Json
      }
      approve_business_ai_profile_revision: {
        Args: { revision_id: string }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          business_ai_profile_id: string
          business_information: Json
          change_summary: string | null
          communication_rules: Json
          created_at: string
          created_by: string | null
          crm_rules: Json
          escalation_rules: Json
          faqs: Json
          greeting: string | null
          hours: Json
          id: string
          knowledge_sources: Json
          lead_qualification_rules: Json
          location_id: string
          organization_id: string
          policies: Json
          primary_goal: string | null
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          scheduling_rules: Json
          service_areas: Json
          services: Json
          staff_directory: Json
          status: Database["public"]["Enums"]["profile_revision_status"]
          submitted_at: string | null
          submitted_by: string | null
          updated_at: string
          version_number: number
          workflow_rules: Json
        }
        SetofOptions: {
          from: "*"
          to: "business_ai_profile_revisions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      assert_message_has_content: {
        Args: { target_message_id: string }
        Returns: undefined
      }
      assign_conversation: {
        Args: {
          assignment_reason?: string
          target_conversation_id: string
          target_user_id: string
        }
        Returns: {
          assigned_by: string | null
          assigned_user_id: string
          conversation_id: string
          created_at: string
          ended_at: string | null
          id: string
          location_id: string
          organization_id: string
          reason: string | null
          started_at: string
        }
        SetofOptions: {
          from: "*"
          to: "conversation_assignments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      calculate_profile_completeness: {
        Args: {
          revision: Database["public"]["Tables"]["business_ai_profile_revisions"]["Row"]
        }
        Returns: number
      }
      can_access_location: { Args: { loc_id: string }; Returns: boolean }
      can_send_communication: {
        Args: {
          target_identity_id: string
          target_purpose?: Database["public"]["Enums"]["communication_consent_purpose"]
        }
        Returns: boolean
      }
      claim_communication_outbox: {
        Args: { batch_size?: number; lease_seconds?: number; worker_id: string }
        Returns: {
          aggregate_id: string
          aggregate_type: string
          attempt_count: number
          available_at: string
          created_at: string
          event_type: string
          id: string
          idempotency_key: string
          last_error: string | null
          location_id: string
          locked_at: string | null
          locked_by: string | null
          max_attempts: number
          organization_id: string
          payload: Json
          processed_at: string | null
          status: Database["public"]["Enums"]["communication_outbox_status"]
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "communication_outbox"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_email_batch: {
        Args: { p_batch_size?: number; p_lease_seconds?: number }
        Returns: {
          actor_user_id: string | null
          attempt_count: number
          created_at: string
          dead_lettered_at: string | null
          email_type: Database["public"]["Enums"]["email_type"]
          failure_classification: Database["public"]["Enums"]["email_failure_classification"] | null
          id: string
          idempotency_key: string
          last_attempted_at: string | null
          last_error: string | null
          lease_token: string | null
          leased_until: string | null
          location_id: string | null
          max_attempts: number
          metadata: Json
          next_attempt_at: string
          organization_id: string | null
          recipient_email: string
          recipient_name: string | null
          reply_to: string | null
          sent_at: string | null
          status: Database["public"]["Enums"]["email_outbox_status"]
          template_key: string
          template_variables: Json
          updated_at: string
        }[]
      }
      claim_sms_communication_outbox: {
        Args: {
          allowed_recipients: string[]
          batch_size?: number
          lease_seconds?: number
          outbound_mode: string
          worker_id: string
        }
        Returns: {
          aggregate_id: string
          aggregate_type: string
          attempt_count: number
          available_at: string
          created_at: string
          event_type: string
          id: string
          idempotency_key: string
          last_error: string | null
          location_id: string
          locked_at: string | null
          locked_by: string | null
          max_attempts: number
          organization_id: string
          payload: Json
          processed_at: string | null
          status: Database["public"]["Enums"]["communication_outbox_status"]
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "communication_outbox"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      complete_communication_outbox: {
        Args: { outbox_id: string; worker_id: string }
        Returns: {
          aggregate_id: string
          aggregate_type: string
          attempt_count: number
          available_at: string
          created_at: string
          event_type: string
          id: string
          idempotency_key: string
          last_error: string | null
          location_id: string
          locked_at: string | null
          locked_by: string | null
          max_attempts: number
          organization_id: string
          payload: Json
          processed_at: string | null
          status: Database["public"]["Enums"]["communication_outbox_status"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "communication_outbox"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      complete_customer_onboarding_setup: {
        Args: {
          p_after_hours: string
          p_business_category: string
          p_business_name: string
          p_business_phone: string
          p_lead_handling: string
          p_primary_focus: string
          p_selected_package: string
          p_service_area: string
          p_timezone: string
          p_tone: string
        }
        Returns: Json
      }
      configure_phone_routing_instructions: {
        Args: {
          phone_routing_setup_id: string
          selected_destination_endpoint_id: string | null
          selected_forwarding_method: string
          selected_instruction_snapshot: Json
          selected_instruction_source_url: string | null
          selected_instruction_version: string
          selected_rollback_instructions: string | null
        }
        Returns: {
          created_at: string
          created_by: string | null
          customer_notes: string | null
          destination_endpoint_id: string | null
          environment_type: string
          forwarding_method: string
          id: string
          instruction_snapshot: Json
          instruction_source_url: string | null
          instruction_version: string | null
          location_id: string
          organization_id: string
          provider_name: string | null
          provider_slug: string | null
          rollback_instructions: string | null
          status: string
          updated_at: string
          updated_by: string | null
        }
      }
      create_business_ai_profile_draft: {
        Args: { source_revision_id: string }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          business_ai_profile_id: string
          business_information: Json
          change_summary: string | null
          communication_rules: Json
          created_at: string
          created_by: string | null
          crm_rules: Json
          escalation_rules: Json
          faqs: Json
          greeting: string | null
          hours: Json
          id: string
          knowledge_sources: Json
          lead_qualification_rules: Json
          location_id: string
          organization_id: string
          policies: Json
          primary_goal: string | null
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          scheduling_rules: Json
          service_areas: Json
          services: Json
          staff_directory: Json
          status: Database["public"]["Enums"]["profile_revision_status"]
          submitted_at: string | null
          submitted_by: string | null
          updated_at: string
          version_number: number
          workflow_rules: Json
        }
        SetofOptions: {
          from: "*"
          to: "business_ai_profile_revisions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_business_ai_profile_for_location: {
        Args: { business_name: string; target_location_id: string }
        Returns: {
          approved_revision_id: string | null
          business_name: string
          created_at: string
          current_revision_id: string | null
          id: string
          location_id: string
          organization_id: string
          profile_health: Database["public"]["Enums"]["profile_health_status"]
          profile_strength: number
          status: Database["public"]["Enums"]["profile_status"]
          updated_at: string
          working_revision_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "business_ai_profiles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_customer_foundation: {
        Args: { business_name: string; location_name: string; org_name: string }
        Returns: Json
      }
      customer_activation_configuration_hash: {
        Args: { target_activation_id: string }
        Returns: string
      }
      customer_activation_configuration_snapshot: {
        Args: { target_activation_id: string }
        Returns: Json
      }
      customer_approve_managed_activation: {
        Args: {
          accepted_statement_version: string
          expected_configuration_hash: string
          target_activation_id: string
        }
        Returns: {
          approved_at: string
          approved_by: string
          business_ai_profile_id: string
          configuration_hash: string
          configuration_snapshot: Json
          id: string
          location_id: string
          managed_activation_id: string
          organization_id: string
          phone_routing_setup_id: string
          profile_revision_id: string
          statement_version: string
          target_subscription_id: string
        }
        SetofOptions: {
          from: "*"
          to: "customer_activation_approvals"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_customer_activation_approval_context: {
        Args: { target_activation_id: string }
        Returns: Json
      }
      create_lead: {
        Args: {
          target_location_id: string
          lead_name: string
          lead_source: string
          lead_stage?: Database["public"]["Enums"]["lead_stage"]
          lead_estimated_value?: number | null
          lead_next_step?: string | null
        }
        Returns: {
          assigned_to: string | null
          business_ai_profile_id: string | null
          conversation_id: string | null
          created_at: string
          estimated_value: number | null
          id: string
          location_id: string
          name: string
          next_step: string | null
          organization_id: string
          source: string
          stage: Database["public"]["Enums"]["lead_stage"]
          updated_at: string
        }
      }
      create_organization_invitation: {
        Args: {
          invitation_expires_at: string
          invitation_token_hash: string
          invitee_email: string
          invitee_role: Database["public"]["Enums"]["organization_role"]
          target_location_ids: string[]
          target_organization_id: string
        }
        Returns: string
      }
      create_organization_location: {
        Args: {
          location_name: string
          location_timezone?: string | null
          target_organization_id: string
        }
        Returns: {
          address_line_1: string | null
          address_line_2: string | null
          city: string | null
          country: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          organization_id: string
          phone: string | null
          postal_code: string | null
          region: string | null
          timezone: string
          updated_at: string
        }
      }
      create_task: {
        Args: {
          target_location_id: string
          task_title: string
          task_priority?: Database["public"]["Enums"]["task_priority"]
          task_due_at?: string | null
          task_owner_label?: string | null
          task_lead_id?: string | null
        }
        Returns: {
          assigned_to: string | null
          business_ai_profile_id: string | null
          conversation_id: string | null
          created_at: string
          due_at: string | null
          id: string
          lead_id: string | null
          location_id: string
          organization_id: string
          owner_label: string | null
          priority: Database["public"]["Enums"]["task_priority"]
          status: Database["public"]["Enums"]["task_status"]
          title: string
          updated_at: string
        }
      }
      enqueue_email: {
        Args: {
          p_idempotency_key: string
          p_email_type: Database["public"]["Enums"]["email_type"]
          p_template_key: string
          p_recipient_email: string
          p_recipient_name?: string | null
          p_reply_to?: string | null
          p_organization_id?: string | null
          p_location_id?: string | null
          p_actor_user_id?: string | null
          p_template_variables?: Json
          p_metadata?: Json
        }
        Returns: string
      }
      fail_communication_outbox: {
        Args: { error_detail: string; outbox_id: string; worker_id: string }
        Returns: {
          aggregate_id: string
          aggregate_type: string
          attempt_count: number
          available_at: string
          created_at: string
          event_type: string
          id: string
          idempotency_key: string
          last_error: string | null
          location_id: string
          locked_at: string | null
          locked_by: string | null
          max_attempts: number
          organization_id: string
          payload: Json
          processed_at: string | null
          status: Database["public"]["Enums"]["communication_outbox_status"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "communication_outbox"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      generate_ai_knowledge_sources: {
        Args: { target_location_id: string }
        Returns: Json
      }
      get_active_business_ai_profile_revision: {
        Args: { target_location_id: string }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          business_ai_profile_id: string
          business_information: Json
          change_summary: string | null
          communication_rules: Json
          created_at: string
          created_by: string | null
          crm_rules: Json
          escalation_rules: Json
          faqs: Json
          greeting: string | null
          hours: Json
          id: string
          knowledge_sources: Json
          lead_qualification_rules: Json
          location_id: string
          organization_id: string
          policies: Json
          primary_goal: string | null
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          scheduling_rules: Json
          service_areas: Json
          services: Json
          staff_directory: Json
          status: Database["public"]["Enums"]["profile_revision_status"]
          submitted_at: string | null
          submitted_by: string | null
          updated_at: string
          version_number: number
          workflow_rules: Json
        }
        SetofOptions: {
          from: "*"
          to: "business_ai_profile_revisions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      approve_subscription_activation: {
        Args: { p_subscription_id: string }
        Returns: Json
      }
      cancel_subscription: {
        Args: { p_subscription_id: string; p_reason?: string | null; p_immediate?: boolean }
        Returns: Json
      }
      check_entitlement: {
        Args: {
          p_org_id: string
          p_package: Database["public"]["Enums"]["activated_service_type"]
          p_location_id?: string | null
        }
        Returns: boolean
      }
      confirm_subscription_payment: {
        Args: { p_subscription_id: string; p_payment_method_id?: string | null }
        Returns: Json
      }
      create_pending_subscription: {
        Args: { p_plan_id: string; p_location_id?: string | null }
        Returns: Json
      }
      fail_subscription_payment: {
        Args: { p_subscription_id: string }
        Returns: Json
      }
      get_billing_plans: {
        Args: Record<string, never>
        Returns: {
          id: string
          plan_code: string
          package: string
          name: string
          billing_interval: string
          scope: Database["public"]["Enums"]["subscription_scope"]
          activation_fee_cents: number
          recurring_price_cents: number
          entitlements_template: Json
          location_limit: number | null
          seat_limit: number | null
          sort_order: number
        }[]
      }
      get_communication_queue_metrics: {
        Args: Record<string, never>
        Returns: Json
      }
      get_conversation_delivery_attempts: {
        Args: { target_conversation_id: string }
        Returns: {
          attempt_number: number
          error_category: string
          error_code: string
          message_id: string
          status: Database["public"]["Enums"]["delivery_attempt_status"]
          updated_at: string
        }[]
      }
      get_email_queue_metrics: {
        Args: Record<string, never>
        Returns: Json
      }
      get_grace_period_expired_subscriptions: {
        Args: Record<string, never>
        Returns: { subscription_id: string; organization_id: string }[]
      }
      get_org_invoices: {
        Args: { p_limit?: number }
        Returns: Json
      }
      get_org_subscriptions: {
        Args: Record<string, never>
        Returns: Json
      }
      get_platform_health_summary: {
        Args: Record<string, never>
        Returns: Json
      }
      get_recent_observability_events: {
        Args: { p_limit?: number; p_severity_filter?: string | null }
        Returns: {
          id: string
          event_type: string
          severity: string
          source: string
          message: string
          context: Json
          organization_id: string | null
          location_id: string | null
          trace_id: string | null
          created_at: string
        }[]
      }
      has_active_communication_entitlement: {
        Args: { target_location_id: string }
        Returns: boolean
      }
      has_admin_capability: {
        Args: {
          required_capability: Database["public"]["Enums"]["admin_capability"]
        }
        Returns: boolean
      }
      has_org_role: {
        Args: {
          allowed_roles: Database["public"]["Enums"]["organization_role"][]
          org_id: string
        }
        Returns: boolean
      }
      has_organization_capability: {
        Args: {
          required_capability: Database["public"]["Enums"]["organization_capability"]
          target_location_id: string
          target_organization_id: string
        }
        Returns: boolean
      }
      has_platform_role: {
        Args: { allowed_roles: Database["public"]["Enums"]["platform_role"][] }
        Returns: boolean
      }
      ingest_inbound_sms: {
        Args: {
          external_event_id: string
          from_address: string
          message_body: string
          payload_digest: string
          provider_account_reference: string
          provider_key: string
          provider_message_id: string
          sanitized_payload?: Json
          to_address: string
        }
        Returns: Json
      }
      ingest_missed_call: {
        Args: {
          call_status: string
          external_event_id: string
          from_address: string
          payload_digest: string
          provider_account_reference: string
          provider_call_id: string
          provider_key: string
          sanitized_payload?: Json
          to_address: string
        }
        Returns: Json
      }
      is_org_member: { Args: { org_id: string }; Returns: boolean }
      is_platform_admin: { Args: never; Returns: boolean }
      is_platform_operator: { Args: never; Returns: boolean }
      is_platform_staff: { Args: never; Returns: boolean }
      list_assignable_communication_members: {
        Args: { target_location_id: string }
        Returns: {
          display_name: string
          role: Database["public"]["Enums"]["organization_role"]
          user_id: string
        }[]
      }
      list_managed_activation_customer_approval_statuses: {
        Args: never
        Returns: {
          activation_id: string
          current_customer_approved: boolean
        }[]
      }
      list_organization_invitations: {
        Args: { target_organization_id: string }
        Returns: {
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string
          role: Database["public"]["Enums"]["organization_role"]
          status: Database["public"]["Enums"]["organization_invitation_status"]
        }[]
      }
      list_organization_member_identities: {
        Args: { target_organization_id: string }
        Returns: {
          created_at: string
          email: string | null
          full_name: string | null
          role: Database["public"]["Enums"]["organization_role"]
          status: Database["public"]["Enums"]["membership_status"]
          user_id: string
        }[]
      }
      mark_all_notifications_reviewed: {
        Args: { target_location_id: string }
        Returns: number
      }
      mark_email_failed: {
        Args: {
          p_outbox_id: string
          p_lease_token: string
          p_error_message: string
          p_error_code?: string | null
          p_failure_classification?: Database["public"]["Enums"]["email_failure_classification"]
          p_provider_name?: string | null
          p_response_metadata?: Json | null
        }
        Returns: undefined
      }
      mark_email_sent: {
        Args: {
          p_outbox_id: string
          p_lease_token: string
          p_provider_name: string
          p_provider_message_id?: string | null
          p_response_metadata?: Json | null
        }
        Returns: undefined
      }
      mark_notification_reviewed: {
        Args: { target_notification_id: string }
        Returns: {
          action_url: string | null
          business_ai_profile_id: string | null
          created_at: string
          deduplication_key: string | null
          detail: string
          id: string
          location_id: string
          metadata: Json
          organization_id: string
          recipient_user_id: string | null
          requires_review: boolean
          reviewed_at: string | null
          title: string
          type: Database["public"]["Enums"]["notification_type"]
        }
        SetofOptions: {
          from: "*"
          to: "notifications"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      profile_health_for_score: {
        Args: { score: number }
        Returns: Database["public"]["Enums"]["profile_health_status"]
      }
      quarantine_communication_outbox: {
        Args: {
          error_category: string
          error_detail: string
          outbox_id: string
          worker_id: string
        }
        Returns: {
          aggregate_id: string
          aggregate_type: string
          attempt_count: number
          available_at: string
          created_at: string
          event_type: string
          id: string
          idempotency_key: string
          last_error: string | null
          location_id: string
          locked_at: string | null
          locked_by: string | null
          max_attempts: number
          organization_id: string
          payload: Json
          processed_at: string | null
          status: Database["public"]["Enums"]["communication_outbox_status"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "communication_outbox"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      queue_ai_sms_reply: {
        Args: {
          target_conversation_id: string
          message_body: string
          business_ai_profile_id: string
          profile_revision_id: string
          confidence: number
          provider_name: string
          outbound_mode: string
          allowed_recipients: string[]
        }
        Returns: {
          actor_metadata: Json
          actor_reference: string | null
          actor_type: Database["public"]["Enums"]["communication_actor_type"]
          body: string | null
          business_ai_profile_id: string | null
          channel: Database["public"]["Enums"]["conversation_channel"]
          communication_endpoint_id: string | null
          consent_purpose: Database["public"]["Enums"]["communication_consent_purpose"]
          contact_channel_identity_id: string
          contact_id: string
          conversation_id: string
          created_at: string
          direction: Database["public"]["Enums"]["message_direction"]
          id: string
          location_id: string
          metadata: Json
          occurred_at: string
          organization_id: string
          profile_revision_id: string | null
          provider_event_id: string | null
          sender_type: Database["public"]["Enums"]["message_sender_type"]
          sender_user_id: string | null
          status: Database["public"]["Enums"]["message_status"]
        }
      }
      queue_sms_reply:
        | {
            Args: { message_body: string; target_conversation_id: string }
            Returns: {
              actor_metadata: Json
              actor_reference: string | null
              actor_type: Database["public"]["Enums"]["communication_actor_type"]
              body: string | null
              business_ai_profile_id: string | null
              channel: Database["public"]["Enums"]["conversation_channel"]
              communication_endpoint_id: string | null
              consent_purpose: Database["public"]["Enums"]["communication_consent_purpose"]
              contact_channel_identity_id: string
              contact_id: string
              conversation_id: string
              created_at: string
              direction: Database["public"]["Enums"]["message_direction"]
              id: string
              location_id: string
              metadata: Json
              occurred_at: string
              organization_id: string
              profile_revision_id: string | null
              provider_event_id: string | null
              sender_type: Database["public"]["Enums"]["message_sender_type"]
              sender_user_id: string | null
              status: Database["public"]["Enums"]["message_status"]
            }
            SetofOptions: {
              from: "*"
              to: "messages"
              isOneToOne: true
              isSetofReturn: false
            }
          }
        | {
            Args: {
              actor_user_id: string
              allowed_recipients: string[]
              message_body: string
              outbound_mode: string
              target_conversation_id: string
            }
            Returns: {
              actor_metadata: Json
              actor_reference: string | null
              actor_type: Database["public"]["Enums"]["communication_actor_type"]
              body: string | null
              business_ai_profile_id: string | null
              channel: Database["public"]["Enums"]["conversation_channel"]
              communication_endpoint_id: string | null
              consent_purpose: Database["public"]["Enums"]["communication_consent_purpose"]
              contact_channel_identity_id: string
              contact_id: string
              conversation_id: string
              created_at: string
              direction: Database["public"]["Enums"]["message_direction"]
              id: string
              location_id: string
              metadata: Json
              occurred_at: string
              organization_id: string
              profile_revision_id: string | null
              provider_event_id: string | null
              sender_type: Database["public"]["Enums"]["message_sender_type"]
              sender_user_id: string | null
              status: Database["public"]["Enums"]["message_status"]
            }
            SetofOptions: {
              from: "*"
              to: "messages"
              isOneToOne: true
              isSetofReturn: false
            }
          }
      prepare_business_ai_profile_activation: {
        Args: { profile_id: string }
        Returns: {
          active_profile_revision_id: string | null
          business_ai_profile_id: string
          checklist: Json
          confidence_score: number | null
          created_at: string
          go_live_at: string | null
          id: string
          location_id: string
          notes: string | null
          organization_id: string
          owner_user_id: string | null
          profile_health_score: number | null
          profile_revision_id: string
          status: Database["public"]["Enums"]["activation_status"]
          target_subscription_id: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "managed_activations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      record_alert_event: {
        Args: {
          p_alert_key: string
          p_severity: string
          p_title: string
          p_description: string
          p_context?: Json
        }
        Returns: string
      }
      record_email_event: {
        Args: {
          p_provider_name: string
          p_provider_message_id: string
          p_event_type: Database["public"]["Enums"]["email_event_type"]
          p_event_data?: Json
          p_occurred_at?: string
        }
        Returns: string
      }
      record_health_check_snapshot: {
        Args: {
          p_check_name: string
          p_status: Database["public"]["Enums"]["health_status"]
          p_message?: string | null
          p_details?: Json
        }
        Returns: string
      }
      record_observability_event: {
        Args: {
          p_event_type: string
          p_severity: string
          p_source: string
          p_message: string
          p_context?: Json
          p_organization_id?: string | null
          p_location_id?: string | null
          p_trace_id?: string | null
        }
        Returns: string
      }
      record_profile_fact_provenance: {
        Args: {
          revision_id: string
          field_name: string
          item_id: string
          source: Database["public"]["Enums"]["profile_fact_source"]
          confidence?: string | null
          evidence_refs?: Json
        }
        Returns: {
          confidence: string | null
          confirmed_at: string | null
          confirmed_by: string | null
          created_at: string
          created_by: string | null
          field_name: string
          id: string
          item_id: string
          revision_id: string
          source: Database["public"]["Enums"]["profile_fact_source"]
          verification_state: Database["public"]["Enums"]["profile_fact_verification_state"]
        }
      }
      record_phone_routing_verification: {
        Args: {
          phone_routing_setup_id: string
          verification_evidence?: Json
          verification_notes?: string | null
          verification_scenario: string
          verification_status: string
        }
        Returns: {
          created_at: string
          evidence: Json
          id: string
          location_id: string
          notes: string | null
          organization_id: string
          phone_routing_setup_id: string
          scenario: string
          status: string
          updated_at: string
          verified_at: string | null
          verified_by: string | null
        }
      }
      record_worker_voice_event: {
        Args: {
          event_type: string
          external_event_id: string
          failure_category?: string
          failure_summary?: string
          payload_digest: string
          provider_account_reference: string
          provider_call_id: string
          provider_key: string
          sanitized_payload?: Json
          structured_data?: Json
          summary?: string
          transcript?: string
        }
        Returns: Json
      }
      reject_business_ai_profile_revision: {
        Args: { reason: string; revision_id: string }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          business_ai_profile_id: string
          business_information: Json
          change_summary: string | null
          communication_rules: Json
          created_at: string
          created_by: string | null
          crm_rules: Json
          escalation_rules: Json
          faqs: Json
          greeting: string | null
          hours: Json
          id: string
          knowledge_sources: Json
          lead_qualification_rules: Json
          location_id: string
          organization_id: string
          policies: Json
          primary_goal: string | null
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          scheduling_rules: Json
          service_areas: Json
          services: Json
          staff_directory: Json
          status: Database["public"]["Enums"]["profile_revision_status"]
          submitted_at: string | null
          submitted_by: string | null
          updated_at: string
          version_number: number
          workflow_rules: Json
        }
        SetofOptions: {
          from: "*"
          to: "business_ai_profile_revisions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      resolve_voice_assistant_request: {
        Args: {
          external_event_id: string
          from_address: string
          payload_digest: string
          provider_account_reference: string
          provider_call_id: string
          provider_key: string
          sanitized_payload?: Json
          to_address: string
        }
        Returns: Json
      }
      resolve_standard_call_intake_request: {
        Args: {
          external_event_id: string
          from_address: string
          payload_digest: string
          provider_account_reference: string
          provider_call_id: string
          provider_key: string
          sanitized_payload?: Json
          to_address: string
        }
        Returns: Json
      }
      resolve_worker_voice_assistant_request: {
        Args: {
          external_event_id: string
          from_address: string
          payload_digest: string
          provider_account_reference: string
          provider_call_id: string
          provider_key: string
          sanitized_payload?: Json
          to_address: string
        }
        Returns: Json
      }
      release_expired_email_leases: {
        Args: Record<string, never>
        Returns: number
      }
      reactivate_subscription: {
        Args: { p_subscription_id: string; p_payment_method_id?: string | null }
        Returns: Json
      }
      replay_dead_letter_email: {
        Args: { p_outbox_id: string; p_reason?: string | null }
        Returns: string
      }
      resolve_alert_event: {
        Args: { p_alert_id: string }
        Returns: undefined
      }
      resolve_location_package_identity: {
        Args: {
          target_location_id: string
          target_organization_id: string
        }
        Returns: {
          plan_code: string
          scope: Database["public"]["Enums"]["subscription_scope"]
          status: Database["public"]["Enums"]["subscription_status"]
          subscription_id: string
        }[]
      }
      resolve_location_subscription: {
        Args: {
          required_entitlement: Database["public"]["Enums"]["activated_service_type"] | null
          target_location_id: string
          target_organization_id: string
        }
        Returns: {
          plan_code: string
          scope: Database["public"]["Enums"]["subscription_scope"]
          status: Database["public"]["Enums"]["subscription_status"]
          subscription_id: string
        }[]
      }
      suspend_subscription: {
        Args: { p_subscription_id: string }
        Returns: Json
      }
      revoke_organization_invitation: {
        Args: { target_invitation_id: string }
        Returns: undefined
      }
      save_business_ai_profile_draft: {
        Args: {
          business_information: Json
          change_summary: string
          communication_rules: Json
          crm_rules: Json
          escalation_rules: Json
          faqs: Json
          greeting: string
          hours: Json
          knowledge_sources: Json
          lead_qualification_rules: Json
          policies: Json
          primary_goal: string
          revision_id: string
          scheduling_rules: Json
          service_areas: Json
          services: Json
          staff_directory: Json
          workflow_rules: Json
        }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          business_ai_profile_id: string
          business_information: Json
          change_summary: string | null
          communication_rules: Json
          created_at: string
          created_by: string | null
          crm_rules: Json
          escalation_rules: Json
          faqs: Json
          greeting: string | null
          hours: Json
          id: string
          knowledge_sources: Json
          lead_qualification_rules: Json
          location_id: string
          organization_id: string
          policies: Json
          primary_goal: string | null
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          scheduling_rules: Json
          service_areas: Json
          services: Json
          staff_directory: Json
          status: Database["public"]["Enums"]["profile_revision_status"]
          submitted_at: string | null
          submitted_by: string | null
          updated_at: string
          version_number: number
          workflow_rules: Json
        }
        SetofOptions: {
          from: "*"
          to: "business_ai_profile_revisions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      save_phone_routing_setup_selection: {
        Args: {
          notes?: string | null
          selected_environment_type: string
          selected_provider_name?: string | null
          selected_provider_slug?: string | null
          target_location_id: string
        }
        Returns: {
          created_at: string
          created_by: string | null
          customer_notes: string | null
          destination_endpoint_id: string | null
          environment_type: string
          forwarding_method: string
          id: string
          instruction_snapshot: Json
          instruction_source_url: string | null
          instruction_version: string | null
          location_id: string
          organization_id: string
          provider_name: string | null
          provider_slug: string | null
          rollback_instructions: string | null
          status: string
          updated_at: string
          updated_by: string | null
        }
      }
      set_conversation_read_state: {
        Args: { target_conversation_id: string; target_is_read: boolean }
        Returns: {
          activated_service_id: string | null
          assigned_to: string | null
          business_ai_profile_id: string | null
          channel: Database["public"]["Enums"]["conversation_channel"]
          closed_at: string | null
          communication_endpoint_id: string | null
          contact_id: string
          created_at: string
          customer_email: string | null
          customer_name: string
          customer_phone: string | null
          external_thread_id: string | null
          first_message_at: string | null
          id: string
          last_activity_at: string
          location_id: string
          organization_id: string
          status: Database["public"]["Enums"]["conversation_status"]
          summary: string | null
          thread_key: string
          thread_metadata: Json
          unread_count: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "conversations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_profile_fact_verification: {
        Args: {
          provenance_id: string
          verification_state: Database["public"]["Enums"]["profile_fact_verification_state"]
        }
        Returns: {
          confidence: string | null
          confirmed_at: string | null
          confirmed_by: string | null
          created_at: string
          created_by: string | null
          field_name: string
          id: string
          item_id: string
          revision_id: string
          source: Database["public"]["Enums"]["profile_fact_source"]
          verification_state: Database["public"]["Enums"]["profile_fact_verification_state"]
        }
      }
      submit_business_ai_profile_revision: {
        Args: { revision_id: string }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          business_ai_profile_id: string
          business_information: Json
          change_summary: string | null
          communication_rules: Json
          created_at: string
          created_by: string | null
          crm_rules: Json
          escalation_rules: Json
          faqs: Json
          greeting: string | null
          hours: Json
          id: string
          knowledge_sources: Json
          lead_qualification_rules: Json
          location_id: string
          organization_id: string
          policies: Json
          primary_goal: string | null
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          scheduling_rules: Json
          service_areas: Json
          services: Json
          staff_directory: Json
          status: Database["public"]["Enums"]["profile_revision_status"]
          submitted_at: string | null
          submitted_by: string | null
          updated_at: string
          version_number: number
          workflow_rules: Json
        }
        SetofOptions: {
          from: "*"
          to: "business_ai_profile_revisions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      submit_business_ai_profile_revision_with_review_queue: {
        Args: {
          actor_user_id: string
          application_gate_confirmed: boolean
          target_environment: Database["public"]["Enums"]["feature_flag_environment"]
          target_revision_id: string
        }
        Returns: string | null
      }
      request_profile_review_agent_rerun: {
        Args: {
          reason: string
          target_manual_request_id: string
          target_run_id: string
        }
        Returns: string
      }
      sync_ai_knowledge_sources: {
        Args: { target_organization_id: string; target_location_id: string }
        Returns: Json
      }
      transition_conversation_status: {
        Args: {
          target_conversation_id: string
          target_status: Database["public"]["Enums"]["conversation_status"]
        }
        Returns: {
          activated_service_id: string | null
          assigned_to: string | null
          business_ai_profile_id: string | null
          channel: Database["public"]["Enums"]["conversation_channel"]
          closed_at: string | null
          communication_endpoint_id: string | null
          contact_id: string
          created_at: string
          customer_email: string | null
          customer_name: string
          customer_phone: string | null
          external_thread_id: string | null
          first_message_at: string | null
          id: string
          last_activity_at: string
          location_id: string
          organization_id: string
          status: Database["public"]["Enums"]["conversation_status"]
          summary: string | null
          thread_key: string
          thread_metadata: Json
          unread_count: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "conversations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_location: {
        Args: {
          target_location_id: string
          loc_name?: string | null
          loc_phone?: string | null
          loc_address_line_1?: string | null
          loc_address_line_2?: string | null
          loc_city?: string | null
          loc_region?: string | null
          loc_postal_code?: string | null
          loc_country?: string | null
          loc_timezone?: string | null
          clear_phone?: boolean
          clear_address?: boolean
        }
        Returns: {
          address_line_1: string | null
          address_line_2: string | null
          city: string | null
          country: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          organization_id: string
          phone: string | null
          postal_code: string | null
          region: string | null
          timezone: string
          updated_at: string
        }
      }
      update_lead: {
        Args: {
          target_lead_id: string
          lead_name?: string | null
          lead_source?: string | null
          lead_stage?: Database["public"]["Enums"]["lead_stage"] | null
          lead_estimated_value?: number | null
          lead_next_step?: string | null
          lead_assigned_to?: string | null
          clear_assigned_to?: boolean
          clear_estimated_value?: boolean
          clear_next_step?: boolean
        }
        Returns: {
          assigned_to: string | null
          business_ai_profile_id: string | null
          conversation_id: string | null
          created_at: string
          estimated_value: number | null
          id: string
          location_id: string
          name: string
          next_step: string | null
          organization_id: string
          source: string
          stage: Database["public"]["Enums"]["lead_stage"]
          updated_at: string
        }
      }
      update_organization: {
        Args: {
          target_organization_id: string
          target_location_id: string
          org_name?: string | null
          org_legal_name?: string | null
          org_website_url?: string | null
          clear_legal_name?: boolean
          clear_website_url?: boolean
        }
        Returns: {
          billing_email: string | null
          created_at: string
          created_by: string | null
          id: string
          legal_name: string | null
          name: string
          updated_at: string
          website_url: string | null
        }
      }
      update_task: {
        Args: {
          target_task_id: string
          task_title?: string | null
          task_status?: Database["public"]["Enums"]["task_status"] | null
          task_priority?: Database["public"]["Enums"]["task_priority"] | null
          task_due_at?: string | null
          task_owner_label?: string | null
          task_assigned_to?: string | null
          clear_assigned_to?: boolean
          clear_due_at?: boolean
          clear_owner_label?: boolean
        }
        Returns: {
          assigned_to: string | null
          business_ai_profile_id: string | null
          conversation_id: string | null
          created_at: string
          due_at: string | null
          id: string
          lead_id: string | null
          location_id: string
          organization_id: string
          owner_label: string | null
          priority: Database["public"]["Enums"]["task_priority"]
          status: Database["public"]["Enums"]["task_status"]
          title: string
          updated_at: string
        }
      }
      upsert_ai_knowledge_source: {
        Args: {
          target_organization_id: string
          target_location_id: string
          target_revision_id: string
          target_source_type: Database["public"]["Enums"]["ai_knowledge_source_type"]
          target_title: string
          target_summary: string | null
          target_content: Json
          target_item_count: number
          target_health: Database["public"]["Enums"]["ai_knowledge_health"]
        }
        Returns: undefined
      }
      user_has_organization_capability: {
        Args: {
          required_capability: Database["public"]["Enums"]["organization_capability"]
          target_location_id: string
          target_organization_id: string
          target_user_id: string
        }
        Returns: boolean
      }
      reject_website_crawl_job: {
        Args: {
          target_job_id: string
        }
        Returns: Json
      }
      review_crawl_page: {
        Args: {
          target_page_id: string
          review_action: string
        }
        Returns: Json
      }
      submit_website_crawl: {
        Args: {
          target_location_id: string
          website_url: string
        }
        Returns: Json
      }
      sync_location_website_knowledge: {
        Args: {
          target_organization_id: string
          target_location_id: string
        }
        Returns: string | null
      }
    }
    Enums: {
      activated_service_status: "setup" | "active" | "paused" | "cancelled"
      activated_service_type:
        | "communication_hub"
        | "ai_front_desk"
        | "ai_business_operations"
      activation_status:
        | "new_signup"
        | "website_scan_pending"
        | "profile_generated"
        | "needs_review"
        | "approved"
        | "activation_pending"
        | "activation_running"
        | "live"
        | "failed"
      admin_capability:
        | "profile_review"
        | "activation_manage"
        | "tenant_directory_view"
        | "subscription_manage"
        | "support_manage"
        | "reliability_manage"
        | "platform_health_view"
        | "customer_health_view"
        | "analytics_view"
        | "communication_manage"
        | "ai_front_desk_manage"
        | "role_lab_manage"
        | "profile_review_agent_manage"
      ai_knowledge_health: "missing" | "incomplete" | "needs_review" | "ready" | "stale"
      ai_knowledge_source_origin: "business_ai_profile" | "manual" | "website" | "imported"
      ai_knowledge_source_status: "active" | "archived"
      ai_knowledge_source_type:
        | "business_identity"
        | "services"
        | "hours"
        | "service_area"
        | "faqs"
        | "policies"
        | "staff_directory"
        | "communication_rules"
        | "escalation_rules"
        | "lead_qualification_rules"
        | "website_knowledge"
      api_key_status: "active" | "revoked" | "expired"
      call_session_status:
        | "ringing"
        | "in_progress"
        | "transferring"
        | "completed"
        | "failed"
      call_session_type:
        | "ai_answered"
        | "transferred"
        | "message_taken"
        | "missed"
        | "voicemail"
        | "abandoned"
      communication_actor_type:
        | "human_contact"
        | "human_user"
        | "system"
        | "automation"
        | "ai_agent"
        | "provider"
        | "workflow"
      communication_address_type: "phone" | "email" | "web" | "provider"
      communication_asset_status:
        | "pending"
        | "available"
        | "quarantined"
        | "deleted"
      communication_consent_purpose: "transactional" | "marketing"
      communication_consent_status:
        | "unknown"
        | "granted"
        | "denied"
        | "opted_out"
      communication_endpoint_status:
        | "provisioning"
        | "active"
        | "paused"
        | "disabled"
      communication_outbox_status:
        | "pending"
        | "processing"
        | "processed"
        | "failed"
        | "dead_letter"
      contact_status: "active" | "blocked" | "archived"
      conversation_channel: "phone" | "sms" | "email" | "web"
      conversation_status:
        | "needs_reply"
        | "handled"
        | "booked"
        | "follow_up"
        | "closed"
      delivery_attempt_status:
        | "queued"
        | "submitted"
        | "sent"
        | "delivered"
        | "failed"
        | "undelivered"
        | "cancelled"
      email_delivery_status: "attempted" | "accepted" | "rejected" | "bounced" | "deferred"
      email_event_type: "delivered" | "opened" | "clicked" | "bounced" | "complained" | "unsubscribed" | "deferred" | "dropped"
      email_failure_classification: "invalid_recipient" | "provider_error" | "rate_limited" | "template_error" | "configuration_error" | "blacklisted" | "quota_exceeded" | "unknown"
      email_outbox_status: "pending" | "leased" | "sent" | "failed" | "dead_letter"
      email_suppression_reason: "bounce_permanent" | "bounce_transient" | "complaint" | "unsubscribed" | "admin_blocked"
      email_type: "organization_invitation" | "account_assistance" | "activation_approved" | "activation_rejected" | "profile_review_requested" | "support_acknowledgement" | "notification_digest" | "reliability_alert" | "administrative_notice" | "payment_confirmed" | "past_due" | "suspended" | "reactivated"
      feature_flag_environment: "development" | "staging" | "production"
      health_status: "healthy" | "degraded" | "warning" | "error" | "unknown"
      integration_connection_status:
        | "connected"
        | "not_connected"
        | "warning"
        | "error"
      lead_stage: "new" | "qualified" | "pending" | "scheduled" | "won" | "lost"
      membership_status: "invited" | "active" | "disabled"
      message_direction: "inbound" | "outbound"
      message_part_type:
        | "text"
        | "html"
        | "attachment"
        | "image"
        | "audio"
        | "video"
        | "transcript"
        | "structured"
      message_sender_type: "contact" | "user" | "system"
      message_status:
        | "received"
        | "queued"
        | "sent"
        | "delivered"
        | "failed"
        | "cancelled"
      notification_type:
        | "action_required"
        | "review_needed"
        | "profile_update"
        | "lead_follow_up"
        | "escalation"
        | "billing"
      organization_capability:
        | "reply_to_communications"
        | "assign_conversations"
        | "manage_leads"
        | "manage_tasks"
        | "invite_users"
        | "change_settings"
      organization_invitation_status:
        | "pending"
        | "accepted"
        | "revoked"
        | "expired"
      organization_role: "owner" | "admin" | "manager" | "staff"
      platform_role:
        | "platform_admin"
        | "operations"
        | "support"
        | "billing_admin"
        | "analyst"
      profile_fact_source:
        | "customer_entered"
        | "website_crawl"
        | "vertical_template"
        | "platform_admin"
        | "existing_approved_profile"
        | "ai_inferred"
      profile_fact_verification_state:
        | "unreviewed"
        | "customer_confirmed"
        | "customer_corrected"
        | "admin_verified"
        | "rejected"
      profile_health_status: "healthy" | "needs_review" | "action_required"
      profile_revision_status:
        | "draft"
        | "in_review"
        | "approved"
        | "rejected"
        | "superseded"
      profile_status:
        | "draft"
        | "in_review"
        | "activation_pending"
        | "active"
        | "paused"
      provider_event_status:
        | "pending"
        | "processing"
        | "processed"
        | "ignored"
        | "failed"
        | "dead_letter"
      reliability_event_status:
        | "open"
        | "investigating"
        | "mitigated"
        | "resolved"
      reliability_severity: "info" | "low" | "medium" | "high" | "critical"
      subscription_scope: "organization" | "location"
      subscription_status:
        | "pending_payment"
        | "pending_activation"
        | "trialing"
        | "active"
        | "past_due"
        | "paused"
        | "suspended"
        | "cancelled"
        | "expired"
      support_ticket_status:
        | "open"
        | "in_progress"
        | "waiting_on_customer"
        | "resolved"
        | "closed"
      task_priority: "low" | "normal" | "high" | "critical"
      task_status: "open" | "in_progress" | "completed" | "cancelled"
      webhook_status: "active" | "paused" | "failing" | "disabled"
      website_crawl_page_status: "pending" | "processing" | "ready" | "failed"
      website_crawl_review_status: "needs_review" | "approved" | "rejected"
      website_crawl_status: "pending" | "processing" | "completed" | "failed" | "rejected"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      activated_service_status: ["setup", "active", "paused", "cancelled"],
      activated_service_type: [
        "communication_hub",
        "ai_front_desk",
        "ai_business_operations",
      ],
      activation_status: [
        "new_signup",
        "website_scan_pending",
        "profile_generated",
        "needs_review",
        "approved",
        "activation_pending",
        "activation_running",
        "live",
        "failed",
      ],
      admin_capability: [
        "profile_review",
        "activation_manage",
        "tenant_directory_view",
        "subscription_manage",
        "support_manage",
        "reliability_manage",
        "platform_health_view",
        "customer_health_view",
        "analytics_view",
        "communication_manage",
        "ai_front_desk_manage",
        "role_lab_manage",
        "profile_review_agent_manage",
      ],
      ai_knowledge_health: ["missing", "incomplete", "needs_review", "ready", "stale"],
      ai_knowledge_source_origin: ["business_ai_profile", "manual", "website", "imported"],
      ai_knowledge_source_status: ["active", "archived"],
      ai_knowledge_source_type: [
        "business_identity",
        "services",
        "hours",
        "service_area",
        "faqs",
        "policies",
        "staff_directory",
        "communication_rules",
        "escalation_rules",
        "lead_qualification_rules",
        "website_knowledge",
      ],
      api_key_status: ["active", "revoked", "expired"],
      communication_actor_type: [
        "human_contact",
        "human_user",
        "system",
        "automation",
        "ai_agent",
        "provider",
        "workflow",
      ],
      communication_address_type: ["phone", "email", "web", "provider"],
      communication_asset_status: [
        "pending",
        "available",
        "quarantined",
        "deleted",
      ],
      communication_consent_purpose: ["transactional", "marketing"],
      communication_consent_status: [
        "unknown",
        "granted",
        "denied",
        "opted_out",
      ],
      communication_endpoint_status: [
        "provisioning",
        "active",
        "paused",
        "disabled",
      ],
      communication_outbox_status: [
        "pending",
        "processing",
        "processed",
        "failed",
        "dead_letter",
      ],
      contact_status: ["active", "blocked", "archived"],
      conversation_channel: ["phone", "sms", "email", "web"],
      conversation_status: [
        "needs_reply",
        "handled",
        "booked",
        "follow_up",
        "closed",
      ],
      delivery_attempt_status: [
        "queued",
        "submitted",
        "sent",
        "delivered",
        "failed",
        "undelivered",
        "cancelled",
      ],
      email_delivery_status: ["attempted", "accepted", "rejected", "bounced", "deferred"],
      email_event_type: ["delivered", "opened", "clicked", "bounced", "complained", "unsubscribed", "deferred", "dropped"],
      email_failure_classification: ["invalid_recipient", "provider_error", "rate_limited", "template_error", "configuration_error", "blacklisted", "quota_exceeded", "unknown"],
      email_outbox_status: ["pending", "leased", "sent", "failed", "dead_letter"],
      email_suppression_reason: ["bounce_permanent", "bounce_transient", "complaint", "unsubscribed", "admin_blocked"],
      email_type: ["organization_invitation", "account_assistance", "activation_approved", "activation_rejected", "profile_review_requested", "support_acknowledgement", "notification_digest", "reliability_alert", "administrative_notice", "payment_confirmed", "past_due", "suspended", "reactivated"],
      feature_flag_environment: ["development", "staging", "production"],
      health_status: ["healthy", "degraded", "warning", "error", "unknown"],
      integration_connection_status: [
        "connected",
        "not_connected",
        "warning",
        "error",
      ],
      lead_stage: ["new", "qualified", "pending", "scheduled", "won", "lost"],
      membership_status: ["invited", "active", "disabled"],
      message_direction: ["inbound", "outbound"],
      message_part_type: [
        "text",
        "html",
        "attachment",
        "image",
        "audio",
        "video",
        "transcript",
        "structured",
      ],
      message_sender_type: ["contact", "user", "system"],
      message_status: [
        "received",
        "queued",
        "sent",
        "delivered",
        "failed",
        "cancelled",
      ],
      notification_type: [
        "action_required",
        "review_needed",
        "profile_update",
        "lead_follow_up",
        "escalation",
        "billing",
      ],
      organization_capability: [
        "reply_to_communications",
        "assign_conversations",
        "manage_leads",
        "manage_tasks",
        "invite_users",
        "change_settings",
      ],
      organization_invitation_status: [
        "pending",
        "accepted",
        "revoked",
        "expired",
      ],
      organization_role: ["owner", "admin", "manager", "staff"],
      platform_role: [
        "platform_admin",
        "operations",
        "support",
        "billing_admin",
        "analyst",
      ],
      profile_fact_source: [
        "customer_entered",
        "website_crawl",
        "vertical_template",
        "platform_admin",
        "existing_approved_profile",
        "ai_inferred",
      ],
      profile_fact_verification_state: [
        "unreviewed",
        "customer_confirmed",
        "customer_corrected",
        "admin_verified",
        "rejected",
      ],
      profile_health_status: ["healthy", "needs_review", "action_required"],
      profile_revision_status: [
        "draft",
        "in_review",
        "approved",
        "rejected",
        "superseded",
      ],
      profile_status: [
        "draft",
        "in_review",
        "activation_pending",
        "active",
        "paused",
      ],
      provider_event_status: [
        "pending",
        "processing",
        "processed",
        "ignored",
        "failed",
        "dead_letter",
      ],
      reliability_event_status: [
        "open",
        "investigating",
        "mitigated",
        "resolved",
      ],
      reliability_severity: ["info", "low", "medium", "high", "critical"],
      subscription_scope: ["organization", "location"],
      subscription_status: [
        "pending_payment",
        "pending_activation",
        "trialing",
        "active",
        "past_due",
        "paused",
        "suspended",
        "cancelled",
        "expired",
      ],
      support_ticket_status: [
        "open",
        "in_progress",
        "waiting_on_customer",
        "resolved",
        "closed",
      ],
      task_priority: ["low", "normal", "high", "critical"],
      task_status: ["open", "in_progress", "completed", "cancelled"],
      webhook_status: ["active", "paused", "failing", "disabled"],
    },
  },
} as const
