"use client";

import { useState } from "react";
import {
  BookMarked,
  Copy,
  Check,
  Terminal,
  FolderTree,
  Sparkles,
  ExternalLink,
  Wrench,
  HardDrive,
} from "lucide-react";

function CopyCommand({ cmd }: { cmd: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0b0e14] px-3 py-2 font-mono text-xs text-cyan-200">
      <code className="overflow-x-auto whitespace-nowrap">{cmd}</code>
      <button
        type="button"
        onClick={handleCopy}
        className="shrink-0 rounded-md p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
        aria-label="Copy command"
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 text-emerald-400" />
        ) : (
          <Copy className="h-3.5 w-3.5" />
        )}
      </button>
    </div>
  );
}

export function SystemGuideWidget() {
  return (
    <div className="space-y-4">
      {/* Links & Local Paths */}
      <section className="bento-card p-5">
        <div className="mb-3 flex items-center gap-2">
          <BookMarked className="h-4 w-4 text-cyan-400" />
          <h2 className="text-sm font-semibold text-white">
            Links &amp; Local Paths
          </h2>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          <a
            href="https://github.com/maxb3111-a11y/home"
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0b0e14]/80 p-3 transition hover:border-cyan-400/40"
          >
            <div>
              <p className="text-xs font-semibold text-white">
                Obsidian Vault Repo (Home)
              </p>
              <p className="font-mono text-[11px] text-slate-400">
                github.com/maxb3111-a11y/home
              </p>
            </div>
            <ExternalLink className="h-4 w-4 text-cyan-400" />
          </a>

          <a
            href="https://github.com/maxb3111-a11y/cord-dashboard"
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0b0e14]/80 p-3 transition hover:border-purple-400/40"
          >
            <div>
              <p className="text-xs font-semibold text-white">
                Dashboard Code Repo
              </p>
              <p className="font-mono text-[11px] text-slate-400">
                github.com/maxb3111-a11y/cord-dashboard
              </p>
            </div>
            <ExternalLink className="h-4 w-4 text-purple-400" />
          </a>

          <div className="rounded-xl border border-slate-800 bg-[#0b0e14]/80 p-3">
            <p className="text-xs font-semibold text-white">
              Local Obsidian Vault (Home Repo)
            </p>
            <p className="mt-0.5 break-all font-mono text-[11px] text-cyan-300">
              C:\Users\Max\Documents\Obsidian Vault
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0b0e14]/80 p-3">
            <p className="text-xs font-semibold text-white">
              Samba NAS Mirror Backup
            </p>
            <p className="mt-0.5 break-all font-mono text-[11px] text-emerald-300">
              Y:\Obsidian-Vault-Backup
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0b0e14]/80 p-3">
            <p className="text-xs font-semibold text-white">
              Local Dashboard Code
            </p>
            <p className="mt-0.5 break-all font-mono text-[11px] text-purple-300">
              C:\Users\Max\Downloads\Dashboard pro\gem\cord-dashboard
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0b0e14]/80 p-3">
            <p className="text-xs font-semibold text-white">
              Android Vault (GitSync)
            </p>
            <p className="mt-0.5 break-all font-mono text-[11px] text-amber-300">
              Documents/Obsidian (.obsidian-mobile)
            </p>
          </div>
        </div>
      </section>

      {/* How to Run agy Inside Obsidian */}
      <section className="bento-card p-5">
        <div className="mb-3 flex items-center gap-2">
          <Terminal className="h-4 w-4 text-emerald-400" />
          <h2 className="text-sm font-semibold text-white">
            In-Obsidian AI (`agy`) &amp; Core Commands
          </h2>
        </div>

        <div className="space-y-2.5">
          <p className="text-xs text-slate-400">
            Inside Obsidian, press{" "}
            <code className="font-mono text-cyan-300">Ctrl+P</code> →{" "}
            <code className="font-mono text-emerald-300">
              Terminal: Open root directory in terminal: Integrated
            </code>{" "}
            to open your docked{" "}
            <code className="font-mono text-cyan-300">Antigravity (agy)</code>{" "}
            sidebar. External PowerShell fallback:
          </p>
          <CopyCommand cmd='cd "C:\Users\Max\Documents\Obsidian Vault"; agy' />

          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {[
              [
                "/ingest",
                "Updates AI-Status.md live, runs 70ms pre-check, drains video-queue/ only if present, and compiles unread raw-sources/ into wiki/",
              ],
              [
                "/health-check",
                "Updates AI-Status.md and audits wiki/ for broken wikilinks, orphans, and contradictions via vault-auditor",
              ],
              [
                "/skills reload",
                "Reloads Home Repo skills + official obsidian skills + addyosmani/agent-skills without restarting agy",
              ],
              [
                "System-Pipeline.canvas",
                "Visual map of Capture → Video Bot → agy → Wiki → Android GitSync & Y: Backup with live AI-Status.md card",
              ],
              [
                "Backup to Y: (Left Ribbon)",
                "One-click Samba mirror via Commander + Terminal (External) running backup_to_samba.cmd",
              ],
              [
                "Ctrl+P → Git: Pull",
                "Instantly pulls new phone / C.O.R.D. captures from GitHub into local Obsidian",
              ],
            ].map(([cmd, desc]) => (
              <div
                key={cmd}
                className="rounded-xl border border-slate-800 bg-[#0b0e14]/80 p-3"
              >
                <p className="font-mono text-xs font-semibold text-cyan-300">
                  {cmd}
                </p>
                <p className="mt-1 text-xs text-slate-400">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Capture Routing + Folder Map */}
      <div className="grid gap-4 md:grid-cols-2">
        <section className="bento-card p-5">
          <div className="mb-3 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-purple-400" />
            <h2 className="text-sm font-semibold text-white">
              Quick Capture Auto-Routing
            </h2>
          </div>
          <ul className="space-y-2 text-xs text-slate-300">
            <li className="rounded-xl border border-slate-800 bg-[#0b0e14]/70 p-2.5">
              <span className="font-mono text-rose-300">VIDEO_QUEUE</span> →
              0-token stub in{" "}
              <code className="font-mono">raw-sources/video-queue/</code>{" "}
              (3-tier transcript + midpoint frame on <code className="font-mono">/ingest</code>)
            </li>
            <li className="rounded-xl border border-slate-800 bg-[#0b0e14]/70 p-2.5">
              <span className="font-mono text-cyan-300">TASK</span> → Google
              Tasks + logs <code className="font-mono">- [ ]</code> in{" "}
              <code className="font-mono">daily/YYYY-MM-DD.md</code>
            </li>
            <li className="rounded-xl border border-slate-800 bg-[#0b0e14]/70 p-2.5">
              <span className="font-mono text-purple-300">IDEA_NOTE</span> →
              YAML Markdown file in{" "}
              <code className="font-mono">raw-sources/cord-captures/</code>
            </li>
            <li className="rounded-xl border border-slate-800 bg-[#0b0e14]/70 p-2.5">
              <span className="font-mono text-emerald-300">EMAIL_DRAFT</span> →
              Formatted draft in Gmail (shows in Gmail Triage)
            </li>
            <li className="rounded-xl border border-slate-800 bg-[#0b0e14]/70 p-2.5">
              <span className="font-mono text-amber-300">EVENT</span> → Google
              Calendar + logs in{" "}
              <code className="font-mono">daily/YYYY-MM-DD.md</code>
            </li>
            <li className="rounded-xl border border-slate-800 bg-[#0b0e14]/70 p-2.5">
              <span className="font-mono text-slate-200">MEAL_PLAN</span> →
              Updates Today / Tomorrow meal slots + logs under{" "}
              <code className="font-mono">## Meals</code> in{" "}
              <code className="font-mono">daily/YYYY-MM-DD.md</code>
            </li>
          </ul>
        </section>

        <section className="bento-card p-5">
          <div className="mb-3 flex items-center gap-2">
            <FolderTree className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-semibold text-white">
              Vault Boundaries, Sync &amp; Stack
            </h2>
          </div>
          <ul className="space-y-1.5 text-xs text-slate-300">
            <li>
              <code className="font-mono text-rose-300">private/</code> —
              Human-only no-AI zone (gitignored, excluded from Android &amp; AI)
            </li>
            <li>
              <code className="font-mono text-amber-300">raw-sources/</code> —
              Read-only inbox (+ <code className="font-mono">cord-captures/</code>,{" "}
              <code className="font-mono">video-queue/</code>)
            </li>
            <li>
              <code className="font-mono text-cyan-300">wiki/</code> — AI-owned
              compiled knowledge (<code className="font-mono">index.md</code>,{" "}
              <code className="font-mono">log.md</code>)
            </li>
            <li>
              <code className="font-mono text-emerald-300">AI-Status.md</code>{" "}
              &amp; <code className="font-mono text-purple-300">System-Pipeline.canvas</code>{" "}
              — Live AI run status &amp; workflow map
            </li>
            <li>
              <code className="font-mono text-slate-300">.agents/</code> —
              Skills &amp; Agents (+ official <code className="font-mono">obsidian</code>{" "}
              skills plugin)
            </li>
          </ul>

          <div className="mt-3 space-y-2">
            <div className="rounded-xl border border-slate-800 bg-[#0b0e14]/80 p-3">
              <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-white">
                <HardDrive className="h-3.5 w-3.5 text-emerald-400" />
                Android Sync &amp; Samba `Y:` Backup
              </div>
              <p className="text-[11px] leading-relaxed text-slate-400">
                <strong className="text-slate-200">Android:</strong> GitSync
                auto-syncs <code className="font-mono">maxb3111-a11y/home</code>{" "}
                on Obsidian open/close (<code className="font-mono">.obsidian-mobile</code>).{" "}
                <strong className="text-slate-200">NAS:</strong>{" "}
                <code className="font-mono">robocopy /MIR</code> via 1-click
                ribbon button + Task Scheduler (<code className="font-mono">Obsidian Samba Backup</code>{" "}
                on logoff &amp; 22:00 daily).
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0b0e14]/80 p-3">
              <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-white">
                <Wrench className="h-3.5 w-3.5 text-cyan-400" />
                Obsidian Stack
              </div>
              <p className="text-[11px] leading-relaxed text-slate-400">
                Obsidianite + <code className="font-mono">vault-ui.css</code> ·
                Terminal (agy + Y: Backup) · Commander · Git (2-min auto-pull) ·
                Calendar · Tasks · Omnisearch · Tag Wrangler · File Explorer++ ·
                Iconize
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
