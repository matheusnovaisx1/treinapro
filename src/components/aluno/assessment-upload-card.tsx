'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Loader2, Upload, ImageIcon } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { assessmentLabel, isPendingAssessment, safeFileName } from '@/lib/assessments';
import { formatDate, plural, validateImageFile } from '@/lib/utils';

type Assessment = { id: string; type: string; data: any; images: string[]; requested: boolean; created_at: string };

export function AssessmentUploadCard({ assessment, userId }: { assessment: Assessment; userId: string }) {
  const router = useRouter();
  const supabase = createClient();
  const [weight, setWeight] = useState('');
  const [bodyFat, setBodyFat] = useState('');
  const [files, setFiles] = useState<FileList | null>(null);
  const [uploading, setUploading] = useState(false);

  const isPending = isPendingAssessment(assessment);

  async function handleSubmit() {
    const photos = Array.from(files ?? []);
    if (!weight && !bodyFat && !photos.length) {
      toast.error(assessment.type === 'morfologica' ? 'Preencha uma medida ou escolha uma foto' : 'Escolha ao menos uma foto');
      return;
    }
    for (const file of photos) {
      const validationError = validateImageFile(file, 10 * 1024 * 1024);
      if (validationError) {
        toast.error(`${file.name}: ${validationError}`);
        return;
      }
    }

    setUploading(true);
    const uploadedPaths: string[] = [];
    for (const [i, file] of photos.entries()) {
      const path = `${userId}/${assessment.id}/${Date.now()}-${i}-${safeFileName(file.name)}`;
      const { error } = await supabase.storage.from('assessment-photos').upload(path, file);
      if (error) {
        // Tudo ou nada: o personal não pode receber a avaliação faltando foto sem ninguém saber.
        if (uploadedPaths.length) await supabase.storage.from('assessment-photos').remove(uploadedPaths);
        setUploading(false);
        toast.error('As fotos não foram enviadas', { description: 'Verifique sua internet e tente de novo.' });
        return;
      }
      uploadedPaths.push(path);
    }

    const data: Record<string, string> = {};
    if (weight) data.peso = `${weight} kg`;
    if (bodyFat) data.gordura = `${bodyFat}%`;

    const { error } = await supabase
      .from('assessments')
      .update({ data, images: uploadedPaths })
      .eq('id', assessment.id);

    setUploading(false);

    if (error) {
      toast.error('Não foi possível enviar', { description: error.message });
      return;
    }

    toast.success('Avaliação enviada ao seu personal');
    router.refresh();
  }

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">{assessmentLabel(assessment.type)}</CardTitle>
        <Badge variant={isPending ? 'secondary' : 'success'}>{isPending ? 'Pendente' : 'Enviada'}</Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-xs text-muted-foreground">Solicitada em {formatDate(assessment.created_at)}</p>

        {isPending ? (
          <>
            {assessment.type === 'morfologica' && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor={`peso-${assessment.id}`}>Peso (kg)</Label>
                  <Input id={`peso-${assessment.id}`} inputMode="decimal" type="number" step="0.1" value={weight} onChange={(e) => setWeight(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`gordura-${assessment.id}`}>% de gordura (se souber)</Label>
                  <Input id={`gordura-${assessment.id}`} inputMode="decimal" type="number" step="0.1" value={bodyFat} onChange={(e) => setBodyFat(e.target.value)} />
                </div>
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor={`fotos-${assessment.id}`}>Fotos{assessment.type === 'morfologica' && ' (opcional)'}</Label>
              {/* Com os tipos na lista, o iPhone converte a foto HEIC em JPEG. */}
              <Input id={`fotos-${assessment.id}`} type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(e) => setFiles(e.target.files)} />
            </div>
            <Button variant="accent" onClick={handleSubmit} disabled={uploading}>
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              Enviar avaliação
            </Button>
          </>
        ) : (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <ImageIcon className="h-4 w-4" /> {(assessment.images ?? []).length ? plural(assessment.images.length, 'foto enviada', 'fotos enviadas') : 'Medidas enviadas'}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
