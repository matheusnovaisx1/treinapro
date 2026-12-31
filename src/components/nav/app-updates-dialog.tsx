'use client';

import { ChevronRight, History } from 'lucide-react';
import { APP_UPDATES } from '@/lib/app-updates';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

export function AppUpdatesDialog({ className }: { className: string }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button type="button" className={className}>
          <History aria-hidden /> <span>Últimas atualizações</span>
          <ChevronRight
            aria-hidden
            className="ml-auto !h-5 !w-5 !shrink-0 !rounded-none !bg-transparent !p-0 text-muted-foreground"
          />
        </button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Últimas atualizações</DialogTitle>
          <DialogDescription>Um resumo das melhorias mais recentes do TreinaPro.</DialogDescription>
        </DialogHeader>
        <ol className="divide-y">
          {APP_UPDATES.map(({ title, text }) => (
            <li key={title} className="py-3">
              <h3 className="font-bold">{title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{text}</p>
            </li>
          ))}
        </ol>
      </DialogContent>
    </Dialog>
  );
}
