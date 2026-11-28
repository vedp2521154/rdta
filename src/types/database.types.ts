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
    PostgrestVersion: "14.18"
  }
  private: {
    Tables: {
      audit_events: {
        Row: {
          action: string
          actor_id: string | null
          changed_fields: Json
          entity_id: string | null
          id: string
          occurred_at: string
          revision_id: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          changed_fields?: Json
          entity_id?: string | null
          id?: string
          occurred_at?: string
          revision_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          changed_fields?: Json
          entity_id?: string | null
          id?: string
          occurred_at?: string
          revision_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_events_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "content_entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_events_revision_id_fkey"
            columns: ["revision_id"]
            isOneToOne: false
            referencedRelation: "content_revisions"
            referencedColumns: ["id"]
          },
        ]
      }
      content_entities: {
        Row: {
          content_kind: string
          created_at: string
          current_public_version: number
          fact_owner: string | null
          id: string
          updated_at: string
          verification_state: string
        }
        Insert: {
          content_kind: string
          created_at?: string
          current_public_version?: number
          fact_owner?: string | null
          id?: string
          updated_at?: string
          verification_state?: string
        }
        Update: {
          content_kind?: string
          created_at?: string
          current_public_version?: number
          fact_owner?: string | null
          id?: string
          updated_at?: string
          verification_state?: string
        }
        Relationships: []
      }
      content_evidence: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          approved_payload_hash: string | null
          approved_revision_version: number | null
          created_at: string
          entity_id: string
          evidence_kind: string
          evidence_reference: string | null
          evidence_scope: string
          id: string
          permission_status: string | null
          review_notes: string | null
          review_sequence: number
          reviewed_at: string
          revision_id: string | null
          source_payload_hash: string | null
          source_summary: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          approved_payload_hash?: string | null
          approved_revision_version?: number | null
          created_at?: string
          entity_id: string
          evidence_kind: string
          evidence_reference?: string | null
          evidence_scope?: string
          id?: string
          permission_status?: string | null
          review_notes?: string | null
          review_sequence?: never
          reviewed_at?: string
          revision_id?: string | null
          source_payload_hash?: string | null
          source_summary: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          approved_payload_hash?: string | null
          approved_revision_version?: number | null
          created_at?: string
          entity_id?: string
          evidence_kind?: string
          evidence_reference?: string | null
          evidence_scope?: string
          id?: string
          permission_status?: string | null
          review_notes?: string | null
          review_sequence?: never
          reviewed_at?: string
          revision_id?: string | null
          source_payload_hash?: string | null
          source_summary?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_evidence_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "content_entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_evidence_revision_id_fkey"
            columns: ["revision_id"]
            isOneToOne: false
            referencedRelation: "content_revisions"
            referencedColumns: ["id"]
          },
        ]
      }
      content_revisions: {
        Row: {
          author_id: string | null
          base_public_version: number
          content_kind: string
          created_at: string
          decided_at: string | null
          decision_actor_id: string | null
          entity_id: string
          id: string
          payload: Json
          rejection_reason: string | null
          revision_number: number
          revision_state: string
          revision_version: number
          schema_version: number
          submitted_at: string | null
          updated_at: string
        }
        Insert: {
          author_id?: string | null
          base_public_version?: number
          content_kind: string
          created_at?: string
          decided_at?: string | null
          decision_actor_id?: string | null
          entity_id: string
          id?: string
          payload: Json
          rejection_reason?: string | null
          revision_number: number
          revision_state?: string
          revision_version?: number
          schema_version?: number
          submitted_at?: string | null
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          base_public_version?: number
          content_kind?: string
          created_at?: string
          decided_at?: string | null
          decision_actor_id?: string | null
          entity_id?: string
          id?: string
          payload?: Json
          rejection_reason?: string | null
          revision_number?: number
          revision_state?: string
          revision_version?: number
          schema_version?: number
          submitted_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_revisions_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "content_entities"
            referencedColumns: ["id"]
          },
        ]
      }
      media_objects: {
        Row: {
          asset_id: string
          byte_size: number
          content_sha256: string
          created_at: string
          error_code: string | null
          height: number | null
          id: string
          mime_type: string
          object_kind: string
          object_path: string
          processing_state: string
          updated_at: string
          width: number | null
        }
        Insert: {
          asset_id: string
          byte_size: number
          content_sha256: string
          created_at?: string
          error_code?: string | null
          height?: number | null
          id?: string
          mime_type: string
          object_kind: string
          object_path: string
          processing_state?: string
          updated_at?: string
          width?: number | null
        }
        Update: {
          asset_id?: string
          byte_size?: number
          content_sha256?: string
          created_at?: string
          error_code?: string | null
          height?: number | null
          id?: string
          mime_type?: string
          object_kind?: string
          object_path?: string
          processing_state?: string
          updated_at?: string
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "media_objects_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "content_entities"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_accounts: {
        Row: {
          auth_user_id: string
          created_at: string
          display_name: string
          is_active: boolean
          provisioned_at: string
          revoked_at: string | null
          role: string
          updated_at: string
        }
        Insert: {
          auth_user_id: string
          created_at?: string
          display_name: string
          is_active?: boolean
          provisioned_at?: string
          revoked_at?: string | null
          role: string
          updated_at?: string
        }
        Update: {
          auth_user_id?: string
          created_at?: string
          display_name?: string
          is_active?: boolean
          provisioned_at?: string
          revoked_at?: string | null
          role?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      achievement_payload_is_valid: {
        Args: { p: Json; require_complete?: boolean }
        Returns: boolean
      }
      activity_payload_is_valid: {
        Args: { p_kind: string; p_payload: Json; p_strict?: boolean }
        Returns: boolean
      }
      club_payload_hash: { Args: { p: Json }; Returns: string }
      club_payload_is_valid: {
        Args: { p: Json; p_strict?: boolean }
        Returns: boolean
      }
      club_publication_requirements: {
        Args: { p_fact_owner: string; p_payload: Json; p_revision_id: string }
        Returns: boolean
      }
      club_schedule_is_valid: { Args: { p: Json }; Returns: boolean }
      lock_activity_revision: {
        Args: { p_kind: string; p_revision_id: string }
        Returns: undefined
      }
      lock_club_entity: { Args: { p_entity_id: string }; Returns: undefined }
      request_actor_id: { Args: never; Returns: string }
      request_assurance_level: { Args: never; Returns: string }
      require_admin: { Args: never; Returns: string }
      require_editor: { Args: never; Returns: string }
      revision_payload_is_valid: {
        Args: { p_kind: string; p_payload: Json; p_schema_version: number }
        Returns: boolean
      }
      safe_activity_https_url: {
        Args: { p_max?: number; p_url: string }
        Returns: boolean
      }
      site_content_payload_is_valid: {
        Args: { p: Json; p_strict?: boolean }
        Returns: boolean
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
      achievements: {
        Row: {
          approved_subject_name: string | null
          category: string
          created_at: string
          date_precision: string
          description: string | null
          event_date: string | null
          event_name: string
          event_year: number | null
          id: string
          is_archived: boolean
          media_id: string | null
          public_version: number
          publication_state: string
          published_at: string | null
          result: string
          slug: string
          subject_type: string
          title: string
          updated_at: string
          venue: string | null
        }
        Insert: {
          approved_subject_name?: string | null
          category: string
          created_at?: string
          date_precision: string
          description?: string | null
          event_date?: string | null
          event_name: string
          event_year?: number | null
          id: string
          is_archived?: boolean
          media_id?: string | null
          public_version?: number
          publication_state?: string
          published_at?: string | null
          result: string
          slug: string
          subject_type: string
          title: string
          updated_at?: string
          venue?: string | null
        }
        Update: {
          approved_subject_name?: string | null
          category?: string
          created_at?: string
          date_precision?: string
          description?: string | null
          event_date?: string | null
          event_name?: string
          event_year?: number | null
          id?: string
          is_archived?: boolean
          media_id?: string | null
          public_version?: number
          publication_state?: string
          published_at?: string | null
          result?: string
          slug?: string
          subject_type?: string
          title?: string
          updated_at?: string
          venue?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "achievements_media_id_fkey"
            columns: ["media_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      clubs: {
        Row: {
          address: string
          club_state: string
          coach_summary: string | null
          cover_media_id: string | null
          created_at: string
          description: string | null
          directions_url: string | null
          eligibility_text: string | null
          email_public: string | null
          id: string
          is_archived: boolean
          joining_instructions: string | null
          last_verified_on: string
          locality_id: string
          name: string
          phone_e164: string | null
          public_version: number
          publication_state: string
          published_at: string | null
          schedule: Json | null
          slug: string
          updated_at: string
          whatsapp_e164: string | null
        }
        Insert: {
          address: string
          club_state?: string
          coach_summary?: string | null
          cover_media_id?: string | null
          created_at?: string
          description?: string | null
          directions_url?: string | null
          eligibility_text?: string | null
          email_public?: string | null
          id: string
          is_archived?: boolean
          joining_instructions?: string | null
          last_verified_on: string
          locality_id: string
          name: string
          phone_e164?: string | null
          public_version?: number
          publication_state?: string
          published_at?: string | null
          schedule?: Json | null
          slug: string
          updated_at?: string
          whatsapp_e164?: string | null
        }
        Update: {
          address?: string
          club_state?: string
          coach_summary?: string | null
          cover_media_id?: string | null
          created_at?: string
          description?: string | null
          directions_url?: string | null
          eligibility_text?: string | null
          email_public?: string | null
          id?: string
          is_archived?: boolean
          joining_instructions?: string | null
          last_verified_on?: string
          locality_id?: string
          name?: string
          phone_e164?: string | null
          public_version?: number
          publication_state?: string
          published_at?: string | null
          schedule?: Json | null
          slug?: string
          updated_at?: string
          whatsapp_e164?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clubs_cover_media_id_fkey"
            columns: ["cover_media_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clubs_locality_id_fkey"
            columns: ["locality_id"]
            isOneToOne: false
            referencedRelation: "localities"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          address: string | null
          body: string
          cover_media_id: string | null
          created_at: string
          date_mode: string
          directions_url: string | null
          eligibility_text: string | null
          end_on: string | null
          ends_at: string | null
          event_state: string
          event_type: string
          id: string
          is_archived: boolean
          public_contact: string | null
          public_version: number
          publication_state: string
          published_at: string | null
          registration_deadline_at: string | null
          registration_enabled: boolean
          registration_instructions: string | null
          registration_url: string | null
          slug: string
          start_on: string | null
          starts_at: string | null
          status_note: string | null
          summary: string
          timezone: string
          title: string
          updated_at: string
          venue: string
        }
        Insert: {
          address?: string | null
          body: string
          cover_media_id?: string | null
          created_at?: string
          date_mode: string
          directions_url?: string | null
          eligibility_text?: string | null
          end_on?: string | null
          ends_at?: string | null
          event_state?: string
          event_type: string
          id: string
          is_archived?: boolean
          public_contact?: string | null
          public_version?: number
          publication_state?: string
          published_at?: string | null
          registration_deadline_at?: string | null
          registration_enabled?: boolean
          registration_instructions?: string | null
          registration_url?: string | null
          slug: string
          start_on?: string | null
          starts_at?: string | null
          status_note?: string | null
          summary: string
          timezone?: string
          title: string
          updated_at?: string
          venue: string
        }
        Update: {
          address?: string | null
          body?: string
          cover_media_id?: string | null
          created_at?: string
          date_mode?: string
          directions_url?: string | null
          eligibility_text?: string | null
          end_on?: string | null
          ends_at?: string | null
          event_state?: string
          event_type?: string
          id?: string
          is_archived?: boolean
          public_contact?: string | null
          public_version?: number
          publication_state?: string
          published_at?: string | null
          registration_deadline_at?: string | null
          registration_enabled?: boolean
          registration_instructions?: string | null
          registration_url?: string | null
          slug?: string
          start_on?: string | null
          starts_at?: string | null
          status_note?: string | null
          summary?: string
          timezone?: string
          title?: string
          updated_at?: string
          venue?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_cover_media_id_fkey"
            columns: ["cover_media_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      localities: {
        Row: {
          created_at: string
          enabled: boolean
          id: string
          label: string
          slug: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          enabled?: boolean
          id: string
          label: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          id?: string
          label?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      media_assets: {
        Row: {
          alt_text: string | null
          available_variants: string[]
          caption: string | null
          category: string
          created_at: string
          id: string
          image_date: string | null
          is_archived: boolean
          is_decorative: boolean
          public_version: number
          publication_state: string
          published_at: string | null
          slug: string
          title: string
          updated_at: string
        }
        Insert: {
          alt_text?: string | null
          available_variants?: string[]
          caption?: string | null
          category: string
          created_at?: string
          id: string
          image_date?: string | null
          is_archived?: boolean
          is_decorative?: boolean
          public_version?: number
          publication_state?: string
          published_at?: string | null
          slug: string
          title: string
          updated_at?: string
        }
        Update: {
          alt_text?: string | null
          available_variants?: string[]
          caption?: string | null
          category?: string
          created_at?: string
          id?: string
          image_date?: string | null
          is_archived?: boolean
          is_decorative?: boolean
          public_version?: number
          publication_state?: string
          published_at?: string | null
          slug?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      notices: {
        Row: {
          body: string
          category: string
          created_at: string
          id: string
          is_archived: boolean
          issued_on: string
          official_links: Json
          public_version: number
          publication_state: string
          published_at: string | null
          response_deadline_at: string | null
          slug: string
          summary: string
          title: string
          updated_at: string
          visibility_expires_at: string | null
        }
        Insert: {
          body: string
          category: string
          created_at?: string
          id: string
          is_archived?: boolean
          issued_on: string
          official_links?: Json
          public_version?: number
          publication_state?: string
          published_at?: string | null
          response_deadline_at?: string | null
          slug: string
          summary?: string
          title: string
          updated_at?: string
          visibility_expires_at?: string | null
        }
        Update: {
          body?: string
          category?: string
          created_at?: string
          id?: string
          is_archived?: boolean
          issued_on?: string
          official_links?: Json
          public_version?: number
          publication_state?: string
          published_at?: string | null
          response_deadline_at?: string | null
          slug?: string
          summary?: string
          title?: string
          updated_at?: string
          visibility_expires_at?: string | null
        }
        Relationships: []
      }
      site_content: {
        Row: {
          content: Json
          created_at: string
          id: string
          is_archived: boolean
          public_version: number
          publication_state: string
          published_at: string | null
          singleton_key: boolean
          updated_at: string
        }
        Insert: {
          content: Json
          created_at?: string
          id: string
          is_archived?: boolean
          public_version?: number
          publication_state?: string
          published_at?: string | null
          singleton_key?: boolean
          updated_at?: string
        }
        Update: {
          content?: Json
          created_at?: string
          id?: string
          is_archived?: boolean
          public_version?: number
          publication_state?: string
          published_at?: string | null
          singleton_key?: boolean
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_approve_gallery_media: {
        Args: {
          p_asset_id: string
          p_permission_note: string
          p_processing_id: string
        }
        Returns: boolean
      }
      admin_change_staff_access: {
        Args: { p_is_active: boolean; p_role: string; p_user_id: string }
        Returns: undefined
      }
      admin_create_site_settings_draft: { Args: never; Returns: Json }
      admin_dashboard_summary: { Args: never; Returns: Json }
      admin_list_gallery_review: {
        Args: { p_page: number; p_status: string }
        Returns: Json
      }
      admin_list_localities: {
        Args: { p_page?: number; p_page_size?: number; p_query?: string }
        Returns: Json
      }
      admin_list_staff_access: {
        Args: never
        Returns: {
          display_name: string
          is_active: boolean
          provisioned_at: string
          revoked_at: string
          role: string
          user_id: string
        }[]
      }
      admin_provision_staff: {
        Args: { p_display_name: string; p_role: string; p_user_id: string }
        Returns: undefined
      }
      admin_publish_achievement_revision: {
        Args: {
          p_expected_public_version: number
          p_expected_version: number
          p_revision_id: string
        }
        Returns: Json
      }
      admin_publish_activity_revision: {
        Args: {
          p_expected_public_version: number
          p_expected_version: number
          p_kind: string
          p_revision_id: string
        }
        Returns: Json
      }
      admin_publish_club_revision: {
        Args: {
          p_expected_public_version: number
          p_expected_version: number
          p_revision_id: string
        }
        Returns: Json
      }
      admin_publish_site_settings_revision: {
        Args: {
          p_expected_public_version: number
          p_expected_version: number
          p_revision_id: string
        }
        Returns: Json
      }
      admin_read_achievement_review: {
        Args: { p_revision_id: string }
        Returns: Json
      }
      admin_read_activity_review: {
        Args: { p_kind: string; p_revision_id: string }
        Returns: Json
      }
      admin_read_club_review: { Args: { p_revision_id: string }; Returns: Json }
      admin_read_site_settings: { Args: never; Returns: Json }
      admin_record_achievement_review: {
        Args: {
          p_expected_version: number
          p_permission_status: string
          p_reference: string
          p_revision_id: string
          p_source_summary: string
          p_verification_status: string
        }
        Returns: undefined
      }
      admin_record_activity_verification: {
        Args: {
          p_expected_version: number
          p_kind: string
          p_reference: string
          p_revision_id: string
          p_source_summary: string
          p_status: string
        }
        Returns: undefined
      }
      admin_record_club_review: {
        Args: {
          p_contact_permission: string
          p_expected_version: number
          p_fact_owner: string
          p_location_permission: string
          p_notes: string
          p_reference: string
          p_revision_id: string
          p_source_summary: string
        }
        Returns: undefined
      }
      admin_record_club_verification: {
        Args: {
          p_expected_version: number
          p_reference?: string
          p_revision_id: string
          p_source_summary: string
        }
        Returns: undefined
      }
      admin_reject_achievement_revision: {
        Args: {
          p_expected_version: number
          p_reason: string
          p_revision_id: string
        }
        Returns: number
      }
      admin_reject_activity_revision: {
        Args: {
          p_expected_version: number
          p_kind: string
          p_reason: string
          p_revision_id: string
        }
        Returns: number
      }
      admin_reject_club_revision: {
        Args: {
          p_expected_version: number
          p_reason: string
          p_revision_id: string
        }
        Returns: number
      }
      admin_reopen_site_settings_draft: {
        Args: { p_expected_version: number; p_revision_id: string }
        Returns: number
      }
      admin_save_locality: {
        Args: {
          p_enabled: boolean
          p_expected_updated_at: string
          p_id: string
          p_label: string
        }
        Returns: Json
      }
      admin_save_site_settings_draft: {
        Args: {
          p_content: Json
          p_expected_public_version: number
          p_expected_version: number
          p_revision_id: string
        }
        Returns: number
      }
      admin_set_achievement_visibility: {
        Args: {
          p_entity_id: string
          p_expected_public_version: number
          p_operation: string
        }
        Returns: number
      }
      admin_set_activity_visibility: {
        Args: {
          p_entity_id: string
          p_expected_public_version: number
          p_kind: string
          p_operation: string
        }
        Returns: Json
      }
      admin_set_club_visibility: {
        Args: {
          p_entity_id: string
          p_expected_public_version: number
          p_operation: string
        }
        Returns: Json
      }
      admin_submit_site_settings_draft: {
        Args: {
          p_expected_public_version: number
          p_expected_version: number
          p_revision_id: string
        }
        Returns: number
      }
      admin_withdraw_gallery_media: {
        Args: { p_asset_id: string; p_public_version: number; p_reason: string }
        Returns: boolean
      }
      claim_gallery_processing: {
        Args: { p_asset_id: string; p_uploader_id: string }
        Returns: Json
      }
      editor_attach_achievement_evidence: {
        Args: {
          p_expected_version: number
          p_reference: string
          p_revision_id: string
          p_source_summary: string
        }
        Returns: string
      }
      editor_create_achievement_draft: {
        Args: {
          p_entity_id: string
          p_expected_public_version: number
          p_payload: Json
        }
        Returns: Json
      }
      editor_create_activity_draft: {
        Args: {
          p_entity_id: string
          p_expected_public_version: number
          p_kind: string
          p_payload: Json
        }
        Returns: Json
      }
      editor_create_club_draft: {
        Args: {
          p_entity_id: string
          p_expected_public_version: number
          p_fact_owner: string
          p_payload: Json
        }
        Returns: Json
      }
      editor_list_achievement_revisions: { Args: never; Returns: Json }
      editor_list_activity_revisions: {
        Args: { p_kind: string }
        Returns: Json
      }
      editor_list_admin_clubs: {
        Args: { p_page?: number; p_page_size?: number; p_query?: string }
        Returns: Json
      }
      editor_list_club_revisions: { Args: never; Returns: Json }
      editor_list_my_gallery_uploads: { Args: never; Returns: Json }
      editor_read_achievement_revision: {
        Args: { p_revision_id: string }
        Returns: Json
      }
      editor_read_activity_revision: {
        Args: { p_kind: string; p_revision_id: string }
        Returns: Json
      }
      editor_read_club_admin_list: {
        Args: { p_page?: number; p_page_size?: number; p_query?: string }
        Returns: Json
      }
      editor_read_club_revision: {
        Args: { p_revision_id: string }
        Returns: Json
      }
      editor_register_gallery_upload: {
        Args: {
          p_alt_text: string
          p_byte_size: number
          p_caption: string
          p_category: string
          p_mime_type: string
          p_request_id: string
          p_source_note: string
          p_title: string
        }
        Returns: Json
      }
      editor_reopen_achievement_revision: {
        Args: { p_expected_version: number; p_revision_id: string }
        Returns: number
      }
      editor_reopen_activity_revision: {
        Args: {
          p_expected_version: number
          p_kind: string
          p_revision_id: string
        }
        Returns: number
      }
      editor_reopen_club_revision: {
        Args: { p_expected_version: number; p_revision_id: string }
        Returns: number
      }
      editor_save_achievement_draft: {
        Args: {
          p_expected_version: number
          p_payload: Json
          p_revision_id: string
        }
        Returns: number
      }
      editor_save_activity_draft: {
        Args: {
          p_expected_version: number
          p_kind: string
          p_payload: Json
          p_revision_id: string
        }
        Returns: number
      }
      editor_save_club_draft: {
        Args: {
          p_expected_version: number
          p_fact_owner: string
          p_payload: Json
          p_revision_id: string
        }
        Returns: number
      }
      editor_submit_achievement_revision: {
        Args: { p_expected_version: number; p_revision_id: string }
        Returns: number
      }
      editor_submit_activity_revision: {
        Args: {
          p_expected_version: number
          p_kind: string
          p_revision_id: string
        }
        Returns: number
      }
      editor_submit_club_revision: {
        Args: { p_expected_version: number; p_revision_id: string }
        Returns: number
      }
      fail_gallery_processing: {
        Args: {
          p_asset_id: string
          p_processing_id: string
          p_rejected: boolean
        }
        Returns: boolean
      }
      finish_gallery_processing: {
        Args: {
          p_asset_id: string
          p_height: number
          p_original_sha256: string
          p_processing_id: string
          p_variants: Json
          p_width: number
        }
        Returns: boolean
      }
      get_my_staff_access: {
        Args: never
        Returns: {
          display_name: string
          is_active: boolean
          provisioned_at: string
          revoked_at: string
          role: string
          user_id: string
        }[]
      }
      public_activity_now: { Args: never; Returns: string }
      read_gallery_preview_path: {
        Args: { p_asset_id: string; p_viewer_id: string }
        Returns: string
      }
      resolve_published_media_variant: {
        Args: { p_asset_id: string; p_variant: string }
        Returns: {
          byte_size: number
          object_path: string
        }[]
      }
      search_public_achievements: {
        Args: { p_category?: string; p_page?: number; p_page_size?: number }
        Returns: Json
      }
      search_public_clubs: {
        Args: {
          p_locality_slug?: string
          p_page?: number
          p_page_size?: number
          p_query?: string
        }
        Returns: Json
      }
      search_public_events: {
        Args: { p_group?: string; p_page?: number; p_page_size?: number }
        Returns: Json
      }
      search_public_notices: {
        Args: { p_page?: number; p_page_size?: number; p_view?: string }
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
  private: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
