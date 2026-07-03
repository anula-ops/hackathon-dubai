"use client";

import * as React from "react";
import { Settings } from "lucide-react";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { ConfigurationPanel } from "@/components/dashboard/configuration-panel";

export default function SettingsPage() {
  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar />

      <div className="flex flex-1 flex-col overflow-hidden">
        <Header />

        <main className="flex-1 overflow-y-auto p-6">
          <div className="mx-auto max-w-3xl space-y-6">
            {/* Page Header */}
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <Settings className="h-6 w-6 text-[#DAA520]" />
                Settings
              </h1>
              <p className="text-muted-foreground">
                Configure the MIJASS Intelligence Engine
              </p>
            </div>

            <ConfigurationPanel />
          </div>
        </main>
      </div>
    </div>
  );
}
