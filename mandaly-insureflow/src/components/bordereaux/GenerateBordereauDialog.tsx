import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarIcon, Plus, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { useBordereauGeneration } from "@/hooks/useBordereauGeneration";

export const GenerateBordereauDialog = () => {
  const [open, setOpen] = useState(false);
  const [periodStart, setPeriodStart] = useState<Date>();
  const [periodEnd, setPeriodEnd] = useState<Date>();
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);

  const { generateBordereau, isGenerating } = useBordereauGeneration();

  const handleGenerate = () => {
    if (!periodStart || !periodEnd) {
      return;
    }

    generateBordereau(
      { periodStart, periodEnd },
      {
        onSuccess: () => {
          setOpen(false);
          setPeriodStart(undefined);
          setPeriodEnd(undefined);
        },
      }
    );
  };

  const canGenerate = periodStart && periodEnd && periodEnd >= periodStart;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-gradient-primary">
          <Plus className="h-4 w-4 mr-2" />
          Générer un bordereau
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Générer un bordereau</DialogTitle>
          <DialogDescription>
            Sélectionnez la période pour générer un bordereau de commissions
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Date de début */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Date de début</label>
            <Popover open={showStartPicker} onOpenChange={setShowStartPicker}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className="w-full justify-start text-left font-normal"
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {periodStart ? (
                    format(periodStart, "PP", { locale: fr })
                  ) : (
                    <span className="text-muted-foreground">Sélectionner une date</span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={periodStart}
                  onSelect={(date) => {
                    setPeriodStart(date);
                    setShowStartPicker(false);
                  }}
                  locale={fr}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </div>

          {/* Date de fin */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Date de fin</label>
            <Popover open={showEndPicker} onOpenChange={setShowEndPicker}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className="w-full justify-start text-left font-normal"
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {periodEnd ? (
                    format(periodEnd, "PP", { locale: fr })
                  ) : (
                    <span className="text-muted-foreground">Sélectionner une date</span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={periodEnd}
                  onSelect={(date) => {
                    setPeriodEnd(date);
                    setShowEndPicker(false);
                  }}
                  locale={fr}
                  initialFocus
                  disabled={(date) => periodStart ? date < periodStart : false}
                />
              </PopoverContent>
            </Popover>
          </div>

          {/* Validation message */}
          {periodStart && periodEnd && periodEnd < periodStart && (
            <p className="text-sm text-destructive">
              La date de fin doit être après la date de début
            </p>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={isGenerating}
          >
            Annuler
          </Button>
          <Button
            onClick={handleGenerate}
            disabled={!canGenerate || isGenerating}
          >
            {isGenerating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Générer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
