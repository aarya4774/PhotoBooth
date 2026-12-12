import { NextResponse } from "next/server";
import { getRealtimeServerUrl, isRunningOnVercel } from "@/lib/realtimeConfig";
import {
  getSupabasePublishableKey,
  getSupabaseUrl,
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

export async function GET() {
  const realtimeUrl = getRealtimeServerUrl();
  if (realtimeUrl) {
    return NextResponse.json({
      mode: "socketio",
      realtimeUrl,
    });
  }

  if (isRunningOnVercel()) {
    if (isSupabaseConfigured() && isSupabaseAdminConfigured()) {
      return NextResponse.json({
        mode: "supabase",
        supabaseUrl: getSupabaseUrl(),
        supabaseAnonKey: getSupabasePublishableKey(),
      });
    }
    return NextResponse.json({
      mode: "unconfigured",
    });
  }

  return NextResponse.json({
    mode: "socketio",
    realtimeUrl: "",
  });
}
