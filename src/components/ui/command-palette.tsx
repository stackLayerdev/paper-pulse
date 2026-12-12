'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Command } from 'cmdk';
import {
  Activity,
  Bot,
  FileText,
  LayoutDashboard,
  MessageSquare,
  Moon,
  Search,
  Settings,
  Sun,
} from 'lucide-react';
import { useTheme } from '@/components/providers/theme-provider';
import { isBotBuilderEnabled } from '@/lib/flags';

export function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const { setTheme } = useTheme();
  const builderEnabled = isBotBuilderEnabled();

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    document.addEventListener('keydown', down);
    return () => document.removeEventListener('keydown', down);
  }, [open, onOpenChange]);

  const navigate = (href: string) => {
    onOpenChange(false);
    router.push(href);
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs" />
        <DialogPrimitive.Content
          aria-label="Command palette"
          className="popover-shadow fixed left-1/2 top-[18%] z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 overflow-hidden rounded-[16px] border border-[var(--border)] bg-[var(--surface-2)] text-[var(--text)] focus:outline-none"
        >
          <DialogPrimitive.Title className="sr-only">
            Command Palette
          </DialogPrimitive.Title>
          <Command className="w-full">
            <div className="flex items-center gap-2 border-b border-[var(--border)] px-3.5 py-2.5">
              <Search className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
              <Command.Input
                placeholder="Jump to page, agent, or action…"
                className="w-full bg-transparent text-sm text-[var(--text)] placeholder:text-[var(--text-faint)] focus:outline-none"
              />
              <kbd className="rounded-[6px] border border-[var(--border)] bg-[var(--surface-1)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                ESC
              </kbd>
            </div>
            <Command.List className="max-h-80 overflow-y-auto p-2">
              <Command.Empty className="py-6 text-center text-sm text-[var(--text-muted)]">
                No matching commands.
              </Command.Empty>

              <Command.Group
                heading="Navigation"
                className="px-2 py-1 text-[11px] font-medium uppercase tracking-wider text-[var(--text-faint)]"
              >
                {[
                  { label: 'Dashboard', href: '/app', icon: LayoutDashboard },
                  { label: 'Agents', href: '/app/agents', icon: Bot },
                  { label: 'Chat', href: '/app/chat/daily-research-digest', icon: MessageSquare },
                  { label: 'Runs & Timeline', href: '/app/runs', icon: Activity },
                  { label: 'Artifacts & Reports', href: '/app/artifacts', icon: FileText },
                  { label: 'Settings', href: '/app/settings', icon: Settings },
                  ...(builderEnabled
                    ? [{ label: 'Bot Builder', href: '/app/builder', icon: Bot }]
                    : []),
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <Command.Item
                      key={item.href}
                      value={item.label}
                      onSelect={() => navigate(item.href)}
                      className="flex cursor-pointer items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-sm text-[var(--text)] aria-selected:bg-[var(--surface-3)]"
                    >
                      <Icon className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                      <span>{item.label}</span>
                    </Command.Item>
                  );
                })}
              </Command.Group>

              <Command.Group
                heading="Appearance"
                className="mt-2 px-2 py-1 text-[11px] font-medium uppercase tracking-wider text-[var(--text-faint)]"
              >
                <Command.Item
                  value="Switch to Dark Theme"
                  onSelect={() => {
                    setTheme('dark');
                    onOpenChange(false);
                  }}
                  className="flex cursor-pointer items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-sm text-[var(--text)] aria-selected:bg-[var(--surface-3)]"
                >
                  <Moon className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                  <span>Dark Theme</span>
                </Command.Item>
                <Command.Item
                  value="Switch to Light Theme"
                  onSelect={() => {
                    setTheme('light');
                    onOpenChange(false);
                  }}
                  className="flex cursor-pointer items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-sm text-[var(--text)] aria-selected:bg-[var(--surface-3)]"
                >
                  <Sun className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                  <span>Light Theme</span>
                </Command.Item>
              </Command.Group>
            </Command.List>
          </Command>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
