export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      activity_feed: {
        Row: {
          action: string;
          created_at: string | null;
          id: string;
          metadata: Json | null;
          target_id: string | null;
          target_type: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          created_at?: string | null;
          id?: string;
          metadata?: Json | null;
          target_id?: string | null;
          target_type?: string | null;
          user_id: string;
        };
        Update: {
          action?: string;
          created_at?: string | null;
          id?: string;
          metadata?: Json | null;
          target_id?: string | null;
          target_type?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "activity_feed_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      ad_references: {
        Row: {
          approved_at: string | null;
          approved_by: string | null;
          content: string;
          created_at: string;
          created_by: string | null;
          id: string;
          kind: string;
          project_id: string;
          status: string;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          approved_at?: string | null;
          approved_by?: string | null;
          content: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind: string;
          project_id: string;
          status?: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          approved_at?: string | null;
          approved_by?: string | null;
          content?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind?: string;
          project_id?: string;
          status?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ad_references_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      agent_grants: {
        Row: {
          agent_id: string;
          apply_mode: string;
          created_at: string;
          project_id: string;
          scope: string;
        };
        ComputedFields: never;
        Insert: {
          agent_id: string;
          apply_mode?: string;
          created_at?: string;
          project_id: string;
          scope: string;
        };
        Update: {
          agent_id?: string;
          apply_mode?: string;
          created_at?: string;
          project_id?: string;
          scope?: string;
        };
        Relationships: [
          {
            foreignKeyName: "agent_grants_agent_id_fkey";
            columns: ["agent_id"];
            isOneToOne: false;
            referencedRelation: "agents";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "agent_grants_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      agents: {
        Row: {
          created_at: string;
          expires_at: string;
          id: string;
          kind: string;
          last_used_at: string | null;
          name: string;
          owner_id: string;
          revoked_at: string | null;
          token_hash: string;
          token_prefix: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          expires_at: string;
          id?: string;
          kind?: string;
          last_used_at?: string | null;
          name: string;
          owner_id?: string;
          revoked_at?: string | null;
          token_hash: string;
          token_prefix: string;
        };
        Update: {
          created_at?: string;
          expires_at?: string;
          id?: string;
          kind?: string;
          last_used_at?: string | null;
          name?: string;
          owner_id?: string;
          revoked_at?: string | null;
          token_hash?: string;
          token_prefix?: string;
        };
        Relationships: [];
      };
      audit_logs: {
        Row: {
          action: string;
          created_at: string | null;
          details: Json | null;
          id: string;
          ip_address: string | null;
          resource_id: string | null;
          resource_type: string;
          user_agent: string | null;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          created_at?: string | null;
          details?: Json | null;
          id?: string;
          ip_address?: string | null;
          resource_id?: string | null;
          resource_type: string;
          user_agent?: string | null;
          user_id?: string | null;
        };
        Update: {
          action?: string;
          created_at?: string | null;
          details?: Json | null;
          id?: string;
          ip_address?: string | null;
          resource_id?: string | null;
          resource_type?: string;
          user_agent?: string | null;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "audit_logs_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      brain_decisions: {
        Row: {
          created_at: string;
          decision: string;
          need_id: string;
          project_id: string;
          reason: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          decision: string;
          need_id: string;
          project_id: string;
          reason?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          decision?: string;
          need_id?: string;
          project_id?: string;
          reason?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "brain_decisions_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      brand_rules: {
        Row: {
          created_at: string;
          created_by: string | null;
          id: string;
          kind: string;
          project_id: string;
          severity: string;
          text: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind: string;
          project_id: string;
          severity?: string;
          text: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind?: string;
          project_id?: string;
          severity?: string;
          text?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "brand_rules_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      breakdown_categories: {
        Row: {
          color: string;
          created_at: string;
          id: string;
          key: string;
          label: string;
          position: number;
          project_id: string;
          unit_cost: number;
        };
        ComputedFields: never;
        Insert: {
          color: string;
          created_at?: string;
          id?: string;
          key: string;
          label: string;
          position?: number;
          project_id: string;
          unit_cost?: number;
        };
        Update: {
          color?: string;
          created_at?: string;
          id?: string;
          key?: string;
          label?: string;
          position?: number;
          project_id?: string;
          unit_cost?: number;
        };
        Relationships: [
          {
            foreignKeyName: "breakdown_categories_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      breakdown_dismissals: {
        Row: {
          created_at: string;
          created_by: string | null;
          name_key: string;
          project_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          name_key: string;
          project_id: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          name_key?: string;
          project_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "breakdown_dismissals_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "breakdown_dismissals_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      breakdown_elements: {
        Row: {
          assigned_to: string | null;
          category_id: string;
          cost: number | null;
          created_at: string;
          created_by: string | null;
          id: string;
          name: string;
          notes: string | null;
          project_id: string;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          assigned_to?: string | null;
          category_id: string;
          cost?: number | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          name: string;
          notes?: string | null;
          project_id: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          assigned_to?: string | null;
          category_id?: string;
          cost?: number | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          name?: string;
          notes?: string | null;
          project_id?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "breakdown_elements_assigned_to_fkey";
            columns: ["assigned_to"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "breakdown_elements_category_fkey";
            columns: ["category_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "breakdown_categories";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "breakdown_elements_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "breakdown_elements_project_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      brief_questions: {
        Row: {
          ask_when: NonNullable<Json>;
          created_at: string;
          hint: string;
          key: string;
          kind: string;
          label: string;
          max_value: number | null;
          min_value: number | null;
          options: NonNullable<Json>;
          phase: string;
          position: number;
          unit: string | null;
        };
        ComputedFields: never;
        Insert: {
          ask_when?: NonNullable<Json>;
          created_at?: string;
          hint?: string;
          key: string;
          kind: string;
          label: string;
          max_value?: number | null;
          min_value?: number | null;
          options?: NonNullable<Json>;
          phase: string;
          position?: number;
          unit?: string | null;
        };
        Update: {
          ask_when?: NonNullable<Json>;
          created_at?: string;
          hint?: string;
          key?: string;
          kind?: string;
          label?: string;
          max_value?: number | null;
          min_value?: number | null;
          options?: NonNullable<Json>;
          phase?: string;
          position?: number;
          unit?: string | null;
        };
        Relationships: [];
      };
      budget_alerts: {
        Row: {
          alerted: boolean;
          alerted_at: string | null;
          project_id: string;
        };
        ComputedFields: never;
        Insert: {
          alerted?: boolean;
          alerted_at?: string | null;
          project_id: string;
        };
        Update: {
          alerted?: boolean;
          alerted_at?: string | null;
          project_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "budget_alerts_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: true;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      budget_fringes: {
        Row: {
          cap_per_line: number | null;
          created_at: string;
          created_by: string | null;
          id: string;
          name: string;
          percent: number;
          project_id: string;
        };
        ComputedFields: never;
        Insert: {
          cap_per_line?: number | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          name: string;
          percent: number;
          project_id: string;
        };
        Update: {
          cap_per_line?: number | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          name?: string;
          percent?: number;
          project_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "budget_fringes_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "budget_fringes_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      budget_item_fringes: {
        Row: {
          budget_item_id: string;
          created_at: string;
          fringe_id: string;
          project_id: string;
        };
        ComputedFields: never;
        Insert: {
          budget_item_id: string;
          created_at?: string;
          fringe_id: string;
          project_id: string;
        };
        Update: {
          budget_item_id?: string;
          created_at?: string;
          fringe_id?: string;
          project_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "budget_item_fringes_fringe_fkey";
            columns: ["fringe_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "budget_fringes";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "budget_item_fringes_item_fkey";
            columns: ["budget_item_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "budget_items";
            referencedColumns: ["id", "project_id"];
          },
        ];
      };
      budget_items: {
        Row: {
          above_the_line: boolean;
          actual_cost: number | null;
          amount: number;
          category: string;
          created_at: string | null;
          created_by: string | null;
          currency: string | null;
          description: string | null;
          fringe_amount: number;
          fx_rate: number | null;
          id: string;
          job_id: string | null;
          kind: string;
          lab_days: number | null;
          lab_person: string | null;
          lab_rate: number | null;
          pd_days: number | null;
          pd_people: number | null;
          pd_rate: number | null;
          project_id: string;
          scene_id: string | null;
          updated_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          above_the_line?: boolean;
          actual_cost?: number | null;
          amount?: number;
          category: string;
          created_at?: string | null;
          created_by?: string | null;
          currency?: string | null;
          description?: string | null;
          fringe_amount?: number;
          fx_rate?: number | null;
          id?: string;
          job_id?: string | null;
          kind?: string;
          lab_days?: number | null;
          lab_person?: string | null;
          lab_rate?: number | null;
          pd_days?: number | null;
          pd_people?: number | null;
          pd_rate?: number | null;
          project_id: string;
          scene_id?: string | null;
          updated_at?: string | null;
        };
        Update: {
          above_the_line?: boolean;
          actual_cost?: number | null;
          amount?: number;
          category?: string;
          created_at?: string | null;
          created_by?: string | null;
          currency?: string | null;
          description?: string | null;
          fringe_amount?: number;
          fx_rate?: number | null;
          id?: string;
          job_id?: string | null;
          kind?: string;
          lab_days?: number | null;
          lab_person?: string | null;
          lab_rate?: number | null;
          pd_days?: number | null;
          pd_people?: number | null;
          pd_rate?: number | null;
          project_id?: string;
          scene_id?: string | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "budget_items_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "budget_items_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "budget_items_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "budget_items_scene_fkey";
            columns: ["scene_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "scenes";
            referencedColumns: ["id", "project_id"];
          },
        ];
      };
      budget_templates: {
        Row: {
          created_at: string;
          description: string;
          id: string;
          lines: NonNullable<Json>;
          name: string;
          sort_order: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          description?: string;
          id?: string;
          lines?: NonNullable<Json>;
          name: string;
          sort_order?: number;
        };
        Update: {
          created_at?: string;
          description?: string;
          id?: string;
          lines?: NonNullable<Json>;
          name?: string;
          sort_order?: number;
        };
        Relationships: [];
      };
      calendar_feeds: {
        Row: {
          created_at: string;
          token: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          token?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          token?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      call_sheet_acks: {
        Row: {
          acked_at: string;
          call_sheet_id: string;
          project_id: string;
          user_id: string;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          acked_at?: string;
          call_sheet_id: string;
          project_id: string;
          user_id: string;
          version: number;
        };
        Update: {
          acked_at?: string;
          call_sheet_id?: string;
          project_id?: string;
          user_id?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "call_sheet_acks_sheet_fkey";
            columns: ["call_sheet_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "call_sheets";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "call_sheet_acks_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      call_sheet_calls: {
        Row: {
          call_sheet_id: string;
          call_time: string | null;
          character_id: string | null;
          character_name: string | null;
          created_at: string | null;
          crew_user_id: string | null;
          id: string;
          project_id: string;
          remarks: string | null;
          role_label: string | null;
        };
        ComputedFields: never;
        Insert: {
          call_sheet_id: string;
          call_time?: string | null;
          character_id?: string | null;
          character_name?: string | null;
          created_at?: string | null;
          crew_user_id?: string | null;
          id?: string;
          project_id: string;
          remarks?: string | null;
          role_label?: string | null;
        };
        Update: {
          call_sheet_id?: string;
          call_time?: string | null;
          character_id?: string | null;
          character_name?: string | null;
          created_at?: string | null;
          crew_user_id?: string | null;
          id?: string;
          project_id?: string;
          remarks?: string | null;
          role_label?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "call_sheet_calls_character_fkey";
            columns: ["character_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "characters";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "call_sheet_calls_crew_user_id_fkey";
            columns: ["crew_user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "call_sheet_calls_sheet_fkey";
            columns: ["call_sheet_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "call_sheets";
            referencedColumns: ["id", "project_id"];
          },
        ];
      };
      call_sheets: {
        Row: {
          created_at: string | null;
          estimated_wrap: string | null;
          general_call: string | null;
          hospital_address: string | null;
          hospital_name: string | null;
          hospital_phone: string | null;
          id: string;
          issued: Json | null;
          issued_at: string | null;
          issued_by: string | null;
          location_address: string | null;
          medic: string | null;
          notes: string | null;
          pickup: boolean;
          police_phone: string | null;
          project_id: string;
          reminded_at: string | null;
          shoot_date: string | null;
          shoot_day: number;
          shoot_day_id: string | null;
          shooting_call: string | null;
          updated_at: string | null;
          updated_by: string | null;
          version: number;
          weather: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          estimated_wrap?: string | null;
          general_call?: string | null;
          hospital_address?: string | null;
          hospital_name?: string | null;
          hospital_phone?: string | null;
          id?: string;
          issued?: Json | null;
          issued_at?: string | null;
          issued_by?: string | null;
          location_address?: string | null;
          medic?: string | null;
          notes?: string | null;
          pickup?: boolean;
          police_phone?: string | null;
          project_id: string;
          reminded_at?: string | null;
          shoot_date?: string | null;
          shoot_day: number;
          shoot_day_id?: string | null;
          shooting_call?: string | null;
          updated_at?: string | null;
          updated_by?: string | null;
          version?: number;
          weather?: string | null;
        };
        Update: {
          created_at?: string | null;
          estimated_wrap?: string | null;
          general_call?: string | null;
          hospital_address?: string | null;
          hospital_name?: string | null;
          hospital_phone?: string | null;
          id?: string;
          issued?: Json | null;
          issued_at?: string | null;
          issued_by?: string | null;
          location_address?: string | null;
          medic?: string | null;
          notes?: string | null;
          pickup?: boolean;
          police_phone?: string | null;
          project_id?: string;
          reminded_at?: string | null;
          shoot_date?: string | null;
          shoot_day?: number;
          shoot_day_id?: string | null;
          shooting_call?: string | null;
          updated_at?: string | null;
          updated_by?: string | null;
          version?: number;
          weather?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "call_sheets_issued_by_fkey";
            columns: ["issued_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "call_sheets_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "call_sheets_shoot_day_fkey";
            columns: ["shoot_day_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "shoot_days";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "call_sheets_updated_by_fkey";
            columns: ["updated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      campaigns: {
        Row: {
          budget: number | null;
          created_at: string | null;
          created_by: string | null;
          end_date: string | null;
          id: string;
          notes: string | null;
          platform: string;
          project_id: string;
          spend: number | null;
          start_date: string | null;
          status: string;
          target_demographic: string | null;
          target_reach: string | null;
          title: string;
          updated_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          budget?: number | null;
          created_at?: string | null;
          created_by?: string | null;
          end_date?: string | null;
          id?: string;
          notes?: string | null;
          platform: string;
          project_id: string;
          spend?: number | null;
          start_date?: string | null;
          status?: string;
          target_demographic?: string | null;
          target_reach?: string | null;
          title: string;
          updated_at?: string | null;
        };
        Update: {
          budget?: number | null;
          created_at?: string | null;
          created_by?: string | null;
          end_date?: string | null;
          id?: string;
          notes?: string | null;
          platform?: string;
          project_id?: string;
          spend?: number | null;
          start_date?: string | null;
          status?: string;
          target_demographic?: string | null;
          target_reach?: string | null;
          title?: string;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "campaigns_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "campaigns_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      capabilities: {
        Row: {
          area: string;
          edits: boolean;
          key: string;
          label: string;
          live: boolean;
        };
        ComputedFields: never;
        Insert: {
          area: string;
          edits: boolean;
          key: string;
          label: string;
          live?: boolean;
        };
        Update: {
          area?: string;
          edits?: boolean;
          key?: string;
          label?: string;
          live?: boolean;
        };
        Relationships: [];
      };
      casting_audition_days: {
        Row: {
          created_at: string;
          created_by: string | null;
          day_date: string;
          general_call: string;
          id: string;
          issued_at: string | null;
          issued_by: string | null;
          location_address: string | null;
          notes: string | null;
          project_id: string;
          slot_minutes: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          day_date: string;
          general_call?: string;
          id?: string;
          issued_at?: string | null;
          issued_by?: string | null;
          location_address?: string | null;
          notes?: string | null;
          project_id: string;
          slot_minutes?: number;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          day_date?: string;
          general_call?: string;
          id?: string;
          issued_at?: string | null;
          issued_by?: string | null;
          location_address?: string | null;
          notes?: string | null;
          project_id?: string;
          slot_minutes?: number;
        };
        Relationships: [
          {
            foreignKeyName: "casting_audition_days_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "casting_audition_days_issued_by_fkey";
            columns: ["issued_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "casting_audition_days_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      casting_audition_slots: {
        Row: {
          candidate_id: string;
          created_at: string;
          created_by: string | null;
          day_id: string;
          id: string;
          notes: string | null;
          project_id: string;
          sides: string | null;
          slot_time: string;
        };
        ComputedFields: never;
        Insert: {
          candidate_id: string;
          created_at?: string;
          created_by?: string | null;
          day_id: string;
          id?: string;
          notes?: string | null;
          project_id: string;
          sides?: string | null;
          slot_time: string;
        };
        Update: {
          candidate_id?: string;
          created_at?: string;
          created_by?: string | null;
          day_id?: string;
          id?: string;
          notes?: string | null;
          project_id?: string;
          sides?: string | null;
          slot_time?: string;
        };
        Relationships: [
          {
            foreignKeyName: "casting_audition_slots_candidate_fkey";
            columns: ["candidate_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "casting_candidates";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "casting_audition_slots_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "casting_audition_slots_day_fkey";
            columns: ["day_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "casting_audition_days";
            referencedColumns: ["id", "project_id"];
          },
        ];
      };
      casting_auditions: {
        Row: {
          character_id: string | null;
          character_name: string;
          created_at: string;
          created_by: string | null;
          crew_user_id: string;
          id: string;
          notes: string | null;
          project_id: string;
          scheduled_at: string;
        };
        ComputedFields: never;
        Insert: {
          character_id?: string | null;
          character_name: string;
          created_at?: string;
          created_by?: string | null;
          crew_user_id: string;
          id?: string;
          notes?: string | null;
          project_id: string;
          scheduled_at: string;
        };
        Update: {
          character_id?: string | null;
          character_name?: string;
          created_at?: string;
          created_by?: string | null;
          crew_user_id?: string;
          id?: string;
          notes?: string | null;
          project_id?: string;
          scheduled_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "casting_auditions_character_fkey";
            columns: ["character_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "characters";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "casting_auditions_crew_user_id_fkey";
            columns: ["crew_user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "casting_auditions_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      casting_candidate_photos: {
        Row: {
          candidate_id: string;
          created_at: string;
          created_by: string | null;
          media_id: string;
          position: number;
          project_id: string;
        };
        ComputedFields: never;
        Insert: {
          candidate_id: string;
          created_at?: string;
          created_by?: string | null;
          media_id: string;
          position?: number;
          project_id: string;
        };
        Update: {
          candidate_id?: string;
          created_at?: string;
          created_by?: string | null;
          media_id?: string;
          position?: number;
          project_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "casting_candidate_photos_candidate_fkey";
            columns: ["candidate_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "casting_candidates";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "casting_candidate_photos_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "casting_candidate_photos_media_fkey";
            columns: ["media_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "media";
            referencedColumns: ["id", "project_id"];
          },
        ];
      };
      casting_candidate_tapes: {
        Row: {
          candidate_id: string;
          created_at: string;
          created_by: string | null;
          media_id: string;
          project_id: string;
        };
        ComputedFields: never;
        Insert: {
          candidate_id: string;
          created_at?: string;
          created_by?: string | null;
          media_id: string;
          project_id: string;
        };
        Update: {
          candidate_id?: string;
          created_at?: string;
          created_by?: string | null;
          media_id?: string;
          project_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "casting_candidate_tapes_candidate_fkey";
            columns: ["candidate_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "casting_candidates";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "casting_candidate_tapes_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "casting_candidate_tapes_media_fkey";
            columns: ["media_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "media";
            referencedColumns: ["id", "project_id"];
          },
        ];
      };
      casting_candidates: {
        Row: {
          character_id: string | null;
          character_name: string;
          created_at: string;
          created_by: string | null;
          id: string;
          name: string;
          note: string | null;
          project_id: string;
          reel_url: string | null;
          status: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          character_id?: string | null;
          character_name: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          name: string;
          note?: string | null;
          project_id: string;
          reel_url?: string | null;
          status?: string;
          user_id?: string | null;
        };
        Update: {
          character_id?: string | null;
          character_name?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          name?: string;
          note?: string | null;
          project_id?: string;
          reel_url?: string | null;
          status?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "casting_candidates_character_fkey";
            columns: ["character_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "characters";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "casting_candidates_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      casting_history: {
        Row: {
          action: string;
          actor_id: string | null;
          character_id: string | null;
          character_name: string;
          created_at: string;
          id: string;
          project_id: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          character_id?: string | null;
          character_name: string;
          created_at?: string;
          id?: string;
          project_id: string;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          character_id?: string | null;
          character_name?: string;
          created_at?: string;
          id?: string;
          project_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "casting_history_character_fkey";
            columns: ["character_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "characters";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "casting_history_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      casting_notes: {
        Row: {
          character_id: string | null;
          character_name: string;
          created_at: string;
          created_by: string | null;
          id: string;
          note: string;
          project_id: string;
        };
        ComputedFields: never;
        Insert: {
          character_id?: string | null;
          character_name: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          note: string;
          project_id: string;
        };
        Update: {
          character_id?: string | null;
          character_name?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          note?: string;
          project_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "casting_notes_character_fkey";
            columns: ["character_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "characters";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "casting_notes_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      casting_tape_requests: {
        Row: {
          character_id: string | null;
          character_name: string;
          created_at: string;
          created_by: string | null;
          expires_at: string;
          id: string;
          project_id: string;
          revoked_at: string | null;
          token: string;
        };
        ComputedFields: never;
        Insert: {
          character_id?: string | null;
          character_name: string;
          created_at?: string;
          created_by?: string | null;
          expires_at?: string;
          id?: string;
          project_id: string;
          revoked_at?: string | null;
          token?: string;
        };
        Update: {
          character_id?: string | null;
          character_name?: string;
          created_at?: string;
          created_by?: string | null;
          expires_at?: string;
          id?: string;
          project_id?: string;
          revoked_at?: string | null;
          token?: string;
        };
        Relationships: [
          {
            foreignKeyName: "casting_tape_requests_character_fkey";
            columns: ["character_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "characters";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "casting_tape_requests_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "casting_tape_requests_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      casting_tape_submissions: {
        Row: {
          character_id: string | null;
          character_name: string;
          created_at: string;
          id: string;
          name: string;
          note: string | null;
          project_id: string;
          request_id: string;
          status: string;
          updated_at: string;
          url: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          character_id?: string | null;
          character_name: string;
          created_at?: string;
          id?: string;
          name: string;
          note?: string | null;
          project_id: string;
          request_id: string;
          status?: string;
          updated_at?: string;
          url: string;
          user_id: string;
        };
        Update: {
          character_id?: string | null;
          character_name?: string;
          created_at?: string;
          id?: string;
          name?: string;
          note?: string | null;
          project_id?: string;
          request_id?: string;
          status?: string;
          updated_at?: string;
          url?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "casting_tape_submissions_character_fkey";
            columns: ["character_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "characters";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "casting_tape_submissions_request_fkey";
            columns: ["request_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "casting_tape_requests";
            referencedColumns: ["id", "project_id"];
          },
        ];
      };
      change_acknowledgements: {
        Row: {
          created_at: string;
          note_id: string;
          project_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          note_id: string;
          project_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          note_id?: string;
          project_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "change_acknowledgements_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      change_reviews: {
        Row: {
          change_key: string;
          created_at: string;
          created_by: string | null;
          id: string;
          kind: string;
          project_id: string;
          script_id: string;
        };
        ComputedFields: never;
        Insert: {
          change_key: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind: string;
          project_id: string;
          script_id: string;
        };
        Update: {
          change_key?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind?: string;
          project_id?: string;
          script_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "change_reviews_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "change_reviews_script_id_fkey";
            columns: ["script_id"];
            isOneToOne: false;
            referencedRelation: "scripts";
            referencedColumns: ["id"];
          },
        ];
      };
      channel_members: {
        Row: {
          can_manage: boolean;
          can_post: boolean;
          channel_id: string;
          created_at: string | null;
          id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          can_manage?: boolean;
          can_post?: boolean;
          channel_id: string;
          created_at?: string | null;
          id?: string;
          user_id: string;
        };
        Update: {
          can_manage?: boolean;
          can_post?: boolean;
          channel_id?: string;
          created_at?: string | null;
          id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "channel_members_channel_id_fkey";
            columns: ["channel_id"];
            isOneToOne: false;
            referencedRelation: "channels";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "channel_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      channel_presets: {
        Row: {
          audience: string;
          key: string;
          name: string;
          phase: string;
          position: number;
          post_policy: string;
          topic: string;
          type: string;
          why: string;
        };
        ComputedFields: never;
        Insert: {
          audience?: string;
          key: string;
          name: string;
          phase?: string;
          position?: number;
          post_policy?: string;
          topic?: string;
          type?: string;
          why?: string;
        };
        Update: {
          audience?: string;
          key?: string;
          name?: string;
          phase?: string;
          position?: number;
          post_policy?: string;
          topic?: string;
          type?: string;
          why?: string;
        };
        Relationships: [];
      };
      channels: {
        Row: {
          audience: string;
          created_at: string | null;
          created_by: string | null;
          id: string;
          is_private: boolean;
          name: string;
          position: number | null;
          post_policy: string;
          project_id: string | null;
          topic: string | null;
          type: string;
        };
        ComputedFields: never;
        Insert: {
          audience?: string;
          created_at?: string | null;
          created_by?: string | null;
          id?: string;
          is_private?: boolean;
          name: string;
          position?: number | null;
          post_policy?: string;
          project_id?: string | null;
          topic?: string | null;
          type?: string;
        };
        Update: {
          audience?: string;
          created_at?: string | null;
          created_by?: string | null;
          id?: string;
          is_private?: boolean;
          name?: string;
          position?: number | null;
          post_policy?: string;
          project_id?: string | null;
          topic?: string | null;
          type?: string;
        };
        Relationships: [
          {
            foreignKeyName: "channels_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "channels_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      character_arcs: {
        Row: {
          character_id: string;
          created_at: string;
          created_by: string | null;
          id: string;
          label: string;
          note: string | null;
          position: number;
          project_id: string;
          scene_id: string | null;
          scene_ref: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          character_id: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          label: string;
          note?: string | null;
          position?: number;
          project_id: string;
          scene_id?: string | null;
          scene_ref?: string | null;
          updated_at?: string;
        };
        Update: {
          character_id?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          label?: string;
          note?: string | null;
          position?: number;
          project_id?: string;
          scene_id?: string | null;
          scene_ref?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "character_arcs_character_id_fkey";
            columns: ["character_id"];
            isOneToOne: false;
            referencedRelation: "script_characters";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "character_arcs_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "character_arcs_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "character_arcs_scene_fkey";
            columns: ["scene_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "scenes";
            referencedColumns: ["id", "project_id"];
          },
        ];
      };
      character_cards: {
        Row: {
          character_id: string;
          fear: string | null;
          flaw: string | null;
          need: string | null;
          occupation: string | null;
          project_id: string;
          updated_at: string;
          updated_by: string | null;
          voice_notes: string | null;
          want: string | null;
        };
        ComputedFields: never;
        Insert: {
          character_id: string;
          fear?: string | null;
          flaw?: string | null;
          need?: string | null;
          occupation?: string | null;
          project_id: string;
          updated_at?: string;
          updated_by?: string | null;
          voice_notes?: string | null;
          want?: string | null;
        };
        Update: {
          character_id?: string;
          fear?: string | null;
          flaw?: string | null;
          need?: string | null;
          occupation?: string | null;
          project_id?: string;
          updated_at?: string;
          updated_by?: string | null;
          voice_notes?: string | null;
          want?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "character_cards_character_id_fkey";
            columns: ["character_id"];
            isOneToOne: true;
            referencedRelation: "script_characters";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "character_cards_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "character_cards_updated_by_fkey";
            columns: ["updated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      character_castings: {
        Row: {
          character_id: string | null;
          character_name: string;
          created_at: string | null;
          created_by: string | null;
          crew_user_id: string;
          id: string;
          project_id: string;
        };
        ComputedFields: never;
        Insert: {
          character_id?: string | null;
          character_name: string;
          created_at?: string | null;
          created_by?: string | null;
          crew_user_id: string;
          id?: string;
          project_id: string;
        };
        Update: {
          character_id?: string | null;
          character_name?: string;
          created_at?: string | null;
          created_by?: string | null;
          crew_user_id?: string;
          id?: string;
          project_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "character_castings_character_fkey";
            columns: ["character_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "characters";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "character_castings_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "character_castings_crew_user_id_fkey";
            columns: ["crew_user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "character_castings_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      character_media: {
        Row: {
          character_id: string;
          created_at: string;
          created_by: string | null;
          media_id: string;
          position: number;
          project_id: string;
        };
        ComputedFields: never;
        Insert: {
          character_id: string;
          created_at?: string;
          created_by?: string | null;
          media_id: string;
          position?: number;
          project_id: string;
        };
        Update: {
          character_id?: string;
          created_at?: string;
          created_by?: string | null;
          media_id?: string;
          position?: number;
          project_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "character_media_character_fkey";
            columns: ["character_id"];
            isOneToOne: false;
            referencedRelation: "script_characters";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "character_media_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "character_media_media_fkey";
            columns: ["media_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "media";
            referencedColumns: ["id", "project_id"];
          },
        ];
      };
      character_relationships: {
        Row: {
          character_id: string;
          created_at: string;
          created_by: string | null;
          id: string;
          kind: string;
          kind_back: string | null;
          note: string | null;
          other_id: string;
          project_id: string;
        };
        ComputedFields: never;
        Insert: {
          character_id: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind: string;
          kind_back?: string | null;
          note?: string | null;
          other_id: string;
          project_id: string;
        };
        Update: {
          character_id?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind?: string;
          kind_back?: string | null;
          note?: string | null;
          other_id?: string;
          project_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "character_relationships_character_id_fkey";
            columns: ["character_id"];
            isOneToOne: false;
            referencedRelation: "script_characters";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "character_relationships_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "character_relationships_other_id_fkey";
            columns: ["other_id"];
            isOneToOne: false;
            referencedRelation: "script_characters";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "character_relationships_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      character_voice_samples: {
        Row: {
          character_id: string;
          created_at: string;
          created_by: string | null;
          duration_seconds: number | null;
          id: string;
          label: string;
          mime_type: string;
          project_id: string;
          size_bytes: number;
          storage_path: string;
        };
        ComputedFields: never;
        Insert: {
          character_id: string;
          created_at?: string;
          created_by?: string | null;
          duration_seconds?: number | null;
          id?: string;
          label: string;
          mime_type: string;
          project_id: string;
          size_bytes: number;
          storage_path: string;
        };
        Update: {
          character_id?: string;
          created_at?: string;
          created_by?: string | null;
          duration_seconds?: number | null;
          id?: string;
          label?: string;
          mime_type?: string;
          project_id?: string;
          size_bytes?: number;
          storage_path?: string;
        };
        Relationships: [
          {
            foreignKeyName: "character_voice_samples_character_id_fkey";
            columns: ["character_id"];
            isOneToOne: false;
            referencedRelation: "script_characters";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "character_voice_samples_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "character_voice_samples_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      characters: {
        Row: {
          created_at: string;
          id: string;
          name: string;
          project_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
          project_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
          project_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "characters_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      client_errors: {
        Row: {
          created_at: string;
          digest: string | null;
          id: number;
          kind: string;
          message: string;
          path: string | null;
          release: string | null;
          stack: string | null;
          user_agent: string | null;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          digest?: string | null;
          id?: never;
          kind: string;
          message: string;
          path?: string | null;
          release?: string | null;
          stack?: string | null;
          user_agent?: string | null;
          user_id?: string | null;
        };
        Update: {
          created_at?: string;
          digest?: string | null;
          id?: never;
          kind?: string;
          message?: string;
          path?: string | null;
          release?: string | null;
          stack?: string | null;
          user_agent?: string | null;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "client_errors_user_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      context_notices: {
        Row: {
          key: string;
          kind: string;
          notified_at: string;
          project_id: string;
        };
        ComputedFields: never;
        Insert: {
          key: string;
          kind: string;
          notified_at?: string;
          project_id: string;
        };
        Update: {
          key?: string;
          kind?: string;
          notified_at?: string;
          project_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "context_notices_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      contract_lines: {
        Row: {
          account_number: number | null;
          amount: number;
          budget_item_id: string | null;
          created_at: string;
          created_by: string | null;
          description: string;
          document_id: string;
          id: string;
          position: number;
          project_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          account_number?: number | null;
          amount?: number;
          budget_item_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          description: string;
          document_id: string;
          id?: string;
          position?: number;
          project_id: string;
          updated_at?: string;
        };
        Update: {
          account_number?: number | null;
          amount?: number;
          budget_item_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          document_id?: string;
          id?: string;
          position?: number;
          project_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "contract_lines_budget_item_fkey";
            columns: ["budget_item_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "budget_items";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "contract_lines_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "contract_lines_document_fkey";
            columns: ["document_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "project_documents";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "contract_lines_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      craft_capabilities: {
        Row: {
          capability: string;
          craft: string;
        };
        ComputedFields: never;
        Insert: {
          capability: string;
          craft: string;
        };
        Update: {
          capability?: string;
          craft?: string;
        };
        Relationships: [
          {
            foreignKeyName: "craft_capabilities_capability_fkey";
            columns: ["capability"];
            isOneToOne: false;
            referencedRelation: "capabilities";
            referencedColumns: ["key"];
          },
          {
            foreignKeyName: "craft_capabilities_craft_fkey";
            columns: ["craft"];
            isOneToOne: false;
            referencedRelation: "crafts";
            referencedColumns: ["name"];
          },
        ];
      };
      crafts: {
        Row: {
          above_the_line: boolean;
          color: string;
          created_at: string;
          default_day_rate: number | null;
          department: string;
          name: string;
          position: number;
        };
        ComputedFields: never;
        Insert: {
          above_the_line?: boolean;
          color: string;
          created_at?: string;
          default_day_rate?: number | null;
          department: string;
          name: string;
          position?: number;
        };
        Update: {
          above_the_line?: boolean;
          color?: string;
          created_at?: string;
          default_day_rate?: number | null;
          department?: string;
          name?: string;
          position?: number;
        };
        Relationships: [];
      };
      credit_requests: {
        Row: {
          craft: string;
          created_at: string;
          decided_at: string | null;
          id: string;
          note: string | null;
          project_id: string;
          requester_id: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          craft: string;
          created_at?: string;
          decided_at?: string | null;
          id?: string;
          note?: string | null;
          project_id: string;
          requester_id: string;
          status?: string;
        };
        Update: {
          craft?: string;
          created_at?: string;
          decided_at?: string | null;
          id?: string;
          note?: string | null;
          project_id?: string;
          requester_id?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "credit_requests_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      crew_capability_overrides: {
        Row: {
          capability: string;
          created_at: string;
          granted: boolean;
          project_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          capability: string;
          created_at?: string;
          granted: boolean;
          project_id: string;
          user_id: string;
        };
        Update: {
          capability?: string;
          created_at?: string;
          granted?: boolean;
          project_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "crew_capability_overrides_capability_fkey";
            columns: ["capability"];
            isOneToOne: false;
            referencedRelation: "capabilities";
            referencedColumns: ["key"];
          },
          {
            foreignKeyName: "crew_capability_overrides_project_id_user_id_fkey";
            columns: ["project_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "project_crew";
            referencedColumns: ["project_id", "user_id"];
          },
        ];
      };
      csp_report_counts: {
        Row: {
          blocked_host: string;
          count: number;
          day: string;
          directive: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          blocked_host: string;
          count?: number;
          day: string;
          directive: string;
          updated_at?: string;
        };
        Update: {
          blocked_host?: string;
          count?: number;
          day?: string;
          directive?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      deliverables: {
        Row: {
          created_at: string;
          kind: string;
          max_chars: number | null;
          max_seconds: number | null;
          notes: string;
          project_id: string;
          script_id: string;
          title: string;
          updated_at: string;
          words_per_second: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          kind?: string;
          max_chars?: number | null;
          max_seconds?: number | null;
          notes?: string;
          project_id: string;
          script_id: string;
          title: string;
          updated_at?: string;
          words_per_second?: number;
        };
        Update: {
          created_at?: string;
          kind?: string;
          max_chars?: number | null;
          max_seconds?: number | null;
          notes?: string;
          project_id?: string;
          script_id?: string;
          title?: string;
          updated_at?: string;
          words_per_second?: number;
        };
        Relationships: [
          {
            foreignKeyName: "deliverables_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "deliverables_script_project_fkey";
            columns: ["script_id", "project_id"];
            isOneToOne: true;
            referencedRelation: "scripts";
            referencedColumns: ["id", "project_id"];
          },
        ];
      };
      discord_integrations: {
        Row: {
          channel_id: string;
          created_at: string | null;
          created_by: string | null;
          discord_channel_id: string | null;
          discord_guild_id: string | null;
          updated_at: string | null;
          webhook_url: string;
        };
        ComputedFields: never;
        Insert: {
          channel_id: string;
          created_at?: string | null;
          created_by?: string | null;
          discord_channel_id?: string | null;
          discord_guild_id?: string | null;
          updated_at?: string | null;
          webhook_url: string;
        };
        Update: {
          channel_id?: string;
          created_at?: string | null;
          created_by?: string | null;
          discord_channel_id?: string | null;
          discord_guild_id?: string | null;
          updated_at?: string | null;
          webhook_url?: string;
        };
        Relationships: [
          {
            foreignKeyName: "discord_integrations_channel_id_fkey";
            columns: ["channel_id"];
            isOneToOne: true;
            referencedRelation: "channels";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "discord_integrations_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      discord_link_codes: {
        Row: {
          code_id: string;
          used_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          code_id: string;
          used_at?: string;
          user_id: string;
        };
        Update: {
          code_id?: string;
          used_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "discord_link_codes_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      discord_links: {
        Row: {
          discord_user_id: string;
          linked_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          discord_user_id: string;
          linked_at?: string;
          user_id: string;
        };
        Update: {
          discord_user_id?: string;
          linked_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "discord_links_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      document_versions: {
        Row: {
          approved_at: string | null;
          approved_by: string | null;
          created_at: string;
          created_by: string | null;
          document_id: string;
          external_url: string | null;
          id: string;
          label: string;
          version_no: number;
        };
        ComputedFields: never;
        Insert: {
          approved_at?: string | null;
          approved_by?: string | null;
          created_at?: string;
          created_by?: string | null;
          document_id: string;
          external_url?: string | null;
          id?: string;
          label: string;
          version_no?: number;
        };
        Update: {
          approved_at?: string | null;
          approved_by?: string | null;
          created_at?: string;
          created_by?: string | null;
          document_id?: string;
          external_url?: string | null;
          id?: string;
          label?: string;
          version_no?: number;
        };
        Relationships: [
          {
            foreignKeyName: "document_versions_document_id_fkey";
            columns: ["document_id"];
            isOneToOne: false;
            referencedRelation: "project_documents";
            referencedColumns: ["id"];
          },
        ];
      };
      entities: {
        Row: {
          id: string;
          kind: string;
          label: string;
          project_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          id: string;
          kind: string;
          label?: string;
          project_id: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          kind?: string;
          label?: string;
          project_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "entities_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      expenses: {
        Row: {
          amount: number;
          budget_item_id: string | null;
          created_at: string;
          created_by: string | null;
          description: string;
          id: string;
          paid_at: string | null;
          po_number: string | null;
          project_id: string;
          receipt_media_id: string | null;
          spent_on: string;
          status: string;
          vendor_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          budget_item_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          description: string;
          id?: string;
          paid_at?: string | null;
          po_number?: string | null;
          project_id: string;
          receipt_media_id?: string | null;
          spent_on?: string;
          status?: string;
          vendor_id?: string | null;
        };
        Update: {
          amount?: number;
          budget_item_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          id?: string;
          paid_at?: string | null;
          po_number?: string | null;
          project_id?: string;
          receipt_media_id?: string | null;
          spent_on?: string;
          status?: string;
          vendor_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "expenses_budget_item_fkey";
            columns: ["budget_item_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "budget_items";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "expenses_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "expenses_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "expenses_receipt_fkey";
            columns: ["receipt_media_id"];
            isOneToOne: false;
            referencedRelation: "media";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "expenses_vendor_fkey";
            columns: ["vendor_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "vendors";
            referencedColumns: ["id", "project_id"];
          },
        ];
      };
      google_accounts: {
        Row: {
          connected_at: string;
          google_email: string;
          scopes: string[];
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          connected_at?: string;
          google_email: string;
          scopes?: string[];
          updated_at?: string;
          user_id: string;
        };
        Update: {
          connected_at?: string;
          google_email?: string;
          scopes?: string[];
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      google_tokens: {
        Row: {
          access_expires_at: string | null;
          access_token: string | null;
          refresh_token: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          access_expires_at?: string | null;
          access_token?: string | null;
          refresh_token: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          access_expires_at?: string | null;
          access_token?: string | null;
          refresh_token?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      guide_progress: {
        Row: {
          done: string[];
          hidden: boolean;
          project_id: string;
          updated_at: string;
          user_id: string;
          workflow: string | null;
        };
        ComputedFields: never;
        Insert: {
          done?: string[];
          hidden?: boolean;
          project_id: string;
          updated_at?: string;
          user_id?: string;
          workflow?: string | null;
        };
        Update: {
          done?: string[];
          hidden?: boolean;
          project_id?: string;
          updated_at?: string;
          user_id?: string;
          workflow?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "guide_progress_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "guide_progress_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      hidden_messages: {
        Row: {
          hidden_at: string;
          hidden_by: string | null;
          message_id: string;
          original: string;
        };
        ComputedFields: never;
        Insert: {
          hidden_at?: string;
          hidden_by?: string | null;
          message_id: string;
          original: string;
        };
        Update: {
          hidden_at?: string;
          hidden_by?: string | null;
          message_id?: string;
          original?: string;
        };
        Relationships: [
          {
            foreignKeyName: "hidden_messages_hidden_by_fkey";
            columns: ["hidden_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "hidden_messages_message_id_fkey";
            columns: ["message_id"];
            isOneToOne: true;
            referencedRelation: "messages";
            referencedColumns: ["id"];
          },
        ];
      };
      hub_incident_updates: {
        Row: {
          body: string;
          created_at: string;
          created_by: string | null;
          id: string;
          post_id: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          post_id: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          post_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "hub_incident_updates_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "hub_posts";
            referencedColumns: ["id"];
          },
        ];
      };
      hub_posts: {
        Row: {
          audience: string;
          body: string;
          cover_url: string | null;
          created_at: string;
          created_by: string | null;
          id: string;
          important: boolean;
          kind: string;
          pinned: boolean;
          project_id: string | null;
          published_at: string | null;
          resolved_at: string | null;
          severity: string | null;
          title: string;
          updated_at: string;
          viewer: string;
        };
        ComputedFields: never;
        Insert: {
          audience?: string;
          body?: string;
          cover_url?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          important?: boolean;
          kind?: string;
          pinned?: boolean;
          project_id?: string | null;
          published_at?: string | null;
          resolved_at?: string | null;
          severity?: string | null;
          title: string;
          updated_at?: string;
          viewer?: string;
        };
        Update: {
          audience?: string;
          body?: string;
          cover_url?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          important?: boolean;
          kind?: string;
          pinned?: boolean;
          project_id?: string | null;
          published_at?: string | null;
          resolved_at?: string | null;
          severity?: string | null;
          title?: string;
          updated_at?: string;
          viewer?: string;
        };
        Relationships: [
          {
            foreignKeyName: "hub_posts_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      hub_reads: {
        Row: {
          post_id: string;
          read_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          post_id: string;
          read_at?: string;
          user_id?: string;
        };
        Update: {
          post_id?: string;
          read_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "hub_reads_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "hub_posts";
            referencedColumns: ["id"];
          },
        ];
      };
      intake_gate: {
        Row: {
          id: boolean;
          legacy_before: string;
        };
        ComputedFields: never;
        Insert: {
          id?: boolean;
          legacy_before?: string;
        };
        Update: {
          id?: boolean;
          legacy_before?: string;
        };
        Relationships: [];
      };
      intake_items: {
        Row: {
          created_at: string;
          flags: string[];
          id: string;
          key: string;
          meta: NonNullable<Json>;
          project_id: string;
          promoted_item: string | null;
          raw: string;
          source: string;
          state: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          flags?: string[];
          id?: string;
          key: string;
          meta?: NonNullable<Json>;
          project_id: string;
          promoted_item?: string | null;
          raw: string;
          source?: string;
          state?: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          flags?: string[];
          id?: string;
          key?: string;
          meta?: NonNullable<Json>;
          project_id?: string;
          promoted_item?: string | null;
          raw?: string;
          source?: string;
          state?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "intake_items_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "intake_items_promoted_fkey";
            columns: ["promoted_item", "project_id"];
            isOneToOne: false;
            referencedRelation: "entities";
            referencedColumns: ["id", "project_id"];
          },
        ];
      };
      item_versions: {
        Row: {
          board_id: string | null;
          confirmed_at: string | null;
          confirmed_by: string | null;
          created_at: string;
          created_by: string | null;
          entity_id: string | null;
          guest_decided_at: string | null;
          guest_decision: string | null;
          guest_name: string | null;
          id: string;
          label: string;
          number: number;
          project_id: string;
          script_id: string | null;
          sent_at: string | null;
          snapshot: string;
          snapshot_data: Json | null;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          board_id?: string | null;
          confirmed_at?: string | null;
          confirmed_by?: string | null;
          created_at?: string;
          created_by?: string | null;
          entity_id?: string | null;
          guest_decided_at?: string | null;
          guest_decision?: string | null;
          guest_name?: string | null;
          id?: string;
          label?: string;
          number?: number;
          project_id: string;
          script_id?: string | null;
          sent_at?: string | null;
          snapshot?: string;
          snapshot_data?: Json | null;
          status?: string;
        };
        Update: {
          board_id?: string | null;
          confirmed_at?: string | null;
          confirmed_by?: string | null;
          created_at?: string;
          created_by?: string | null;
          entity_id?: string | null;
          guest_decided_at?: string | null;
          guest_decision?: string | null;
          guest_name?: string | null;
          id?: string;
          label?: string;
          number?: number;
          project_id?: string;
          script_id?: string | null;
          sent_at?: string | null;
          snapshot?: string;
          snapshot_data?: Json | null;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "item_versions_board_fkey";
            columns: ["board_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "mood_boards";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "item_versions_entity_fkey";
            columns: ["entity_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "entities";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "item_versions_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "item_versions_script_id_fkey";
            columns: ["script_id"];
            isOneToOne: false;
            referencedRelation: "scripts";
            referencedColumns: ["id"];
          },
        ];
      };
      job_applications: {
        Row: {
          applicant_id: string;
          applied_at: string | null;
          cover_note: string | null;
          id: string;
          job_id: string;
          status: string | null;
        };
        ComputedFields: never;
        Insert: {
          applicant_id: string;
          applied_at?: string | null;
          cover_note?: string | null;
          id?: string;
          job_id: string;
          status?: string | null;
        };
        Update: {
          applicant_id?: string;
          applied_at?: string | null;
          cover_note?: string | null;
          id?: string;
          job_id?: string;
          status?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "job_applications_applicant_id_fkey";
            columns: ["applicant_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_applications_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
        ];
      };
      jobs: {
        Row: {
          budget_item_id: string | null;
          character_id: string | null;
          character_name: string | null;
          created_at: string | null;
          created_by: string;
          description: string | null;
          hidden_at: string | null;
          hidden_by: string | null;
          hidden_reason: string | null;
          id: string;
          project_id: string | null;
          rate: number | null;
          rate_type: string;
          role: string;
          status: string | null;
          title: string;
          updated_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          budget_item_id?: string | null;
          character_id?: string | null;
          character_name?: string | null;
          created_at?: string | null;
          created_by: string;
          description?: string | null;
          hidden_at?: string | null;
          hidden_by?: string | null;
          hidden_reason?: string | null;
          id?: string;
          project_id?: string | null;
          rate?: number | null;
          rate_type?: string;
          role: string;
          status?: string | null;
          title: string;
          updated_at?: string | null;
        };
        Update: {
          budget_item_id?: string | null;
          character_id?: string | null;
          character_name?: string | null;
          created_at?: string | null;
          created_by?: string;
          description?: string | null;
          hidden_at?: string | null;
          hidden_by?: string | null;
          hidden_reason?: string | null;
          id?: string;
          project_id?: string | null;
          rate?: number | null;
          rate_type?: string;
          role?: string;
          status?: string | null;
          title?: string;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "jobs_budget_item_id_fkey";
            columns: ["budget_item_id"];
            isOneToOne: false;
            referencedRelation: "budget_items";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobs_character_fkey";
            columns: ["character_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "characters";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "jobs_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobs_hidden_by_fkey";
            columns: ["hidden_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobs_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobs_role_fkey";
            columns: ["role"];
            isOneToOne: false;
            referencedRelation: "crafts";
            referencedColumns: ["name"];
          },
        ];
      };
      links: {
        Row: {
          created_at: string;
          created_by: string | null;
          from_entity: string;
          id: string;
          kind: string;
          project_id: string;
          to_entity: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          from_entity: string;
          id?: string;
          kind?: string;
          project_id: string;
          to_entity: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          from_entity?: string;
          id?: string;
          kind?: string;
          project_id?: string;
          to_entity?: string;
        };
        Relationships: [
          {
            foreignKeyName: "links_from_fkey";
            columns: ["from_entity", "project_id"];
            isOneToOne: false;
            referencedRelation: "entities";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "links_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "links_to_fkey";
            columns: ["to_entity", "project_id"];
            isOneToOne: false;
            referencedRelation: "entities";
            referencedColumns: ["id", "project_id"];
          },
        ];
      };
      lounge_reads: {
        Row: {
          channel_id: string | null;
          id: string;
          last_read_at: string;
          partner_id: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          channel_id?: string | null;
          id?: string;
          last_read_at?: string;
          partner_id?: string | null;
          user_id: string;
        };
        Update: {
          channel_id?: string | null;
          id?: string;
          last_read_at?: string;
          partner_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "lounge_reads_channel_id_fkey";
            columns: ["channel_id"];
            isOneToOne: false;
            referencedRelation: "channels";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lounge_reads_partner_id_fkey";
            columns: ["partner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lounge_reads_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      media: {
        Row: {
          board: string | null;
          created_at: string;
          created_by: string | null;
          duration_seconds: number | null;
          external_url: string | null;
          height: number | null;
          hidden_at: string | null;
          hidden_by: string | null;
          hidden_reason: string | null;
          id: string;
          kind: string;
          lifecycle: string;
          mime_type: string | null;
          notes: string | null;
          project_id: string;
          shared: boolean;
          size_bytes: number | null;
          storage_path: string | null;
          title: string;
          updated_at: string;
          width: number | null;
        };
        ComputedFields: never;
        Insert: {
          board?: string | null;
          created_at?: string;
          created_by?: string | null;
          duration_seconds?: number | null;
          external_url?: string | null;
          height?: number | null;
          hidden_at?: string | null;
          hidden_by?: string | null;
          hidden_reason?: string | null;
          id?: string;
          kind: string;
          lifecycle?: string;
          mime_type?: string | null;
          notes?: string | null;
          project_id: string;
          shared?: boolean;
          size_bytes?: number | null;
          storage_path?: string | null;
          title?: string;
          updated_at?: string;
          width?: number | null;
        };
        Update: {
          board?: string | null;
          created_at?: string;
          created_by?: string | null;
          duration_seconds?: number | null;
          external_url?: string | null;
          height?: number | null;
          hidden_at?: string | null;
          hidden_by?: string | null;
          hidden_reason?: string | null;
          id?: string;
          kind?: string;
          lifecycle?: string;
          mime_type?: string | null;
          notes?: string | null;
          project_id?: string;
          shared?: boolean;
          size_bytes?: number | null;
          storage_path?: string | null;
          title?: string;
          updated_at?: string;
          width?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "media_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "media_hidden_by_fkey";
            columns: ["hidden_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "media_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      media_versions: {
        Row: {
          approved_at: string | null;
          approved_by: string | null;
          created_at: string;
          created_by: string | null;
          external_url: string | null;
          id: string;
          label: string;
          media_id: string;
          version_no: number;
        };
        ComputedFields: never;
        Insert: {
          approved_at?: string | null;
          approved_by?: string | null;
          created_at?: string;
          created_by?: string | null;
          external_url?: string | null;
          id?: string;
          label: string;
          media_id: string;
          version_no?: number;
        };
        Update: {
          approved_at?: string | null;
          approved_by?: string | null;
          created_at?: string;
          created_by?: string | null;
          external_url?: string | null;
          id?: string;
          label?: string;
          media_id?: string;
          version_no?: number;
        };
        Relationships: [
          {
            foreignKeyName: "media_versions_media_id_fkey";
            columns: ["media_id"];
            isOneToOne: false;
            referencedRelation: "media";
            referencedColumns: ["id"];
          },
        ];
      };
      messages: {
        Row: {
          channel_id: string | null;
          channel_uuid: string | null;
          content: string;
          created_at: string | null;
          edited_at: string | null;
          hidden_at: string | null;
          id: string;
          parent_message_id: string | null;
          pinned: boolean | null;
          pinned_at: string | null;
          pinned_by: string | null;
          reactions: Json | null;
          receiver_id: string | null;
          sender_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          channel_id?: string | null;
          channel_uuid?: string | null;
          content: string;
          created_at?: string | null;
          edited_at?: string | null;
          hidden_at?: string | null;
          id?: string;
          parent_message_id?: string | null;
          pinned?: boolean | null;
          pinned_at?: string | null;
          pinned_by?: string | null;
          reactions?: Json | null;
          receiver_id?: string | null;
          sender_id?: string | null;
        };
        Update: {
          channel_id?: string | null;
          channel_uuid?: string | null;
          content?: string;
          created_at?: string | null;
          edited_at?: string | null;
          hidden_at?: string | null;
          id?: string;
          parent_message_id?: string | null;
          pinned?: boolean | null;
          pinned_at?: string | null;
          pinned_by?: string | null;
          reactions?: Json | null;
          receiver_id?: string | null;
          sender_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "messages_channel_uuid_fkey";
            columns: ["channel_uuid"];
            isOneToOne: false;
            referencedRelation: "channels";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "messages_parent_message_id_fkey";
            columns: ["parent_message_id"];
            isOneToOne: false;
            referencedRelation: "messages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "messages_pinned_by_fkey";
            columns: ["pinned_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "messages_receiver_id_fkey";
            columns: ["receiver_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "messages_sender_id_fkey";
            columns: ["sender_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      mood_board_editors: {
        Row: {
          board_id: string;
          created_at: string;
          granted_by: string | null;
          project_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          board_id: string;
          created_at?: string;
          granted_by?: string | null;
          project_id: string;
          user_id: string;
        };
        Update: {
          board_id?: string;
          created_at?: string;
          granted_by?: string | null;
          project_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "mood_board_editors_board_fkey";
            columns: ["board_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "mood_boards";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "mood_board_editors_granted_by_fkey";
            columns: ["granted_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "mood_board_editors_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      mood_board_groups: {
        Row: {
          board_id: string;
          created_at: string;
          created_by: string | null;
          h: number;
          id: string;
          label: string;
          project_id: string;
          updated_at: string;
          w: number;
          x: number;
          y: number;
        };
        ComputedFields: never;
        Insert: {
          board_id: string;
          created_at?: string;
          created_by?: string | null;
          h?: number;
          id?: string;
          label: string;
          project_id: string;
          updated_at?: string;
          w?: number;
          x?: number;
          y?: number;
        };
        Update: {
          board_id?: string;
          created_at?: string;
          created_by?: string | null;
          h?: number;
          id?: string;
          label?: string;
          project_id?: string;
          updated_at?: string;
          w?: number;
          x?: number;
          y?: number;
        };
        Relationships: [
          {
            foreignKeyName: "mood_board_groups_board_fkey";
            columns: ["board_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "mood_boards";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "mood_board_groups_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      mood_board_items: {
        Row: {
          board_id: string;
          created_at: string;
          created_by: string | null;
          entity_id: string | null;
          group_id: string | null;
          id: string;
          media_id: string | null;
          note: string | null;
          person_id: string | null;
          project_id: string;
          updated_at: string;
          w: number;
          x: number;
          y: number;
          z: number;
        };
        ComputedFields: never;
        Insert: {
          board_id: string;
          created_at?: string;
          created_by?: string | null;
          entity_id?: string | null;
          group_id?: string | null;
          id?: string;
          media_id?: string | null;
          note?: string | null;
          person_id?: string | null;
          project_id: string;
          updated_at?: string;
          w?: number;
          x?: number;
          y?: number;
          z?: number;
        };
        Update: {
          board_id?: string;
          created_at?: string;
          created_by?: string | null;
          entity_id?: string | null;
          group_id?: string | null;
          id?: string;
          media_id?: string | null;
          note?: string | null;
          person_id?: string | null;
          project_id?: string;
          updated_at?: string;
          w?: number;
          x?: number;
          y?: number;
          z?: number;
        };
        Relationships: [
          {
            foreignKeyName: "mood_board_items_board_fkey";
            columns: ["board_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "mood_boards";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "mood_board_items_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "mood_board_items_entity_fkey";
            columns: ["entity_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "entities";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "mood_board_items_group_fkey";
            columns: ["group_id", "board_id"];
            isOneToOne: false;
            referencedRelation: "mood_board_groups";
            referencedColumns: ["id", "board_id"];
          },
          {
            foreignKeyName: "mood_board_items_media_fkey";
            columns: ["media_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "media";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "mood_board_items_person_fkey";
            columns: ["person_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      mood_board_pins: {
        Row: {
          created_at: string;
          created_by: string | null;
          crew_only: boolean;
          id: string;
          item_id: string;
          project_id: string;
          text: string;
          updated_at: string;
          x: number;
          y: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          crew_only?: boolean;
          id?: string;
          item_id: string;
          project_id: string;
          text: string;
          updated_at?: string;
          x: number;
          y: number;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          crew_only?: boolean;
          id?: string;
          item_id?: string;
          project_id?: string;
          text?: string;
          updated_at?: string;
          x?: number;
          y?: number;
        };
        Relationships: [
          {
            foreignKeyName: "mood_board_pins_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "mood_board_pins_item_fkey";
            columns: ["item_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "mood_board_items";
            referencedColumns: ["id", "project_id"];
          },
        ];
      };
      mood_board_shares: {
        Row: {
          board_id: string;
          created_at: string;
          created_by: string | null;
          expires_at: string | null;
          expiry_days: number | null;
          project_id: string;
          token: string;
        };
        ComputedFields: never;
        Insert: {
          board_id: string;
          created_at?: string;
          created_by?: string | null;
          expires_at?: string | null;
          expiry_days?: number | null;
          project_id: string;
          token?: string;
        };
        Update: {
          board_id?: string;
          created_at?: string;
          created_by?: string | null;
          expires_at?: string | null;
          expiry_days?: number | null;
          project_id?: string;
          token?: string;
        };
        Relationships: [
          {
            foreignKeyName: "mood_board_shares_board_fkey";
            columns: ["board_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "mood_boards";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "mood_board_shares_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      mood_boards: {
        Row: {
          access: string;
          created_at: string;
          created_by: string | null;
          folded_at: string | null;
          id: string;
          name: string;
          origin_entity_id: string | null;
          parent_board_id: string | null;
          project_id: string;
          template: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          access?: string;
          created_at?: string;
          created_by?: string | null;
          folded_at?: string | null;
          id?: string;
          name: string;
          origin_entity_id?: string | null;
          parent_board_id?: string | null;
          project_id: string;
          template?: string;
          updated_at?: string;
        };
        Update: {
          access?: string;
          created_at?: string;
          created_by?: string | null;
          folded_at?: string | null;
          id?: string;
          name?: string;
          origin_entity_id?: string | null;
          parent_board_id?: string | null;
          project_id?: string;
          template?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "mood_boards_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "mood_boards_origin_fkey";
            columns: ["origin_entity_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "entities";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "mood_boards_parent_fkey";
            columns: ["parent_board_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "mood_boards";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "mood_boards_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      notes: {
        Row: {
          body: string;
          context: string | null;
          created_at: string;
          created_by: string;
          id: string;
          project_id: string | null;
          scene_id: string | null;
          scope: string;
          script_id: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          context?: string | null;
          created_at?: string;
          created_by?: string;
          id?: string;
          project_id?: string | null;
          scene_id?: string | null;
          scope: string;
          script_id?: string | null;
          updated_at?: string;
        };
        Update: {
          body?: string;
          context?: string | null;
          created_at?: string;
          created_by?: string;
          id?: string;
          project_id?: string | null;
          scene_id?: string | null;
          scope?: string;
          script_id?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notes_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notes_scene_id_fkey";
            columns: ["scene_id"];
            isOneToOne: false;
            referencedRelation: "scenes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notes_script_id_fkey";
            columns: ["script_id"];
            isOneToOne: false;
            referencedRelation: "scripts";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          body: string | null;
          created_at: string | null;
          created_by: string | null;
          emailed_at: string | null;
          id: string;
          link: string | null;
          project_id: string | null;
          push_skipped: string | null;
          pushed_at: string | null;
          read: boolean;
          read_at: string | null;
          title: string;
          type: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          body?: string | null;
          created_at?: string | null;
          created_by?: string | null;
          emailed_at?: string | null;
          id?: string;
          link?: string | null;
          project_id?: string | null;
          push_skipped?: string | null;
          pushed_at?: string | null;
          read?: boolean;
          read_at?: string | null;
          title: string;
          type: string;
          user_id: string;
        };
        Update: {
          body?: string | null;
          created_at?: string | null;
          created_by?: string | null;
          emailed_at?: string | null;
          id?: string;
          link?: string | null;
          project_id?: string | null;
          push_skipped?: string | null;
          pushed_at?: string | null;
          read?: boolean;
          read_at?: string | null;
          title?: string;
          type?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      path_rules: {
        Row: {
          key: string;
          off: boolean;
          patch: NonNullable<Json>;
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          key: string;
          off?: boolean;
          patch?: NonNullable<Json>;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          key?: string;
          off?: boolean;
          patch?: NonNullable<Json>;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [];
      };
      phase_gates: {
        Row: {
          archived: number;
          carried: number;
          decided_at: string;
          decided_by: string | null;
          from_status: string;
          id: string;
          project_id: string;
          to_status: string;
        };
        ComputedFields: never;
        Insert: {
          archived?: number;
          carried?: number;
          decided_at?: string;
          decided_by?: string | null;
          from_status: string;
          id?: string;
          project_id: string;
          to_status: string;
        };
        Update: {
          archived?: number;
          carried?: number;
          decided_at?: string;
          decided_by?: string | null;
          from_status?: string;
          id?: string;
          project_id?: string;
          to_status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "phase_gates_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      portfolio_blocks: {
        Row: {
          block_type: string;
          body: string | null;
          created_at: string;
          id: string;
          image_url: string | null;
          meta: Json | null;
          portfolio_project_id: string;
          position: number;
          source_ref_id: string | null;
          title: string | null;
        };
        ComputedFields: never;
        Insert: {
          block_type: string;
          body?: string | null;
          created_at?: string;
          id?: string;
          image_url?: string | null;
          meta?: Json | null;
          portfolio_project_id: string;
          position?: number;
          source_ref_id?: string | null;
          title?: string | null;
        };
        Update: {
          block_type?: string;
          body?: string | null;
          created_at?: string;
          id?: string;
          image_url?: string | null;
          meta?: Json | null;
          portfolio_project_id?: string;
          position?: number;
          source_ref_id?: string | null;
          title?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "portfolio_blocks_portfolio_project_id_fkey";
            columns: ["portfolio_project_id"];
            isOneToOne: false;
            referencedRelation: "portfolio_projects";
            referencedColumns: ["id"];
          },
        ];
      };
      portfolio_laurels: {
        Row: {
          created_at: string;
          id: string;
          kind: string;
          name: string;
          portfolio_project_id: string;
          user_id: string;
          year: number | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          kind?: string;
          name: string;
          portfolio_project_id: string;
          user_id?: string;
          year?: number | null;
        };
        Update: {
          created_at?: string;
          id?: string;
          kind?: string;
          name?: string;
          portfolio_project_id?: string;
          user_id?: string;
          year?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "portfolio_laurels_portfolio_project_id_fkey";
            columns: ["portfolio_project_id"];
            isOneToOne: false;
            referencedRelation: "portfolio_projects";
            referencedColumns: ["id"];
          },
        ];
      };
      portfolio_media: {
        Row: {
          created_at: string | null;
          id: string;
          media_type: string | null;
          project_id: string;
          thumbnail_url: string | null;
          title: string | null;
          url: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          id?: string;
          media_type?: string | null;
          project_id: string;
          thumbnail_url?: string | null;
          title?: string | null;
          url: string;
        };
        Update: {
          created_at?: string | null;
          id?: string;
          media_type?: string | null;
          project_id?: string;
          thumbnail_url?: string | null;
          title?: string | null;
          url?: string;
        };
        Relationships: [
          {
            foreignKeyName: "portfolio_media_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "portfolio_projects";
            referencedColumns: ["id"];
          },
        ];
      };
      portfolio_projects: {
        Row: {
          accent_color: string | null;
          category: string | null;
          cover_url: string | null;
          created_at: string | null;
          description: string | null;
          hidden_at: string | null;
          hidden_by: string | null;
          hidden_reason: string | null;
          id: string;
          pinned: boolean;
          position: number | null;
          role: string | null;
          share_token: string | null;
          source_project_id: string | null;
          title: string;
          updated_at: string | null;
          user_id: string;
          visibility: string;
          year: number | null;
        };
        ComputedFields: never;
        Insert: {
          accent_color?: string | null;
          category?: string | null;
          cover_url?: string | null;
          created_at?: string | null;
          description?: string | null;
          hidden_at?: string | null;
          hidden_by?: string | null;
          hidden_reason?: string | null;
          id?: string;
          pinned?: boolean;
          position?: number | null;
          role?: string | null;
          share_token?: string | null;
          source_project_id?: string | null;
          title: string;
          updated_at?: string | null;
          user_id: string;
          visibility?: string;
          year?: number | null;
        };
        Update: {
          accent_color?: string | null;
          category?: string | null;
          cover_url?: string | null;
          created_at?: string | null;
          description?: string | null;
          hidden_at?: string | null;
          hidden_by?: string | null;
          hidden_reason?: string | null;
          id?: string;
          pinned?: boolean;
          position?: number | null;
          role?: string | null;
          share_token?: string | null;
          source_project_id?: string | null;
          title?: string;
          updated_at?: string | null;
          user_id?: string;
          visibility?: string;
          year?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "portfolio_projects_category_fkey";
            columns: ["category"];
            isOneToOne: false;
            referencedRelation: "project_formats";
            referencedColumns: ["name"];
          },
          {
            foreignKeyName: "portfolio_projects_hidden_by_fkey";
            columns: ["hidden_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "portfolio_projects_source_project_id_fkey";
            columns: ["source_project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "portfolio_projects_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      post_cuts: {
        Row: {
          created_at: string;
          created_by: string | null;
          deliverable_key: string | null;
          id: string;
          kind: string;
          locked_at: string | null;
          locked_by: string | null;
          media_id: string | null;
          parent_cut_id: string | null;
          project_id: string;
          title: string;
          url: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          deliverable_key?: string | null;
          id?: string;
          kind?: string;
          locked_at?: string | null;
          locked_by?: string | null;
          media_id?: string | null;
          parent_cut_id?: string | null;
          project_id: string;
          title: string;
          url?: string | null;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          deliverable_key?: string | null;
          id?: string;
          kind?: string;
          locked_at?: string | null;
          locked_by?: string | null;
          media_id?: string | null;
          parent_cut_id?: string | null;
          project_id?: string;
          title?: string;
          url?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "post_cuts_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "post_cuts_locked_by_fkey";
            columns: ["locked_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "post_cuts_media_fkey";
            columns: ["media_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "media";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "post_cuts_parent_fkey";
            columns: ["parent_cut_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "post_cuts";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "post_cuts_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      post_items: {
        Row: {
          asset_media_id: string | null;
          asset_url: string | null;
          assigned_to: string | null;
          created_at: string;
          created_by: string | null;
          department: string | null;
          done_at: string | null;
          done_by: string | null;
          due_date: string | null;
          id: string;
          kind: string;
          notes: string | null;
          position: number;
          project_id: string;
          status: string;
          step_key: string | null;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          asset_media_id?: string | null;
          asset_url?: string | null;
          assigned_to?: string | null;
          created_at?: string;
          created_by?: string | null;
          department?: string | null;
          done_at?: string | null;
          done_by?: string | null;
          due_date?: string | null;
          id?: string;
          kind: string;
          notes?: string | null;
          position?: number;
          project_id: string;
          status?: string;
          step_key?: string | null;
          title: string;
          updated_at?: string;
        };
        Update: {
          asset_media_id?: string | null;
          asset_url?: string | null;
          assigned_to?: string | null;
          created_at?: string;
          created_by?: string | null;
          department?: string | null;
          done_at?: string | null;
          done_by?: string | null;
          due_date?: string | null;
          id?: string;
          kind?: string;
          notes?: string | null;
          position?: number;
          project_id?: string;
          status?: string;
          step_key?: string | null;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "post_items_asset_media_fkey";
            columns: ["asset_media_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "media";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "post_items_assigned_to_fkey";
            columns: ["assigned_to"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "post_items_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "post_items_done_by_fkey";
            columns: ["done_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "post_items_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      post_notes: {
        Row: {
          at_seconds: number;
          body: string;
          created_at: string;
          created_by: string | null;
          cut_id: string;
          department: string;
          id: string;
          line_offset: number | null;
          line_text: string | null;
          project_id: string;
          resolved_at: string | null;
          resolved_by: string | null;
          scene_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          at_seconds: number;
          body: string;
          created_at?: string;
          created_by?: string | null;
          cut_id: string;
          department?: string;
          id?: string;
          line_offset?: number | null;
          line_text?: string | null;
          project_id: string;
          resolved_at?: string | null;
          resolved_by?: string | null;
          scene_id?: string | null;
        };
        Update: {
          at_seconds?: number;
          body?: string;
          created_at?: string;
          created_by?: string | null;
          cut_id?: string;
          department?: string;
          id?: string;
          line_offset?: number | null;
          line_text?: string | null;
          project_id?: string;
          resolved_at?: string | null;
          resolved_by?: string | null;
          scene_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "post_notes_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "post_notes_cut_fkey";
            columns: ["cut_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "post_cuts";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "post_notes_resolved_by_fkey";
            columns: ["resolved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "post_notes_scene_fkey";
            columns: ["scene_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "scenes";
            referencedColumns: ["id", "project_id"];
          },
        ];
      };
      post_paths: {
        Row: {
          project_id: string;
          set_up_at: string;
        };
        ComputedFields: never;
        Insert: {
          project_id: string;
          set_up_at?: string;
        };
        Update: {
          project_id?: string;
          set_up_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "post_paths_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: true;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      production_record_departments: {
        Row: {
          department: string;
          kind: string;
        };
        ComputedFields: never;
        Insert: {
          department: string;
          kind: string;
        };
        Update: {
          department?: string;
          kind?: string;
        };
        Relationships: [];
      };
      production_records: {
        Row: {
          budget_item_id: string | null;
          character_id: string | null;
          created_at: string;
          created_by: string | null;
          data: NonNullable<Json>;
          id: string;
          item_id: string;
          kind: string;
          location_id: string | null;
          person_id: string | null;
          project_id: string;
          scene_ids: string[];
          shoot_day_id: string | null;
          updated_at: string;
          vendor_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          budget_item_id?: string | null;
          character_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          data?: NonNullable<Json>;
          id?: string;
          item_id: string;
          kind: string;
          location_id?: string | null;
          person_id?: string | null;
          project_id: string;
          scene_ids?: string[];
          shoot_day_id?: string | null;
          updated_at?: string;
          vendor_id?: string | null;
        };
        Update: {
          budget_item_id?: string | null;
          character_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          data?: NonNullable<Json>;
          id?: string;
          item_id?: string;
          kind?: string;
          location_id?: string | null;
          person_id?: string | null;
          project_id?: string;
          scene_ids?: string[];
          shoot_day_id?: string | null;
          updated_at?: string;
          vendor_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "production_records_budget_item_fkey";
            columns: ["budget_item_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "budget_items";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "production_records_character_fkey";
            columns: ["character_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "characters";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "production_records_location_fkey";
            columns: ["location_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "project_locations";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "production_records_person_fkey";
            columns: ["person_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "production_records_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "production_records_shoot_day_fkey";
            columns: ["shoot_day_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "shoot_days";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "production_records_vendor_fkey";
            columns: ["vendor_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "vendors";
            referencedColumns: ["id", "project_id"];
          },
        ];
      };
      profile_badges: {
        Row: {
          badge: string;
          created_at: string;
          granted_by: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          badge: string;
          created_at?: string;
          granted_by?: string | null;
          user_id: string;
        };
        Update: {
          badge?: string;
          created_at?: string;
          granted_by?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profile_badges_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          bio: string | null;
          created_at: string | null;
          daily_word_goal: number;
          discord_avatar: string | null;
          discord_id: string | null;
          discord_username: string | null;
          hidden_at: string | null;
          id: string;
          is_admin: boolean | null;
          is_sample: boolean;
          location: string | null;
          notification_prefs: NonNullable<Json>;
          portfolio_page: string;
          role: string | null;
          sprint_minutes: number;
          status: string | null;
          suspended_at: string | null;
          suspended_reason: string | null;
          ui_prefs: NonNullable<Json>;
          updated_at: string | null;
          username: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          bio?: string | null;
          created_at?: string | null;
          daily_word_goal?: number;
          discord_avatar?: string | null;
          discord_id?: string | null;
          discord_username?: string | null;
          hidden_at?: string | null;
          id: string;
          is_admin?: boolean | null;
          is_sample?: boolean;
          location?: string | null;
          notification_prefs?: NonNullable<Json>;
          portfolio_page?: string;
          role?: string | null;
          sprint_minutes?: number;
          status?: string | null;
          suspended_at?: string | null;
          suspended_reason?: string | null;
          ui_prefs?: NonNullable<Json>;
          updated_at?: string | null;
          username: string;
        };
        Update: {
          avatar_url?: string | null;
          bio?: string | null;
          created_at?: string | null;
          daily_word_goal?: number;
          discord_avatar?: string | null;
          discord_id?: string | null;
          discord_username?: string | null;
          hidden_at?: string | null;
          id?: string;
          is_admin?: boolean | null;
          is_sample?: boolean;
          location?: string | null;
          notification_prefs?: NonNullable<Json>;
          portfolio_page?: string;
          role?: string | null;
          sprint_minutes?: number;
          status?: string | null;
          suspended_at?: string | null;
          suspended_reason?: string | null;
          ui_prefs?: NonNullable<Json>;
          updated_at?: string | null;
          username?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_role_fkey";
            columns: ["role"];
            isOneToOne: false;
            referencedRelation: "crafts";
            referencedColumns: ["name"];
          },
        ];
      };
      project_audio_references: {
        Row: {
          added_by: string | null;
          created_at: string | null;
          description: string | null;
          for_scene: string | null;
          id: string;
          project_id: string | null;
          reference_type: string | null;
          role: string | null;
          scene_id: string | null;
          script_id: string | null;
          tags: string[];
          title: string;
          uri: string;
        };
        ComputedFields: never;
        Insert: {
          added_by?: string | null;
          created_at?: string | null;
          description?: string | null;
          for_scene?: string | null;
          id?: string;
          project_id?: string | null;
          reference_type?: string | null;
          role?: string | null;
          scene_id?: string | null;
          script_id?: string | null;
          tags?: string[];
          title: string;
          uri: string;
        };
        Update: {
          added_by?: string | null;
          created_at?: string | null;
          description?: string | null;
          for_scene?: string | null;
          id?: string;
          project_id?: string | null;
          reference_type?: string | null;
          role?: string | null;
          scene_id?: string | null;
          script_id?: string | null;
          tags?: string[];
          title?: string;
          uri?: string;
        };
        Relationships: [
          {
            foreignKeyName: "project_audio_references_for_scene_fkey";
            columns: ["for_scene"];
            isOneToOne: false;
            referencedRelation: "scenes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_audio_references_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_audio_references_script_id_fkey";
            columns: ["script_id"];
            isOneToOne: false;
            referencedRelation: "scripts";
            referencedColumns: ["id"];
          },
        ];
      };
      project_beats: {
        Row: {
          color: string | null;
          content: string | null;
          created_at: string | null;
          created_by: string | null;
          id: string;
          linked_scene_id: string | null;
          order_index: number | null;
          project_id: string;
          scene_number: string | null;
          script_id: string | null;
          title: string | null;
          updated_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          color?: string | null;
          content?: string | null;
          created_at?: string | null;
          created_by?: string | null;
          id?: string;
          linked_scene_id?: string | null;
          order_index?: number | null;
          project_id: string;
          scene_number?: string | null;
          script_id?: string | null;
          title?: string | null;
          updated_at?: string | null;
        };
        Update: {
          color?: string | null;
          content?: string | null;
          created_at?: string | null;
          created_by?: string | null;
          id?: string;
          linked_scene_id?: string | null;
          order_index?: number | null;
          project_id?: string;
          scene_number?: string | null;
          script_id?: string | null;
          title?: string | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "project_beats_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_beats_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_beats_scene_fkey";
            columns: ["linked_scene_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "scenes";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "project_beats_script_id_fkey";
            columns: ["script_id"];
            isOneToOne: false;
            referencedRelation: "scripts";
            referencedColumns: ["id"];
          },
        ];
      };
      project_brief: {
        Row: {
          answered_by: string | null;
          project_id: string;
          question: string;
          updated_at: string;
          value: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          answered_by?: string | null;
          project_id: string;
          question: string;
          updated_at?: string;
          value: NonNullable<Json>;
        };
        Update: {
          answered_by?: string | null;
          project_id?: string;
          question?: string;
          updated_at?: string;
          value?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: "project_brief_answered_by_fkey";
            columns: ["answered_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_brief_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_brief_question_fkey";
            columns: ["question"];
            isOneToOne: false;
            referencedRelation: "brief_questions";
            referencedColumns: ["key"];
          },
        ];
      };
      project_crew: {
        Row: {
          craft: string | null;
          created_at: string | null;
          day_rate: number | null;
          id: string;
          invited_by: string | null;
          project_id: string;
          role: string;
          status: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          craft?: string | null;
          created_at?: string | null;
          day_rate?: number | null;
          id?: string;
          invited_by?: string | null;
          project_id: string;
          role?: string;
          status?: string | null;
          user_id: string;
        };
        Update: {
          craft?: string | null;
          created_at?: string | null;
          day_rate?: number | null;
          id?: string;
          invited_by?: string | null;
          project_id?: string;
          role?: string;
          status?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "project_crew_craft_fkey";
            columns: ["craft"];
            isOneToOne: false;
            referencedRelation: "crafts";
            referencedColumns: ["name"];
          },
          {
            foreignKeyName: "project_crew_invited_by_fkey";
            columns: ["invited_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_crew_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_crew_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      project_crew_crafts: {
        Row: {
          craft: string;
          created_at: string;
          project_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          craft: string;
          created_at?: string;
          project_id: string;
          user_id: string;
        };
        Update: {
          craft?: string;
          created_at?: string;
          project_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "project_crew_crafts_craft_fkey";
            columns: ["craft"];
            isOneToOne: false;
            referencedRelation: "crafts";
            referencedColumns: ["name"];
          },
          {
            foreignKeyName: "project_crew_crafts_project_id_user_id_fkey";
            columns: ["project_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "project_crew";
            referencedColumns: ["project_id", "user_id"];
          },
        ];
      };
      project_documents: {
        Row: {
          created_at: string;
          created_by: string | null;
          expires_on: string | null;
          file_name: string | null;
          id: string;
          kind: string;
          location_id: string | null;
          mime_type: string | null;
          notes: string | null;
          party: string | null;
          person_id: string | null;
          project_id: string;
          size_bytes: number | null;
          status: string;
          storage_path: string | null;
          title: string;
          updated_at: string;
          vendor_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          expires_on?: string | null;
          file_name?: string | null;
          id?: string;
          kind: string;
          location_id?: string | null;
          mime_type?: string | null;
          notes?: string | null;
          party?: string | null;
          person_id?: string | null;
          project_id: string;
          size_bytes?: number | null;
          status?: string;
          storage_path?: string | null;
          title: string;
          updated_at?: string;
          vendor_id?: string | null;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          expires_on?: string | null;
          file_name?: string | null;
          id?: string;
          kind?: string;
          location_id?: string | null;
          mime_type?: string | null;
          notes?: string | null;
          party?: string | null;
          person_id?: string | null;
          project_id?: string;
          size_bytes?: number | null;
          status?: string;
          storage_path?: string | null;
          title?: string;
          updated_at?: string;
          vendor_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "project_documents_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_documents_location_fkey";
            columns: ["location_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "project_locations";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "project_documents_person_fkey";
            columns: ["person_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_documents_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_documents_vendor_fkey";
            columns: ["vendor_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "vendors";
            referencedColumns: ["id", "project_id"];
          },
        ];
      };
      project_events: {
        Row: {
          actor_agent: string | null;
          actor_user: string | null;
          after_hash: string | null;
          at: string;
          before_hash: string | null;
          cols: string[];
          id: number;
          op: string;
          project_id: string;
          request_id: string | null;
          row_id: string;
          sandbox_id: string | null;
          source: string;
          surface: string | null;
          table_name: string;
          txid: unknown;
        };
        ComputedFields: never;
        Insert: {
          actor_agent?: string | null;
          actor_user?: string | null;
          after_hash?: string | null;
          at?: string;
          before_hash?: string | null;
          cols?: string[];
          id?: never;
          op: string;
          project_id: string;
          request_id?: string | null;
          row_id: string;
          sandbox_id?: string | null;
          source?: string;
          surface?: string | null;
          table_name: string;
          txid?: unknown;
        };
        Update: {
          actor_agent?: string | null;
          actor_user?: string | null;
          after_hash?: string | null;
          at?: string;
          before_hash?: string | null;
          cols?: string[];
          id?: never;
          op?: string;
          project_id?: string;
          request_id?: string | null;
          row_id?: string;
          sandbox_id?: string | null;
          source?: string;
          surface?: string | null;
          table_name?: string;
          txid?: unknown;
        };
        Relationships: [
          {
            foreignKeyName: "project_events_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      project_formats: {
        Row: {
          approval_gates: string[];
          blurb: string;
          created_at: string;
          icon: string;
          kinds: NonNullable<Json>;
          layers: string[];
          name: string;
          phase_labels: NonNullable<Json>;
          phased: boolean;
          position: number;
          required_roles: string[];
          script_format: string;
          skip_milestones: string[];
          skip_phases: string[];
          stages: NonNullable<Json>;
          tools: string[];
          words: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          approval_gates?: string[];
          blurb?: string;
          created_at?: string;
          icon?: string;
          kinds?: NonNullable<Json>;
          layers?: string[];
          name: string;
          phase_labels?: NonNullable<Json>;
          phased?: boolean;
          position?: number;
          required_roles?: string[];
          script_format?: string;
          skip_milestones?: string[];
          skip_phases?: string[];
          stages?: NonNullable<Json>;
          tools?: string[];
          words?: NonNullable<Json>;
        };
        Update: {
          approval_gates?: string[];
          blurb?: string;
          created_at?: string;
          icon?: string;
          kinds?: NonNullable<Json>;
          layers?: string[];
          name?: string;
          phase_labels?: NonNullable<Json>;
          phased?: boolean;
          position?: number;
          required_roles?: string[];
          script_format?: string;
          skip_milestones?: string[];
          skip_phases?: string[];
          stages?: NonNullable<Json>;
          tools?: string[];
          words?: NonNullable<Json>;
        };
        Relationships: [];
      };
      project_guide_ticks: {
        Row: {
          project_id: string;
          step_key: string;
          ticked_at: string;
          ticked_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          project_id: string;
          step_key: string;
          ticked_at?: string;
          ticked_by?: string | null;
        };
        Update: {
          project_id?: string;
          step_key?: string;
          ticked_at?: string;
          ticked_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "project_guide_ticks_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_guide_ticks_ticked_by_fkey";
            columns: ["ticked_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      project_items: {
        Row: {
          created_at: string;
          created_by: string | null;
          fields: NonNullable<Json>;
          id: string;
          kind: string;
          label: string;
          project_id: string;
          sort_order: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          fields?: NonNullable<Json>;
          id?: string;
          kind: string;
          label: string;
          project_id: string;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          fields?: NonNullable<Json>;
          id?: string;
          kind?: string;
          label?: string;
          project_id?: string;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "project_items_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      project_locations: {
        Row: {
          address: string | null;
          contact: string | null;
          cost: number | null;
          created_at: string;
          created_by: string | null;
          id: string;
          latitude: number | null;
          longitude: number | null;
          name: string;
          notes: string | null;
          permit: string;
          project_id: string;
          status: string;
          timezone: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          contact?: string | null;
          cost?: number | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          latitude?: number | null;
          longitude?: number | null;
          name: string;
          notes?: string | null;
          permit?: string;
          project_id: string;
          status?: string;
          timezone?: string | null;
          updated_at?: string;
        };
        Update: {
          address?: string | null;
          contact?: string | null;
          cost?: number | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          latitude?: number | null;
          longitude?: number | null;
          name?: string;
          notes?: string | null;
          permit?: string;
          project_id?: string;
          status?: string;
          timezone?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "project_locations_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_locations_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      project_tasks: {
        Row: {
          assigned_to: string | null;
          completed: boolean | null;
          created_at: string | null;
          due_date: string | null;
          id: string;
          project_id: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          assigned_to?: string | null;
          completed?: boolean | null;
          created_at?: string | null;
          due_date?: string | null;
          id?: string;
          project_id: string;
          title: string;
        };
        Update: {
          assigned_to?: string | null;
          completed?: boolean | null;
          created_at?: string | null;
          due_date?: string | null;
          id?: string;
          project_id?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "project_tasks_assigned_to_fkey";
            columns: ["assigned_to"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_tasks_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      projects: {
        Row: {
          accent_color: string | null;
          archived_at: string | null;
          budget: number | null;
          budget_approved_at: string | null;
          budget_approved_by: string | null;
          budget_approved_lines: number | null;
          budget_approved_total: number | null;
          case_study_ok: boolean;
          created_at: string | null;
          creator_id: string;
          currency: string;
          description: string | null;
          end_date: string | null;
          festival_submissions: Json | null;
          id: string;
          is_sample: boolean;
          logo_url: string | null;
          project_type: string;
          settings: Json | null;
          share_token: string;
          start_date: string | null;
          status: string | null;
          title: string;
          updated_at: string | null;
          visibility: string;
        };
        ComputedFields: never;
        Insert: {
          accent_color?: string | null;
          archived_at?: string | null;
          budget?: number | null;
          budget_approved_at?: string | null;
          budget_approved_by?: string | null;
          budget_approved_lines?: number | null;
          budget_approved_total?: number | null;
          case_study_ok?: boolean;
          created_at?: string | null;
          creator_id: string;
          currency?: string;
          description?: string | null;
          end_date?: string | null;
          festival_submissions?: Json | null;
          id?: string;
          is_sample?: boolean;
          logo_url?: string | null;
          project_type?: string;
          settings?: Json | null;
          share_token?: string;
          start_date?: string | null;
          status?: string | null;
          title: string;
          updated_at?: string | null;
          visibility?: string;
        };
        Update: {
          accent_color?: string | null;
          archived_at?: string | null;
          budget?: number | null;
          budget_approved_at?: string | null;
          budget_approved_by?: string | null;
          budget_approved_lines?: number | null;
          budget_approved_total?: number | null;
          case_study_ok?: boolean;
          created_at?: string | null;
          creator_id?: string;
          currency?: string;
          description?: string | null;
          end_date?: string | null;
          festival_submissions?: Json | null;
          id?: string;
          is_sample?: boolean;
          logo_url?: string | null;
          project_type?: string;
          settings?: Json | null;
          share_token?: string;
          start_date?: string | null;
          status?: string | null;
          title?: string;
          updated_at?: string | null;
          visibility?: string;
        };
        Relationships: [
          {
            foreignKeyName: "projects_budget_approved_by_fkey";
            columns: ["budget_approved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "projects_creator_id_fkey";
            columns: ["creator_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "projects_project_type_fkey";
            columns: ["project_type"];
            isOneToOne: false;
            referencedRelation: "project_formats";
            referencedColumns: ["name"];
          },
        ];
      };
      push_subscriptions: {
        Row: {
          auth: string;
          created_at: string;
          endpoint: string;
          id: string;
          last_used_at: string | null;
          p256dh: string;
          user_agent: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          auth: string;
          created_at?: string;
          endpoint: string;
          id?: string;
          last_used_at?: string | null;
          p256dh: string;
          user_agent?: string | null;
          user_id: string;
        };
        Update: {
          auth?: string;
          created_at?: string;
          endpoint?: string;
          id?: string;
          last_used_at?: string | null;
          p256dh?: string;
          user_agent?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      reading_corrections: {
        Row: {
          created_at: string;
          created_by: string | null;
          id: string;
          kind: string;
          name: string;
          project_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind: string;
          name: string;
          project_id: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind?: string;
          name?: string;
          project_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reading_corrections_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      reading_line_overrides: {
        Row: {
          created_at: string;
          forced_by: string | null;
          forced_type: string;
          id: string;
          line_index: number;
          line_text: string | null;
          project_id: string;
          script_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          forced_by?: string | null;
          forced_type: string;
          id?: string;
          line_index: number;
          line_text?: string | null;
          project_id: string;
          script_id: string;
        };
        Update: {
          created_at?: string;
          forced_by?: string | null;
          forced_type?: string;
          id?: string;
          line_index?: number;
          line_text?: string | null;
          project_id?: string;
          script_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reading_line_overrides_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reading_line_overrides_script_id_fkey";
            columns: ["script_id"];
            isOneToOne: false;
            referencedRelation: "scripts";
            referencedColumns: ["id"];
          },
        ];
      };
      reading_memory: {
        Row: {
          count: number;
          created_at: string;
          id: string;
          kind: string;
          metadata: NonNullable<Json>;
          name: string;
          script_format: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          count?: number;
          created_at?: string;
          id?: string;
          kind: string;
          metadata?: NonNullable<Json>;
          name: string;
          script_format?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          count?: number;
          created_at?: string;
          id?: string;
          kind?: string;
          metadata?: NonNullable<Json>;
          name?: string;
          script_format?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      reports: {
        Row: {
          created_at: string;
          id: string;
          kind: string;
          outcome: string | null;
          reason: string;
          reporter_id: string;
          resolved_at: string | null;
          resolved_by: string | null;
          status: string;
          target_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          kind: string;
          outcome?: string | null;
          reason: string;
          reporter_id?: string;
          resolved_at?: string | null;
          resolved_by?: string | null;
          status?: string;
          target_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          kind?: string;
          outcome?: string | null;
          reason?: string;
          reporter_id?: string;
          resolved_at?: string | null;
          resolved_by?: string | null;
          status?: string;
          target_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reports_reporter_id_fkey";
            columns: ["reporter_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_resolved_by_fkey";
            columns: ["resolved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      review_comments: {
        Row: {
          author_id: string | null;
          body: string;
          created_at: string;
          guest_name: string | null;
          id: string;
          link_id: string | null;
          version_id: string;
        };
        ComputedFields: never;
        Insert: {
          author_id?: string | null;
          body: string;
          created_at?: string;
          guest_name?: string | null;
          id?: string;
          link_id?: string | null;
          version_id: string;
        };
        Update: {
          author_id?: string | null;
          body?: string;
          created_at?: string;
          guest_name?: string | null;
          id?: string;
          link_id?: string | null;
          version_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "review_comments_link_id_fkey";
            columns: ["link_id"];
            isOneToOne: false;
            referencedRelation: "review_links";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "review_comments_version_id_fkey";
            columns: ["version_id"];
            isOneToOne: false;
            referencedRelation: "item_versions";
            referencedColumns: ["id"];
          },
        ];
      };
      review_links: {
        Row: {
          created_at: string;
          created_by: string | null;
          expires_at: string | null;
          id: string;
          label: string;
          layer: string;
          project_id: string;
          revoked_at: string | null;
          token: string;
          version_ids: string[];
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          expires_at?: string | null;
          id?: string;
          label?: string;
          layer?: string;
          project_id: string;
          revoked_at?: string | null;
          token?: string;
          version_ids: string[];
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          expires_at?: string | null;
          id?: string;
          label?: string;
          layer?: string;
          project_id?: string;
          revoked_at?: string | null;
          token?: string;
          version_ids?: string[];
        };
        Relationships: [
          {
            foreignKeyName: "review_links_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      sandbox_changes: {
        Row: {
          base: Json | null;
          base_event: number | null;
          conflict: Json | null;
          created_at: string;
          id: number;
          op: string;
          patch: NonNullable<Json>;
          row_id: string;
          sandbox_id: string;
          status: string;
          table_name: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          base?: Json | null;
          base_event?: number | null;
          conflict?: Json | null;
          created_at?: string;
          id?: never;
          op: string;
          patch?: NonNullable<Json>;
          row_id: string;
          sandbox_id: string;
          status?: string;
          table_name: string;
          updated_at?: string;
        };
        Update: {
          base?: Json | null;
          base_event?: number | null;
          conflict?: Json | null;
          created_at?: string;
          id?: never;
          op?: string;
          patch?: NonNullable<Json>;
          row_id?: string;
          sandbox_id?: string;
          status?: string;
          table_name?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sandbox_changes_sandbox_id_fkey";
            columns: ["sandbox_id"];
            isOneToOne: false;
            referencedRelation: "sandboxes";
            referencedColumns: ["id"];
          },
        ];
      };
      sandboxes: {
        Row: {
          agent_id: string | null;
          base_event: number;
          created_at: string;
          decided_at: string | null;
          decided_by: string | null;
          decision_note: string | null;
          expires_at: string;
          id: string;
          name: string;
          owner_id: string;
          project_id: string;
          shared: boolean;
          state: string;
          submitted_at: string | null;
          tools: string[];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          agent_id?: string | null;
          base_event?: number;
          created_at?: string;
          decided_at?: string | null;
          decided_by?: string | null;
          decision_note?: string | null;
          expires_at?: string;
          id?: string;
          name: string;
          owner_id?: string;
          project_id: string;
          shared?: boolean;
          state?: string;
          submitted_at?: string | null;
          tools: string[];
          updated_at?: string;
        };
        Update: {
          agent_id?: string | null;
          base_event?: number;
          created_at?: string;
          decided_at?: string | null;
          decided_by?: string | null;
          decision_note?: string | null;
          expires_at?: string;
          id?: string;
          name?: string;
          owner_id?: string;
          project_id?: string;
          shared?: boolean;
          state?: string;
          submitted_at?: string | null;
          tools?: string[];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sandboxes_agent_id_fkey";
            columns: ["agent_id"];
            isOneToOne: false;
            referencedRelation: "agents";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sandboxes_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      scene_characters: {
        Row: {
          character_id: string;
          created_at: string;
          project_id: string;
          scene_id: string;
        };
        ComputedFields: never;
        Insert: {
          character_id: string;
          created_at?: string;
          project_id: string;
          scene_id: string;
        };
        Update: {
          character_id?: string;
          created_at?: string;
          project_id?: string;
          scene_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "scene_characters_character_fkey";
            columns: ["character_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "characters";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "scene_characters_scene_fkey";
            columns: ["scene_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "scenes";
            referencedColumns: ["id", "project_id"];
          },
        ];
      };
      scene_elements: {
        Row: {
          created_at: string;
          created_by: string | null;
          element_id: string;
          project_id: string;
          scene_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          element_id: string;
          project_id: string;
          scene_id: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          element_id?: string;
          project_id?: string;
          scene_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "scene_elements_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "scene_elements_element_fkey";
            columns: ["element_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "breakdown_elements";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "scene_elements_scene_fkey";
            columns: ["scene_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "scenes";
            referencedColumns: ["id", "project_id"];
          },
        ];
      };
      scene_media: {
        Row: {
          created_at: string;
          created_by: string | null;
          media_id: string;
          note: string | null;
          position: number;
          project_id: string;
          scene_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          media_id: string;
          note?: string | null;
          position?: number;
          project_id: string;
          scene_id: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          media_id?: string;
          note?: string | null;
          position?: number;
          project_id?: string;
          scene_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "scene_media_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "scene_media_media_fkey";
            columns: ["media_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "media";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "scene_media_scene_fkey";
            columns: ["scene_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "scenes";
            referencedColumns: ["id", "project_id"];
          },
        ];
      };
      scene_state_elements: {
        Row: {
          created_at: string;
          created_by: string | null;
          element_id: string;
          project_id: string;
          state_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          element_id: string;
          project_id: string;
          state_id: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          element_id?: string;
          project_id?: string;
          state_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "scene_state_elements_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "scene_state_elements_element_fkey";
            columns: ["element_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "breakdown_elements";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "scene_state_elements_state_fkey";
            columns: ["state_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "scene_states";
            referencedColumns: ["id", "project_id"];
          },
        ];
      };
      scene_states: {
        Row: {
          character_id: string;
          created_at: string;
          id: string;
          look: string;
          media_id: string | null;
          notes: string;
          project_id: string;
          scene_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          character_id: string;
          created_at?: string;
          id?: string;
          look?: string;
          media_id?: string | null;
          notes?: string;
          project_id: string;
          scene_id: string;
          updated_at?: string;
        };
        Update: {
          character_id?: string;
          created_at?: string;
          id?: string;
          look?: string;
          media_id?: string | null;
          notes?: string;
          project_id?: string;
          scene_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "scene_states_character_fkey";
            columns: ["character_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "characters";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "scene_states_media_fkey";
            columns: ["media_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "media";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "scene_states_scene_fkey";
            columns: ["scene_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "scenes";
            referencedColumns: ["id", "project_id"];
          },
        ];
      };
      scenes: {
        Row: {
          color: string | null;
          created_at: string | null;
          est_duration: string | null;
          heading: string | null;
          id: string;
          location: string | null;
          location_id: string | null;
          note: string | null;
          omitted: boolean;
          ordinal: number | null;
          project_id: string;
          read_at: string | null;
          read_seconds: number | null;
          removed_at: string | null;
          scene_label: string | null;
          scene_number: number;
          script_id: string | null;
          shoot_day: number | null;
          shoot_day_id: string | null;
          status: string;
          story_confirmed: boolean;
          story_day: number | null;
          story_layer: string | null;
          story_time: string | null;
          time_of_day: string | null;
          title: string;
          updated_at: string;
          years: number[] | null;
        };
        ComputedFields: never;
        Insert: {
          color?: string | null;
          created_at?: string | null;
          est_duration?: string | null;
          heading?: string | null;
          id?: string;
          location?: string | null;
          location_id?: string | null;
          note?: string | null;
          omitted?: boolean;
          ordinal?: number | null;
          project_id: string;
          read_at?: string | null;
          read_seconds?: number | null;
          removed_at?: string | null;
          scene_label?: string | null;
          scene_number: number;
          script_id?: string | null;
          shoot_day?: number | null;
          shoot_day_id?: string | null;
          status?: string;
          story_confirmed?: boolean;
          story_day?: number | null;
          story_layer?: string | null;
          story_time?: string | null;
          time_of_day?: string | null;
          title: string;
          updated_at?: string;
          years?: number[] | null;
        };
        Update: {
          color?: string | null;
          created_at?: string | null;
          est_duration?: string | null;
          heading?: string | null;
          id?: string;
          location?: string | null;
          location_id?: string | null;
          note?: string | null;
          omitted?: boolean;
          ordinal?: number | null;
          project_id?: string;
          read_at?: string | null;
          read_seconds?: number | null;
          removed_at?: string | null;
          scene_label?: string | null;
          scene_number?: number;
          script_id?: string | null;
          shoot_day?: number | null;
          shoot_day_id?: string | null;
          status?: string;
          story_confirmed?: boolean;
          story_day?: number | null;
          story_layer?: string | null;
          story_time?: string | null;
          time_of_day?: string | null;
          title?: string;
          updated_at?: string;
          years?: number[] | null;
        };
        Relationships: [
          {
            foreignKeyName: "scenes_location_fkey";
            columns: ["location_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "project_locations";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "scenes_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "scenes_script_id_fkey";
            columns: ["script_id"];
            isOneToOne: false;
            referencedRelation: "scripts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "scenes_shoot_day_fkey";
            columns: ["shoot_day_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "shoot_days";
            referencedColumns: ["id", "project_id"];
          },
        ];
      };
      schedule_versions: {
        Row: {
          auto: boolean;
          created_at: string;
          created_by: string | null;
          id: string;
          label: string;
          project_id: string;
          snapshot: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          auto?: boolean;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          label: string;
          project_id: string;
          snapshot: NonNullable<Json>;
        };
        Update: {
          auto?: boolean;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          label?: string;
          project_id?: string;
          snapshot?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: "schedule_versions_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "schedule_versions_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      script_annotations: {
        Row: {
          created_at: string | null;
          created_by: string | null;
          id: string;
          line_index: number;
          project_id: string;
          routed_id: string | null;
          routed_table: string | null;
          script_id: string;
          text: string;
          type: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          created_by?: string | null;
          id?: string;
          line_index: number;
          project_id: string;
          routed_id?: string | null;
          routed_table?: string | null;
          script_id: string;
          text: string;
          type: string;
        };
        Update: {
          created_at?: string | null;
          created_by?: string | null;
          id?: string;
          line_index?: number;
          project_id?: string;
          routed_id?: string | null;
          routed_table?: string | null;
          script_id?: string;
          text?: string;
          type?: string;
        };
        Relationships: [
          {
            foreignKeyName: "script_annotations_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "script_annotations_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "script_annotations_script_id_fkey";
            columns: ["script_id"];
            isOneToOne: false;
            referencedRelation: "scripts";
            referencedColumns: ["id"];
          },
        ];
      };
      script_characters: {
        Row: {
          age: string | null;
          arc: string | null;
          backstory: string | null;
          color: string | null;
          created_at: string | null;
          description: string | null;
          full_name: string | null;
          id: string;
          motivation: string | null;
          name: string;
          notes: string | null;
          relationships: string | null;
          script_id: string;
          updated_at: string | null;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          age?: string | null;
          arc?: string | null;
          backstory?: string | null;
          color?: string | null;
          created_at?: string | null;
          description?: string | null;
          full_name?: string | null;
          id?: string;
          motivation?: string | null;
          name: string;
          notes?: string | null;
          relationships?: string | null;
          script_id: string;
          updated_at?: string | null;
          updated_by?: string | null;
        };
        Update: {
          age?: string | null;
          arc?: string | null;
          backstory?: string | null;
          color?: string | null;
          created_at?: string | null;
          description?: string | null;
          full_name?: string | null;
          id?: string;
          motivation?: string | null;
          name?: string;
          notes?: string | null;
          relationships?: string | null;
          script_id?: string;
          updated_at?: string | null;
          updated_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "script_characters_script_id_fkey";
            columns: ["script_id"];
            isOneToOne: false;
            referencedRelation: "scripts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "script_characters_updated_by_fkey";
            columns: ["updated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      script_metadata: {
        Row: {
          character_bible: NonNullable<Json>;
          read_bookmarks: NonNullable<Json>;
          scene_marks: NonNullable<Json>;
          script_id: string;
          title_page: NonNullable<Json>;
          updated_at: string;
          updated_by: string | null;
          warning_dismissals: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          character_bible?: NonNullable<Json>;
          read_bookmarks?: NonNullable<Json>;
          scene_marks?: NonNullable<Json>;
          script_id: string;
          title_page?: NonNullable<Json>;
          updated_at?: string;
          updated_by?: string | null;
          warning_dismissals?: NonNullable<Json>;
        };
        Update: {
          character_bible?: NonNullable<Json>;
          read_bookmarks?: NonNullable<Json>;
          scene_marks?: NonNullable<Json>;
          script_id?: string;
          title_page?: NonNullable<Json>;
          updated_at?: string;
          updated_by?: string | null;
          warning_dismissals?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: "script_metadata_script_id_fkey";
            columns: ["script_id"];
            isOneToOne: true;
            referencedRelation: "scripts";
            referencedColumns: ["id"];
          },
        ];
      };
      script_revisions: {
        Row: {
          color_index: number;
          created_at: string | null;
          created_by: string | null;
          id: string;
          label: string;
          script_id: string;
          snapshot: string;
        };
        ComputedFields: never;
        Insert: {
          color_index?: number;
          created_at?: string | null;
          created_by?: string | null;
          id?: string;
          label: string;
          script_id: string;
          snapshot?: string;
        };
        Update: {
          color_index?: number;
          created_at?: string | null;
          created_by?: string | null;
          id?: string;
          label?: string;
          script_id?: string;
          snapshot?: string;
        };
        Relationships: [
          {
            foreignKeyName: "script_revisions_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "script_revisions_script_id_fkey";
            columns: ["script_id"];
            isOneToOne: false;
            referencedRelation: "scripts";
            referencedColumns: ["id"];
          },
        ];
      };
      script_stash: {
        Row: {
          created_at: string;
          created_by: string | null;
          id: string;
          script_id: string;
          text: string;
          trigger: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          script_id: string;
          text: string;
          trigger?: string | null;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          script_id?: string;
          text?: string;
          trigger?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "script_stash_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "script_stash_script_id_fkey";
            columns: ["script_id"];
            isOneToOne: false;
            referencedRelation: "scripts";
            referencedColumns: ["id"];
          },
        ];
      };
      script_versions: {
        Row: {
          content: string;
          created_at: string;
          created_by: string | null;
          id: string;
          kind: string;
          label: string;
          project_id: string | null;
          script_id: string;
        };
        ComputedFields: never;
        Insert: {
          content: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind: string;
          label?: string;
          project_id?: string | null;
          script_id: string;
        };
        Update: {
          content?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind?: string;
          label?: string;
          project_id?: string | null;
          script_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "script_versions_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "script_versions_script_id_fkey";
            columns: ["script_id"];
            isOneToOne: false;
            referencedRelation: "scripts";
            referencedColumns: ["id"];
          },
        ];
      };
      scripts: {
        Row: {
          branch_base: string | null;
          branch_of: string | null;
          content: string | null;
          created_at: string | null;
          created_by: string | null;
          daily_goal: number | null;
          format: string | null;
          id: string;
          last_edited_by: string | null;
          learned_rules: Json | null;
          project_id: string | null;
          share_token: string | null;
          shared: boolean | null;
          sprint_minutes: number | null;
          status: string | null;
          title: string;
          title_page: Json | null;
          updated_at: string | null;
          version: number | null;
          yjs_state: string | null;
        };
        ComputedFields: never;
        Insert: {
          branch_base?: string | null;
          branch_of?: string | null;
          content?: string | null;
          created_at?: string | null;
          created_by?: string | null;
          daily_goal?: number | null;
          format?: string | null;
          id?: string;
          last_edited_by?: string | null;
          learned_rules?: Json | null;
          project_id?: string | null;
          share_token?: string | null;
          shared?: boolean | null;
          sprint_minutes?: number | null;
          status?: string | null;
          title: string;
          title_page?: Json | null;
          updated_at?: string | null;
          version?: number | null;
          yjs_state?: string | null;
        };
        Update: {
          branch_base?: string | null;
          branch_of?: string | null;
          content?: string | null;
          created_at?: string | null;
          created_by?: string | null;
          daily_goal?: number | null;
          format?: string | null;
          id?: string;
          last_edited_by?: string | null;
          learned_rules?: Json | null;
          project_id?: string | null;
          share_token?: string | null;
          shared?: boolean | null;
          sprint_minutes?: number | null;
          status?: string | null;
          title?: string;
          title_page?: Json | null;
          updated_at?: string | null;
          version?: number | null;
          yjs_state?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "scripts_branch_of_fkey";
            columns: ["branch_of"];
            isOneToOne: false;
            referencedRelation: "scripts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "scripts_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "scripts_last_edited_by_fkey";
            columns: ["last_edited_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "scripts_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      set_log: {
        Row: {
          at: string;
          body: string | null;
          call_sheet_id: string | null;
          created_at: string;
          created_by: string | null;
          id: string;
          kind: string;
          media_id: string | null;
          project_id: string;
          scene_id: string | null;
          shot_id: string | null;
          take: number | null;
        };
        ComputedFields: never;
        Insert: {
          at?: string;
          body?: string | null;
          call_sheet_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind: string;
          media_id?: string | null;
          project_id: string;
          scene_id?: string | null;
          shot_id?: string | null;
          take?: number | null;
        };
        Update: {
          at?: string;
          body?: string | null;
          call_sheet_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind?: string;
          media_id?: string | null;
          project_id?: string;
          scene_id?: string | null;
          shot_id?: string | null;
          take?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "set_log_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "set_log_day_fkey";
            columns: ["call_sheet_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "call_sheets";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "set_log_media_fkey";
            columns: ["media_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "media";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "set_log_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "set_log_scene_fkey";
            columns: ["scene_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "scenes";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "set_log_shot_fkey";
            columns: ["shot_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "shots";
            referencedColumns: ["id", "project_id"];
          },
        ];
      };
      sfx_assets: {
        Row: {
          audio_url: string;
          created_at: string | null;
          duration: number | null;
          id: string;
          project_id: string;
          tags: string[] | null;
          title: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          audio_url: string;
          created_at?: string | null;
          duration?: number | null;
          id?: string;
          project_id: string;
          tags?: string[] | null;
          title: string;
          user_id: string;
        };
        Update: {
          audio_url?: string;
          created_at?: string | null;
          duration?: number | null;
          id?: string;
          project_id?: string;
          tags?: string[] | null;
          title?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sfx_assets_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sfx_assets_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      shoot_days: {
        Row: {
          created_at: string;
          day_number: number;
          id: string;
          project_id: string;
          shoot_date: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          day_number: number;
          id?: string;
          project_id: string;
          shoot_date?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          day_number?: number;
          id?: string;
          project_id?: string;
          shoot_date?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "shoot_days_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      shots: {
        Row: {
          angle: string | null;
          created_at: string | null;
          created_by: string | null;
          description: string | null;
          frame_arrows: NonNullable<Json>;
          frame_media_id: string | null;
          frame_tags: string[];
          id: string;
          lens: string | null;
          movement: string | null;
          order_index: number | null;
          project_id: string;
          scene_id: string;
          shot_number: string;
          shot_size: string | null;
          status: string | null;
        };
        ComputedFields: never;
        Insert: {
          angle?: string | null;
          created_at?: string | null;
          created_by?: string | null;
          description?: string | null;
          frame_arrows?: NonNullable<Json>;
          frame_media_id?: string | null;
          frame_tags?: string[];
          id?: string;
          lens?: string | null;
          movement?: string | null;
          order_index?: number | null;
          project_id: string;
          scene_id: string;
          shot_number: string;
          shot_size?: string | null;
          status?: string | null;
        };
        Update: {
          angle?: string | null;
          created_at?: string | null;
          created_by?: string | null;
          description?: string | null;
          frame_arrows?: NonNullable<Json>;
          frame_media_id?: string | null;
          frame_tags?: string[];
          id?: string;
          lens?: string | null;
          movement?: string | null;
          order_index?: number | null;
          project_id?: string;
          scene_id?: string;
          shot_number?: string;
          shot_size?: string | null;
          status?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "shots_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "shots_frame_fkey";
            columns: ["frame_media_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "media";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "shots_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "shots_scene_fkey";
            columns: ["scene_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "scenes";
            referencedColumns: ["id", "project_id"];
          },
        ];
      };
      signing_requests: {
        Row: {
          body: string;
          body_hash: string | null;
          created_at: string;
          created_by: string | null;
          decline_reason: string | null;
          document_id: string | null;
          expires_at: string;
          id: string;
          project_id: string;
          signed_at: string | null;
          signed_name: string | null;
          signer_label: string | null;
          status: string;
          title: string;
          token: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          body_hash?: string | null;
          created_at?: string;
          created_by?: string | null;
          decline_reason?: string | null;
          document_id?: string | null;
          expires_at?: string;
          id?: string;
          project_id: string;
          signed_at?: string | null;
          signed_name?: string | null;
          signer_label?: string | null;
          status?: string;
          title: string;
          token?: string;
        };
        Update: {
          body?: string;
          body_hash?: string | null;
          created_at?: string;
          created_by?: string | null;
          decline_reason?: string | null;
          document_id?: string | null;
          expires_at?: string;
          id?: string;
          project_id?: string;
          signed_at?: string | null;
          signed_name?: string | null;
          signer_label?: string | null;
          status?: string;
          title?: string;
          token?: string;
        };
        Relationships: [
          {
            foreignKeyName: "signing_requests_document_id_fkey";
            columns: ["document_id"];
            isOneToOne: false;
            referencedRelation: "project_documents";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "signing_requests_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      spotify_connections: {
        Row: {
          access_token: string;
          expires_at: number;
          refresh_token: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          access_token: string;
          expires_at: number;
          refresh_token: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          access_token?: string;
          expires_at?: number;
          refresh_token?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      story_interviews: {
        Row: {
          answers: NonNullable<Json>;
          project_id: string;
          structure_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          answers?: NonNullable<Json>;
          project_id: string;
          structure_id?: string;
          updated_at?: string;
        };
        Update: {
          answers?: NonNullable<Json>;
          project_id?: string;
          structure_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "story_interviews_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: true;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      support_case_messages: {
        Row: {
          attachment_path: string | null;
          author_id: string | null;
          body: string;
          case_id: string;
          created_at: string;
          from_admin: boolean;
          id: string;
        };
        ComputedFields: never;
        Insert: {
          attachment_path?: string | null;
          author_id?: string | null;
          body: string;
          case_id: string;
          created_at?: string;
          from_admin?: boolean;
          id?: string;
        };
        Update: {
          attachment_path?: string | null;
          author_id?: string | null;
          body?: string;
          case_id?: string;
          created_at?: string;
          from_admin?: boolean;
          id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "support_case_messages_case_id_fkey";
            columns: ["case_id"];
            isOneToOne: false;
            referencedRelation: "support_cases";
            referencedColumns: ["id"];
          },
        ];
      };
      support_cases: {
        Row: {
          created_at: string;
          id: string;
          opened_by: string;
          page: string | null;
          status: string;
          subject: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          opened_by?: string;
          page?: string | null;
          status?: string;
          subject: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          opened_by?: string;
          page?: string | null;
          status?: string;
          subject?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      tax_profiles: {
        Row: {
          basis: string;
          created_at: string;
          id: string;
          jurisdiction: string;
          kind: string;
          name: string;
          percent: number;
        };
        ComputedFields: never;
        Insert: {
          basis: string;
          created_at?: string;
          id?: string;
          jurisdiction: string;
          kind: string;
          name: string;
          percent: number;
        };
        Update: {
          basis?: string;
          created_at?: string;
          id?: string;
          jurisdiction?: string;
          kind?: string;
          name?: string;
          percent?: number;
        };
        Relationships: [];
      };
      tier_capabilities: {
        Row: {
          capability: string;
          tier: string;
        };
        ComputedFields: never;
        Insert: {
          capability: string;
          tier: string;
        };
        Update: {
          capability?: string;
          tier?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tier_capabilities_capability_fkey";
            columns: ["capability"];
            isOneToOne: false;
            referencedRelation: "capabilities";
            referencedColumns: ["key"];
          },
        ];
      };
      timeline_items: {
        Row: {
          assigned_to: string | null;
          created_at: string | null;
          created_by: string | null;
          description: string | null;
          end_date: string | null;
          id: string;
          project_id: string;
          start_date: string | null;
          status: string | null;
          title: string;
          type: string | null;
          updated_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          assigned_to?: string | null;
          created_at?: string | null;
          created_by?: string | null;
          description?: string | null;
          end_date?: string | null;
          id?: string;
          project_id: string;
          start_date?: string | null;
          status?: string | null;
          title?: string;
          type?: string | null;
          updated_at?: string | null;
        };
        Update: {
          assigned_to?: string | null;
          created_at?: string | null;
          created_by?: string | null;
          description?: string | null;
          end_date?: string | null;
          id?: string;
          project_id?: string;
          start_date?: string | null;
          status?: string | null;
          title?: string;
          type?: string | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "timeline_items_assigned_to_fkey";
            columns: ["assigned_to"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "timeline_items_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "timeline_items_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      timesheets: {
        Row: {
          created_at: string;
          decided_at: string | null;
          decided_by: string | null;
          hours: number;
          id: string;
          note: string | null;
          project_id: string;
          rate: number | null;
          status: string;
          user_id: string | null;
          work_date: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          decided_at?: string | null;
          decided_by?: string | null;
          hours: number;
          id?: string;
          note?: string | null;
          project_id: string;
          rate?: number | null;
          status?: string;
          user_id?: string | null;
          work_date: string;
        };
        Update: {
          created_at?: string;
          decided_at?: string | null;
          decided_by?: string | null;
          hours?: number;
          id?: string;
          note?: string | null;
          project_id?: string;
          rate?: number | null;
          status?: string;
          user_id?: string | null;
          work_date?: string;
        };
        Relationships: [
          {
            foreignKeyName: "timesheets_decided_by_fkey";
            columns: ["decided_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "timesheets_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "timesheets_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      transcript_lines: {
        Row: {
          created_at: string;
          created_by: string | null;
          end_ms: number | null;
          id: string;
          media_id: string;
          paper_order: number | null;
          position: number;
          project_id: string;
          speaker: string | null;
          start_ms: number | null;
          text: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          end_ms?: number | null;
          id?: string;
          media_id: string;
          paper_order?: number | null;
          position: number;
          project_id: string;
          speaker?: string | null;
          start_ms?: number | null;
          text: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          end_ms?: number | null;
          id?: string;
          media_id?: string;
          paper_order?: number | null;
          position?: number;
          project_id?: string;
          speaker?: string | null;
          start_ms?: number | null;
          text?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "transcript_lines_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "transcript_lines_media_fkey";
            columns: ["media_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "media";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "transcript_lines_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      unavailability: {
        Row: {
          created_at: string;
          ends_on: string;
          id: string;
          note: string | null;
          starts_on: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          ends_on: string;
          id?: string;
          note?: string | null;
          starts_on: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          ends_on?: string;
          id?: string;
          note?: string | null;
          starts_on?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "unavailability_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      vendors: {
        Row: {
          category: string | null;
          contact: string | null;
          created_at: string;
          created_by: string | null;
          id: string;
          name: string;
          notes: string | null;
          project_id: string;
        };
        ComputedFields: never;
        Insert: {
          category?: string | null;
          contact?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          name: string;
          notes?: string | null;
          project_id: string;
        };
        Update: {
          category?: string | null;
          contact?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          name?: string;
          notes?: string | null;
          project_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "vendors_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "vendors_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      worlds: {
        Row: {
          locations: NonNullable<Json>;
          lore: NonNullable<Json>;
          project_id: string;
          rules: NonNullable<Json>;
          timeline: NonNullable<Json>;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          locations?: NonNullable<Json>;
          lore?: NonNullable<Json>;
          project_id: string;
          rules?: NonNullable<Json>;
          timeline?: NonNullable<Json>;
          updated_at?: string;
        };
        Update: {
          locations?: NonNullable<Json>;
          lore?: NonNullable<Json>;
          project_id?: string;
          rules?: NonNullable<Json>;
          timeline?: NonNullable<Json>;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "worlds_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: true;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      writing_days: {
        Row: {
          day: string;
          goal: number;
          sprints: number;
          updated_at: string;
          user_id: string;
          words: number;
        };
        ComputedFields: never;
        Insert: {
          day: string;
          goal: number;
          sprints?: number;
          updated_at?: string;
          user_id: string;
          words?: number;
        };
        Update: {
          day?: string;
          goal?: number;
          sprints?: number;
          updated_at?: string;
          user_id?: string;
          words?: number;
        };
        Relationships: [
          {
            foreignKeyName: "writing_days_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      film_graph_ambiguous_names: {
        Row: {
          entity_id_a: string | null;
          entity_id_b: string | null;
          entity_type: string | null;
          name_a: string | null;
          name_b: string | null;
          project_id: string | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
    };
    Functions: {
      accept_casting_tape: { Args: { p_submission: string }; Returns: string };
      account_deletion_plan: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      ack_call_sheet: { Args: { p_sheet: string }; Returns: number };
      add_review_comment: {
        Args: {
          p_body: string;
          p_name: string;
          p_token: string;
          p_version: string;
        };
        Returns: boolean;
      };
      add_script_annotation: {
        Args: {
          p_line: number;
          p_scene_heading?: string;
          p_scene_ordinal?: number;
          p_script: string;
          p_text: string;
          p_type: string;
        };
        Returns: {
          created_at: string | null;
          created_by: string | null;
          id: string;
          line_index: number;
          project_id: string;
          routed_id: string | null;
          routed_table: string | null;
          script_id: string;
          text: string;
          type: string;
        };
        SetofOptions: {
          from: "*";
          to: "script_annotations";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      admin_case_study_projects: {
        Args: Record<PropertyKey, never>;
        Returns: {
          id: string;
          title: string;
        }[];
      };
      admin_close_job: { Args: { p_job: string }; Returns: undefined };
      admin_count_brief_answers: {
        Args: { p_key: string; p_option: string };
        Returns: number;
      };
      admin_hide_content: {
        Args: {
          p_hidden: boolean;
          p_kind: string;
          p_reason?: string;
          p_target: string;
        };
        Returns: undefined;
      };
      admin_hide_message: {
        Args: { p_hidden: boolean; p_message: string };
        Returns: undefined;
      };
      admin_list_users: {
        Args: Record<PropertyKey, never>;
        Returns: {
          avatar_url: string;
          created_at: string;
          id: string;
          is_admin: boolean;
          is_sample: boolean;
          role: string;
          status: string;
          suspended: boolean;
          username: string;
        }[];
      };
      admin_member_overview: { Args: { p_user: string }; Returns: Json };
      admin_moderate_report: {
        Args: { p_action: string; p_reason?: string; p_report: string };
        Returns: undefined;
      };
      admin_move_brief_question: {
        Args: { p_direction: number; p_key: string };
        Returns: undefined;
      };
      admin_platform_analytics: {
        Args: { p_since: string };
        Returns: {
          active_users: number;
          avg_project_days: number;
          completed_projects: number;
        }[];
      };
      admin_platform_usage: { Args: Record<PropertyKey, never>; Returns: Json };
      admin_remove_brief_option: {
        Args: { p_key: string; p_option: string };
        Returns: number;
      };
      admin_remove_brief_question: {
        Args: { p_key: string };
        Returns: undefined;
      };
      admin_report_target: {
        Args: { p_report: string };
        Returns: {
          author_id: string;
          author_name: string;
          hidden: boolean;
          suspended: boolean;
          suspended_reason: string;
        }[];
      };
      admin_reported_item: {
        Args: { p_report: string };
        Returns: {
          detail: string;
          external_url: string;
          share_token: string;
          title: string;
        }[];
      };
      admin_reported_message: {
        Args: { p_report: string };
        Returns: {
          channel_uuid: string;
          content: string;
          created_at: string;
          hidden: boolean;
          sender_id: string;
        }[];
      };
      admin_set_suspended: {
        Args: { p_suspended: boolean; p_user: string };
        Returns: undefined;
      };
      advance_phase: {
        Args: {
          p_default?: string;
          p_exceptions?: Json;
          p_project: string;
          p_to: string;
        };
        Returns: Json;
      };
      agent_can: {
        Args: { p_project: string; p_scope: string };
        Returns: boolean;
      };
      agent_grant: {
        Args: {
          p_agent: string;
          p_apply_mode?: string;
          p_project: string;
          p_scope: string;
        };
        Returns: undefined;
      };
      agent_register: {
        Args: {
          p_days: number;
          p_hash: string;
          p_kind: string;
          p_name: string;
          p_prefix: string;
        };
        Returns: string;
      };
      agent_revoke: { Args: { p_agent: string }; Returns: undefined };
      agent_session: {
        Args: { p_hash: string };
        Returns: {
          agent_id: string;
          owner_id: string;
        }[];
      };
      agent_ungrant: {
        Args: { p_agent: string; p_project: string; p_scope: string };
        Returns: undefined;
      };
      agent_whoami: { Args: Record<PropertyKey, never>; Returns: Json };
      api_registry: { Args: Record<PropertyKey, never>; Returns: Json };
      api_take: {
        Args: {
          p_bytes: number;
          p_calls: number;
          p_project: string;
          p_writes: number;
        };
        Returns: Json;
      };
      append_to_script: {
        Args: { p_script: string; p_text: string };
        Returns: number;
      };
      breakdown_memory: {
        Args: { p_exclude?: string };
        Returns: {
          category_key: string;
          name: string;
          projects: number;
        }[];
      };
      calendar_feed: {
        Args: { p_token: string };
        Returns: {
          day: string;
          end_time: string;
          kind: string;
          location: string;
          notes: string;
          project_title: string;
          start_time: string;
          summary: string;
          uid: string;
        }[];
      };
      can_manage_channel: { Args: { cid: string }; Returns: boolean };
      can_post_channel: { Args: { cid: string }; Returns: boolean };
      decide_review: {
        Args: {
          p_decision: string;
          p_name: string;
          p_note?: string;
          p_token: string;
          p_version: string;
        };
        Returns: boolean;
      };
      decline_signing: {
        Args: { p_reason?: string; p_token: string };
        Returns: boolean;
      };
      delete_my_account: { Args: { p_confirm: string }; Returns: undefined };
      discord_link_account: {
        Args: { p_discord_user: string; p_user: string };
        Returns: undefined;
      };
      discord_link_account_once: {
        Args: { p_code_id: string; p_discord_user: string; p_user: string };
        Returns: undefined;
      };
      discord_post: {
        Args: {
          p_content: string;
          p_discord_channel: string;
          p_discord_user: string;
        };
        Returns: Json;
      };
      discord_resolve: {
        Args: { p_discord_channel: string; p_discord_user: string };
        Returns: Json;
      };
      edit_message: {
        Args: { p_content: string; p_message: string };
        Returns: {
          channel_id: string | null;
          channel_uuid: string | null;
          content: string;
          created_at: string | null;
          edited_at: string | null;
          hidden_at: string | null;
          id: string;
          parent_message_id: string | null;
          pinned: boolean | null;
          pinned_at: string | null;
          pinned_by: string | null;
          reactions: Json | null;
          receiver_id: string | null;
          sender_id: string | null;
        };
        SetofOptions: {
          from: "*";
          to: "messages";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      get_casting_tape_request: { Args: { p_token: string }; Returns: Json };
      get_my_account: {
        Args: Record<PropertyKey, never>;
        Returns: {
          discord_id: string;
          is_admin: boolean;
          notification_prefs: Json;
        }[];
      };
      get_my_portfolio_page: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      get_my_ui_prefs: { Args: Record<PropertyKey, never>; Returns: Json };
      get_my_writing_prefs: {
        Args: Record<PropertyKey, never>;
        Returns: {
          daily_word_goal: number;
          sprint_minutes: number;
        }[];
      };
      get_person_credits: {
        Args: { p_user: string };
        Returns: {
          accent_color: string;
          character_name: string;
          credit: string;
          department: string;
          kind: string;
          portfolio_project_id: string;
          project_id: string;
          project_type: string;
          title: string;
          year: number;
        }[];
      };
      get_platform_stats: {
        Args: Record<PropertyKey, never>;
        Returns: {
          creators: number;
          jobs: number;
          media: number;
          projects: number;
          scripts: number;
        }[];
      };
      get_portfolio_page: { Args: { p_handle: string }; Returns: Json };
      get_press_kit: { Args: { p_token: string }; Returns: Json };
      get_public_showcase: {
        Args: { p_limit?: number };
        Returns: {
          external_url: string;
          kind: string;
          media_id: string;
          project_title: string;
          share_token: string;
          storage_path: string;
          title: string;
        }[];
      };
      get_published_media: {
        Args: { p_media_id: string };
        Returns: {
          kind: string;
          mime_type: string;
          storage_path: string;
        }[];
      };
      get_recent_work: {
        Args: { p_limit?: number };
        Returns: {
          accent_color: string;
          category: string;
          role: string;
          title: string;
          year: number;
        }[];
      };
      get_review: { Args: { p_token: string }; Returns: Json };
      get_review_link_id: { Args: { p_token: string }; Returns: string };
      get_shared_board: { Args: { p_token: string }; Returns: Json };
      get_shared_board_id: { Args: { p_token: string }; Returns: string };
      get_shared_lookbook: { Args: { p_token: string }; Returns: Json };
      get_shared_portfolio: { Args: { p_token: string }; Returns: Json };
      get_shared_project: {
        Args: { p_token: string };
        Returns: {
          accent_color: string;
          creator_username: string;
          description: string;
          status: string;
          title: string;
          visibility: string;
        }[];
      };
      get_shared_project_id: { Args: { p_token: string }; Returns: string };
      get_shared_script: {
        Args: { p_token: string };
        Returns: {
          author_avatar_url: string;
          author_role: string;
          author_username: string;
          content: string;
          format: string;
          title: string;
        }[];
      };
      get_shared_script_id: { Args: { p_token: string }; Returns: string };
      get_signing: {
        Args: { p_token: string };
        Returns: {
          body: string;
          expires_at: string;
          project_title: string;
          signed_at: string;
          signed_name: string;
          signer_label: string;
          status: string;
          title: string;
        }[];
      };
      has_discord_webhook: { Args: { cid: string }; Returns: boolean };
      hub_case_study_project: {
        Args: { p_post: string };
        Returns: {
          description: string;
          title: string;
        }[];
      };
      issue_call_sheet: {
        Args: { p_note?: string; p_sheet: string };
        Returns: {
          created_at: string | null;
          estimated_wrap: string | null;
          general_call: string | null;
          hospital_address: string | null;
          hospital_name: string | null;
          hospital_phone: string | null;
          id: string;
          issued: Json | null;
          issued_at: string | null;
          issued_by: string | null;
          location_address: string | null;
          medic: string | null;
          notes: string | null;
          pickup: boolean;
          police_phone: string | null;
          project_id: string;
          reminded_at: string | null;
          shoot_date: string | null;
          shoot_day: number;
          shoot_day_id: string | null;
          shooting_call: string | null;
          updated_at: string | null;
          updated_by: string | null;
          version: number;
          weather: string | null;
        };
        SetofOptions: {
          from: "*";
          to: "call_sheets";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      list_public_portfolios: {
        Args: { p_limit?: number; p_offset?: number; p_query?: string };
        Returns: {
          avatar_url: string;
          bio: string;
          cover_url: string;
          location: string;
          pieces: number;
          role: string;
          status: string;
          username: string;
        }[];
      };
      log_password_breach: {
        Args: { p_breach_count: number; p_context: string; p_email: string };
        Returns: undefined;
      };
      log_writing: {
        Args: { p_day: string; p_sprint?: boolean; p_words: number };
        Returns: {
          day: string;
          goal: number;
          sprints: number;
          updated_at: string;
          user_id: string;
          words: number;
        };
        SetofOptions: {
          from: "*";
          to: "writing_days";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      lounge_unread: {
        Args: Record<PropertyKey, never>;
        Returns: {
          channel_id: string;
          last_at: string;
          partner_id: string;
          unread: number;
        }[];
      };
      mark_lounge_read: {
        Args: { p_channel?: string; p_partner?: string };
        Returns: undefined;
      };
      move_shoot_day: {
        Args: { p_from: number; p_project: string; p_to: number };
        Returns: undefined;
      };
      my_capabilities: { Args: { pid: string }; Returns: string[] };
      my_casting_tapes: { Args: Record<PropertyKey, never>; Returns: Json };
      my_crew_invitations: {
        Args: Record<PropertyKey, never>;
        Returns: {
          craft: string;
          created_at: string;
          invited_by_name: string;
          project_id: string;
          role: string;
          title: string;
        }[];
      };
      my_latest_script_preview: {
        Args: Record<PropertyKey, never>;
        Returns: {
          head: string;
          title: string;
        }[];
      };
      my_record_kinds: { Args: { pid: string }; Returns: string[] };
      patch_project_settings: {
        Args: { p_patch: Json; p_project_id: string };
        Returns: Json;
      };
      pin_message: {
        Args: { p_message: string; p_pinned: boolean };
        Returns: {
          channel_id: string | null;
          channel_uuid: string | null;
          content: string;
          created_at: string | null;
          edited_at: string | null;
          hidden_at: string | null;
          id: string;
          parent_message_id: string | null;
          pinned: boolean | null;
          pinned_at: string | null;
          pinned_by: string | null;
          reactions: Json | null;
          receiver_id: string | null;
          sender_id: string | null;
        };
        SetofOptions: {
          from: "*";
          to: "messages";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      post_step_blockers: {
        Args: {
          p_has_asset: boolean;
          p_key: string;
          p_kind: string;
          p_project: string;
        };
        Returns: string[];
      };
      project_agents: {
        Args: { p_project: string };
        Returns: {
          agent_id: string;
          agent_name: string;
          apply_modes: string[];
          last_used_at: string;
          live: boolean;
          owner_id: string;
          owner_username: string;
          scopes: string[];
        }[];
      };
      project_availability: {
        Args: { p_from?: string; p_project: string; p_to?: string };
        Returns: {
          ends_on: string;
          starts_on: string;
          user_id: string;
        }[];
      };
      project_changes: {
        Args: { p_before?: number; p_limit?: number; p_project: string };
        Returns: {
          actor_agent: string;
          actor_name: string;
          actor_user: string;
          at: string;
          cols: string[];
          id: number;
          label: string;
          op: string;
          row_id: string;
          sandbox_id: string;
          source: string;
          surface: string;
          table_name: string;
          txid: unknown;
        }[];
      };
      project_context: { Args: { p_project: string }; Returns: Json };
      project_event_access: {
        Args: { p_project: string };
        Returns: {
          can_read: boolean;
          held_back: boolean;
          horizon_id: number;
          horizon_txid: unknown;
        }[];
      };
      project_events_since: {
        Args: {
          p_after_id?: number;
          p_after_txid?: unknown;
          p_limit?: number;
          p_project: string;
        };
        Returns: {
          actor_agent: string;
          actor_name: string;
          actor_user: string;
          at: string;
          cols: string[];
          id: number;
          label: string;
          op: string;
          row_id: string;
          sandbox_id: string;
          source: string;
          surface: string;
          table_name: string;
          txid: unknown;
        }[];
      };
      project_progress: { Args: { p_project: string }; Returns: Json };
      project_state: { Args: { p_project: string }; Returns: Json };
      projects_over_budget: {
        Args: { p_projects: string[] };
        Returns: string[];
      };
      projects_progress: { Args: { p_projects: string[] }; Returns: Json };
      reading_memory_for_user: {
        Args: { p_format?: string; p_user_id: string };
        Returns: {
          count: number;
          kind: string;
          metadata: Json;
          name: string;
        }[];
      };
      remove_discord_webhook: { Args: { cid: string }; Returns: boolean };
      report_client_error: {
        Args: {
          p_digest: string;
          p_kind: string;
          p_message: string;
          p_path: string;
          p_release: string;
          p_stack: string;
          p_user_agent: string;
        };
        Returns: undefined;
      };
      request_capability: {
        Args: { p_capability: string; p_project: string };
        Returns: undefined;
      };
      respond_to_application: {
        Args: { p_application: string; p_close?: boolean; p_status: string };
        Returns: Json;
      };
      respond_to_crew_invitation: {
        Args: { p_accept: boolean; p_project: string };
        Returns: undefined;
      };
      restore_draft_version: { Args: { p_version: string }; Returns: string };
      sandbox_abandon: { Args: { p_sandbox: string }; Returns: undefined };
      sandbox_decide: {
        Args: { p_decision: string; p_note?: string; p_sandbox: string };
        Returns: Json;
      };
      sandbox_open: {
        Args: { p_name: string; p_project: string; p_tools: string[] };
        Returns: {
          agent_id: string | null;
          base_event: number;
          created_at: string;
          decided_at: string | null;
          decided_by: string | null;
          decision_note: string | null;
          expires_at: string;
          id: string;
          name: string;
          owner_id: string;
          project_id: string;
          shared: boolean;
          state: string;
          submitted_at: string | null;
          tools: string[];
          updated_at: string;
        };
        SetofOptions: {
          from: "*";
          to: "sandboxes";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      sandbox_rebase: { Args: { p_sandbox: string }; Returns: Json };
      sandbox_share: {
        Args: { p_sandbox: string; p_shared: boolean };
        Returns: undefined;
      };
      sandbox_stage: {
        Args: { p_changes: Json; p_sandbox: string };
        Returns: {
          base: Json | null;
          base_event: number | null;
          conflict: Json | null;
          created_at: string;
          id: number;
          op: string;
          patch: NonNullable<Json>;
          row_id: string;
          sandbox_id: string;
          status: string;
          table_name: string;
          updated_at: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "sandbox_changes";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      sandbox_submit: {
        Args: { p_mode: string; p_sandbox: string; p_source?: string };
        Returns: Json;
      };
      sandbox_unstage: { Args: { p_change: number }; Returns: undefined };
      sandbox_versions: {
        Args: { p_ids: string[]; p_sandbox: string; p_table: string };
        Returns: {
          row_id: string;
          version: number;
        }[];
      };
      save_script_version: {
        Args: { p_content: string; p_label?: string; p_script: string };
        Returns: string;
      };
      search_lounge: {
        Args: { p_channel?: string; p_limit?: number; p_query: string };
        Returns: {
          channel_name: string;
          channel_uuid: string;
          content: string;
          created_at: string;
          id: string;
          parent_message_id: string;
          project_id: string;
          receiver_id: string;
          sender: string;
          sender_id: string;
        }[];
      };
      search_suite: {
        Args: {
          p_board?: string;
          p_limit?: number;
          p_project?: string;
          p_query: string;
        };
        Returns: {
          detail: string;
          id: string;
          kind: string;
          project_id: string;
          rank: number;
          title: string;
        }[];
      };
      send_call_sheet_reminders: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      set_arc_positions: {
        Args: { p_ids: string[]; p_made_at?: string; p_positions: number[] };
        Returns: undefined;
      };
      set_meal_plan: {
        Args: {
          p_day: string;
          p_plan: Json;
          p_project_id: string;
          p_was: Json;
        };
        Returns: Json;
      };
      set_my_ui_prefs: { Args: { p_patch: Json }; Returns: Json };
      set_paper_edit: {
        Args: { p_line_ids: string[]; p_made_at?: string; p_project: string };
        Returns: undefined;
      };
      set_user_admin: {
        Args: { p_admin: boolean; p_user: string };
        Returns: undefined;
      };
      sign_document: {
        Args: { p_agree: boolean; p_name: string; p_token: string };
        Returns: boolean;
      };
      submit_casting_tape: {
        Args: {
          p_name: string;
          p_note?: string;
          p_token: string;
          p_url: string;
        };
        Returns: undefined;
      };
      sync_script_scenes: {
        Args: { p_base_ids: string[]; p_scenes: Json; p_script_id: string };
        Returns: string[];
      };
      tag_scene_element: {
        Args: { p_category: string; p_name: string; p_scene: string };
        Returns: string;
      };
      toggle_message_reaction: {
        Args: { p_emoji: string; p_message: string };
        Returns: Json;
      };
      transfer_project: {
        Args: { p_project: string; p_to: string };
        Returns: undefined;
      };
      void_signing: { Args: { p_id: string }; Returns: boolean };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
